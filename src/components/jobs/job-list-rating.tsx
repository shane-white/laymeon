"use client";

import { RatingDot } from "@/components/rating-dot";
import { overallRating } from "@/components/match-rating";
import { TONE_TEXT } from "@/components/status-colors";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import type { OverallLabel } from "@/lib/match-report/schema";
import { cn } from "@/lib/utils";

/**
 * A Job's match rating on its card in the Jobs list: the rating dot and its
 * short word. When the card (a `@container/card`) is too narrow for the word,
 * only the dot shows; the full label stays in the tooltip and is always read
 * out. This is the one place a rating dot may stand without its word.
 */
export function JobListRating({ label }: { label: OverallLabel }) {
  const r = overallRating(label);
  return (
    <TooltipProvider delayDuration={400}>
      <Tooltip>
        <TooltipTrigger asChild>
          <span className={cn("inline-flex shrink-0 items-center gap-1 px-1 text-xs", TONE_TEXT[r.tone])}>
            <RatingDot fill={r.fill} className="size-2.5 border-2" />
            <span aria-hidden className="hidden @[13.5rem]/card:inline">
              {r.text}
            </span>
            <span className="sr-only">{r.fullLabel}</span>
          </span>
        </TooltipTrigger>
        <TooltipContent side="bottom" sideOffset={6}>
          {r.fullLabel}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
