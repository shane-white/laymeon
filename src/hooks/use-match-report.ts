"use client";

import { useQuery } from "@tanstack/react-query";
import type { MatchReportResponse } from "@/lib/match-report/http";

/**
 * The query key for a Job's Match Report (`user_job_listings.id`). It's under
 * `["jobs"]`, so whatever reloads the Jobs (switching the Job's Resume,
 * changing a Document, running a Match Report) reloads it too.
 */
export const matchReportKey = (jobId: string) => ["jobs", jobId, "match-report"] as const;

/** The Job's Match Report: the one for the Job's Resume, and how it stands. */
export function useMatchReport(jobId: string) {
  return useQuery<MatchReportResponse>({
    queryKey: matchReportKey(jobId),
    queryFn: async () => {
      const res = await fetch(`/api/jobs/${jobId}/match-report`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error((data as { error?: string }).error || "Couldn't load this Job's Match Report.");
      return data as MatchReportResponse;
    },
  });
}
