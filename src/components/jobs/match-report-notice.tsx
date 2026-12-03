"use client";

import { AlertTriangle, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useDocuments } from "@/hooks/use-documents";
import { useUpdateJob, type UserJob } from "@/hooks/use-jobs";
import { useJobTailoring } from "@/components/tailoring/use-tailoring";
import { matchReportEntry } from "@/lib/jobs/analysis-documents";

interface MatchReportNoticeProps {
  job: UserJob;
  /** Runs the Match Report again, for the Job's Resume now. */
  onAnalyze: () => void;
  hasResume: boolean;
}

const Name = ({ children }: { children: string }) => <span className="font-medium text-foreground">{children}</span>;

/**
 * Heads a Match Report that no longer matches the Job's Resume: an Earlier
 * version (the Resume changed since), or one made from another Resume than
 * the Job uses now. Nothing shows while the report is current.
 */
export function MatchReportNotice({ job, onAnalyze, hasResume }: MatchReportNoticeProps) {
  const { data } = useJobTailoring(job);
  const { data: documents } = useDocuments();
  const updateJob = useUpdateJob();

  const freshness = data?.matchReportFreshness;
  if (freshness !== "earlier_version" && freshness !== "other_resume") return null;

  const made = matchReportEntry(job);
  const resumeName = data?.resumeName ?? "this Job's Resume";

  if (freshness === "earlier_version") {
    return (
      <Alert>
        <AlertTriangle />
        <AlertTitle>This Match Report is an Earlier version</AlertTitle>
        <AlertDescription className="flex flex-col items-start gap-2">
          <span>
            <Name>{resumeName}</Name> has changed since this report was made, so some of its gaps may already be fixed.
            Re-analyze to see where you stand now.
          </span>
          <Button variant="outline" size="sm" onClick={onAnalyze} disabled={!hasResume}>
            <RefreshCw /> Re-analyze
          </Button>
        </AlertDescription>
      </Alert>
    );
  }

  // Switching back needs the report's Resume to still be there.
  const madeWith = made?.resume_id
    ? documents?.find((d) => d.id === made.resume_id && d.document_type === "resume" && d.source === "uploaded")
    : undefined;
  const madeWithName = madeWith?.display_name ?? made?.resume_name;

  function switchBack() {
    if (!madeWith) return;
    updateJob.mutate(
      { id: job.id, resume_document_id: madeWith.id },
      { onError: (err) => toast.error(err.message) },
    );
  }

  return (
    <Alert>
      <AlertTriangle />
      <AlertTitle>This Match Report is for another Resume</AlertTitle>
      <AlertDescription className="flex flex-col items-start gap-2">
        <span>
          It was made from {madeWithName ? <Name>{madeWithName}</Name> : "another Resume"}, but this Job now uses{" "}
          <Name>{resumeName}</Name>.
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className="max-w-full"
            onClick={onAnalyze}
            disabled={!hasResume || updateJob.isPending}
          >
            <RefreshCw /> <span className="truncate">Run for {resumeName}</span>
          </Button>
          {madeWith && (
            <Button variant="ghost" size="sm" className="max-w-full" onClick={switchBack} disabled={updateJob.isPending}>
              <span className="truncate">Switch back to {madeWith.display_name}</span>
            </Button>
          )}
        </div>
      </AlertDescription>
    </Alert>
  );
}
