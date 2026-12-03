import { describe, expect, it } from "vitest";
import { getRoute, type RouteInput, type RouteMatchReport, type RouteTailoring } from "./route";
import { requirement } from "@/lib/tailoring/testing";
import type { OverallLabel } from "@/lib/match-report/schema";

/** A Match Report made from the Job's Resume as it is now, already seen. */
function report(label: OverallLabel, overrides: Partial<RouteMatchReport> = {}): RouteMatchReport {
  return {
    report: {
      overall: { label, reason: "", topFixes: [] },
      requirements: [
        requirement("SQL", { match: "strong" }),
        requirement("Roadmaps", { match: "partial" }),
        requirement("Kotlin", { match: "missing" }),
      ],
    },
    generatedAt: "2026-11-02T00:00:00.000Z",
    seenAt: "2026-11-02T00:05:00.000Z",
    ...overrides,
  };
}

/** A Job with a Resume and nothing else: no Match Report, Tailoring or Interview Prep. */
function input(overrides: Partial<RouteInput> = {}): RouteInput {
  return {
    jobStatus: "interested",
    matchReportFreshness: "current",
    matchReport: null,
    hasOlderAnalysis: false,
    matchRun: "idle",
    tailoring: null,
    tailoringPreparing: false,
    interviewPrep: null,
    ...overrides,
  };
}

describe("getRoute", () => {
  it("has nothing started on a new Job, and Match is the next Stop", () => {
    expect(getRoute(input())).toEqual({
      match: { state: { kind: "not_run" }, finished: false },
      suggestions: { state: { kind: "waiting_on_match" }, finished: false },
      interviewPrep: { state: { kind: "not_started" }, finished: false },
      nextStop: "match",
      nextStep: null,
      highPoint: null,
      playArrival: false,
      line: { match: false, suggestions: false, interview_prep: false },
    });
  });
});

describe("the Match Stop", () => {
  const match = (overrides: Partial<RouteInput>) => getRoute(input(overrides)).match;

  it("is rated, and finished, for a report made from the Job's Resume now", () => {
    expect(match({ matchReport: report("strong") })).toEqual({ state: { kind: "rated", label: "strong" }, finished: true });
  });

  it("is an Earlier version, not finished, once the Resume has changed", () => {
    expect(match({ matchReport: report("strong"), matchReportFreshness: "earlier_version" })).toEqual({
      state: { kind: "earlier_version", label: "strong" },
      finished: false,
    });
  });

  it("is made from another Resume, not finished, once the Job uses a different Resume", () => {
    expect(match({ matchReport: report("weak"), matchReportFreshness: "other_resume" })).toEqual({
      state: { kind: "other_resume", label: "weak" },
      finished: false,
    });
  });

  it("isn't finished while it isn't known whether the report is current", () => {
    expect(match({ matchReport: report("strong"), matchReportFreshness: "unknown" }).finished).toBe(false);
  });

  it("is an older analysis for a Job with only the free-text analysis", () => {
    expect(match({ hasOlderAnalysis: true })).toEqual({ state: { kind: "older_analysis" }, finished: false });
  });

  it("shows a run in the page over the saved report", () => {
    expect(match({ matchReport: report("strong"), matchRun: "running" })).toEqual({ state: { kind: "running" }, finished: false });
    expect(match({ matchRun: "failed" })).toEqual({ state: { kind: "failed" }, finished: false });
  });
});

/** A Tailoring with one item per decision status given. */
function tailoring(statuses: string[], overrides: Partial<RouteTailoring> = {}): RouteTailoring {
  return {
    items: statuses.map((status) => ({ decision: { status } as RouteTailoring["items"][number]["decision"] })),
    earlierVersion: false,
    outputTaken: false,
    ...overrides,
  };
}

describe("the Suggestions Stop", () => {
  const suggestions = (overrides: Partial<RouteInput>) => getRoute(input(overrides)).suggestions;

  it("waits on Match until there's a rated report", () => {
    expect(suggestions({ hasOlderAnalysis: true })).toEqual({ state: { kind: "waiting_on_match" }, finished: false });
    expect(suggestions({ matchRun: "running" })).toEqual({ state: { kind: "waiting_on_match" }, finished: false });
  });

  it("is not started, with the Requirements to strengthen, before a Tailoring", () => {
    expect(suggestions({ matchReport: report("strong") })).toEqual({
      state: { kind: "not_started", toStrengthen: 2 },
      finished: false,
    });
  });

  it("has nothing to tailor for a Perfect match, which counts as done", () => {
    expect(suggestions({ matchReport: report("perfect") })).toEqual({ state: { kind: "nothing_to_tailor" }, finished: true });
  });

  it("is preparing while a Tailoring is being started", () => {
    expect(suggestions({ matchReport: report("strong"), tailoringPreparing: true })).toEqual({
      state: { kind: "preparing" },
      finished: false,
    });
  });

  it("is preparing while a new Tailoring is started over an Earlier version", () => {
    expect(
      suggestions({ matchReport: report("strong"), tailoring: tailoring(["accepted"], { earlierVersion: true }), tailoringPreparing: true }),
    ).toEqual({ state: { kind: "preparing" }, finished: false });
  });

  it("counts the Suggestions left to decide", () => {
    expect(suggestions({ matchReport: report("strong"), tailoring: tailoring(["undecided", "accepted", "undecided"]) })).toEqual({
      state: { kind: "to_decide", count: 2 },
      finished: false,
    });
  });

  it("is finished once every Suggestion is decided", () => {
    expect(suggestions({ matchReport: report("strong"), tailoring: tailoring(["accepted", "rejected", "skipped"]) })).toEqual({
      state: { kind: "all_decided" },
      finished: true,
    });
  });

  it("has nothing to tailor when the Tailoring has no items", () => {
    expect(suggestions({ matchReport: report("strong"), tailoring: tailoring([]) })).toEqual({
      state: { kind: "nothing_to_tailor" },
      finished: true,
    });
  });

  it("stays finished after an output was taken, even with Suggestions left to decide", () => {
    expect(
      suggestions({ matchReport: report("strong"), tailoring: tailoring(["undecided"], { outputTaken: true }) }),
    ).toEqual({ state: { kind: "to_decide", count: 1 }, finished: true });
  });

  it("is an Earlier version, not finished, once the Match Report was rerun", () => {
    expect(
      suggestions({ matchReport: report("strong"), tailoring: tailoring(["accepted"], { earlierVersion: true, outputTaken: true }) }),
    ).toEqual({ state: { kind: "earlier_version" }, finished: false });
  });

  it("follows Match when the report is an Earlier version or made from another Resume", () => {
    expect(suggestions({ matchReport: report("strong"), matchReportFreshness: "earlier_version" })).toEqual({
      state: { kind: "earlier_version" },
      finished: false,
    });
    expect(suggestions({ matchReport: report("perfect"), matchReportFreshness: "other_resume" })).toEqual({
      state: { kind: "other_resume" },
      finished: false,
    });
  });
});

describe("the Interview Prep Stop", () => {
  const interviewPrep = (prep: RouteInput["interviewPrep"]) => getRoute(input({ interviewPrep: prep })).interviewPrep;
  const researched = { status: "ready" as const, researchedAt: "2026-11-10T00:00:00.000Z" };
  const never = { status: "not_started" as const, researchedAt: null };

  it("is not started before the first Prepare", () => {
    expect(interviewPrep({ sections: [never, never, never], hintsEarlierVersion: false })).toEqual({
      state: { kind: "not_started" },
      finished: false,
    });
  });

  it("is researching while the first research runs", () => {
    const researching = { status: "researching" as const, researchedAt: null };
    expect(interviewPrep({ sections: [researching, researching, never], hintsEarlierVersion: false })).toEqual({
      state: { kind: "researching" },
      finished: false,
    });
  });

  it("is ready, and finished, once research is ready", () => {
    expect(interviewPrep({ sections: [researched, researched, never], hintsEarlierVersion: false })).toEqual({
      state: { kind: "ready" },
      finished: true,
    });
  });

  it("stays ready, and finished, while one section is researched again", () => {
    const researching = { status: "researching" as const, researchedAt: "2026-11-10T00:00:00.000Z" };
    expect(interviewPrep({ sections: [researched, researching, never], hintsEarlierVersion: false })).toEqual({
      state: { kind: "ready" },
      finished: true,
    });
    expect(interviewPrep({ sections: [researching], hintsEarlierVersion: true })).toEqual({
      state: { kind: "hints_earlier_version" },
      finished: true,
    });
  });

  it("keeps a failed refresh's earlier research ready", () => {
    const failedRefresh = { status: "failed" as const, researchedAt: "2026-11-10T00:00:00.000Z" };
    expect(interviewPrep({ sections: [failedRefresh, never, never], hintsEarlierVersion: false }).finished).toBe(true);
  });

  it("stays finished when hints are an Earlier version", () => {
    expect(interviewPrep({ sections: [researched], hintsEarlierVersion: true })).toEqual({
      state: { kind: "hints_earlier_version" },
      finished: true,
    });
  });
});

describe("the next Stop", () => {
  const nextStop = (overrides: Partial<RouteInput>) => getRoute(input(overrides)).nextStop;
  const ready = { sections: [{ status: "ready" as const, researchedAt: "2026-11-10T00:00:00.000Z" }], hintsEarlierVersion: false };

  it("is Suggestions once Match is finished", () => {
    expect(nextStop({ matchReport: report("strong") })).toBe("suggestions");
  });

  it("is Interview Prep for a Perfect match", () => {
    expect(nextStop({ matchReport: report("perfect") })).toBe("interview_prep");
  });

  it("goes back to the first unfinished Stop", () => {
    expect(nextStop({ matchReport: report("strong"), matchReportFreshness: "earlier_version", interviewPrep: ready })).toBe(
      "match",
    );
  });

  it("is null once every Stop is finished", () => {
    expect(nextStop({ matchReport: report("perfect"), interviewPrep: ready })).toBeNull();
  });
});

describe("the arrival panel", () => {
  const plays = (overrides: Partial<RouteInput>) => getRoute(input(overrides)).playArrival;

  it("plays for a new Strong or Perfect report that wasn't seen", () => {
    expect(plays({ matchReport: report("strong", { seenAt: null }) })).toBe(true);
    expect(plays({ matchReport: report("perfect", { seenAt: null }) })).toBe(true);
  });

  it("doesn't play again once seen", () => {
    expect(plays({ matchReport: report("strong") })).toBe(false);
  });

  it("plays again for a rerun made after it was last seen", () => {
    expect(plays({ matchReport: report("strong", { generatedAt: "2026-11-09T00:00:00.000Z" }) })).toBe(true);
  });

  it("doesn't play while it isn't known whether the report is current", () => {
    expect(plays({ matchReport: report("strong", { seenAt: null }), matchReportFreshness: "unknown" })).toBe(false);
  });

  it("doesn't play for a Partial or Weak match, an Earlier version, or while running", () => {
    expect(plays({ matchReport: report("partial", { seenAt: null }) })).toBe(false);
    expect(plays({ matchReport: report("strong", { seenAt: null }), matchReportFreshness: "earlier_version" })).toBe(false);
    expect(plays({ matchReport: report("strong", { seenAt: null }), matchRun: "running" })).toBe(false);
  });
});

describe("the next step", () => {
  const nextStep = (overrides: Partial<RouteInput>) => getRoute(input(overrides)).nextStep;

  it("starts tailoring a Strong match, with the Requirements to strengthen", () => {
    expect(nextStep({ matchReport: report("strong") })).toEqual({ kind: "start_tailoring", toStrengthen: 2 });
  });

  it("waits for Suggestions while they're being prepared", () => {
    expect(nextStep({ matchReport: report("strong"), tailoringPreparing: true })).toEqual({ kind: "preparing_suggestions" });
  });

  it("works through the Suggestions left to decide", () => {
    expect(nextStep({ matchReport: report("strong"), tailoring: tailoring(["undecided", "accepted"]) })).toEqual({
      kind: "work_through_suggestions",
      count: 1,
    });
  });

  it("marks a Perfect match on an interested Job as applied", () => {
    expect(nextStep({ matchReport: report("perfect") })).toEqual({ kind: "mark_as_applied" });
  });

  it("prepares for the interview once the Job is applied or interviewing", () => {
    expect(nextStep({ matchReport: report("perfect"), jobStatus: "applied" })).toEqual({ kind: "prepare_for_interview" });
    expect(nextStep({ matchReport: report("perfect"), jobStatus: "interviewing" })).toEqual({ kind: "prepare_for_interview" });
  });

  it("moves a Strong match on once its Suggestions are finished", () => {
    expect(nextStep({ matchReport: report("strong"), tailoring: tailoring(["accepted"]), jobStatus: "applied" })).toEqual({
      kind: "prepare_for_interview",
    });
  });

  it("offers nothing on a closed Job", () => {
    expect(nextStep({ matchReport: report("perfect"), jobStatus: "closed" })).toBeNull();
    expect(nextStep({ matchReport: report("strong"), jobStatus: "closed" })).toBeNull();
    expect(nextStep({ matchReport: report("strong"), tailoring: tailoring(["undecided"]), jobStatus: "closed" })).toBeNull();
  });

  it("offers nothing while it isn't known whether the report is current", () => {
    expect(nextStep({ matchReport: report("strong"), matchReportFreshness: "unknown" })).toBeNull();
  });

  it("offers nothing for a Partial match or an Earlier version", () => {
    expect(nextStep({ matchReport: report("partial") })).toBeNull();
    expect(nextStep({ matchReport: report("strong"), matchReportFreshness: "other_resume" })).toBeNull();
  });
});

describe("the high point", () => {
  const highPoint = (overrides: Partial<RouteInput>) => getRoute(input(overrides)).highPoint;

  it("is the label of a Perfect or Strong match made from the Job's Resume now", () => {
    expect(highPoint({ matchReport: report("perfect") })).toBe("perfect");
    expect(highPoint({ matchReport: report("strong") })).toBe("strong");
  });

  it("is null for a Partial match, an Earlier version, or while currency is unknown", () => {
    expect(highPoint({ matchReport: report("partial") })).toBeNull();
    expect(highPoint({ matchReport: report("strong"), matchReportFreshness: "earlier_version" })).toBeNull();
    expect(highPoint({ matchReport: report("strong"), matchReportFreshness: "unknown" })).toBeNull();
  });
});

describe("the line between Stops", () => {
  const line = (overrides: Partial<RouteInput>) => getRoute(input(overrides)).line;
  const ready = { sections: [{ status: "ready" as const, researchedAt: "2026-11-10T00:00:00.000Z" }], hintsEarlierVersion: false };

  it("fills up to Match once Match is finished", () => {
    expect(line({ matchReport: report("strong") })).toEqual({ match: true, suggestions: false, interview_prep: false });
  });

  it("fills between Suggestions and Interview Prep when both are finished, even if Match isn't", () => {
    expect(
      line({ matchReport: report("strong"), tailoring: tailoring(["accepted"], { outputTaken: true }), interviewPrep: ready, matchRun: "running" }),
    ).toEqual({ match: false, suggestions: false, interview_prep: true });
  });

  it("fills all the way once every Stop is finished", () => {
    expect(line({ matchReport: report("perfect"), interviewPrep: ready })).toEqual({ match: true, suggestions: true, interview_prep: true });
  });
});
