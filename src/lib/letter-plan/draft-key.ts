/**
 * Telling whether a Draft was written from the Letter Plan as it is now. Pure,
 * with no server imports, so the Draft step can use it in the browser too.
 */
import type { DraftLength, DraftTone, LetterPlan } from "./letter-plan";

/** The Draft's two settings. */
export interface DraftSettings {
  tone: DraftTone;
  length: DraftLength;
}

type KeyedPlan = Pick<LetterPlan, "highlights" | "whyThisCompany" | "angle">;

/**
 * A key of what a Draft is written from: the Highlights (their Career Story
 * items as they were, and their Requirements, in order), Why this company,
 * the Angle, and the Tone and Length. Stored with the Draft as `planKey`.
 */
export function draftPlanKey(plan: KeyedPlan, settings: DraftSettings): string {
  return JSON.stringify([
    plan.highlights.map((h) => [h.item.section, h.item.key, h.item.hash, h.requirement.text]),
    plan.whyThisCompany,
    plan.angle,
    settings.tone,
    settings.length,
  ]);
}

/**
 * Whether the plan has changed since its Draft was written, so the Draft
 * should be rewritten. Pass the Tone and Length the user has chosen to also
 * count a change to those; by default, the Draft's own are used. False
 * without a Draft.
 */
export function planChangedSinceDraft(plan: KeyedPlan & Pick<LetterPlan, "draft">, settings?: DraftSettings): boolean {
  if (!plan.draft) return false;
  return draftPlanKey(plan, settings ?? plan.draft) !== plan.draft.planKey;
}
