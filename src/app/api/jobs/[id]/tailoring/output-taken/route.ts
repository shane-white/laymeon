import { tailoringDeps } from "@/lib/tailoring/deps";
import { tailoringResponse } from "@/lib/tailoring/http";
import { signedInUser, unauthorized } from "@/lib/http";
import { takeOutput } from "@/lib/tailoring/lifecycle";
import type { NextRequest } from "next/server";

type Params = { params: Promise<{ id: string }> };

/**
 * Records that the user took an output (Copy prompt or Download Markdown)
 * with at least one edit from the Job's Tailoring. The response is the
 * Tailoring, as for GET on the Tailoring.
 */
export async function POST(_request: NextRequest, { params }: Params) {
  const { supabase, user } = await signedInUser();
  if (!user) return unauthorized();
  const { id } = await params;
  return tailoringResponse(await takeOutput(tailoringDeps(supabase, user.id), id));
}
