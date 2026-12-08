"use client";

import { AlertTriangle, RefreshCw } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { MatchReportFreshness } from "@/lib/match-report/match-report";

interface MatchReportNoticeProps {
  /** How the Job's Match Report stands against the Job's Resume now. */
  freshness: MatchReportFreshness;
  /** The Job's Resume, which the report was made from. */
  resumeName: string;
  /** Runs the Match Report again, for the Job's Resume now. */
  onAnalyze: () => void;
  hasResume: boolean;
}

/**
 * Heads a Match Report that's an Earlier version: the Job's Resume changed
 * since it was made. Nothing shows while the report is current.
 */
export function MatchReportNotice({ freshness, resumeName, onAnalyze, hasResume }: MatchReportNoticeProps) {
  if (freshness !== "earlier_version") return null;
  return (
    <Alert>
      <AlertTriangle />
      <AlertTitle>This Match Report is an Earlier version</AlertTitle>
      <AlertDescription className="flex flex-col items-start gap-2">
        <span>
          <span className="font-medium text-foreground">{resumeName}</span> has changed since this report was made, so
          some of its gaps may already be fixed. Re-analyze to see where you stand now.
        </span>
        <Button variant="outline" size="sm" onClick={onAnalyze} disabled={!hasResume}>
          <RefreshCw /> Re-analyze
        </Button>
      </AlertDescription>
    </Alert>
  );
}
