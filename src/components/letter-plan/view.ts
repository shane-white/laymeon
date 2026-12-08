/**
 * The Cover Letter tab's model: the Letter Plan's guided steps, the rows of
 * the Highlights step, when Highlight candidates need writing, and what the
 * Earlier version notice says. Pure, so the components only render what this
 * returns.
 */
import {
  MAX_HIGHLIGHTS,
  MIN_HIGHLIGHTS,
  type EarlierVersion,
  type HighlightChange,
  type HighlightRequirement,
  type LetterPlan,
  type LetterPlanState,
  type PendingHighlightOutcome,
} from "@/lib/letter-plan/letter-plan";
import { anglesAreCurrent } from "@/lib/letter-plan/angles-current";

/** The guided steps, in order. The Draft is optional. */
export const STEPS = ["highlights", "why_this_company", "angle", "draft"] as const;
export type Step = (typeof STEPS)[number];

/** What the user has chosen so far: Why this company and the Angle as typed, saved or not. */
export interface PlanChoices {
  highlightCount: number;
  whyThisCompany: string;
  angle: string;
}

interface StepSpec {
  title: string;
  /** What the step asks; `them` is the company's name, or "this company". */
  prompt: (them: string) => string;
  /** Whether the step's part of the plan is chosen. The Draft is never a part to choose. */
  isChosen: (choices: PlanChoices) => boolean;
}

const STEP_SPECS: Record<Step, StepSpec> = {
  highlights: {
    title: "Highlights",
    prompt: (them) =>
      `Which experience should ${them} hear about? Pick two or three. They're ranked by how well they cover what the Job must have.`,
    isChosen: (choices) => choices.highlightCount >= MIN_HIGHLIGHTS,
  },
  why_this_company: {
    title: "Why this company",
    prompt: (them) => `Why this role at ${them}? Pick a reason, edit one or write your own.`,
    isChosen: (choices) => choices.whyThisCompany.trim() !== "",
  },
  angle: {
    title: "Angle",
    prompt: () => "What does it all add up to? One sentence that ties the letter together.",
    isChosen: (choices) => choices.angle.trim() !== "",
  },
  draft: {
    title: "Draft",
    prompt: () => "Here's your plan. Write a Draft from it, or write the letter yourself.",
    isChosen: () => false,
  },
};

export const stepTitle = (step: Step): string => STEP_SPECS[step].title;

/** What the step asks the user, naming the company when it's known. */
export const stepPrompt = (step: Step, company: string | null): string => STEP_SPECS[step].prompt(company ?? "this company");

/** Whether the step's part of the plan is chosen. The Draft is never a part to choose. */
export const isChosen = (step: Step, choices: PlanChoices): boolean => STEP_SPECS[step].isChosen(choices);

/** The step a plan opens on: the first part not chosen yet, or the Draft once all three are. */
export function openingStep(choices: PlanChoices): Step {
  return STEPS.find((step) => step !== "draft" && !isChosen(step, choices)) ?? "draft";
}

/** Whether Next goes on from the step: its part is chosen, and it isn't the last step. */
export function canGoNext(step: Step, choices: PlanChoices): boolean {
  return step !== "draft" && isChosen(step, choices);
}

/** Whether the step's header opens it from `current`: any step back, or ahead as far as the parts chosen allow. */
export function canOpenStep(step: Step, current: Step, choices: PlanChoices): boolean {
  const index = STEPS.indexOf(step);
  if (index <= STEPS.indexOf(current)) return true;
  return STEPS.slice(0, index).every((before) => isChosen(before, choices));
}

/** One Career Story item on the Highlights step: a candidate, a chosen Highlight, or both. */
export interface HighlightRow {
  /** `section:key`, unique among the rows. */
  id: string;
  section: LetterPlan["highlights"][number]["item"]["section"];
  key: string;
  label: string;
  /** The Requirement it proves: the one it was chosen for once it's a Highlight. */
  requirement: HighlightRequirement;
  /** Why it proves the Requirement, or null for a Highlight that isn't a candidate. */
  reason: string | null;
  /** The Highlight's ID once it's chosen, else null. */
  highlightId: string | null;
  /** How the Highlight differs from what it was chosen from (see `EarlierVersion`). */
  changes: HighlightChange[];
  /** Whether it can be chosen or unchosen now: an item not chosen can't be once the plan has three. */
  canChoose: boolean;
}

/**
 * The Highlights step's rows: chosen Highlights that aren't candidates first
 * (e.g. after the candidates were written again), then the candidates in
 * their ranked order.
 */
export function highlightRows(plan: LetterPlan, earlierVersion: EarlierVersion | null): HighlightRow[] {
  const full = plan.highlights.length >= MAX_HIGHLIGHTS;
  const candidates = plan.options.candidates ?? [];
  const rowId = (item: { section: string; key: string }) => `${item.section}:${item.key}`;
  const chosen = new Map(plan.highlights.map((h) => [rowId(h.item), h]));
  const candidateIds = new Set(candidates.map((c) => rowId(c.item)));

  const chosenRows: HighlightRow[] = plan.highlights
    .filter((h) => !candidateIds.has(rowId(h.item)))
    .map((h) => ({
      id: rowId(h.item),
      section: h.item.section,
      key: h.item.key,
      label: h.item.label,
      requirement: h.requirement,
      reason: null,
      highlightId: h.id,
      changes: earlierVersion?.highlights[h.id] ?? [],
      canChoose: true,
    }));
  const candidateRows: HighlightRow[] = candidates.map((c) => {
    const highlight = chosen.get(rowId(c.item));
    return {
      id: rowId(c.item),
      section: c.item.section,
      key: c.item.key,
      label: highlight?.item.label ?? c.item.label,
      requirement: highlight?.requirement ?? c.requirement,
      reason: c.reason,
      highlightId: highlight?.id ?? null,
      changes: (highlight && earlierVersion?.highlights[highlight.id]) || [],
      canChoose: !!highlight || !full,
    };
  });
  return [...chosenRows, ...candidateRows];
}

/** The Job's Match Report as the tab last loaded it: when it was made, and from which Resume. */
export interface TabMatchReport {
  generatedAt: string;
  resumeId: string;
}

/**
 * Whether the tab should write the Highlight candidates: `first` when there
 * are none yet, `again` once (keeping the chosen Highlights) after the Match
 * Report is rerun for the plan's Resume, else null. Never after a Resume
 * switch, or switching back: each write is a Claude call, and the candidates
 * would come from another Resume's Match Report than the plan's. Nothing
 * while the Job has no Match Report. `matchReport` is the Job's, as last loaded.
 */
export function candidatesToWrite({
  plan,
  earlierVersion,
  startBlocker,
  matchReport,
}: Pick<LetterPlanState, "plan" | "earlierVersion" | "startBlocker"> & { matchReport: TabMatchReport | null }):
  | "first"
  | "again"
  | null {
  if (startBlocker || !matchReport) return null;
  if (!plan?.options.candidates) return "first";
  if (!earlierVersion?.matchReportRerun) return null;
  // The plan's state can be from before a Resume switch the Match Report has already caught up with.
  if (plan.matchReportResumeId !== null && plan.matchReportResumeId !== matchReport.resumeId) return null;
  const writtenFrom = plan.options.candidatesFrom ?? plan.matchReportGeneratedAt;
  return writtenFrom === matchReport.generatedAt ? null : "again";
}

/** A write the tab asks for on its own, without the user asking. */
export interface AutoWrite {
  request: "candidates" | "why-this-company" | "angles";
  again: boolean;
  /** It's tried once per attempt, so a failure isn't retried in a loop. */
  attempt: string;
}

/**
 * What the tab writes on its own now: the Highlight candidates when the plan
 * has none, and once more after the Match Report is rerun (see
 * `candidatesToWrite`); reasons for Why this company the first time its step
 * opens; and Angles when their step opens with enough Highlights and none
 * written from them (once per set of Highlights).
 */
export function autoWrites({
  step,
  plan,
  earlierVersion,
  startBlocker,
  matchReport,
}: Pick<LetterPlanState, "plan" | "earlierVersion" | "startBlocker"> & { step: Step; matchReport: TabMatchReport | null }): AutoWrite[] {
  const writes: AutoWrite[] = [];
  const candidates = candidatesToWrite({ plan, earlierVersion, startBlocker, matchReport });
  if (candidates && matchReport) {
    writes.push({ request: "candidates", again: candidates === "again", attempt: `candidates|${candidates}|${matchReport.generatedAt}` });
  }
  if (step === "why_this_company" && !plan?.options.whyThisCompany) {
    writes.push({ request: "why-this-company", again: false, attempt: "why-this-company" });
  }
  if (step === "angle" && plan && plan.highlights.length >= MIN_HIGHLIGHTS && !anglesAreCurrent(plan)) {
    writes.push({ request: "angles", again: false, attempt: `angles|${plan.highlights.map((h) => h.id).join(",")}` });
  }
  return writes;
}

/** The writes to start: none of their kind running, and not tried before. */
export function writesToStart(writes: AutoWrite[], running: ReadonlySet<AutoWrite["request"]>, tried: ReadonlySet<string>): AutoWrite[] {
  return writes.filter((w) => !running.has(w.request) && !tried.has(w.attempt));
}

const COUNTS = ["", "one", "two", "three"];

/** What the Earlier version notice above the steps says. */
export function earlierVersionNotice(earlierVersion: EarlierVersion): string {
  const changed = Object.keys(earlierVersion.highlights).length;
  const highlights = `${COUNTS[changed] ?? changed} of your Highlights`;
  const andHighlights = changed > 0 ? `, and ${highlights} changed` : "";
  const why = earlierVersion.resumeSwitched
    ? `This plan was made from another Resume's Match Report: this Job has switched Resume since${andHighlights}.`
    : earlierVersion.matchReportRerun
      ? `The Match Report was run again since you made this plan${andHighlights}.`
      : `${highlights[0].toUpperCase()}${highlights.slice(1)} changed since you chose ${changed === 1 ? "it" : "them"}.`;
  return `${why} Your choices are kept; change what you need.`;
}

/**
 * Whether "Update the plan" would change anything: the plan takes the rerun
 * Match Report, copies in changed items, and writes the candidates again to
 * replace a Highlight whose item is gone. A Requirement the Match Report no
 * longer lists is left for the user to replace.
 */
export function canUpdatePlan(earlierVersion: EarlierVersion): boolean {
  return (
    earlierVersion.matchReportRerun ||
    earlierVersion.resumeSwitched ||
    Object.values(earlierVersion.highlights).some((changes) => changes.includes("item_changed") || changes.includes("item_gone"))
  );
}

const CHANGE_NOTES: Record<HighlightChange, string> = {
  item_changed: "This item has changed in your Career Story since you chose it.",
  item_gone: "This item is no longer in your Career Story.",
  requirement_gone: "The Match Report no longer lists this Requirement.",
};

/** What a Highlight's marks say about how it changed. */
export function changeNotes(changes: HighlightChange[]): string[] {
  return changes.map((change) => CHANGE_NOTES[change]);
}

/** The Requirements "Add something new" offers to show: must-haves first, in the Match Report's order within each. */
export function requirementOptions<R extends HighlightRequirement>(requirements: R[]): R[] {
  return [...requirements].sort((a, b) => Number(b.importance === "must_have") - Number(a.importance === "must_have"));
}

/**
 * The Requirement "Add something new" starts on (its text): the first
 * must-have no chosen or waiting pending Highlight covers, else the first
 * Requirement none covers, else the first. Null if there are none.
 */
export function defaultRequirement(
  requirements: HighlightRequirement[],
  plan: Pick<LetterPlan, "highlights" | "pendingHighlights"> | null,
): string | null {
  const waiting = (plan?.pendingHighlights ?? []).filter((p) => !p.outcome);
  const covered = new Set([...(plan?.highlights ?? []), ...waiting].map((h) => h.requirement.text));
  const options = requirementOptions(requirements);
  return (options.find((r) => !covered.has(r.text)) ?? options[0])?.text ?? null;
}

const PENDING_OUTCOME_NOTES: Record<PendingHighlightOutcome, string> = {
  nothing_to_feature: "Your Example Work is in your Career Story, but nothing in it could be featured as a Highlight.",
  already_highlight: "Your Example Work is in your Career Story, and what it shows is already one of your Highlights.",
};

/** What an Example Work added from the plan says once the Rebuild read it but it didn't become a Highlight. */
export function pendingOutcomeNote(outcome: PendingHighlightOutcome): string {
  return PENDING_OUTCOME_NOTES[outcome];
}
