import { describe, expect, it } from "vitest";
import type { Highlight, HighlightCandidate, LetterPlan } from "@/lib/letter-plan/letter-plan";
import { NO_OPTIONS } from "@/lib/letter-plan/letter-plan";
import {
  canGoNext,
  canOpenStep,
  candidatesToWrite,
  autoWrites,
  canUpdatePlan,
  changeNotes,
  defaultRequirement,
  earlierVersionNotice,
  highlightRows,
  openingStep,
  requirementOptions,
  stepPrompt,
  stepTitle,
  writesToStart,
  type PlanChoices,
} from "./view";

const empty: PlanChoices = { highlightCount: 0, whyThisCompany: "", angle: "" };
const complete: PlanChoices = { highlightCount: 2, whyThisCompany: "Their payments API.", angle: "I ship payments." };

describe("the steps", () => {
  it("opens a new plan on Highlights, and a plan on the first part not chosen yet", () => {
    expect(openingStep(empty)).toBe("highlights");
    expect(openingStep({ ...empty, highlightCount: 2 })).toBe("why_this_company");
    expect(openingStep({ ...complete, angle: "  " })).toBe("angle");
  });

  it("titles each step, and asks about the company by name when it's known", () => {
    expect(stepTitle("why_this_company")).toBe("Why this company");
    expect(stepPrompt("why_this_company", "Acme")).toBe("Why this role at Acme? Pick a reason, edit one or write your own.");
    expect(stepPrompt("highlights", null)).toMatch(/^Which experience should this company hear about\?/);
  });

  it("opens a complete plan on the Draft", () => {
    expect(openingStep(complete)).toBe("draft");
  });

  it("allows Next only once the step's part is chosen: two Highlights, or text that isn't blank", () => {
    expect(canGoNext("highlights", { ...empty, highlightCount: 1 })).toBe(false);
    expect(canGoNext("highlights", { ...empty, highlightCount: 2 })).toBe(true);
    expect(canGoNext("why_this_company", { ...complete, whyThisCompany: "   " })).toBe(false);
    expect(canGoNext("why_this_company", complete)).toBe(true);
    expect(canGoNext("angle", { ...complete, angle: "" })).toBe(false);
    expect(canGoNext("angle", complete)).toBe(true);
  });

  it("has no Next on the Draft, the last step", () => {
    expect(canGoNext("draft", complete)).toBe(false);
  });

  it("lets the step headers go back to any step, but not past a part that isn't chosen", () => {
    const twoHighlights = { ...empty, highlightCount: 2 };
    expect(canOpenStep("highlights", "angle", twoHighlights)).toBe(true);
    expect(canOpenStep("why_this_company", "highlights", twoHighlights)).toBe(true);
    expect(canOpenStep("angle", "highlights", twoHighlights)).toBe(false);
    expect(canOpenStep("draft", "highlights", complete)).toBe(true);
  });
});

const REPORT = "2026-11-02T00:00:00.000Z";
const RERUN = "2026-11-20T09:00:00.000Z";

function plan(overrides: Partial<LetterPlan> = {}): LetterPlan {
  return {
    id: "plan-1",
    jobId: "job-1",
    version: 1,
    matchReportGeneratedAt: REPORT,
    matchReportResumeId: "resume-1",
    highlights: [],
    pendingHighlights: [],
    whyThisCompany: null,
    angle: null,
    options: NO_OPTIONS,
    draft: null,
    createdAt: REPORT,
    updatedAt: REPORT,
    ...overrides,
  };
}

const mustHave = (text: string) => ({ text, importance: "must_have" as const, category: "skill" as const });

function candidate(key: string, requirement: string): HighlightCandidate {
  return { item: { section: "skill", key, label: `${key} label` }, requirement: mustHave(requirement), reason: `${key} proves it.` };
}

function highlight(id: string, key: string, requirement: string): Highlight {
  return {
    id,
    item: { section: "skill", key, label: `${key} label`, line: `${key} line`, hash: "h" },
    requirement: mustHave(requirement),
  };
}

describe("highlightRows", () => {
  it("lists the candidates in their ranked order, none chosen", () => {
    const rows = highlightRows(plan({ options: { ...NO_OPTIONS, candidates: [candidate("sql", "SQL"), candidate("ach", "Payments")] } }), null);
    expect(rows).toEqual([
      { id: "skill:sql", section: "skill", key: "sql", label: "sql label", requirement: mustHave("SQL"), reason: "sql proves it.", highlightId: null, changes: [], canChoose: true },
      { id: "skill:ach", section: "skill", key: "ach", label: "ach label", requirement: mustHave("Payments"), reason: "ach proves it.", highlightId: null, changes: [], canChoose: true },
    ]);
  });

  it("marks a chosen candidate with its Highlight, and the Requirement it was chosen for", () => {
    const rows = highlightRows(
      plan({
        highlights: [highlight("h1", "ach", "Fintech experience")],
        options: { ...NO_OPTIONS, candidates: [candidate("sql", "SQL"), candidate("ach", "Payments")] },
      }),
      null,
    );
    expect(rows[1]).toMatchObject({ key: "ach", highlightId: "h1", requirement: mustHave("Fintech experience"), reason: "ach proves it." });
  });

  it("shows chosen Highlights that aren't candidates (anymore) first, with how they changed", () => {
    const rows = highlightRows(
      plan({
        highlights: [highlight("h1", "old", "SQL")],
        options: { ...NO_OPTIONS, candidates: [candidate("sql", "SQL")] },
      }),
      { matchReportRerun: true, resumeSwitched: false, highlights: { h1: ["item_gone", "requirement_gone"] } },
    );
    expect(rows.map((r) => [r.key, r.highlightId, r.changes])).toEqual([
      ["old", "h1", ["item_gone", "requirement_gone"]],
      ["sql", null, []],
    ]);
    expect(rows[0].reason).toBeNull();
  });

  it("lets no more be chosen once the plan has three Highlights", () => {
    const rows = highlightRows(
      plan({
        highlights: [highlight("h1", "a", "SQL"), highlight("h2", "b", "SQL"), highlight("h3", "c", "SQL")],
        options: { ...NO_OPTIONS, candidates: [candidate("a", "SQL"), candidate("d", "SQL")] },
      }),
      null,
    );
    expect(rows.map((r) => [r.key, r.canChoose])).toEqual([
      ["b", true],
      ["c", true],
      ["a", true],
      ["d", false],
    ]);
  });
});

describe("candidatesToWrite", () => {
  const theReport = { generatedAt: REPORT, resumeId: "resume-1" };
  const theRerun = { generatedAt: RERUN, resumeId: "resume-1" };
  const otherResumes = { generatedAt: RERUN, resumeId: "resume-2" };
  const ready = { earlierVersion: null, startBlocker: null, matchReport: theReport };
  const rerun = { earlierVersion: { matchReportRerun: true, resumeSwitched: false, highlights: {} }, startBlocker: null, matchReport: theRerun };
  const switched = { earlierVersion: { matchReportRerun: false, resumeSwitched: true, highlights: {} }, startBlocker: null, matchReport: otherResumes };
  const fromReport = plan({ options: { ...NO_OPTIONS, candidates: [], candidatesFrom: REPORT } });

  it("writes them first when there's no plan, or the plan has none", () => {
    expect(candidatesToWrite({ ...ready, plan: null })).toBe("first");
    expect(candidatesToWrite({ ...ready, plan: plan() })).toBe("first");
  });

  it("writes nothing without a Match Report", () => {
    expect(candidatesToWrite({ ...ready, plan: null, startBlocker: "no_match_report" })).toBeNull();
    // The Job's Match Report as last loaded, e.g. right after switching to a Resume with none.
    expect(candidatesToWrite({ ...ready, plan: null, matchReport: null })).toBeNull();
    expect(candidatesToWrite({ ...switched, plan: fromReport, matchReport: null })).toBeNull();
    expect(candidatesToWrite({ ...rerun, plan: fromReport, matchReport: null })).toBeNull();
  });

  it("keeps the candidates the plan has", () => {
    expect(candidatesToWrite({ ...ready, plan: fromReport })).toBeNull();
  });

  it("writes them again once the Match Report is rerun for the plan's Resume", () => {
    expect(candidatesToWrite({ ...rerun, plan: fromReport })).toBe("again");
    // Written before it was recorded which report they came from: they're from the plan's.
    expect(candidatesToWrite({ ...rerun, plan: plan({ options: { ...NO_OPTIONS, candidates: [] } }) })).toBe("again");
  });

  it("doesn't write them again once the Job switches Resume, or switches back", () => {
    expect(candidatesToWrite({ ...switched, plan: fromReport })).toBeNull();
    expect(candidatesToWrite({ ...ready, plan: fromReport })).toBeNull();
  });

  it("doesn't write them again from another Resume's Match Report while the plan's state is from before the switch", () => {
    // The plan was loaded after a rerun, and the Job's Match Report is already the other Resume's.
    expect(candidatesToWrite({ ...rerun, plan: fromReport, matchReport: otherResumes })).toBeNull();
  });

  it("doesn't write them again once they're from the rerun report", () => {
    expect(candidatesToWrite({ ...rerun, plan: plan({ options: { ...NO_OPTIONS, candidates: [], candidatesFrom: RERUN } }) })).toBeNull();
  });
});

describe("what the tab writes on its own", () => {
  const ready = { earlierVersion: null, startBlocker: null, matchReport: { generatedAt: REPORT, resumeId: "resume-1" } };
  const withCandidates = (overrides: Partial<LetterPlan> = {}) =>
    plan({ options: { ...NO_OPTIONS, candidates: [], candidatesFrom: REPORT }, ...overrides });
  const requests = (writes: ReturnType<typeof autoWrites>) => writes.map((w) => `${w.request}${w.again ? " again" : ""}`);

  it("writes the Highlight candidates when the plan has none, from any step", () => {
    expect(requests(autoWrites({ ...ready, step: "draft", plan: null }))).toEqual(["candidates"]);
  });

  it("writes them again once the Match Report is rerun", () => {
    const rerun = {
      earlierVersion: { matchReportRerun: true, resumeSwitched: false, highlights: {} },
      startBlocker: null,
      matchReport: { generatedAt: RERUN, resumeId: "resume-1" },
    };
    expect(requests(autoWrites({ ...rerun, step: "highlights", plan: withCandidates() }))).toEqual(["candidates again"]);
  });

  it("doesn't write them again after a Resume switch", () => {
    const switched = {
      earlierVersion: { matchReportRerun: false, resumeSwitched: true, highlights: {} },
      startBlocker: null,
      matchReport: { generatedAt: RERUN, resumeId: "resume-2" },
    };
    expect(requests(autoWrites({ ...switched, step: "highlights", plan: withCandidates() }))).toEqual([]);
  });

  it("writes reasons for Why this company when its step opens and the plan has none", () => {
    expect(requests(autoWrites({ ...ready, step: "why_this_company", plan: withCandidates() }))).toEqual(["why-this-company"]);
    expect(requests(autoWrites({ ...ready, step: "highlights", plan: withCandidates() }))).toEqual([]);
    const kept = withCandidates({ options: { ...NO_OPTIONS, candidates: [], whyThisCompany: [] } });
    expect(requests(autoWrites({ ...ready, step: "why_this_company", plan: kept }))).toEqual([]);
  });

  it("writes Angles when their step opens with two Highlights and none written from them", () => {
    const two = [highlight("h1", "sql", "SQL"), highlight("h2", "pay", "Payments")];
    expect(requests(autoWrites({ ...ready, step: "angle", plan: withCandidates({ highlights: two.slice(0, 1) }) }))).toEqual([]);
    expect(requests(autoWrites({ ...ready, step: "angle", plan: withCandidates({ highlights: two }) }))).toEqual(["angles"]);
    const current = withCandidates({
      highlights: two,
      options: { ...NO_OPTIONS, candidates: [], angles: { highlightIds: ["h1", "h2"], options: ["I ship."] } },
    });
    expect(requests(autoWrites({ ...ready, step: "angle", plan: current }))).toEqual([]);
  });

  it("tries each write once, and Angles once per set of Highlights", () => {
    const two = [highlight("h1", "sql", "SQL"), highlight("h2", "pay", "Payments")];
    const first = autoWrites({ ...ready, step: "angle", plan: withCandidates({ highlights: two }) });
    const tried = new Set(first.map((w) => w.attempt));
    expect(writesToStart(first, new Set(), tried)).toEqual([]);
    const other = autoWrites({ ...ready, step: "angle", plan: withCandidates({ highlights: [two[0], highlight("h3", "go", "Go")] }) });
    expect(requests(writesToStart(other, new Set(), tried))).toEqual(["angles"]);
  });

  it("doesn't start a write while one of its kind is running", () => {
    const writes = autoWrites({ ...ready, step: "why_this_company", plan: null });
    expect(requests(writesToStart(writes, new Set(["candidates"]), new Set()))).toEqual(["why-this-company"]);
  });
});

describe("Update the plan", () => {
  it("is offered while updating would change something: a rerun Match Report, or a Highlight's item changed or gone", () => {
    expect(canUpdatePlan({ matchReportRerun: true, resumeSwitched: false, highlights: {} })).toBe(true);
    expect(canUpdatePlan({ matchReportRerun: false, resumeSwitched: false, highlights: { h1: ["item_changed"] } })).toBe(true);
    expect(canUpdatePlan({ matchReportRerun: false, resumeSwitched: false, highlights: { h1: ["item_gone"] } })).toBe(true);
  });

  it("is offered once the Job switches Resume", () => {
    expect(canUpdatePlan({ matchReportRerun: false, resumeSwitched: true, highlights: {} })).toBe(true);
  });

  it("isn't offered when only the user can fix what's left: a Requirement the Match Report no longer lists", () => {
    expect(canUpdatePlan({ matchReportRerun: false, resumeSwitched: false, highlights: { h1: ["requirement_gone"] } })).toBe(false);
  });
});

describe("earlierVersionNotice", () => {
  it("says the plan was made from another Resume's Match Report once the Job switches Resume", () => {
    expect(earlierVersionNotice({ matchReportRerun: false, resumeSwitched: true, highlights: {} })).toBe(
      "This plan was made from another Resume's Match Report: this Job has switched Resume since. Your choices are kept; change what you need.",
    );
    expect(earlierVersionNotice({ matchReportRerun: false, resumeSwitched: true, highlights: { h1: ["requirement_gone"] } })).toBe(
      "This plan was made from another Resume's Match Report: this Job has switched Resume since, and one of your Highlights changed. Your choices are kept; change what you need.",
    );
  });

  it("says the Match Report was run again", () => {
    expect(earlierVersionNotice({ matchReportRerun: true, resumeSwitched: false, highlights: {} })).toBe(
      "The Match Report was run again since you made this plan. Your choices are kept; change what you need.",
    );
  });

  it("counts the Highlights whose Career Story item or Requirement changed", () => {
    expect(earlierVersionNotice({ matchReportRerun: false, resumeSwitched: false, highlights: { h1: ["item_changed"] } })).toBe(
      "One of your Highlights changed since you chose it. Your choices are kept; change what you need.",
    );
    expect(earlierVersionNotice({ matchReportRerun: true, resumeSwitched: false, highlights: { h1: ["item_gone"], h2: ["requirement_gone"] } })).toBe(
      "The Match Report was run again since you made this plan, and two of your Highlights changed. Your choices are kept; change what you need.",
    );
  });
});

describe("changeNotes", () => {
  it("says how a Highlight changed", () => {
    expect(changeNotes(["item_gone", "requirement_gone"])).toEqual([
      "This item is no longer in your Career Story.",
      "The Match Report no longer lists this Requirement.",
    ]);
    expect(changeNotes(["item_changed"])).toEqual(["This item has changed in your Career Story since you chose it."]);
  });
});

describe("Add something new", () => {
  const niceToHave = (text: string) => ({ text, importance: "nice_to_have" as const, category: "skill" as const });
  const requirements = [niceToHave("Kafka"), mustHave("SQL"), mustHave("Payments"), mustHave("Go")];

  it("lists the Requirements must-haves first, keeping the Match Report's order within each", () => {
    expect(requirementOptions(requirements).map((r) => r.text)).toEqual(["SQL", "Payments", "Go", "Kafka"]);
  });

  it("defaults to the first must-have no chosen or pending Highlight covers", () => {
    const p = plan({
      highlights: [highlight("h1", "sql", "SQL")],
      pendingHighlights: [{ documentId: "doc-9", title: "Ledger", requirement: mustHave("Payments") }],
    });
    expect(defaultRequirement(requirements, p)).toBe("Go");
  });

  it("doesn't count an Example Work that didn't become a Highlight as covering its Requirement", () => {
    const p = plan({
      highlights: [highlight("h1", "sql", "SQL")],
      pendingHighlights: [{ documentId: "doc-9", title: "Ledger", requirement: mustHave("Payments"), outcome: "nothing_to_feature" }],
    });
    expect(defaultRequirement(requirements, p)).toBe("Payments");
  });

  it("defaults to the first Requirement left when every must-have is covered, and the first one when all are", () => {
    const covered = plan({ highlights: [highlight("h1", "sql", "SQL"), highlight("h2", "pay", "Payments"), highlight("h3", "go", "Go")] });
    expect(defaultRequirement(requirements, covered)).toBe("Kafka");
    expect(defaultRequirement([mustHave("SQL")], plan({ highlights: [highlight("h1", "sql", "SQL")] }))).toBe("SQL");
    expect(defaultRequirement([], null)).toBeNull();
  });
});
