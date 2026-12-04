"use client";

import { useMutation, useMutationState, useQueryClient } from "@tanstack/react-query";
import type { EditDraftRequest, WriteDraftRequest } from "@/lib/letter-plan/draft";
import type { DraftSettings } from "@/lib/letter-plan/draft-key";
import type { FailureKind } from "@/lib/letter-plan/letter-plan";
import type { LetterPlanResponse } from "@/lib/letter-plan/http";
import { letterPlanKey, letterPlanRequestKey } from "./use-letter-plan";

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

const writeKey = (jobId: string) => letterPlanRequestKey(jobId, "write-draft");

/** Writes (or rewrites) the Job's Draft. Fails with a `DraftError` of kind `draft_edited` if it would replace edits unconfirmed. */
export function useWriteDraft(jobId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: writeKey(jobId),
    mutationFn: (request: WriteDraftRequest) => send(jobId, "POST", request, "Couldn't write your Draft. Please try again."),
    onSuccess: (data) => queryClient.setQueryData(letterPlanKey(jobId), data),
  });
}

/**
 * Saves the user's edit to the Draft written at `writtenAt`. If the Draft has
 * been written again since, it fails with a `DraftError` of kind `conflict`
 * and the plan is reloaded, showing the newer Draft.
 */
export function useEditDraft(jobId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: letterPlanRequestKey(jobId, "edit-draft"),
    mutationFn: (request: EditDraftRequest) => send(jobId, "PATCH", request, "Couldn't save your Draft. Please try again."),
    onSuccess: (data) => queryClient.setQueryData(letterPlanKey(jobId), data),
    onError: (err) => {
      if (err instanceof DraftError && err.kind === "conflict") void queryClient.invalidateQueries({ queryKey: letterPlanKey(jobId) });
    },
  });
}

/** The Tone and Length the Job's Draft is being written with, if it's being written now (from any tab), else null. */
export function usePendingDraftWrite(jobId: string): DraftSettings | null {
  const pending = useMutationState({
    filters: { mutationKey: writeKey(jobId), status: "pending" },
    select: (mutation) => mutation.state.variables as WriteDraftRequest,
  });
  const last = pending.at(-1);
  return last ? { tone: last.tone, length: last.length } : null;
}
