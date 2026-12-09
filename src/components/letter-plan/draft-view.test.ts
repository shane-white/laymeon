import { describe, expect, it } from "vitest";
import { draftPlanKey } from "@/lib/letter-plan/draft-key";
import type { Draft, Highlight, LetterPlan } from "@/lib/letter-plan/letter-plan";
import { NO_OPTIONS } from "@/lib/letter-plan/letter-plan";
import { draftSettingsFor, draftState, rewriteReplacesEdits, wordCount } from "./draft-view";

const AT = "2026-11-02T00:00:00.000Z";

function highlight(id: string, key: string): Highlight {
  return {
    id,
    item: { section: "skill", key, label: `${key} label`, line: `${key} line`, hash: "h" },
    requirement: { text: `${key} requirement`, importance: "must_have", category: "skill" },
  };
}

function plan(overrides: Partial<LetterPlan> = {}): LetterPlan {
  return {
    id: "plan-1",
    jobId: "job-1",
    version: 1,
    matchReportGeneratedAt: AT,
    matchReportResumeId: "resume-1",
    highlights: [highlight("h1", "sql"), highlight("h2", "ach")],
    pendingHighlights: [],
    whyThisCompany: "Their payments API.",
    angle: "I ship payments.",
    options: NO_OPTIONS,
    draft: null,
    createdAt: AT,
    updatedAt: AT,
    ...overrides,
  };
}

/** A Draft written from `from` as it is, with the Tone and Length given. */
function draftOf(from: LetterPlan, overrides: Partial<Draft> = {}): Draft {
  const tone = overrides.tone ?? "direct";
  const length = overrides.length ?? "short";
  return {
    text: "Dear team, I ship payments.",
    tone,
    length,
    planKey: draftPlanKey(from, { tone, length }),
    edited: false,
    writtenAt: AT,
    ...overrides,
  };
}

describe("draftSettingsFor", () => {
  it("starts a plan without a Draft on Warm and Standard", () => {
    expect(draftSettingsFor(plan(), null)).toEqual({ tone: "warm", length: "standard" });
  });

  it("starts on the Tone and Length the Draft was written with", () => {
    const p = plan();
    expect(draftSettingsFor(plan({ draft: draftOf(p, { tone: "formal", length: "short" }) }), null)).toEqual({
      tone: "formal",
      length: "short",
    });
  });

  it("starts on the Tone and Length of a Draft being written, even over the last one's", () => {
    const p = plan();
    expect(draftSettingsFor(plan({ draft: draftOf(p) }), { tone: "warm", length: "standard" })).toEqual({
      tone: "warm",
      length: "standard",
    });
  });
});

describe("draftState", () => {
  const settings = { tone: "direct", length: "short" } as const;

  it("can write a Draft once the plan has two or three Highlights, Why this company and an Angle", () => {
    expect(draftState(plan(), settings).canWrite).toBe(true);
    expect(draftState(plan({ highlights: [highlight("h1", "sql")] }), settings).canWrite).toBe(false);
    expect(draftState(plan({ whyThisCompany: null }), settings).canWrite).toBe(false);
    expect(draftState(plan({ angle: "" }), settings).canWrite).toBe(false);
    expect(draftState(null, settings).canWrite).toBe(false);
  });

  it("doesn't say the plan changed without a Draft, or with one written from the plan and settings as they are", () => {
    expect(draftState(plan(), settings).planChanged).toBe(false);
    const p = plan();
    expect(draftState(plan({ draft: draftOf(p) }), settings).planChanged).toBe(false);
  });

  it("says the plan changed once it did since the Draft was written", () => {
    const p = plan();
    expect(draftState(plan({ draft: draftOf(p), angle: "I scale payments." }), settings).planChanged).toBe(true);
    expect(draftState(plan({ draft: draftOf(p), highlights: [highlight("h1", "sql"), highlight("h3", "go")] }), settings).planChanged).toBe(true);
  });

  it("says the plan changed once the user picks another Tone or Length than the Draft's", () => {
    const p = plan({ draft: draftOf(plan()) });
    expect(draftState(p, { tone: "warm", length: "short" }).planChanged).toBe(true);
    expect(draftState(p, { tone: "direct", length: "standard" }).planChanged).toBe(true);
  });
});

describe("rewriteReplacesEdits", () => {
  const draft = draftOf(plan());

  it("doesn't warn for a Draft as it was written", () => {
    expect(rewriteReplacesEdits(draft, draft.text)).toBe(false);
  });

  it("warns once the user's edits are saved", () => {
    expect(rewriteReplacesEdits({ ...draft, edited: true }, draft.text)).toBe(true);
  });

  it("warns for edits typed but not saved yet", () => {
    expect(rewriteReplacesEdits(draft, `${draft.text} Thanks!`)).toBe(true);
  });
});

describe("wordCount", () => {
  it("counts words across lines and paragraphs", () => {
    expect(wordCount("Dear team,\n\nI ship   payments.\nThanks")).toBe(6);
  });

  it("counts none in blank text", () => {
    expect(wordCount("  \n ")).toBe(0);
  });
});
