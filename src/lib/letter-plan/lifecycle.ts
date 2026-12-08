/**
 * Getting and changing a Job's Letter Plan. Operations never throw: every
 * seam call is wrapped and turned into a `Failure`. Routes only check who's
 * signed in and send back the result (see `http.ts`).
 */
import { careerStoryItem } from "@/lib/profile/career-story-hash";
import type { CareerProfile } from "@/lib/profile/schema";
import {
  failure,
  LETTER_PLAN_VERSION,
  MAX_ANGLE_LENGTH,
  MAX_HIGHLIGHTS,
  MIN_HIGHLIGHTS,
  MAX_WHY_THIS_COMPANY_LENGTH,
  NO_OPTIONS,
  type Failure,
  type Highlight,
  type LetterPlan,
  type LetterPlanChange,
  type LetterPlanDeps,
  type LetterPlanJob,
  type LetterPlanParts,
  type LetterPlanResult,
  type LetterPlanState,
  type StartBlocker,
} from "./letter-plan";
import { earlierVersion } from "./earlier-version";

const BLOCKER_MESSAGES: Record<StartBlocker, string> = {
  no_match_report: "Run a Match Report for this Job first.",
};

const SAVE_FAILED_MESSAGE = "Couldn't save your Letter Plan. Please try again.";

export const isFailure = (value: unknown): value is Failure =>
  typeof value === "object" && value !== null && (value as { ok?: unknown }).ok === false;

function startBlocker(job: LetterPlanJob): StartBlocker | null {
  return job.matchReport ? null : "no_match_report";
}

/** The Job's Letter Plan and how it stands. The Career Story is loaded only to check the plan's Highlights. */
async function state(deps: LetterPlanDeps, job: LetterPlanJob, plan: LetterPlan | null): Promise<LetterPlanState | Failure> {
  const profile = plan && plan.highlights.length > 0 ? await loadCareerStory(deps) : null;
  if (isFailure(profile)) return profile;
  return {
    ok: true,
    plan,
    earlierVersion: plan ? earlierVersion(plan, job, profile) : null,
    startBlocker: startBlocker(job),
    jobTitle: job.title,
    company: job.company,
  };
}

export async function findJob(deps: LetterPlanDeps, jobId: string): Promise<LetterPlanJob | Failure> {
  try {
    return (await deps.jobs.find(jobId)) ?? failure("not_found", "Job not found");
  } catch (err) {
    console.error("Couldn't load a Job for a Letter Plan", err);
    return failure("load_failed", "Couldn't load this Job. Please try again.");
  }
}

async function findPlan(deps: LetterPlanDeps, job: LetterPlanJob): Promise<LetterPlan | null | Failure> {
  try {
    return await deps.store.find(job.id);
  } catch (err) {
    console.error("Couldn't load a Letter Plan", err);
    return failure("load_failed", "Couldn't load this Job's Letter Plan. Please try again.");
  }
}

/** The Job's Letter Plan, if it has one, and whether one can be made. */
export async function getLetterPlan(deps: LetterPlanDeps, jobId: string): Promise<LetterPlanResult> {
  const job = await findJob(deps, jobId);
  if (isFailure(job)) return job;
  const plan = await findPlan(deps, job);
  if (isFailure(plan)) return plan;
  return state(deps, job, plan);
}

/** The Job's Letter Plan, made (empty, from its current Match Report) if it has none. */
async function findOrMakePlan(deps: LetterPlanDeps, job: LetterPlanJob): Promise<LetterPlan | Failure> {
  const found = await findPlan(deps, job);
  if (found !== null) return found;
  const blocker = startBlocker(job);
  if (blocker) return failure(blocker, BLOCKER_MESSAGES[blocker]);
  try {
    const made = await deps.store.create({
      jobId: job.id,
      version: LETTER_PLAN_VERSION,
      matchReportGeneratedAt: job.matchReport!.generatedAt,
      matchReportResumeId: job.resumeId,
      highlights: [],
      pendingHighlights: [],
      whyThisCompany: null,
      angle: null,
      options: NO_OPTIONS,
      draft: null,
    });
    if (made) return made;
  } catch (err) {
    console.error("Couldn't make a Letter Plan", err);
    return failure("save_failed", SAVE_FAILED_MESSAGE);
  }
  // Another request made it first: use that one.
  return (await findPlan(deps, job)) ?? failure("save_failed", SAVE_FAILED_MESSAGE);
}

/** How many times a change is tried again when the plan changed after it was read. */
const CHANGE_RETRIES = 3;

/**
 * What a change to the plan saves: the parts it changes, worked out from the
 * plan as it was read. Parts it leaves out are kept as they are.
 */
export type PlanUpdate = (plan: LetterPlan, job: LetterPlanJob) => Partial<LetterPlanParts> | Failure;

/**
 * Saves a change to the Job's Letter Plan, making the plan first if the Job
 * has none. If the plan changed after it was read, it's read again and
 * `update` applied to it again, so a change to one part never loses a change
 * another request made to another part. Other operations (options, the
 * Draft) save their parts through this too.
 */
export async function updateLetterPlan(deps: LetterPlanDeps, jobId: string, update: PlanUpdate): Promise<LetterPlanResult> {
  const job = await findJob(deps, jobId);
  if (isFailure(job)) return job;
  for (let attempt = 0; ; attempt++) {
    const plan = await findOrMakePlan(deps, job);
    if (isFailure(plan)) return plan;
    const parts = update(plan, job);
    if (isFailure(parts)) return parts;
    let saved: LetterPlan | null;
    try {
      saved = await deps.store.update(plan.id, parts, plan.updatedAt);
    } catch (err) {
      console.error("Couldn't save a change to a Letter Plan", err);
      return failure("save_failed", SAVE_FAILED_MESSAGE);
    }
    if (saved) return state(deps, job, saved);
    if (attempt >= CHANGE_RETRIES) {
      return failure("conflict", "Your Letter Plan kept changing while this was saved. Reload the page and try again.");
    }
  }
}

/** The text, trimmed, or null if it's empty; a failure if it's longer than `max`. */
function partText(text: string, max: number, name: string): string | null | Failure {
  const trimmed = text.trim();
  if (trimmed.length > max) return failure("invalid_change", `${name} can be at most ${max} characters.`);
  return trimmed || null;
}

/** Whether the plan has all three parts: two or three Highlights, Why this company and an Angle. */
export function isComplete(plan: Pick<LetterPlan, "highlights" | "whyThisCompany" | "angle">): boolean {
  return (
    plan.highlights.length >= MIN_HIGHLIGHTS &&
    plan.highlights.length <= MAX_HIGHLIGHTS &&
    !!plan.whyThisCompany &&
    !!plan.angle
  );
}

export async function loadCareerStory(deps: LetterPlanDeps): Promise<CareerProfile | null | Failure> {
  try {
    return await deps.careerStory.load();
  } catch (err) {
    console.error("Couldn't load the Career Story for a Letter Plan", err);
    return failure("load_failed", "Couldn't load your Career Story. Please try again.");
  }
}

type AddHighlight = Extract<LetterPlanChange, { kind: "add_highlight" }>;

/** Adds a Highlight for the Career Story item, as proof of the Job's Requirement with that text. */
async function addHighlight(deps: LetterPlanDeps, jobId: string, change: AddHighlight): Promise<LetterPlanResult> {
  const profile = await loadCareerStory(deps);
  if (isFailure(profile)) return profile;
  const item = profile && careerStoryItem(profile, change.section, change.key);
  if (!item) return failure("invalid_change", "That item isn't in your Career Story anymore. Reload the page and try again.");
  const id = crypto.randomUUID();

  return updateLetterPlan(deps, jobId, (plan, job) => {
    const requirement = job.matchReport?.report.requirements.find((r) => r.text === change.requirement);
    if (!requirement) {
      return failure("invalid_change", "That Requirement isn't in this Job's Match Report anymore. Reload the page and try again.");
    }
    if (plan.highlights.some((h) => h.item.section === change.section && h.item.key === change.key)) {
      return failure("invalid_change", "That item is already a Highlight.");
    }
    if (plan.highlights.length >= MAX_HIGHLIGHTS) {
      return failure("invalid_change", `A Letter Plan has at most three Highlights. Remove one first.`);
    }
    const highlight: Highlight = {
      id,
      item: { section: change.section, key: change.key, ...item },
      requirement: { text: requirement.text, importance: requirement.importance, category: requirement.category },
    };
    return { highlights: [...plan.highlights, highlight] };
  });
}

/** Saves the user's change to one part of the Job's Letter Plan, making the plan if the Job has none. */
export async function changeLetterPlan(deps: LetterPlanDeps, jobId: string, change: LetterPlanChange): Promise<LetterPlanResult> {
  switch (change.kind) {
    case "why_this_company":
      return updateLetterPlan(deps, jobId, () => {
        const text = partText(change.text, MAX_WHY_THIS_COMPANY_LENGTH, "Why this company");
        return isFailure(text) ? text : { whyThisCompany: text };
      });
    case "angle":
      return updateLetterPlan(deps, jobId, () => {
        const text = partText(change.text, MAX_ANGLE_LENGTH, "The Angle");
        return isFailure(text) ? text : { angle: text };
      });
    case "add_highlight":
      return addHighlight(deps, jobId, change);
    case "remove_highlight":
      return updateLetterPlan(deps, jobId, (plan) => {
        if (!plan.highlights.some((h) => h.id === change.highlightId)) {
          return failure("not_found", "That Highlight isn't in your Letter Plan anymore.");
        }
        return { highlights: plan.highlights.filter((h) => h.id !== change.highlightId) };
      });
    case "remove_pending_highlight":
      return updateLetterPlan(deps, jobId, (plan) => ({
        pendingHighlights: plan.pendingHighlights.filter((p) => p.documentId !== change.documentId),
      }));
  }
}
