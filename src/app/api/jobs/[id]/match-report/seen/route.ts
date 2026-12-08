import type { NextRequest } from "next/server";
import { requestBody, signedInUser, unauthorized } from "@/lib/http";
import { matchReportDeps } from "@/lib/match-report/deps";
import { matchReportResponse, seenRequestSchema } from "@/lib/match-report/http";
import { markSeen } from "@/lib/match-report/lifecycle";

type Params = { params: Promise<{ id: string }> };

/**
 * Records that the Job's Match Report's arrival panel was shown, so it doesn't
 * play again on any device. The JSON body is the shown run's `{ generatedAt }`:
 * if the report was run again since, or the Job's Resume changed, the newer
 * one still plays (409).
 */
export async function POST(request: NextRequest, { params }: Params) {
  const { supabase, user } = await signedInUser();
  if (!user) return unauthorized();
  const parsed = await requestBody(request, seenRequestSchema);
  if (!parsed.ok) return parsed.response;
  const { id } = await params;
  return matchReportResponse(await markSeen(matchReportDeps(supabase, user.id), id, parsed.body.generatedAt));
}
