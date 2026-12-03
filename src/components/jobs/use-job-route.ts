"use client";

import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { UserJob } from "@/hooks/use-jobs";
import { useDocuments } from "@/hooks/use-documents";
import { getRoute, type MatchRun, type Route, type RouteInput } from "@/lib/job-tabs";
import { SECTION_KEYS } from "@/lib/interview-prep/interview-prep";
import { hasEarlierHint } from "@/lib/interview-prep/practice/cards";
import { overallLabelOf } from "@/lib/match-report/label";
import { tailoringKey, usePendingStart, useTailoring } from "@/components/tailoring/use-tailoring";
import { useInterviewPrep } from "@/components/interview-prep/use-interview-prep";

/** The Job's structured Match Report as the Route reads it, with its label worked out as the report shows it. */
function routeMatchReport(job: UserJob): RouteInput["matchReport"] {
  const report = job.match_report;
  if (!report) return null;
  const entry = job.analysis_documents?.match_analysis;
  return {
    report: { overall: { ...report.overall, label: overallLabelOf(report) }, requirements: report.requirements },
    generatedAt: entry?.generated_at ?? "",
    // A report without a record of its Resume can't be shown to be current (as on the server).
    resumeId: entry?.resume_id ?? "",
    resumeContentHash: entry?.resume_content_hash ?? null,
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
  const queryClient = useQueryClient();
  const tailoring = useTailoring(job.id).data;
  const pendingStart = usePendingStart(job.id);
  const prep = useInterviewPrep(job.id).data;
  const { data: documents } = useDocuments();

  // The Tailoring (and how the Match Report stands against the Job's Resume)
  // follows the Job's Resume and Match Report: reload it when either changes.
  const resumeVersions = (documents ?? [])
    .filter((d) => d.document_type === "resume")
    .map((d) => `${d.id}@${d.updated_at}`)
    .join(",");
  const sources = `${job.resume_document_id}|${job.analysis_documents?.match_analysis?.generated_at}|${resumeVersions}`;
  const lastSources = useRef(sources);
  useEffect(() => {
    if (lastSources.current === sources) return;
    lastSources.current = sources;
    void queryClient.invalidateQueries({ queryKey: tailoringKey(job.id) });
  }, [sources, job.id, queryClient]);

  const careerStoryHash = prep?.careerStoryHash ?? null;
  const sections = prep?.prep?.sections;

  return getRoute({
    jobStatus: job.status,
    // Until the Tailoring loads, the report counts as made from the Job's Resume now.
    resume: tailoring?.resume ?? null,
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
          hintsOutOfDate: !!sections.practice.data?.cards.some((card) => hasEarlierHint(card, careerStoryHash)),
        }
      : null,
  });
}
