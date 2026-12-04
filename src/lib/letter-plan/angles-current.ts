import type { Highlight, LetterPlan } from "./letter-plan";

/** Whether the plan's suggested Angles were written from its current Highlights. */
export function anglesAreCurrent(plan: {
  highlights: Pick<Highlight, "id">[];
  options: { angles: Pick<NonNullable<LetterPlan["options"]["angles"]>, "highlightIds"> | null };
}): boolean {
  const angles = plan.options.angles;
  if (!angles) return false;
  const ids = new Set(angles.highlightIds);
  return ids.size === plan.highlights.length && plan.highlights.every((h) => ids.has(h.id));
}
