"use client";

import { useCallback, useEffect, useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useProfile } from "@/hooks/use-profile";
import type { LetterPlanResponse } from "@/lib/letter-plan/http";
import type { MatchReportResponse } from "@/lib/match-report/http";
import type { LetterPlanChange } from "@/lib/letter-plan/letter-plan";

/** The query key for a Job's Letter Plan (`user_job_listings.id`). */
export const letterPlanKey = (jobId: string) => ["letter-plan", jobId] as const;

/** A request that changes the Job's Letter Plan by writing something, or saving the Draft. */
export type LetterPlanRequest = "candidates" | "why-this-company" | "angles" | "update" | "write-draft" | "edit-draft";

/** The mutation key for one of the Job's Letter Plan requests, under `letterPlanKey`, so any tab can tell it's running. */
export const letterPlanRequestKey = (jobId: string, request: LetterPlanRequest) => [...letterPlanKey(jobId), request] as const;

async function readResponse(res: Response, fallback: string): Promise<LetterPlanResponse> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error || fallback);
  return data as LetterPlanResponse;
}

/** The Job's Letter Plan (null if it has none yet), and whether one can be made. */
export function useLetterPlan(jobId: string) {
  return useQuery<LetterPlanResponse>({
    queryKey: letterPlanKey(jobId),
    queryFn: async () => readResponse(await fetch(`/api/jobs/${jobId}/letter-plan`), "Couldn't load this Job's Letter Plan."),
  });
}

/**
 * The Job's Letter Plan, reloaded when what it's checked against changes, so
 * it says when it's an Earlier version: the Job's Match Report (rerun, or
 * another Resume's after a Resume switch) or the Career Story (a Rebuild or a
 * User change). `matchReport` is the Job's Match Report as last loaded.
 */
export function useJobLetterPlan(jobId: string, matchReport: MatchReportResponse | undefined) {
  const queryClient = useQueryClient();
  const query = useLetterPlan(jobId);
  const { data: careerStory } = useProfile();
  const profile = careerStory?.profile;
  const story = careerStory === undefined ? undefined : `${profile?.builtAt}|${JSON.stringify(profile?.user ?? null)}`;
  const sources = `${matchReport?.resume?.id}|${matchReport?.matchReport?.generatedAt}|${story ?? ""}`;
  const last = useRef({ sources, storyLoaded: story !== undefined });
  useEffect(() => {
    const before = last.current;
    last.current = { sources, storyLoaded: story !== undefined };
    // The Career Story finishing its first load isn't a change.
    if (before.sources === sources || !before.storyLoaded) return;
    void queryClient.invalidateQueries({ queryKey: letterPlanKey(jobId) });
  }, [sources, story, jobId, queryClient]);
  return query;
}

const CHANGE_FAILED = "Couldn't save your Letter Plan. Please try again.";

/**
 * Saves changes to the Job's Letter Plan, one at a time and in order, so
 * each lands on the plan the one before it saved. The server's answer is
 * shown once no other change is waiting. Resolves to the plan as saved, or
 * null if the change failed (the user is told, and the plan reloaded).
 */
export function useChangeLetterPlan(jobId: string) {
  const queryClient = useQueryClient();
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const waiting = useRef(0);

  return useCallback(
    (change: LetterPlanChange): Promise<LetterPlanResponse | null> => {
      const key = letterPlanKey(jobId);
      waiting.current += 1;
      const done = queue.current.then(async () => {
        try {
          const res = await fetch(`/api/jobs/${jobId}/letter-plan`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(change),
          });
          const data = await readResponse(res, CHANGE_FAILED);
          const hadPlan = !!queryClient.getQueryData<LetterPlanResponse>(key)?.plan;
          if (waiting.current === 1) queryClient.setQueryData(key, data);
          // The first change makes the plan, which the Jobs list says the Job has.
          if (!hadPlan) void queryClient.invalidateQueries({ queryKey: ["jobs"] });
          return data;
        } catch (err) {
          toast.error(err instanceof Error ? err.message : CHANGE_FAILED);
          await queryClient.invalidateQueries({ queryKey: key });
          return null;
        } finally {
          waiting.current -= 1;
        }
      });
      queue.current = done;
      return done;
    },
    [jobId, queryClient],
  );
}

/**
 * Writes the Job's Highlight candidates, keeping them with its Letter Plan.
 * If the plan has them already, the server sends them back as they are
 * unless `again` is set.
 */
export function useWriteHighlightCandidates(jobId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: letterPlanRequestKey(jobId, "candidates"),
    mutationFn: async ({ again = false }: { again?: boolean } = {}) =>
      readResponse(
        await fetch(`/api/jobs/${jobId}/letter-plan/candidates`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ again }),
        }),
        "Couldn't suggest Highlights. Please try again.",
      ),
    onSuccess: (data) => {
      const hadPlan = !!queryClient.getQueryData<LetterPlanResponse>(letterPlanKey(jobId))?.plan;
      queryClient.setQueryData(letterPlanKey(jobId), data);
      // Writing them can make the plan, which the Jobs list says the Job has.
      if (!hadPlan) void queryClient.invalidateQueries({ queryKey: ["jobs"] });
    },
    onError: (err) => toast.error(err.message),
  });
}

/**
 * "Update the plan" on an Earlier version: the plan takes the Job's current
 * Match Report and its Highlights are copied in again as they are now; ones
 * whose item or Requirement is gone stay, marked, for the user to replace.
 */
export function useUpdatePlan(jobId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: letterPlanRequestKey(jobId, "update"),
    mutationFn: async () =>
      readResponse(await fetch(`/api/jobs/${jobId}/letter-plan/update`, { method: "POST" }), "Couldn't update your Letter Plan. Please try again."),
    onSuccess: (data) => queryClient.setQueryData(letterPlanKey(jobId), data),
    onError: (err) => {
      toast.error(err.message);
      void queryClient.invalidateQueries({ queryKey: letterPlanKey(jobId) });
    },
  });
}
