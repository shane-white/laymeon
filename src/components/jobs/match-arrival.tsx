"use client";

import { CheckCircle } from "@/components/check-circle";

const HEADLINE = { perfect: "Perfect match", strong: "Strong match" } as const;

interface MatchArrivalProps {
  label: keyof typeof HEADLINE;
  /** One sentence from the report: the first of its overall reason. */
  sentence: string;
}

/**
 * The arrival panel that heads the Match Stop the first time a new Perfect or
 * Strong report is opened: a sign headline, a sage check and one sentence from
 * the report. The Next step is in the Job header, which settles in alongside
 * it. Parchment on the page; on navy it gets the Panel drop (Paper on Night
 * Rule), on parchment a Parchment Rule border.
 */
export function MatchArrival({ label, sentence }: MatchArrivalProps) {
  return (
    <section
      aria-labelledby="match-arrival-title"
      className="animate-arrival-rise rounded-2xl border border-paper-line bg-paper p-5 text-ink sm:p-7 dark:border-transparent dark:shadow-[0_28px_56px_-28px_rgb(0_0_0/0.65)]"
    >
      <div className="flex items-start gap-4 sm:gap-5">
        <CheckCircle size="lg" draw className="mt-0.5" />
        <div className="flex min-w-0 flex-col gap-3">
          <h2 id="match-arrival-title" className="font-display text-[clamp(1.375rem,1rem+1.2vw,1.875rem)] leading-[1.15] text-balance">
            {HEADLINE[label]}
          </h2>
          <p className="max-w-[60ch] text-base leading-relaxed text-pretty">{sentence}</p>
        </div>
      </div>
    </section>
  );
}
