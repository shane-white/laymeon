import { type NextRequest } from "next/server";
import { requestBody, signedInUser, unauthorized } from "@/lib/http";
import { shortOptionDeps } from "@/lib/letter-plan/deps";
import { againRequestSchema, letterPlanResponse } from "@/lib/letter-plan/http";
import { suggestAngles } from "@/lib/letter-plan/short-options";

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
  const parsed = await requestBody(request, againRequestSchema);
  if (!parsed.ok) return parsed.response;
  return letterPlanResponse(await suggestAngles(shortOptionDeps(supabase, user.id), id, parsed.body));
}
