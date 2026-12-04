import { type NextRequest } from "next/server";
import { signedInUser, unauthorized } from "@/lib/http";
import { highlightCandidateDeps } from "@/lib/letter-plan/deps";
import { letterPlanResponse } from "@/lib/letter-plan/http";
import { updatePlan } from "@/lib/letter-plan/update-plan";

type Params = { params: Promise<{ id: string }> };

/** Writing Highlight candidates again, when a Highlight's item is gone, is one Claude call. */
export const maxDuration = 60;

/**
 * "Update the plan" on an Earlier version: takes the Job's current Match
 * Report and copies in again each Highlight whose item and Requirement are
 * still there (see `updatePlan`). The response is the plan, as for GET on the
 * Letter Plan.
 */
export async function POST(_request: NextRequest, { params }: Params) {
  const { supabase, user } = await signedInUser();
  if (!user) return unauthorized();
  const { id } = await params;
  return letterPlanResponse(await updatePlan(highlightCandidateDeps(supabase, user.id), id));
}
