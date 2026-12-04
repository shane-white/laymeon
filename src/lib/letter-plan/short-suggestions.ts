/**
 * Suggestions for the Letter Plan's two short parts: reasons for Why this
 * company, from the Job description and the Interview Prep company briefing,
 * and Angles, from the chosen Highlights. They're kept with the plan, so
 * they aren't written again on every visit; Angles are written again once
 * the Highlights change. Neither ever goes to the Career Story.
 *
 * Like the rest of the module, operations never throw. The Claude steps are
 * in `short-suggestions-claude.ts`.
 */
import { z } from "zod";
import type { CompanyData } from "@/lib/interview-prep/interview-prep";
import { getLetterPlan, updateLetterPlan } from "./lifecycle";
import {
  failure,
  MAX_ANGLE_LENGTH,
  MAX_WHY_THIS_COMPANY_LENGTH,
  MIN_HIGHLIGHTS,
  type Failure,
  type Highlight,
  type LetterPlan,
  type LetterPlanDeps,
  type LetterPlanJob,
  type LetterPlanResult,
  type WhyThisCompanySuggestion,
} from "./letter-plan";

/** The most reasons suggested for Why this company. */
export const MAX_WHY_THIS_COMPANY_SUGGESTIONS = 4;
/** The most Angles suggested. */
export const MAX_ANGLE_SUGGESTIONS = 3;

/** What Claude writes reasons for Why this company from. */
export interface WhyThisCompanyInput {
  jobTitle: string | null;
  company: string | null;
  /** The Job description, or null if the Job has none. */
  description: string | null;
  /** The Interview Prep company briefing, or null if there's none. */
  briefing: CompanyData | null;
}

/** What Claude writes Angles from. */
export interface AnglesInput {
  jobTitle: string | null;
  company: string | null;
  highlights: Highlight[];
}

/** The Claude steps behind the suggestions. Each throws an error with a message fit to show the user. */
export interface ShortSuggestionSteps {
  whyThisCompany(input: WhyThisCompanyInput): Promise<WhyThisCompanySuggestion[]>;
  /** About three one-sentence Angles. */
  angles(input: AnglesInput): Promise<string[]>;
}

/** The signed-in user's Interview Prep company briefings. */
export interface CompanyBriefings {
  /** The Job's company briefing, or null if it has none. */
  find(jobId: string): Promise<CompanyData | null>;
}

export interface ShortSuggestionDeps extends LetterPlanDeps {
  companyBriefings: CompanyBriefings;
  steps: ShortSuggestionSteps;
}

export interface SuggestOptions {
  /** Write them again even when the plan already has current ones. */
  again?: boolean;
}

/** The body of a request for suggestions (see `SuggestOptions`). */
export const suggestRequestSchema = z.object({ again: z.boolean().optional() }) satisfies z.ZodType<SuggestOptions>;

const isFailure = (value: unknown): value is Failure =>
  typeof value === "object" && value !== null && (value as { ok?: unknown }).ok === false;

/** Whether the plan's suggested Angles were written from its current Highlights. */
export function anglesAreCurrent(plan: {
  highlights: Pick<Highlight, "id">[];
  suggestions: { angles: Pick<NonNullable<LetterPlan["suggestions"]["angles"]>, "highlightIds"> | null };
}): boolean {
  const angles = plan.suggestions.angles;
  if (!angles) return false;
  const ids = new Set(angles.highlightIds);
  return ids.size === plan.highlights.length && plan.highlights.every((h) => ids.has(h.id));
}

async function findJob(deps: LetterPlanDeps, jobId: string): Promise<LetterPlanJob | Failure> {
  try {
    return (await deps.jobs.find(jobId)) ?? failure("not_found", "Job not found");
  } catch (err) {
    console.error("Couldn't load a Job for Letter Plan suggestions", err);
    return failure("load_failed", "Couldn't load this Job. Please try again.");
  }
}

/** The Job's company briefing, or null if it has none or it can't be loaded: the description is enough without it. */
async function findBriefing(deps: ShortSuggestionDeps, jobId: string): Promise<CompanyData | null> {
  try {
    return await deps.companyBriefings.find(jobId);
  } catch (err) {
    console.error("Couldn't load the company briefing for Letter Plan suggestions", err);
    return null;
  }
}

/** Runs a Claude step, turning a thrown error into a failure with its message. */
async function suggest<T>(label: string, step: () => Promise<T>, fallback: string): Promise<T | Failure> {
  try {
    return await step();
  } catch (err) {
    console.error(`Couldn't suggest ${label} for a Letter Plan`, err);
    return failure("suggest_failed", err instanceof Error && err.message ? err.message : fallback);
  }
}

/** The suggested reasons worth showing: trimmed, short enough, from a source the Job has, and no more than four. */
function keptReasons(suggestions: WhyThisCompanySuggestion[], hasBriefing: boolean): WhyThisCompanySuggestion[] {
  return suggestions
    .map((s) => ({ text: s.text.trim(), source: s.source }))
    .filter((s) => s.text && s.text.length <= MAX_WHY_THIS_COMPANY_LENGTH && (hasBriefing || s.source !== "company_briefing"))
    .slice(0, MAX_WHY_THIS_COMPANY_SUGGESTIONS);
}

/** The suggested Angles worth showing: trimmed, short enough, and no more than three. */
function keptAngles(options: string[]): string[] {
  return options
    .map((o) => o.trim())
    .filter((o) => o && o.length <= MAX_ANGLE_LENGTH)
    .slice(0, MAX_ANGLE_SUGGESTIONS);
}

const WHY_FAILED = "We couldn't suggest reasons just now. Try again, or write your own.";
const ANGLES_FAILED = "We couldn't suggest Angles just now. Try again, or write your own.";

/**
 * Suggests two to four reasons for Why this company, from the Job
 * description and the company briefing, and keeps them with the plan (made
 * if the Job has none). A plan that already has some keeps them, unless
 * asked `again`.
 */
export async function suggestWhyThisCompany(
  deps: ShortSuggestionDeps,
  jobId: string,
  options: SuggestOptions = {},
): Promise<LetterPlanResult> {
  const job = await findJob(deps, jobId);
  if (isFailure(job)) return job;
  let plan: LetterPlan | null;
  try {
    plan = await deps.store.find(jobId);
  } catch (err) {
    console.error("Couldn't load a Letter Plan for suggestions", err);
    return failure("load_failed", "Couldn't load this Job's Letter Plan. Please try again.");
  }
  if (plan?.suggestions.whyThisCompany && !options.again) {
    return { ok: true, plan, startBlocker: job.matchReport ? null : "no_match_report", jobTitle: job.title, company: job.company };
  }
  if (!job.matchReport) return failure("no_match_report", "Run a Match Report for this Job first.");

  const description = job.description?.trim() || null;
  const briefing = await findBriefing(deps, jobId);
  if (!description && !briefing) {
    return failure("invalid_change", "This Job has no description to suggest reasons from. Write your own.");
  }

  const written = await suggest(
    "reasons for Why this company",
    () => deps.steps.whyThisCompany({ jobTitle: job.title, company: job.company, description, briefing }),
    WHY_FAILED,
  );
  if (isFailure(written)) return written;
  const reasons = keptReasons(written, !!briefing);
  if (reasons.length === 0) return failure("suggest_failed", WHY_FAILED);

  return updateLetterPlan(deps, jobId, (plan) => ({ suggestions: { ...plan.suggestions, whyThisCompany: reasons } }));
}

/**
 * Suggests about three Angles from the plan's chosen Highlights, and keeps
 * them with the plan. Angles written from the current Highlights are kept,
 * unless asked `again`; once the Highlights change, they're written again.
 */
export async function suggestAngles(deps: ShortSuggestionDeps, jobId: string, options: SuggestOptions = {}): Promise<LetterPlanResult> {
  const current = await getLetterPlan(deps, jobId);
  if (!current.ok) return current;
  const { plan } = current;
  if (!plan || plan.highlights.length < MIN_HIGHLIGHTS) {
    return failure("invalid_change", "Choose at least two Highlights first: the Angle grows from them.");
  }
  if (!options.again && anglesAreCurrent(plan)) return current;

  const { highlights } = plan;
  const written = await suggest(
    "Angles",
    () => deps.steps.angles({ jobTitle: current.jobTitle, company: current.company, highlights }),
    ANGLES_FAILED,
  );
  if (isFailure(written)) return written;
  const angles = keptAngles(written);
  if (angles.length === 0) return failure("suggest_failed", ANGLES_FAILED);

  // Saved with the Highlights they were written from: if those changed meanwhile, they show as not current.
  return updateLetterPlan(deps, jobId, (saved) => ({
    suggestions: { ...saved.suggestions, angles: { highlightIds: highlights.map((h) => h.id), options: angles } },
  }));
}
