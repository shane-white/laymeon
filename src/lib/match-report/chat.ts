/**
 * The Job's Match Report as context for the Job chat: the one for the Job's
 * Resume, as `getMatchReport` gives it. The chat reads it only.
 */
import { formatMatchReportForPrompt } from "./format";
import type { MatchReportState } from "./match-report";

/** The Job's Match Report, as a `## Match Report` system prompt section. Says so when there's none. */
export function formatMatchReportForChat({ resume, matchReport, freshness }: MatchReportState): string {
  if (!resume) return "## Match Report\nThis Job has no Match Report yet: the user has no Resume for it.";
  const name = `the Job's Resume (${resume.name})`;
  if (!matchReport) return `## Match Report\nThe Job's Resume (${resume.name}) has no Match Report for this Job yet.`;
  const made =
    freshness === "earlier_version"
      ? `This Match Report is an Earlier version: ${name} has changed since it was made.`
      : `Made from ${name} as it is now.`;
  return `## Match Report\n${made}\n\n${formatMatchReportForPrompt(matchReport.report)}`;
}
