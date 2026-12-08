import { describe, expect, it } from "vitest";
import { formatMatchReportForChat } from "./chat";
import type { MatchReportState } from "./match-report";
import { emptyMatchReport } from "./testing";

function state(overrides: Partial<MatchReportState> = {}): MatchReportState {
  const report = emptyMatchReport();
  report.overall.reason = "Strong on SQL, light on payments.";
  return {
    ok: true,
    resume: { id: "resume-1", name: "PM Resume" },
    matchReport: { report, generatedAt: "2026-11-02T00:00:00.000Z", resumeId: "resume-1", seenAt: null },
    freshness: "current",
    ...overrides,
  };
}

describe("formatMatchReportForChat", () => {
  it("gives the Match Report for the Job's Resume", () => {
    const text = formatMatchReportForChat(state());
    expect(text).toMatch(/^## Match Report\n/);
    expect(text).toContain("Made from the Job's Resume (PM Resume) as it is now.");
    expect(text).toContain("Strong on SQL, light on payments.");
  });

  it("says when the Match Report is an Earlier version of the Job's Resume", () => {
    const text = formatMatchReportForChat(state({ freshness: "earlier_version" }));
    expect(text).toContain(
      "This Match Report is an Earlier version: the Job's Resume (PM Resume) has changed since it was made.",
    );
    expect(text).not.toContain("as it is now");
    expect(text).toContain("Strong on SQL, light on payments.");
  });

  it("says when the Job's Resume has no Match Report", () => {
    expect(formatMatchReportForChat(state({ matchReport: null, freshness: "none" }))).toBe(
      "## Match Report\nThe Job's Resume (PM Resume) has no Match Report for this Job yet.",
    );
  });

  it("says when the Job has no Resume", () => {
    expect(formatMatchReportForChat(state({ resume: null, matchReport: null, freshness: "none" }))).toBe(
      "## Match Report\nThis Job has no Match Report yet: the user has no Resume for it.",
    );
  });
});
