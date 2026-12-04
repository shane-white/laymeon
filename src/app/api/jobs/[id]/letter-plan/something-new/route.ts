import { type NextRequest } from "next/server";
import { requestBody, signedInUser, unauthorized } from "@/lib/http";
import { somethingNewDeps } from "@/lib/letter-plan/deps";
import { letterPlanResponse, somethingNewRequestSchema } from "@/lib/letter-plan/http";
import { addSomethingNew } from "@/lib/letter-plan/pending-highlights";

// Adding the Example Work rebuilds the Career Story in the background after
// the response is sent, which counts toward this limit.
export const maxDuration = 300;

/**
 * "Add something new": adds the user's written Example Work and keeps a
 * pending Highlight for it in the Job's Letter Plan, which becomes a
 * Highlight once the Career Story is rebuilt from it. The response is the
 * plan, as for GET on the Letter Plan.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { supabase, user } = await signedInUser();
  if (!user) return unauthorized();
  const { id } = await params;
  const parsed = await requestBody(request, somethingNewRequestSchema);
  if (!parsed.ok) return parsed.response;
  return letterPlanResponse(await addSomethingNew(somethingNewDeps(supabase, user.id), id, parsed.body));
}
