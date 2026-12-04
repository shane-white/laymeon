import { type NextRequest } from "next/server";
import { requestBody, signedInUser, unauthorized } from "@/lib/http";
import { editDraft, writeDraft } from "@/lib/letter-plan/draft";
import { draftDeps } from "@/lib/letter-plan/draft-deps";
import { editDraftRequestSchema, writeDraftRequestSchema } from "@/lib/letter-plan/draft-http";
import { letterPlanResponse } from "@/lib/letter-plan/http";

type Params = { params: Promise<{ id: string }> };

/** Writing a Draft is one Claude call. */
export const maxDuration = 60;

/**
 * Writes (or rewrites) the Job's Draft from its complete Letter Plan. The
 * JSON body is `{ tone, length, replaceEdits? }`; a Draft the user edited is
 * only replaced with `replaceEdits: true` (otherwise 409, kind
 * `draft_edited`). The response is the plan, as for GET on the Letter Plan.
 */
export async function POST(request: NextRequest, { params }: Params) {
  const { supabase, user } = await signedInUser();
  if (!user) return unauthorized();
  const { id } = await params;
  const parsed = await requestBody(request, writeDraftRequestSchema);
  if (!parsed.ok) return parsed.response;
  return letterPlanResponse(await writeDraft(draftDeps(supabase, user.id), id, parsed.body));
}

/** Saves the user's edit to the Job's Draft. The JSON body is `{ text }`; the response is the plan. */
export async function PATCH(request: NextRequest, { params }: Params) {
  const { supabase, user } = await signedInUser();
  if (!user) return unauthorized();
  const { id } = await params;
  const parsed = await requestBody(request, editDraftRequestSchema);
  if (!parsed.ok) return parsed.response;
  return letterPlanResponse(await editDraft(draftDeps(supabase, user.id), id, parsed.body.text));
}
