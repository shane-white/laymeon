import { describe, expect, it } from "vitest";
import { draftPlanKey, planChangedSinceDraft } from "./draft-key";
import type { Draft, Highlight, LetterPlan } from "./letter-plan";

function highlight(id: string, hash: string, requirement = "5+ years of SQL"): Highlight {
  return {
    id,
    item: { section: "skill", key: id, label: id, line: `${id} line`, hash },
    requirement: { text: requirement, importance: "must_have", category: "experience" },
  };
}

type KeyedPlan = Pick<LetterPlan, "highlights" | "whyThisCompany" | "angle" | "draft">;

function plan(overrides: Partial<KeyedPlan> = {}): KeyedPlan {
  return {
    highlights: [highlight("sql", "h1"), highlight("pm", "h2", "Led a team")],
    whyThisCompany: "Their payments API.",
    angle: "I ship payments.",
    draft: null,
    ...overrides,
  };
}

const warmShort = { tone: "warm", length: "short" } as const;

function written(from: KeyedPlan, settings = warmShort, edited = false): KeyedPlan {
  const draft: Draft = { text: "Dear Acme", ...settings, planKey: draftPlanKey(from, settings), edited, writtenAt: "2026-12-01T00:00:00.000Z" };
  return { ...from, draft };
}

describe("planChangedSinceDraft", () => {
  it("is false without a Draft", () => {
    expect(planChangedSinceDraft(plan())).toBe(false);
  });

  it("is false when nothing changed since the Draft was written, even after the user edited it", () => {
    expect(planChangedSinceDraft(written(plan()))).toBe(false);
    expect(planChangedSinceDraft(written(plan(), warmShort, true))).toBe(false);
  });

  it("is true when Why this company or the Angle changed", () => {
    const p = written(plan());
    expect(planChangedSinceDraft({ ...p, whyThisCompany: "Their docs." })).toBe(true);
    expect(planChangedSinceDraft({ ...p, angle: "I build things." })).toBe(true);
  });

  it("is true when a Highlight was added, removed, reordered or tied to another Requirement", () => {
    const p = written(plan());
    const [a, b] = p.highlights;
    expect(planChangedSinceDraft({ ...p, highlights: [a] })).toBe(true);
    expect(planChangedSinceDraft({ ...p, highlights: [a, b, highlight("ux", "h3")] })).toBe(true);
    expect(planChangedSinceDraft({ ...p, highlights: [b, a] })).toBe(true);
    expect(planChangedSinceDraft({ ...p, highlights: [a, { ...b, requirement: { ...b.requirement, text: "Other" } }] })).toBe(true);
  });

  it("is true when a Highlight's Career Story item changed", () => {
    const p = written(plan());
    const [a, b] = p.highlights;
    expect(planChangedSinceDraft({ ...p, highlights: [a, { ...b, item: { ...b.item, hash: "h2-changed" } }] })).toBe(true);
  });

  it("is false when a Highlight is the same item again under a new ID", () => {
    const p = written(plan());
    const [a, b] = p.highlights;
    expect(planChangedSinceDraft({ ...p, highlights: [a, { ...b, id: "readded" }] })).toBe(false);
  });

  it("compares against the Tone and Length the user has chosen, if given", () => {
    const p = written(plan());
    expect(planChangedSinceDraft(p, warmShort)).toBe(false);
    expect(planChangedSinceDraft(p, { tone: "formal", length: "short" })).toBe(true);
    expect(planChangedSinceDraft(p, { tone: "warm", length: "standard" })).toBe(true);
  });
});
