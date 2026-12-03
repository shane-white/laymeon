"use client";

import type { UserJob } from "@/hooks/use-jobs";
import { getRoute, type MatchRun, type Route, type RouteInput } from "@/lib/job-tabs";
import { SECTION_KEYS } from "@/lib/interview-prep/interview-prep";
import { hasEarlierHint } from "@/lib/interview-prep/practice/cards";
import { matchReportEntry } from "@/lib/jobs/analysis-documents";
import { isJobStatus } from "@/lib/jobs/statuses";
import { overallLabelOf } from "@/lib/match-report/label";
import { useJobTailoring, usePendingStart } from "@/components/tailoring/use-tailoring";
import { useInterviewPrep } from "@/components/interview-prep/use-interview-prep";

/** The Job's structured Match Report as the Route reads it, with its label worked out as the report shows it. */
function routeMatchReport(job: UserJob): RouteInput["matchReport"] {
  const report = job.match_report;
  if (!report) return null;
  return {
    report: { overall: { ...report.overall, label: overallLabelOf(report) }, requirements: report.requirements },
    generatedAt: matchReportEntry(job)?.generated_at ?? "",
    seenAt: job.match_report_seen_at,
  };
}

/**
 * The Job's Route: each Stop's state, the next Stop and the next step. It
 * reads the Job's Tailoring and Interview Prep (the same queries their tabs
 * use, so switching tabs costs nothing) and updates live while a Stop is
 * running. `matchRun` is the Match Report run in the open page.
 */
export function useJobRoute(job: UserJob, matchRun: MatchRun): Route {
  // Reloaded when the Job's Resume or Match Report changes.
  const tailoring = useJobTailoring(job).data;
  const pendingStart = usePendingStart(job.id);
  const prep = useInterviewPrep(job.id).data;

  const careerStoryHash = prep?.careerStoryHash ?? null;
  const sections = prep?.prep?.sections;

  return getRoute({
    jobStatus: isJobStatus(job.status) ? job.status : "interested",
    // The same freshness the Match Report's notice reads. Unknown until the Tailoring loads.
    matchReportFreshness: tailoring?.matchReportFreshness ?? "unknown",
    matchReport: routeMatchReport(job),
    hasOlderAnalysis: !!job.match_analysis?.trim(),
    matchRun: pendingStart?.runMatchReport ? "running" : matchRun,
    tailoring: tailoring?.tailoring
      ? {
          items: tailoring.tailoring.items,
          earlierVersion: tailoring.earlierVersion,
          outputTaken: !!tailoring.tailoring.outputTakenAt,
        }
      : null,
    tailoringPreparing: !!pendingStart,
    interviewPrep: sections
      ? {
          sections: SECTION_KEYS.map((key) => sections[key]),
          hintsEarlierVersion: !!sections.practice.data?.cards.some((card) => hasEarlierHint(card, careerStoryHash)),
        }
      : null,
  });
}
