"use client";

import type { UserJob } from "@/hooks/use-jobs";
import { getRoute, type MatchRun, type Route, type RouteInput, type TabKey } from "@/lib/job-tabs";
import { SECTION_KEYS } from "@/lib/interview-prep/interview-prep";
import { hasEarlierHint } from "@/lib/interview-prep/practice/cards";
import { isJobStatus } from "@/lib/jobs/statuses";
import { overallLabelOf } from "@/lib/match-report/label";
import type { MatchReportResponse } from "@/lib/match-report/http";
import { useJobTailoring, usePendingStart } from "@/components/tailoring/use-tailoring";
import { useInterviewPrep } from "@/components/interview-prep/use-interview-prep";

/** The Job's Match Report as the Route reads it, with its label worked out as the report shows it. */
function routeMatchReport(matchReport: MatchReportResponse["matchReport"] | undefined): RouteInput["matchReport"] {
  if (!matchReport) return null;
  const { report, generatedAt, seenAt } = matchReport;
  return {
    report: { overall: { ...report.overall, label: overallLabelOf(report) }, requirements: report.requirements },
    generatedAt,
    seenAt,
  };
}

/**
 * The Job's Route: each Stop's state, the next Stop and the next step. It
 * reads the Job's Match Report (passed in, from `useMatchReport`), Tailoring
 * and Interview Prep (the same queries their tabs use, so switching tabs
 * costs nothing) and updates live while a Stop is running. `matchRun` is the
 * Match Report run in the open page. `page` is what the open page knows: whether
 * the user has a Resume (null while loading) and the Job's tabs open on this device.
 */
export function useJobRoute(
  job: UserJob,
  matchReport: MatchReportResponse | undefined,
  matchRun: MatchRun,
  page: { hasResume: boolean | null; openTabs: readonly TabKey[] },
): Route {
  // Reloaded when the Job's Resume or Match Report changes.
  const tailoring = useJobTailoring(job).data;
  const pendingStart = usePendingStart(job.id);
  const prep = useInterviewPrep(job.id).data;

  const careerStoryHash = prep?.careerStoryHash ?? null;
  const sections = prep?.prep?.sections;

  return getRoute({
    jobStatus: isJobStatus(job.status) ? job.status : "interested",
    hasResume: page.hasResume,
    // The same freshness the Match Report's notice shows. Unknown until the Match Report loads.
    matchReportFreshness: matchReport?.freshness ?? "unknown",
    matchReport: routeMatchReport(matchReport?.matchReport),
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
          cards: sections.practice.data?.cards ?? [],
        }
      : null,
    openTabs: page.openTabs,
  });
}
