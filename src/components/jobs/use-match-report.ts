"use client";

import { useEffect, useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useDocuments } from "@/hooks/use-documents";
import type { UserJob } from "@/hooks/use-jobs";
import type { MatchReportResponse } from "@/lib/match-report/http";
import { tailoringKey } from "@/components/tailoring/use-tailoring";

/** The query key for a Job's Match Report (`user_job_listings.id`). */
export const matchReportKey = (jobId: string) => ["match-report", jobId] as const;

async function readResponse(res: Response, fallback: string): Promise<MatchReportResponse> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error || fallback);
  return data as MatchReportResponse;
}

/**
 * The Job's Match Report (the one for the Job's Resume) and how it stands,
 * reloaded when what it follows changes: which Resume the Job uses, which
 * Resume is the Default document, or a Resume's Source material.
 */
export function useMatchReport(job: Pick<UserJob, "id" | "resume_document_id">) {
  const queryClient = useQueryClient();
  const query = useQuery<MatchReportResponse>({
    queryKey: matchReportKey(job.id),
    queryFn: async () =>
      readResponse(await fetch(`/api/jobs/${job.id}/match-report`), "Couldn't load this Job's Match Report."),
  });
  const { data: documents } = useDocuments();
  const resumes = documents
    ?.filter((d) => d.document_type === "resume")
    .map((d) => `${d.id}:${d.updated_at}:${d.is_default}`)
    .join(",");
  const sources = `${job.resume_document_id}|${resumes ?? ""}`;
  const last = useRef({ sources, documentsLoaded: resumes !== undefined });
  useEffect(() => {
    const before = last.current;
    last.current = { sources, documentsLoaded: resumes !== undefined };
    // The Documents finishing their first load isn't a change.
    if (before.sources === sources || !before.documentsLoaded) return;
    void queryClient.invalidateQueries({ queryKey: matchReportKey(job.id) });
  }, [sources, resumes, job.id, queryClient]);
  return query;
}

/** Runs a Match Report for the Job's current Resume, replacing that pair's, and sends back the result. */
export async function postMatchReport(jobId: string): Promise<MatchReportResponse> {
  return readResponse(
    await fetch(`/api/jobs/${jobId}/match-report`, { method: "POST" }),
    "Couldn't run the Match Report. Please try again.",
  );
}

/**
 * Runs a Match Report for the Job's current Resume, replacing that pair's.
 * Features that follow the Match Report reload once it's saved.
 */
export function useRunMatchReport(jobId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["match-report-run", jobId],
    mutationFn: () => postMatchReport(jobId),
    onSuccess: (data) => {
      queryClient.setQueryData(matchReportKey(jobId), data);
      void queryClient.invalidateQueries({ queryKey: tailoringKey(jobId) });
      void queryClient.invalidateQueries({ queryKey: ["jobs"] });
    },
  });
}

/**
 * Records that the Match Report run made at `generatedAt` had its arrival
 * panel shown, so it doesn't play again on any device. Quiet: a failure only
 * means it plays once more.
 */
export function useMarkMatchReportSeen(jobId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (generatedAt: string) =>
      readResponse(
        await fetch(`/api/jobs/${jobId}/match-report/seen`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ generatedAt }),
        }),
        "Couldn't save that the Match Report was seen.",
      ),
    onSuccess: (data) => queryClient.setQueryData(matchReportKey(jobId), data),
    onError: (err) => console.error(err),
  });
}
