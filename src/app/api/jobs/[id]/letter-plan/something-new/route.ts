import { type NextRequest } from "next/server";
import { z } from "zod";
import { documentExampleWorks } from "@/lib/documents/example-works";
import { requestBody, signedInUser, unauthorized } from "@/lib/http";
import { letterPlanDeps } from "@/lib/letter-plan/deps";
import { letterPlanResponse } from "@/lib/letter-plan/http";
import { addSomethingNew, type SomethingNewInput } from "@/lib/letter-plan/pending-highlights";

// Adding the Example Work rebuilds the Career Story in the background after
// the response is sent, which counts toward this limit.
export const maxDuration = 300;

/** The Example Work, and the text of the Match Report Requirement it shows. */
const somethingNewRequestSchema = z.object({
  title: z.string(),
  description: z.string(),
  requirement: z.string().min(1),
}) satisfies z.ZodType<SomethingNewInput>;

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
  const deps = { ...letterPlanDeps(supabase, user.id), exampleWorks: documentExampleWorks(supabase, user.id) };
  return letterPlanResponse(await addSomethingNew(deps, id, parsed.body));
}
