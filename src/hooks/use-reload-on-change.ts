"use client";

import { useEffect, useRef } from "react";
import { useQueryClient, type QueryKey } from "@tanstack/react-query";
import { useDocuments } from "@/hooks/use-documents";
import type { UserJob } from "@/hooks/use-jobs";

/**
 * Reloads the query under `queryKey` when `sources`, a summary of what it
 * follows, changes. `sources` is undefined until what it summarizes has
 * loaded: that first load isn't a change.
 */
export function useReloadOnChange(queryKey: QueryKey, sources: string | undefined) {
  const queryClient = useQueryClient();
  const last = useRef(sources);
  useEffect(() => {
    const before = last.current;
    last.current = sources;
    if (before === undefined || before === sources) return;
    void queryClient.invalidateQueries({ queryKey });
  }, [sources, queryKey, queryClient]);
}

/**
 * Reloads the query under `queryKey` when the Job's Resume might have changed:
 * which Resume the Job uses, which Resume is the Default document, or a
 * Resume's Source material.
 */
export function useReloadOnJobResumeChange(job: Pick<UserJob, "id" | "resume_document_id">, queryKey: QueryKey) {
  const { data: documents } = useDocuments();
  const resumes = documents
    ?.filter((d) => d.document_type === "resume")
    .map((d) => `${d.id}:${d.updated_at}:${d.is_default}`)
    .join(",");
  useReloadOnChange(queryKey, resumes === undefined ? undefined : `${job.resume_document_id}|${resumes}`);
}
