"use client";

import { ArrowRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EXTRA_TAB_INFO } from "@/components/jobs/route-strip";
import { nextStepCopy, type ExtraTabKey, type NextStep } from "@/lib/job-tabs";
import { cn } from "@/lib/utils";

interface WhatsNextProps {
  step: NextStep;
  /** The tabs offered beside the Next step, as ghost buttons. */
  options: ExtraTabKey[];
  onTake: (step: NextStep) => void;
  onOpenTab: (tab: ExtraTabKey) => void;
  /** Classes for the ghost buttons, so the header can drop them when it's too narrow. */
  optionClassName?: string;
  /** Settles in while the Match Report's arrival panel plays. */
  arriving?: boolean;
  className?: string;
}

/**
 * The Job header's Next step: a "What's next?" sign, the line saying why, the
 * one amber button and, beside it, the tabs worth opening now. The main button
 * stays the same element when the step changes, so Mark as applied turns into
 * Prepare for the interview in place, keeping focus. It lays out as text, so
 * it follows the text alignment it inherits: the Job header places it and
 * aligns it (see `job-detail.tsx`).
 */
export function WhatsNext({ step, options, onTake, onOpenTab, optionClassName, arriving = false, className }: WhatsNextProps) {
  const { explanation, action, busy } = nextStepCopy(step);
  return (
    <section aria-labelledby="whats-next-title" className={cn("space-y-1.5", arriving && "animate-arrival-rise", className)}>
      <h2 id="whats-next-title" className="font-display text-xs tracking-[0.06em] text-muted-foreground">
        What&rsquo;s next?
      </h2>
      <p className="text-sm text-pretty" aria-live="polite">
        {explanation}
      </p>
      <div className="mt-2.5 inline-flex items-center gap-2">
        <Button variant="ticket" size="sm" disabled={busy} onClick={() => onTake(step)} className="group/next">
          {action}
          {busy ? (
            <Loader2 aria-hidden className="animate-spin motion-reduce:animate-none" />
          ) : (
            <ArrowRight
              aria-hidden
              className="transition-transform duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover/next:translate-x-[3px]"
            />
          )}
        </Button>
        {options.map((tab) => (
          <Button key={tab} variant="ghost" size="sm" onClick={() => onOpenTab(tab)} className={optionClassName}>
            {EXTRA_TAB_INFO[tab].label}
          </Button>
        ))}
      </div>
    </section>
  );
}
