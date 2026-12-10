"use client";

import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { AlertTriangle, Loader2, RefreshCw } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import Link from "next/link";
import type { ReactNode } from "react";
import { MatchReportView, type MadeFrom } from "@/components/jobs/match-report-view";
import type { MatchReport } from "@/lib/match-report/schema";

interface MatchReportTabProps {
  /** The Job's Match Report, or none yet. */
  report?: MatchReport | null;
  /** Runs the Match Report for the Job's Resume now. */
  onRun: () => void;
  isPending: boolean;
  hasResume: boolean;
  description: string;
  /** For a Match Report: flags an Earlier version, under its header. */
  notice?: ReactNode;
  /** For a Match Report: when it was made and from which Resume, for its header. */
  madeFrom?: MadeFrom;
  /** Heads a Match Report: the arrival panel, the first time a new Perfect or Strong report is opened. */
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

/** The Resume Match tab: the Job's Match Report, or a way to run one. */
export function MatchReportTab({
  report,
  onRun,
  isPending,
  hasResume,
  description,
  notice,
  madeFrom,
  header,
  failed = false,
  loading = false,
  loadError = null,
}: MatchReportTabProps) {
  const failedNotice = failed && <RunFailedNotice onRetry={onRun} disabled={!hasResume} />;

  if (isPending) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 text-muted-foreground">
        <Loader2 className="h-8 w-8 animate-spin" />
        <p className="text-sm">Running the Match Report...</p>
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

  if (!report) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 px-6">
        {failedNotice && <div className="w-full max-w-md">{failedNotice}</div>}
        <p className="text-center text-sm text-muted-foreground">
          {description}
        </p>
        {/* After a failed run, the notice's Try again is the one button. */}
        {!failed && (
          <Button onClick={onRun} disabled={!hasResume}>
            Run Match Report
          </Button>
        )}
        {!hasResume && (
          <p className="text-center text-xs text-muted-foreground">
            <Link href="/documents" className="underline hover:text-foreground">
              Upload a Resume
            </Link>{" "}
            to run a Match Report.
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <ScrollArea className="h-0 flex-1">
        <div className="flex flex-col gap-4 px-4 py-4 sm:px-6">
          {failedNotice}
          {header}
          {notice}
          <MatchReportView report={report} madeFrom={madeFrom} />
        </div>
      </ScrollArea>
      <div className="flex items-center gap-3 border-t px-6 py-3">
        <Button variant="outline" size="sm" onClick={onRun} disabled={!hasResume}>
          <RefreshCw /> Run again
        </Button>
      </div>
    </div>
  );
}
