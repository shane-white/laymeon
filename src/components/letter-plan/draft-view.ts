/**
 * The Draft step's model: the Tone and Length to show, whether a Draft can be
 * written, when the plan changed since, and when rewriting it needs the user to
 * confirm. Pure, so the Draft step only renders what this returns.
 */
import { planChangedSinceDraft, type DraftSettings } from "@/lib/letter-plan/draft-key";
import { MAX_HIGHLIGHTS, MIN_HIGHLIGHTS, type Draft, type DraftLength, type DraftTone, type LetterPlan } from "@/lib/letter-plan/letter-plan";

/** The Tones a Draft is written in, in the order offered. */
export const TONES: { value: DraftTone; label: string }[] = [
  { value: "warm", label: "Warm" },
  { value: "direct", label: "Direct" },
  { value: "formal", label: "Formal" },
];

/** The Lengths a Draft is written to, with about how many words each is. */
export const LENGTHS: { value: DraftLength; label: string; words: number }[] = [
  { value: "short", label: "Short", words: 200 },
  { value: "standard", label: "Standard", words: 350 },
];

const DEFAULT_SETTINGS: DraftSettings = { tone: "warm", length: "standard" };

/**
 * The Tone and Length the Draft step starts on: those of a Draft being
 * written now (`pending`), else the Draft's own, else Warm and Standard.
 */
export function draftSettingsFor(plan: Pick<LetterPlan, "draft"> | null, pending: DraftSettings | null): DraftSettings {
  const from = pending ?? plan?.draft ?? DEFAULT_SETTINGS;
  return { tone: from.tone, length: from.length };
}

export interface DraftState {
  /** The plan's three parts are chosen: two or three Highlights, Why this company and an Angle. */
  canWrite: boolean;
  /** The plan, or the Tone or Length chosen, changed since the Draft was written. False without a Draft. */
  planChanged: boolean;
}

/** What the Draft step offers for the saved plan, with the Tone and Length the user has chosen. */
export function draftState(plan: LetterPlan | null, settings: DraftSettings): DraftState {
  if (!plan) return { canWrite: false, planChanged: false };
  const count = plan.highlights.length;
  const canWrite = count >= MIN_HIGHLIGHTS && count <= MAX_HIGHLIGHTS && !!plan.whyThisCompany?.trim() && !!plan.angle?.trim();
  return { canWrite, planChanged: planChangedSinceDraft(plan, settings) };
}

/**
 * Whether rewriting the Draft would replace the user's edits, saved
 * (`edited`) or still being typed (`text` differs from the Draft's), so
 * Rewrite asks first.
 */
export function rewriteReplacesEdits(draft: Pick<Draft, "text" | "edited">, text: string): boolean {
  return draft.edited || text !== draft.text;
}

/** The Draft's word count, shown under it. */
export function wordCount(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}
