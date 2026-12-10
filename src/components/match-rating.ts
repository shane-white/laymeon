import type { RatingFill } from "@/components/rating-dot";
import type { Tone } from "@/components/status-colors";
import type { OverallLabel } from "@/lib/match-report/schema";

/**
 * How a Match Report's overall rating reads where space is short (the route
 * strip, the Jobs list): its short word, the full label for tooltips and
 * screen readers, the tone of its color and how full its rating dot is.
 */
export interface OverallRating {
  text: string;
  fullLabel: string;
  tone: Tone;
  fill: RatingFill;
}

const RATING: Record<OverallLabel, Omit<OverallRating, "fullLabel">> = {
  perfect: { text: "Perfect", tone: "good", fill: "perfect" },
  strong: { text: "Strong", tone: "good", fill: "full" },
  partial: { text: "Partial", tone: "partial", fill: "half" },
  weak: { text: "Weak", tone: "absent", fill: "empty" },
};

export function overallRating(label: OverallLabel): OverallRating {
  const r = RATING[label];
  return { ...r, fullLabel: `${r.text} match` };
}
