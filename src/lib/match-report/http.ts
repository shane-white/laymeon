/** Sends a Match Report operation's result from a route, and reads what routes are sent. */
import { NextResponse } from "next/server";
import { z } from "zod";
import type { FailureKind, MatchReportResult, MatchReportState } from "./match-report";

/** What a successful Match Report request sends back. */
export type MatchReportResponse = Omit<MatchReportState, "ok">;

/** The body of a request to mark the Match Report seen: the shown run's `generatedAt`. */
export const seenRequestSchema = z.object({ generatedAt: z.string().min(1) });

const STATUS: Record<FailureKind, number> = {
  not_found: 404,
  no_resume: 400,
  no_job_description: 400,
  step_failed: 502,
  load_failed: 500,
  save_failed: 500,
  conflict: 409,
};

/**
 * A success is sent as a `MatchReportResponse`; a failure as `{ error, kind }`
 * with the status for its kind.
 */
export function matchReportResponse(result: MatchReportResult): NextResponse {
  if (!result.ok) {
    return NextResponse.json({ error: result.message, kind: result.kind }, { status: STATUS[result.kind] });
  }
  const { resume, matchReport, freshness } = result;
  return NextResponse.json({ resume, matchReport, freshness } satisfies MatchReportResponse);
}
