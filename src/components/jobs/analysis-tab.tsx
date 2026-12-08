"use client";

import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { AlertTriangle, Loader2, RefreshCw } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import Link from "next/link";
import type { ReactNode } from "react";
import { MatchReportView, type MadeFrom } from "@/components/jobs/match-report-view";
import type { MatchReport } from "@/lib/match-report/schema";

interface AnalysisTabProps {
  content: string | null;
  /** Structured match report; shown instead of `content` when present. */
  report?: MatchReport | null;
  /** Shown above older markdown `content`, prompting the user to re-run the analysis. */
  legacyNotice?: string;
  onAnalyze: () => void;
  isPending: boolean;
  hasResume: boolean;
  analyzeLabel: string;
  reanalyzeLabel: string;
  description: string;
  /** Name of the resume the saved analysis was generated with, if recorded. */
  generatedWith?: string;
  /** For a Match Report: flags an Earlier version, under its header. */
  notice?: ReactNode;
  /** For a Match Report: when it was made and from which Resume, for its header. */
  madeFrom?: MadeFrom;
  /** Heads a Match Report: the arrival panel, or the calm Ready header after it. */
  header?: ReactNode;
  /** The last run in this page failed: a notice offers to try again until the next attempt. */
  failed?: boolean;
  /** The saved report is still loading. */
  loading?: boolean;
  /** The saved report couldn't be loaded: the message, with a way to try again. */
  loadError?: { message: string; retry: () => void } | null;
}

/** The last run in this page didn't finish. Stays until the next attempt, or until another Job is opened. */
function RunFailedNotice({ onRetry, disabled }: { onRetry: () => void; disabled: boolean }) {
  return (
    <Alert variant="destructive">
      <AlertTriangle />
      <AlertTitle>The Match Report didn&rsquo;t finish</AlertTitle>
      <AlertDescription className="flex flex-col items-start gap-2">
        <span>Something went wrong while it ran.</span>
        <Button variant="outline" size="sm" onClick={onRetry} disabled={disabled}>
          <RefreshCw /> Try again
        </Button>
      </AlertDescription>
    </Alert>
  );
}

export function AnalysisTab({
  content,
  report,
  legacyNotice,
  onAnalyze,
  isPending,
  hasResume,
  analyzeLabel,
  reanalyzeLabel,
  description,
  generatedWith,
  notice,
  madeFrom,
  header,
  failed = false,
  loading = false,
  loadError = null,
}: AnalysisTabProps) {
  const failedNotice = failed && <RunFailedNotice onRetry={onAnalyze} disabled={!hasResume} />;

  if (isPending) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 text-muted-foreground">
        <Loader2 className="h-8 w-8 animate-spin" />
        <p className="text-sm">Analyzing...</p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center text-muted-foreground" role="status" aria-label="Loading">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  if (loadError && !report) {
    return (
      <div className="flex h-full flex-col items-center justify-center px-6">
        <Alert variant="destructive" className="w-full max-w-md">
          <AlertTriangle />
          <AlertTitle>Couldn&rsquo;t load the Match Report</AlertTitle>
          <AlertDescription className="flex flex-col items-start gap-2">
            <span>{loadError.message}</span>
            <Button variant="outline" size="sm" onClick={loadError.retry}>
              <RefreshCw /> Try again
            </Button>
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  if (!content && !report) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 px-6">
        {failedNotice && <div className="w-full max-w-md">{failedNotice}</div>}
        <p className="text-center text-sm text-muted-foreground">
          {description}
        </p>
        {/* After a failed run, the notice's Try again is the one button. */}
        {!failed && (
          <Button onClick={onAnalyze} disabled={!hasResume}>
            {analyzeLabel}
          </Button>
        )}
        {!hasResume && (
          <p className="text-center text-xs text-muted-foreground">
            <Link href="/documents" className="underline hover:text-foreground">
              Upload a resume
            </Link>{" "}
            to get analysis results.
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <ScrollArea className="h-0 flex-1">
        {report ? (
          <div className="flex flex-col gap-4 px-4 py-4 sm:px-6">
            {failedNotice}
            {header}
            {notice}
            <MatchReportView report={report} madeFrom={madeFrom} />
          </div>
        ) : (
          <>
            {failedNotice && <div className="mx-4 mt-4 sm:mx-6">{failedNotice}</div>}
            {legacyNotice && (
              <div className="mx-4 mt-4 flex flex-col gap-2 rounded-md border border-dashed px-3 py-2 text-sm sm:mx-6 sm:flex-row sm:items-center sm:justify-between">
                <span className="text-muted-foreground">{legacyNotice}</span>
                <Button size="sm" onClick={onAnalyze} disabled={!hasResume} className="shrink-0">
                  {reanalyzeLabel}
                </Button>
              </div>
            )}
            <div className="prose prose-sm max-w-none px-6 py-4">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{content ?? ""}</ReactMarkdown>
            </div>
          </>
        )}
      </ScrollArea>
      <div className="flex items-center gap-3 border-t px-6 py-3">
        <Button variant="outline" size="sm" onClick={onAnalyze} disabled={!hasResume}>
          {reanalyzeLabel}
        </Button>
        {/* A Match Report says what it was made from in its header. */}
        {generatedWith && !report && (
          <span className="min-w-0 truncate text-xs text-muted-foreground" title={`Generated with ${generatedWith}`}>
            Generated with {generatedWith}
          </span>
        )}
      </div>
    </div>
  );
}
