"use client";

import { ArrowRight, Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { NextStep } from "@/lib/job-tabs";
import { cn, plural } from "@/lib/utils";

/** What a next step's button says, and the line beside it, if any. */
function nextStepText(step: NextStep): { label: string; caption?: string } {
  switch (step.kind) {
    case "start_tailoring":
      return {
        label: "Start tailoring",
        caption: step.toStrengthen > 0 ? `${plural(step.toStrengthen, "Requirement")} to strengthen` : undefined,
      };
    case "preparing_suggestions":
      return { label: "Preparing Suggestions…" };
    case "work_through_suggestions":
      return { label: `Work through ${plural(step.count, "Suggestion")}` };
    case "mark_as_applied":
      return { label: "Mark as applied" };
    case "prepare_for_interview":
      return { label: "Prepare for the interview" };
  }
}

interface NextStepButtonProps {
  step: NextStep;
  onTake: (step: NextStep) => void;
  /**
   * `paper`: an ink button on parchment, in both themes (the arrival panel).
   * `theme`: the quiet solid of the page's theme.
   */
  surface: "paper" | "theme";
  size?: "sm" | "default";
}

/**
 * The next step a Perfect or Strong match offers, as one button. It stays the
 * same element when the step changes, so Mark as applied turns into Prepare
 * for the interview in place, keeping focus.
 */
export function NextStepButton({ step, onTake, surface, size = "default" }: NextStepButtonProps) {
  const { label, caption } = nextStepText(step);
  const busy = step.kind === "preparing_suggestions";
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
      <Button
        size={size}
        disabled={busy}
        onClick={() => onTake(step)}
        className={cn(
          "group/next",
          surface === "paper" &&
            "h-10 bg-ink px-5 text-paper hover:bg-ink/85 dark:bg-ink dark:text-paper dark:hover:bg-ink/85",
        )}
      >
        {label}
        {busy ? (
          <Loader2 aria-hidden className="animate-spin motion-reduce:animate-none" />
        ) : (
          <ArrowRight
            aria-hidden
            className="transition-transform duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover/next:translate-x-[3px]"
          />
        )}
      </Button>
      {caption && (
        <span className={cn("text-sm", surface === "paper" ? "text-ink-2" : "text-muted-foreground")}>{caption}</span>
      )}
    </div>
  );
}

const HEADLINE = { perfect: "Perfect match", strong: "Strong match" } as const;

interface MatchArrivalProps {
  label: keyof typeof HEADLINE;
  /** One sentence from the report: the first of its overall reason. */
  sentence: string;
  /** Null for a Perfect match on a closed Job: nothing more to do. */
  nextStep: NextStep | null;
  onTake: (step: NextStep) => void;
}

/**
 * The arrival panel that heads the Match Stop the first time a new Perfect or
 * Strong report is opened: a sign headline, a sage check, one sentence from
 * the report and the next step. Parchment on the page; on navy it gets the
 * Panel drop (Paper on Night Rule), on parchment a Parchment Rule border.
 */
export function MatchArrival({ label, sentence, nextStep, onTake }: MatchArrivalProps) {
  return (
    <section
      aria-labelledby="match-arrival-title"
      className="animate-arrival-rise rounded-2xl border border-paper-line bg-paper p-5 text-ink sm:p-7 dark:border-transparent dark:shadow-[0_28px_56px_-28px_rgb(0_0_0/0.65)]"
    >
      <div className="flex items-start gap-4 sm:gap-5">
        <span aria-hidden className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-full bg-sage text-ink sm:size-12">
          <svg viewBox="0 0 24 24" className="size-5 sm:size-6" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 12.5l4.5 4.5L19 7.5" pathLength={1} className="animate-arrival-check" />
          </svg>
        </span>
        <div className="flex min-w-0 flex-col gap-3">
          <h2 id="match-arrival-title" className="font-display text-[clamp(1.375rem,1rem+1.2vw,1.875rem)] leading-[1.15] text-balance">
            {HEADLINE[label]}
          </h2>
          <p className="max-w-[60ch] text-base leading-relaxed text-pretty">{sentence}</p>
          {nextStep && (
            <div className="mt-1">
              <NextStepButton step={nextStep} onTake={onTake} surface="paper" />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

/**
 * The calm header the arrival settles into after its first view: a Ready sign
 * and the same next step.
 */
export function MatchReady({ nextStep, onTake }: { nextStep: NextStep | null; onTake: (step: NextStep) => void }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-xl border px-4 py-2.5">
      <p className="flex items-center gap-2">
        <span aria-hidden className="flex size-5 items-center justify-center rounded-full bg-sage text-ink">
          <Check className="size-3" strokeWidth={3} />
        </span>
        <span className="font-display text-sm tracking-[0.06em]">Ready</span>
      </p>
      {nextStep && <NextStepButton step={nextStep} onTake={onTake} surface="theme" size="sm" />}
    </div>
  );
}
