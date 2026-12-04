import { type NextRequest } from "next/server";
import { requestBody, signedInUser, unauthorized } from "@/lib/http";
import { highlightCandidateDeps } from "@/lib/letter-plan/deps";
import { writeHighlightCandidates } from "@/lib/letter-plan/highlight-candidates";
import { againRequestSchema, letterPlanResponse } from "@/lib/letter-plan/http";

type Params = { params: Promise<{ id: string }> };

/**
 * Writes the Job's Highlight candidates and keeps them with its Letter Plan,
 * making the plan if the Job has none. If the plan has them already, they're
 * sent back as they are unless the JSON body says `again` (the user
 * asked, or the plan is an Earlier version). The response is
 * the plan, as for GET on the Letter Plan.
 */
export async function POST(request: NextRequest, { params }: Params) {
  const { supabase, user } = await signedInUser();
  if (!user) return unauthorized();
  const { id } = await params;
  const parsed = await requestBody(request, againRequestSchema);
  if (!parsed.ok) return parsed.response;
  return letterPlanResponse(await writeHighlightCandidates(highlightCandidateDeps(supabase, user.id), id, parsed.body));
}
