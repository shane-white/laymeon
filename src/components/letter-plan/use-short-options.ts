"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { LetterPlanResponse } from "@/lib/letter-plan/http";
import type { WriteAgainRequest } from "@/lib/letter-plan/letter-plan";
import { letterPlanKey, letterPlanRequestKey } from "./use-letter-plan";

type Part = "why-this-company" | "angles";

const FAILED: Record<Part, string> = {
  "why-this-company": "We couldn't suggest reasons. Try again, or write your own.",
  angles: "We couldn't suggest Angles. Try again, or write your own.",
};

/**
 * Asks for options for one of the plan's short parts, and shows the plan
 * with them kept. Options already kept come back as they are, unless
 * asked `again`.
 */
function useSuggest(jobId: string, part: Part) {
  const queryClient = useQueryClient();
  return useMutation<LetterPlanResponse, Error, WriteAgainRequest | void>({
    mutationKey: letterPlanRequestKey(jobId, part),
    mutationFn: async (options) => {
      const res = await fetch(`/api/jobs/${jobId}/letter-plan/${part}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(options ?? {}),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error((data as { error?: string }).error || FAILED[part]);
      return data as LetterPlanResponse;
    },
    onSuccess: (data) => {
      const hadPlan = !!queryClient.getQueryData<LetterPlanResponse>(letterPlanKey(jobId))?.plan;
      queryClient.setQueryData(letterPlanKey(jobId), data);
      // Suggesting can make the plan, which the Jobs list says the Job has.
      if (!hadPlan) void queryClient.invalidateQueries({ queryKey: ["jobs"] });
    },
    onError: (err) => toast.error(err.message || FAILED[part]),
  });
}

/** Suggests reasons for Why this company, from the Job description and company briefing. */
export const useSuggestWhyThisCompany = (jobId: string) => useSuggest(jobId, "why-this-company");

/** Suggests Angles from the chosen Highlights. Call it when `anglesAreCurrent` is false to write them again. */
export const useSuggestAngles = (jobId: string) => useSuggest(jobId, "angles");
