"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useIsMutating } from "@tanstack/react-query";
import { AlertTriangle, Check, ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { WARNING_PANEL } from "@/components/status-colors";
import type { UserJob } from "@/hooks/use-jobs";
import { matchReportEntry } from "@/lib/jobs/analysis-documents";
import { anglesAreCurrent } from "@/lib/letter-plan/angles-current";
import type { LetterPlanResponse } from "@/lib/letter-plan/http";
import {
  MAX_ANGLE_LENGTH,
  MAX_WHY_THIS_COMPANY_LENGTH,
  MIN_HIGHLIGHTS,
  type EarlierVersion,
  type LetterPlan,
  type LetterPlanChange,
} from "@/lib/letter-plan/letter-plan";
import { cn } from "@/lib/utils";
import { AddSomethingNew } from "./add-something-new";
import { ChoiceStep } from "./choice-step";
import { DraftStep } from "./draft-step";
import { HighlightsStep } from "./highlights-step";
import { letterPlanRequestKey, useChangeLetterPlan, useJobLetterPlan, useUpdatePlan, useWriteHighlightCandidates } from "./use-letter-plan";
import { useSuggestAngles, useSuggestWhyThisCompany } from "./use-short-options";
import {
  canGoNext,
  canOpenStep,
  candidatesToWrite,
  canUpdatePlan,
  changeNotes,
  earlierVersionNotice,
  highlightRows,
  isChosen,
  openingStep,
  STEP_TITLES,
  STEPS,
  type HighlightRow,
  type PlanChoices,
  type Step,
} from "./view";

/** What the Cover Letter tab needs of the Job: its Match Report, and when it was made. */
export type CoverLetterJob = Pick<UserJob, "id" | "analysis_documents" | "match_report">;

function Centered({ children }: { children: ReactNode }) {
  return <div className="flex h-full flex-col items-center justify-center gap-4 px-6 text-center">{children}</div>;
}

/** Without a Match Report there's nothing for Highlights to prove: offer to run the Resume Match. */
function NoMatchReport({ hasResume, running, onRun }: { hasResume: boolean; running: boolean; onRun: () => void }) {
  return (
    <Centered>
      <div className="flex max-w-md flex-col gap-1">
        <h2 className="text-base font-semibold">Run the Resume Match first</h2>
        <p className="text-sm text-muted-foreground">
          A Letter Plan is built from Highlights, and each Highlight proves something this Job asks for. The Resume Match
          works out what that is.
        </p>
      </div>
      {hasResume ? (
        <Button variant="ticket" disabled={running} onClick={onRun}>
          {running && <Loader2 className="animate-spin" />}
          {running ? "Running the Resume Match…" : "Run the Resume Match"}
        </Button>
      ) : (
        <Button variant="ticket" asChild>
          <Link href="/documents">Upload a resume</Link>
        </Button>
      )}
    </Centered>
  );
}

/**
 * Text the user types for one part of the plan, saved a moment after they
 * stop typing (or at once, for a picked option), and on leaving the tab.
 */
function useSavedText(saved: string | null, save: (text: string) => void) {
  const [text, setText] = useState(saved ?? "");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const waiting = useRef<string | null>(null);
  const lastSaved = useRef(saved ?? "");

  const flush = useCallback(() => {
    clearTimeout(timer.current);
    const next = waiting.current;
    waiting.current = null;
    if (next === null || next.trim() === lastSaved.current.trim()) return;
    lastSaved.current = next;
    save(next);
  }, [save]);

  const change = useCallback(
    (next: string, now = false) => {
      setText(next);
      waiting.current = next;
      clearTimeout(timer.current);
      if (now) flush();
      else timer.current = setTimeout(flush, 800);
    },
    [flush],
  );

  useEffect(() => flush, [flush]);
  return { text, change, flush };
}

/** The plan's parts as chosen so far, for the Angle and Draft steps. */
function PlanSummary({
  plan,
  earlierVersion,
  choices,
  only,
}: {
  plan: LetterPlan | null;
  earlierVersion: EarlierVersion | null;
  choices: PlanChoices;
  only?: "highlights";
}) {
  const notChosen = <span className="italic text-muted-foreground">Not chosen yet</span>;
  const term = "text-xs font-bold tracking-wide text-muted-foreground uppercase";
  return (
    <dl className="flex flex-col gap-2 rounded-md bg-muted/50 p-3 text-sm">
      <div>
        <dt className={term}>Highlights</dt>
        <dd>
          {plan && plan.highlights.length > 0 ? (
            <ul className="list-disc pl-5">
              {plan.highlights.map((h) => (
                <li key={h.id}>
                  <span className={cn(earlierVersion?.highlights[h.id]?.includes("item_gone") && "line-through")}>{h.item.label}</span>{" "}
                  <span className="text-muted-foreground">for {h.requirement.text}</span>
                  {changeNotes(earlierVersion?.highlights[h.id] ?? []).map((note) => (
                    <span key={note} className="block text-xs font-semibold text-rust-ink dark:text-amber">
                      {note}
                    </span>
                  ))}
                </li>
              ))}
            </ul>
          ) : (
            notChosen
          )}
        </dd>
      </div>
      {!only && (
        <>
          <div>
            <dt className={term}>Why this company</dt>
            <dd>{choices.whyThisCompany.trim() || notChosen}</dd>
          </div>
          <div>
            <dt className={term}>Angle</dt>
            <dd>{choices.angle.trim() || notChosen}</dd>
          </div>
        </>
      )}
    </dl>
  );
}

function StepHeaders({ step, choices, onOpen }: { step: Step; choices: PlanChoices; onOpen: (step: Step) => void }) {
  return (
    <ol className="flex flex-wrap items-center gap-1 text-sm">
      {STEPS.map((s, i) => {
        const current = s === step;
        const done = isChosen(s, choices) && !current;
        return (
          <li key={s} className="flex items-center gap-1">
            <button
              type="button"
              aria-current={current ? "step" : undefined}
              disabled={!canOpenStep(s, step, choices)}
              onClick={() => onOpen(s)}
              className={cn(
                "flex items-center gap-1.5 rounded-full px-2 py-1 disabled:cursor-not-allowed disabled:opacity-50",
                current ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted",
              )}
            >
              <span
                className={cn(
                  "flex h-5 w-5 items-center justify-center rounded-full border text-xs",
                  done && "border-sage bg-sage/20 text-foreground",
                )}
                aria-hidden
              >
                {done ? <Check className="h-3 w-3" /> : i + 1}
              </span>
              {STEP_TITLES[s]}
              {s === "draft" && <span className="text-xs opacity-70">(optional)</span>}
            </button>
            {i < STEPS.length - 1 && <span className="h-px w-4 bg-border" aria-hidden />}
          </li>
        );
      })}
    </ol>
  );
}

function prompt(step: Step, company: string | null): string {
  const them = company ?? "this company";
  switch (step) {
    case "highlights":
      return `Which experience should ${them} hear about? Pick two or three. They're ranked by how well they cover what the Job must have.`;
    case "why_this_company":
      return `Why this role at ${them}? Pick a reason, edit one or write your own.`;
    case "angle":
      return "What does it all add up to? One sentence that ties the letter together.";
    case "draft":
      return "Here's your plan. Write a Draft from it, or write the letter yourself.";
  }
}

/** The Letter Plan as guided steps: Highlights, Why this company, Angle, then the (optional) Draft. */
function GuidedSteps({ job, data }: { job: CoverLetterJob; data: LetterPlanResponse }) {
  const { plan, earlierVersion, startBlocker, company } = data;
  const change = useChangeLetterPlan(job.id);
  const updatePlan = useUpdatePlan(job.id);
  const saveWhy = useCallback((text: string) => void change({ kind: "why_this_company", text }), [change]);
  const saveAngle = useCallback((text: string) => void change({ kind: "angle", text }), [change]);
  const why = useSavedText(plan?.whyThisCompany ?? null, saveWhy);
  const angle = useSavedText(plan?.angle ?? null, saveAngle);
  const choices: PlanChoices = { highlightCount: plan?.highlights.length ?? 0, whyThisCompany: why.text, angle: angle.text };
  const [step, setStep] = useState<Step>(() => openingStep(choices));

  // Highlight candidates: written when the plan has none, and once more after the Match Report is rerun.
  const writeCandidates = useWriteHighlightCandidates(job.id);
  const writingCandidates = useIsMutating({ mutationKey: letterPlanRequestKey(job.id, "candidates") }) > 0;
  const generatedAt = matchReportEntry(job)?.generated_at ?? "";
  const toWrite = candidatesToWrite({ plan, earlierVersion, startBlocker, matchReportGeneratedAt: generatedAt });
  const tried = useRef(new Set<string>());
  useEffect(() => {
    if (!toWrite || writingCandidates) return;
    const attempt = `${toWrite}|${generatedAt}`;
    if (tried.current.has(attempt)) return;
    tried.current.add(attempt);
    writeCandidates.mutate({ again: toWrite === "again" });
  }, [toWrite, generatedAt, writingCandidates, writeCandidates]);

  // Options for the short parts, written the first time their step opens.
  const suggestWhy = useSuggestWhyThisCompany(job.id);
  const suggestAngles = useSuggestAngles(job.id);
  const suggestingWhy = useIsMutating({ mutationKey: letterPlanRequestKey(job.id, "why-this-company") }) > 0;
  const suggestingAngles = useIsMutating({ mutationKey: letterPlanRequestKey(job.id, "angles") }) > 0;
  const highlightIds = plan?.highlights.map((h) => h.id).join(",") ?? "";
  const enoughHighlights = (plan?.highlights.length ?? 0) >= MIN_HIGHLIGHTS;
  const needWhy = step === "why_this_company" && !plan?.options.whyThisCompany;
  const needAngles = step === "angle" && !!plan && enoughHighlights && !anglesAreCurrent(plan);
  useEffect(() => {
    if (needWhy && !suggestingWhy && !tried.current.has("why")) {
      tried.current.add("why");
      suggestWhy.mutate();
    }
  }, [needWhy, suggestingWhy, suggestWhy]);
  useEffect(() => {
    const attempt = `angles|${highlightIds}`;
    if (needAngles && !suggestingAngles && !tried.current.has(attempt)) {
      tried.current.add(attempt);
      suggestAngles.mutate();
    }
  }, [needAngles, suggestingAngles, highlightIds, suggestAngles]);

  // A Highlight's change shows once saved; until then its row waits.
  const [savingHighlights, setSavingHighlights] = useState(0);
  async function toggle(row: HighlightRow) {
    const highlightChange: LetterPlanChange = row.highlightId
      ? { kind: "remove_highlight", highlightId: row.highlightId }
      : { kind: "add_highlight", section: row.section, key: row.key, requirement: row.requirement.text };
    setSavingHighlights((n) => n + 1);
    try {
      await change(highlightChange);
    } finally {
      setSavingHighlights((n) => n - 1);
    }
  }

  function open(next: Step) {
    why.flush();
    angle.flush();
    setStep(next);
  }

  const index = STEPS.indexOf(step);
  const rows = plan ? highlightRows(plan, earlierVersion) : [];

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4 px-4 py-6 sm:px-6">
        {earlierVersion && (
          <Alert className={cn(WARNING_PANEL, "text-foreground [&>svg]:text-rust-ink dark:[&>svg]:text-amber")}>
            <AlertTriangle />
            <AlertTitle>This Letter Plan is an Earlier version</AlertTitle>
            <AlertDescription>
              <p>{earlierVersionNotice(earlierVersion)}</p>
              {canUpdatePlan(earlierVersion) && (
                <Button size="sm" variant="outline" className="mt-2" disabled={updatePlan.isPending} onClick={() => updatePlan.mutate()}>
                  {updatePlan.isPending && <Loader2 className="animate-spin" />}
                  {updatePlan.isPending ? "Updating the plan…" : "Update the plan"}
                </Button>
              )}
            </AlertDescription>
          </Alert>
        )}

        <nav aria-label="Letter Plan steps">
          <StepHeaders step={step} choices={choices} onOpen={open} />
        </nav>

        <div className="flex flex-col gap-1">
          <h2 className="font-display text-base">{STEP_TITLES[step]}</h2>
          <p className="text-sm text-muted-foreground">{prompt(step, company)}</p>
        </div>

        <div className="flex-1">
          {step === "highlights" && (
            <HighlightsStep
              rows={rows}
              writing={writingCandidates}
              written={!!plan?.options.candidates}
              failed={writeCandidates.isError}
              onWriteAgain={() => writeCandidates.mutate({ again: true })}
              onToggle={(row) => void toggle(row)}
              busy={savingHighlights > 0}
              addSomethingNew={
                <AddSomethingNew
                  jobId={job.id}
                  plan={plan}
                  requirements={job.match_report?.requirements ?? []}
                  onChange={(c) => void change(c)}
                />
              }
            />
          )}
          {step === "why_this_company" && (
            <ChoiceStep
              label="Why this company"
              options={
                plan?.options.whyThisCompany?.map((s) => ({
                  text: s.text,
                  note: s.source === "company_briefing" ? "From the company briefing" : "From the Job description",
                })) ?? null
              }
              value={why.text}
              maxLength={MAX_WHY_THIS_COMPANY_LENGTH}
              onChange={why.change}
              onBlur={why.flush}
              suggesting={suggestingWhy}
              failed={suggestWhy.isError}
              onSuggestAgain={() => suggestWhy.mutate({ again: true })}
            />
          )}
          {step === "angle" && (
            <div className="flex flex-col gap-3">
              <PlanSummary plan={plan} earlierVersion={earlierVersion} choices={choices} only="highlights" />
              <ChoiceStep
                label="Angle"
                options={plan && anglesAreCurrent(plan) ? (plan.options.angles?.options.map((text) => ({ text })) ?? null) : null}
                value={angle.text}
                maxLength={MAX_ANGLE_LENGTH}
                onChange={angle.change}
                onBlur={angle.flush}
                suggesting={suggestingAngles}
                failed={suggestAngles.isError}
                onSuggestAgain={() => suggestAngles.mutate({ again: true })}
                empty={
                  enoughHighlights ? undefined : (
                    <p className="text-sm text-muted-foreground">Choose your Highlights first. The Angle grows from them.</p>
                  )
                }
              />
            </div>
          )}
          {step === "draft" && (
            <div className="flex flex-col gap-4">
              <PlanSummary plan={plan} earlierVersion={earlierVersion} choices={choices} />
              <DraftStep jobId={job.id} plan={plan} />
            </div>
          )}
        </div>

        <div className="flex justify-between border-t pt-4">
          <Button variant="ghost" disabled={index === 0} onClick={() => open(STEPS[index - 1])}>
            <ChevronLeft /> Back
          </Button>
          {step !== "draft" && (
            <Button disabled={!canGoNext(step, choices)} onClick={() => open(STEPS[index + 1])}>
              Next <ChevronRight />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * The Cover Letter tab: the Job's Letter Plan as guided steps, or what's
 * needed before one can be made. Running the Resume Match is the Job
 * detail's, passed in.
 */
export function CoverLetterTab({
  job,
  hasResume,
  matchReportRunning,
  onRunMatchReport,
}: {
  job: CoverLetterJob;
  hasResume: boolean;
  matchReportRunning: boolean;
  onRunMatchReport: () => void;
}) {
  const query = useJobLetterPlan(job);

  if (query.isPending) {
    return (
      <div className="flex flex-col gap-3 px-6 py-6" aria-busy>
        <Skeleton className="h-6 w-1/3" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-5/6" />
        <Skeleton className="h-4 w-2/3" />
      </div>
    );
  }

  if (query.isError) {
    return (
      <Centered>
        <p className="text-sm text-muted-foreground">{query.error.message}</p>
        <Button variant="outline" onClick={() => query.refetch()}>
          Try again
        </Button>
      </Centered>
    );
  }

  if (query.data.startBlocker === "no_match_report") {
    return <NoMatchReport hasResume={hasResume} running={matchReportRunning} onRun={onRunMatchReport} />;
  }

  return <GuidedSteps job={job} data={query.data} />;
}
