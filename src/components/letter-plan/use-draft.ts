"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { WriteDraftRequest } from "@/lib/letter-plan/draft";
import type { FailureKind } from "@/lib/letter-plan/letter-plan";
import type { LetterPlanResponse } from "@/lib/letter-plan/http";
import { letterPlanKey } from "./use-letter-plan";

/** A failed Draft request, with its kind (e.g. `draft_edited`, when a rewrite needs the user to confirm). */
export class DraftError extends Error {
  constructor(
    message: string,
    readonly kind: FailureKind | null,
  ) {
    super(message);
  }
}

async function send(jobId: string, method: "POST" | "PATCH", body: unknown, fallback: string): Promise<LetterPlanResponse> {
  const res = await fetch(`/api/jobs/${jobId}/letter-plan/draft`, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const { error, kind } = data as { error?: string; kind?: FailureKind };
    throw new DraftError(error || fallback, kind ?? null);
  }
  return data as LetterPlanResponse;
}

/** Writes (or rewrites) the Job's Draft. Fails with a `DraftError` of kind `draft_edited` if it would replace edits unconfirmed. */
export function useWriteDraft(jobId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["letter-plan-draft", "write", jobId],
    mutationFn: (request: WriteDraftRequest) => send(jobId, "POST", request, "Couldn't write your Draft. Please try again."),
    onSuccess: (data) => queryClient.setQueryData(letterPlanKey(jobId), data),
  });
}

/** Saves the user's edit to the Job's Draft. */
export function useEditDraft(jobId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["letter-plan-draft", "edit", jobId],
    mutationFn: (text: string) => send(jobId, "PATCH", { text }, "Couldn't save your Draft. Please try again."),
    onSuccess: (data) => queryClient.setQueryData(letterPlanKey(jobId), data),
  });
}
