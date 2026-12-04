import { type NextRequest } from "next/server";
import { requestBody, signedInUser, unauthorized } from "@/lib/http";
import { letterPlanResponse } from "@/lib/letter-plan/http";
import { suggestAngles, suggestRequestSchema } from "@/lib/letter-plan/short-suggestions";
import { shortSuggestionDeps } from "@/lib/letter-plan/short-suggestions-deps";

type Params = { params: Promise<{ id: string }> };

/**
 * Suggests Angles from the Letter Plan's chosen Highlights and keeps them
 * with the plan. Angles written from the current Highlights are kept unless
 * the JSON body is `{ again: true }`. The response is the plan, as for
 * GET /api/jobs/[id]/letter-plan.
 */
export async function POST(request: NextRequest, { params }: Params) {
  const { supabase, user } = await signedInUser();
  if (!user) return unauthorized();
  const { id } = await params;
  const parsed = await requestBody(request, suggestRequestSchema);
  if (!parsed.ok) return parsed.response;
  return letterPlanResponse(await suggestAngles(shortSuggestionDeps(supabase, user.id), id, parsed.body));
}
