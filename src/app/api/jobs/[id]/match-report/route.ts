import type { NextRequest } from "next/server";
import { signedInUser, unauthorized } from "@/lib/http";
import { matchReportDeps } from "@/lib/match-report/deps";
import { matchReportResponse } from "@/lib/match-report/http";
import { getMatchReport, runMatchReport } from "@/lib/match-report/lifecycle";

// Running a Match Report makes two Claude calls in a row (each can retry
// once) around a quick Jev request, so it can take several minutes.
export const maxDuration = 300;

type Params = { params: Promise<{ id: string }> };

/** The Job's Match Report: the one for the Job's Resume, and how it stands. */
export async function GET(_request: NextRequest, { params }: Params) {
  const { supabase, user } = await signedInUser();
  if (!user) return unauthorized();
  const { id } = await params;
  return matchReportResponse(await getMatchReport(matchReportDeps(supabase, user.id), id));
}

/** Runs a Match Report for the Job's current Resume, replacing that pair's. */
export async function POST(_request: NextRequest, { params }: Params) {
  const { supabase, user } = await signedInUser();
  if (!user) return unauthorized();
  const { id } = await params;
  return matchReportResponse(await runMatchReport(matchReportDeps(supabase, user.id), id));
}
