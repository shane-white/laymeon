import { type NextRequest } from "next/server";
import { requestBody, signedInUser, unauthorized } from "@/lib/http";
import { letterPlanDeps } from "@/lib/letter-plan/deps";
import { changeRequestSchema, letterPlanResponse } from "@/lib/letter-plan/http";
import { changeLetterPlan } from "@/lib/letter-plan/lifecycle";
import { resolvePendingHighlights } from "@/lib/letter-plan/pending-highlights";

type Params = { params: Promise<{ id: string }> };

/**
 * The Job's Letter Plan, or null if it has none yet, and whether one can be
 * made. Pending Highlights whose Example Work the Career Story has been
 * rebuilt from become Highlights first.
 */
export async function GET(_request: NextRequest, { params }: Params) {
  const { supabase, user } = await signedInUser();
  if (!user) return unauthorized();
  const { id } = await params;
  return letterPlanResponse(await resolvePendingHighlights(letterPlanDeps(supabase, user.id), id));
}

/**
 * Changes one part of the Job's Letter Plan, making the plan if the Job has
 * none. The JSON body is a change (see `changeRequestSchema`); the response
 * is the plan, as for GET.
 */
export async function PATCH(request: NextRequest, { params }: Params) {
  const { supabase, user } = await signedInUser();
  if (!user) return unauthorized();
  const { id } = await params;
  const parsed = await requestBody(request, changeRequestSchema);
  if (!parsed.ok) return parsed.response;
  return letterPlanResponse(await changeLetterPlan(letterPlanDeps(supabase, user.id), id, parsed.body));
}
