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

/** The guided steps, in order. The Draft is optional. */
export const STEPS = ["highlights", "why_this_company", "angle", "draft"] as const;
export type Step = (typeof STEPS)[number];

export const STEP_TITLES: Record<Step, string> = {
  highlights: "Highlights",
  why_this_company: "Why this company",
  angle: "Angle",
  draft: "Draft",
};

/** What the user has chosen so far: Why this company and the Angle as typed, saved or not. */
export interface PlanChoices {
  highlightCount: number;
  whyThisCompany: string;
  angle: string;
}

/** Whether the step's part of the plan is chosen. The Draft is never a part to choose. */
export function isChosen(step: Step, choices: PlanChoices): boolean {
  switch (step) {
    case "highlights":
      return choices.highlightCount >= MIN_HIGHLIGHTS;
    case "why_this_company":
      return choices.whyThisCompany.trim() !== "";
    case "angle":
      return choices.angle.trim() !== "";
    case "draft":
      return false;
  }
}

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
  const candidates = plan.suggestions.candidates ?? [];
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

/**
 * Whether the tab should write the Highlight candidates: `first` when there
 * are none yet, `again` once (keeping the chosen Highlights) when they were
 * written from a Match Report that has since been rerun, else null.
 * `matchReportGeneratedAt` is the Job's current Match Report's.
 */
export function candidatesToWrite({
  plan,
  earlierVersion,
  startBlocker,
  matchReportGeneratedAt,
}: Pick<LetterPlanState, "plan" | "earlierVersion" | "startBlocker"> & { matchReportGeneratedAt: string }): "first" | "again" | null {
  if (startBlocker) return null;
  if (!plan?.suggestions.candidates) return "first";
  if (!earlierVersion?.matchReportRerun) return null;
  const writtenFrom = plan.suggestions.candidatesFrom ?? plan.matchReportGeneratedAt;
  return writtenFrom === matchReportGeneratedAt ? null : "again";
}

const COUNTS = ["", "one", "two", "three"];

/** What the Earlier version notice above the steps says. */
export function earlierVersionNotice(earlierVersion: EarlierVersion): string {
  const changed = Object.keys(earlierVersion.highlights).length;
  const highlights = `${COUNTS[changed] ?? changed} of your Highlights`;
  const why = earlierVersion.matchReportRerun
    ? `The Match Report was run again since you made this plan${changed > 0 ? `, and ${highlights} changed` : ""}.`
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
