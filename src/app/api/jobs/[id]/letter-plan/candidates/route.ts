import { type NextRequest } from "next/server";
import { z } from "zod";
import { requestBody, signedInUser, unauthorized } from "@/lib/http";
import { letterPlanDeps } from "@/lib/letter-plan/deps";
import { writeHighlightCandidates } from "@/lib/letter-plan/highlight-candidates";
import { claudeMatchCandidates } from "@/lib/letter-plan/highlight-candidates-claude";
import { letterPlanResponse } from "@/lib/letter-plan/http";

type Params = { params: Promise<{ id: string }> };

/** `again`: write them even if the plan has them (the user asked, or the plan is an Earlier version). */
const candidatesRequestSchema = z.object({ again: z.boolean().optional() });

/**
 * Writes the Job's Highlight candidates and keeps them with its Letter Plan,
 * making the plan if the Job has none. If the plan has them already, they're
 * sent back as they are unless the JSON body says `again`. The response is
 * the plan, as for GET on the Letter Plan.
 */
export async function POST(request: NextRequest, { params }: Params) {
  const { supabase, user } = await signedInUser();
  if (!user) return unauthorized();
  const { id } = await params;
  const parsed = await requestBody(request, candidatesRequestSchema);
  if (!parsed.ok) return parsed.response;
  const deps = { ...letterPlanDeps(supabase, user.id), matchCandidates: claudeMatchCandidates };
  return letterPlanResponse(await writeHighlightCandidates(deps, id, parsed.body));
}
