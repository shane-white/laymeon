import type { LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { RatingDot, type RatingFill } from "@/components/rating-dot";
import { TONE } from "@/components/status-colors";
import { cn } from "@/lib/utils";
import type { Requirement } from "@/lib/match-report/schema";

/** A rating's word, badge colors and how full its rating dot is. */
export type RatingStyle = { label: string; className: string; fill: RatingFill };

/** How a Requirement's match reads everywhere it shows: the Match Report, Suggestions and the landing tour. */
export const MATCH_RATING: Record<Requirement["match"], RatingStyle> = {
  strong: { label: "Strong", className: TONE.good, fill: "full" },
  partial: { label: "Partial", className: TONE.partial, fill: "half" },
  missing: { label: "Missing", className: TONE.absent, fill: "empty" },
};

/**
 * A borderless badge: its word after a symbol in the badge's color. Pass `fill`
 * for a match rating (the rating dot) or `icon` for anything else; a neutral
 * badge with neither, such as Must-have, carries no color to pair.
 */
export function StatusBadge({
  label,
  className,
  fill,
  icon: Icon,
}: {
  label: string;
  className?: string;
  fill?: RatingFill;
  icon?: LucideIcon;
}) {
  return (
    <Badge variant="outline" className={cn("border-none", className)}>
      {fill && <RatingDot fill={fill} />}
      {Icon && <Icon aria-hidden />}
      {label}
    </Badge>
  );
}
