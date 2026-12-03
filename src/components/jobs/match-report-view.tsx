"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowRight, BookUser, Check, Info, X } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { RatingDot } from "@/components/rating-dot";
import { MATCH_RATING, StatusBadge, type RatingStyle } from "@/components/status-badge";
import { HIGHLIGHT, TONE, TONE_TEXT, WARNING_PANEL } from "@/components/status-colors";
import { cn } from "@/lib/utils";
import { countMissingConsidered, overallLabelOf } from "@/lib/match-report/label";
import type { CareerStoryRef, MatchReport, OverallLabel, Requirement, SearchWord } from "@/lib/match-report/schema";

const OVERALL: Record<OverallLabel, RatingStyle> = {
  perfect: { label: "Perfect match", className: TONE.goodStrong, fill: "perfect" },
  strong: { label: "Strong match", className: TONE.good, fill: "full" },
  partial: { label: "Partial match", className: TONE.partial, fill: "half" },
  weak: { label: "Weak match", className: TONE.absent, fill: "empty" },
};

const SEARCH_WORD: Record<SearchWord["status"], RatingStyle> = {
  found: { label: "Found", className: TONE.good, fill: "full" },
  similar: { label: "Similar wording", className: TONE.partial, fill: "half" },
  not_found: { label: "Not found", className: TONE.absent, fill: "empty" },
};

const SIMILARITY: Record<NonNullable<SearchWord["similarity"]>, string> = {
  same_meaning: "Same thing, different wording",
  related: "Related, but not the same",
};

function Section({
  title,
  why,
  children,
}: {
  title: string;
  why: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3">
      <div>
        <h2 className="text-base font-semibold">{title}</h2>
        <p className="text-xs text-muted-foreground">{why}</p>
      </div>
      {children}
    </section>
  );
}

/** What a Match Report was made from: when, and which Resume. */
export interface MadeFrom {
  /** When the report was made (ISO). */
  generatedAt: string;
  /** The Resume's name then. */
  resumeName: string;
}

function madeOn(iso: string): string | null {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

/** "Made Dec 3, 2026 from PM Resume", or as much of it as is known. */
function MadeFromLine({ madeFrom }: { madeFrom: MadeFrom }) {
  const date = madeOn(madeFrom.generatedAt);
  return (
    <p className="text-xs text-muted-foreground">
      Made{" "}
      {date && (
        <>
          <time dateTime={madeFrom.generatedAt}>{date}</time>{" "}
        </>
      )}
      from <span className="font-medium text-foreground">{madeFrom.resumeName}</span>
    </p>
  );
}

function YourMatch({ report, madeFrom }: { report: MatchReport; madeFrom?: MadeFrom }) {
  const { overall } = report;
  const label = overallLabelOf(report);
  const style = OVERALL[label];
  const missing = label === "strong" ? countMissingConsidered(report.requirements) : 0;
  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-col gap-2">
        <h2 className="sr-only">Your match</h2>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span
            className={cn(
              "inline-flex w-fit items-center gap-2 rounded-full px-3 py-1 text-base font-semibold",
              style.className,
            )}
          >
            <RatingDot fill={style.fill} />
            {style.label}
          </span>
          {missing > 0 && (
            <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium text-foreground", HIGHLIGHT)}>
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden />
              {missing} {missing === 1 ? "requirement" : "requirements"} may be missing
            </span>
          )}
        </div>
        {madeFrom && <MadeFromLine madeFrom={madeFrom} />}
        <p className="text-sm">{overall.reason}</p>
        <p className="text-xs text-muted-foreground">
          Based on how well your resume covers the posting&apos;s must-have requirements, the
          first thing a recruiter checks.
        </p>
      </div>
      {/* A Perfect match has nothing to fix: its next step heads the Match Stop instead. */}
      {label !== "perfect" && overall.topFixes.length > 0 && (
        <div>
          <h3 className="text-sm font-medium">Top things to fix</h3>
          <ol className="mt-1 list-decimal space-y-1 pl-5 text-sm">
            {overall.topFixes.map((fix, i) => (
              <li key={i}>{fix}</li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}

/** "In your Career Story: SQL · 4.5 yrs, …" under a requirement or screener the resume doesn't show. */
function InCareerStory({ refs }: { refs: CareerStoryRef[] | undefined }) {
  // Reports saved before the Career Story existed don't have refs.
  if (!refs?.length) return null;
  return (
    <p className="flex items-start gap-1 text-xs text-muted-foreground">
      <BookUser className="mt-px h-3 w-3 shrink-0" aria-hidden />
      <span>
        <span className="font-medium text-foreground">In your Career Story:</span>{" "}
        {refs.map((r) => r.label).join("; ")}
      </span>
    </p>
  );
}

/** Requirements this resume doesn't show, but the user's Career Story does. */
function CareerStoryGaps({ report }: { report: MatchReport }) {
  const gaps = [
    // Reports saved before the Career Story existed don't have refs.
    ...report.screeners.filter((s) => s.careerStory?.length).map((s) => ({ text: s.item, refs: s.careerStory })),
    ...report.requirements
      .filter((r) => r.careerStory?.length)
      .map((r) => ({ text: r.text, refs: r.careerStory })),
  ];
  if (gaps.length === 0) return null;

  return (
    <Section
      title="In your Career Story, not on this resume"
      why="You've shown these in your other documents or your Career Story, but recruiters only see this resume. If they're true, add them."
    >
      <ul className="divide-y rounded-lg border">
        {gaps.map((g, i) => (
          <li key={i} className="flex flex-col gap-1 p-3">
            <span className="text-sm font-medium">{g.text}</span>
            <ul className="flex flex-col gap-0.5 text-xs text-muted-foreground">
              {g.refs.map((r) => (
                <li key={`${r.section}:${r.key}`}>
                  {r.label}
                  {r.byUser && " (added by you)"}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
      <Link href="/profile" className="w-fit text-xs font-medium text-muted-foreground hover:text-foreground hover:underline">
        Open your Career Story
      </Link>
    </Section>
  );
}

function MissingNote() {
  return (
    <p className="flex items-start gap-1.5 rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
      <Info className="mt-px h-3.5 w-3.5 shrink-0" />
      <span>
        <strong className="font-medium text-foreground">Missing</strong>{" "}
        means it isn&apos;t on your resume, not that you don&apos;t have it. If you have the
        skill, add it.
      </span>
    </p>
  );
}

function ScreenOutWarning({ screeners }: { screeners: MatchReport["screeners"] }) {
  if (screeners.length === 0) return null;
  const anyNotShown = screeners.some((s) => !s.shown);

  return (
    <Alert
      className={cn(
        anyNotShown &&
          cn(WARNING_PANEL, "text-foreground [&>svg]:text-rust-ink dark:[&>svg]:text-amber"),
      )}
    >
      {anyNotShown ? <AlertTriangle /> : <Check className={TONE_TEXT.good} />}
      <AlertTitle>{anyNotShown ? "Could screen you out" : "Screening questions: all shown"}</AlertTitle>
      <AlertDescription>
        <p>
          Employers often check these with yes/no questions when you apply. If your resume
          doesn&apos;t show them, you may be filtered out before anyone reads it.
        </p>
        <ul className="mt-2 flex w-full flex-col gap-1.5">
          {screeners.map((s, i) => (
            <li key={i} className="flex items-start justify-between gap-3">
              <span className="text-foreground">{s.item}</span>
              <span
                className={cn(
                  "inline-flex shrink-0 items-center gap-1 text-xs font-medium",
                  s.shown
                    ? TONE_TEXT.good
                    : TONE_TEXT.problem,
                )}
              >
                {s.shown ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
                {s.shown ? "Shown" : "Not shown"}
              </span>
            </li>
          ))}
        </ul>
      </AlertDescription>
    </Alert>
  );
}

function RequirementsChecklist({ requirements }: { requirements: Requirement[] }) {
  return (
    <Section
      title="Requirements checklist"
      why="Recruiters and screening software compare your resume to each requirement in the posting. Must-haves count the most."
    >
      <MissingNote />
      <ul className="divide-y rounded-lg border">
        {requirements.map((r, i) => (
          <li key={i} className="flex flex-col gap-1.5 p-3">
            <div className="flex flex-col gap-1.5 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
              <span className="text-sm font-medium">{r.text}</span>
              <div className="flex shrink-0 gap-1.5">
                <StatusBadge
                  label={r.importance === "must_have" ? "Must-have" : "Nice-to-have"}
                  className={
                    r.importance === "must_have"
                      ? "bg-foreground/10 text-foreground"
                      : "bg-muted text-muted-foreground"
                  }
                />
                <StatusBadge {...MATCH_RATING[r.match]} />
              </div>
            </div>
            {r.evidence ? (
              <blockquote className="border-l-2 pl-2 text-xs italic text-muted-foreground">
                &ldquo;{r.evidence}&rdquo;
              </blockquote>
            ) : (
              <p className="text-xs text-muted-foreground">Not on your resume</p>
            )}
            {r.match !== "strong" && <InCareerStory refs={r.careerStory} />}
            {r.action && r.match !== "strong" && (
              <p className="flex items-start gap-1 text-xs">
                <ArrowRight className="mt-px h-3 w-3 shrink-0" />
                {r.action}
              </p>
            )}
          </li>
        ))}
      </ul>
    </Section>
  );
}

function SearchWords({ words }: { words: SearchWord[] }) {
  return (
    <Section
      title="Search words"
      why="Recruiters search their applicant system for specific words. Using the posting's exact wording makes your resume easier to find."
    >
      <ul className="divide-y rounded-lg border">
        {words.map((w, i) => (
          <li key={i} className="flex flex-col gap-2 p-3">
            <div className="flex items-start justify-between gap-3">
              <span className="text-sm font-medium">{w.term}</span>
              <StatusBadge {...SEARCH_WORD[w.status]} />
            </div>
            {w.status === "similar" && w.resumeWording && (
              <div className="flex flex-col gap-1.5">
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-md bg-muted px-2 py-1.5">
                    <div className="text-muted-foreground">Job posting</div>
                    <div className="font-medium break-words">{w.term}</div>
                  </div>
                  <div className="rounded-md bg-muted px-2 py-1.5">
                    <div className="text-muted-foreground">Your resume</div>
                    <div className="font-medium break-words">{w.resumeWording}</div>
                  </div>
                </div>
                {w.similarity && (
                  <p className="text-xs text-muted-foreground">{SIMILARITY[w.similarity]}</p>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
    </Section>
  );
}

export function MatchReportView({ report, madeFrom }: { report: MatchReport; madeFrom?: MadeFrom }) {
  return (
    <div className="flex flex-col gap-6">
      <YourMatch report={report} madeFrom={madeFrom} />

      <ScreenOutWarning screeners={report.screeners} />

      <RequirementsChecklist requirements={report.requirements} />

      <CareerStoryGaps report={report} />

      <SearchWords words={report.searchWords} />

      <Section
        title="First impression"
        why="Recruiters often skim a resume for about 10 seconds before deciding whether to read on."
      >
        <p className="text-sm">{report.firstImpression}</p>
      </Section>

      {report.nextSteps.length > 0 && (
        <Section
          title="What to do next"
          why="The changes most likely to improve your match, in order. Only add things that are true."
        >
          <ol className="list-decimal space-y-2 pl-5 text-sm">
            {report.nextSteps.map((step, i) => (
              <li key={i}>
                {step.text}
                <div className="text-xs text-muted-foreground">{step.relatesTo}</div>
              </li>
            ))}
          </ol>
        </Section>
      )}
    </div>
  );
}
