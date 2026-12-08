import { describe, expect, it } from "vitest";
import { formatLetterPlanForChat } from "./chat";
import { draftPlanKey } from "./draft-key";
import { NO_OPTIONS, type Draft, type Highlight, type LetterPlan } from "./letter-plan";

function highlight(id: string, label: string, line: string, requirement: string): Highlight {
  return {
    id,
    item: { section: "skill", key: `skill:${label}`, label, line, hash: `hash-${id}` },
    requirement: { text: requirement, importance: "must_have", category: "skill" },
  };
}

function plan(overrides: Partial<LetterPlan> = {}): LetterPlan {
  return {
    id: "plan-1",
    jobId: "job-1",
    version: 1,
    matchReportGeneratedAt: "2026-11-02T00:00:00.000Z",
    matchReportResumeId: "resume-1",
    highlights: [
      highlight("h1", "SQL · 4 yrs", "SQL: 4 years writing reporting queries", "Strong SQL"),
      highlight("h2", "Led a launch", "Led the checkout redesign, +12% conversion", "Shipped customer-facing products"),
    ],
    pendingHighlights: [],
    whyThisCompany: "Acme's payments work for small shops.",
    angle: "A data-minded PM who ships.",
    options: NO_OPTIONS,
    draft: null,
    createdAt: "2026-11-03T00:00:00.000Z",
    updatedAt: "2026-11-03T00:00:00.000Z",
    ...overrides,
  };
}

function draft(from: LetterPlan, overrides: Partial<Draft> = {}): Draft {
  return {
    text: "Dear hiring team,\n\nI'd love to join Acme.",
    tone: "warm",
    length: "short",
    planKey: draftPlanKey(from, { tone: "warm", length: "short" }),
    edited: false,
    writtenAt: "2026-11-04T00:00:00.000Z",
    ...overrides,
  };
}

describe("formatLetterPlanForChat", () => {
  it("says the Job has no Letter Plan yet, and leaves out the Draft", () => {
    const text = formatLetterPlanForChat({ plan: null, earlierVersion: null });

    expect(text).toContain("## Letter Plan\nThis Job has no Letter Plan yet.");
    expect(text).not.toContain("## Draft");
  });

  it("lists the Highlights with the Requirement each proves, Why this company and the Angle", () => {
    const text = formatLetterPlanForChat({ plan: plan(), earlierVersion: null });

    expect(text).toContain("### Highlights");
    expect(text).toContain(
      '1. SQL: 4 years writing reporting queries\n   Proves: "Strong SQL" (must have, skill)',
    );
    expect(text).toContain(
      '2. Led the checkout redesign, +12% conversion\n   Proves: "Shipped customer-facing products" (must have, skill)',
    );
    expect(text).toContain("### Why this company\nAcme's payments work for small shops.");
    expect(text).toContain("### Angle\nA data-minded PM who ships.");
    expect(text).toContain("## Draft\nNo Draft yet.");
  });

  it("says which parts aren't chosen yet", () => {
    const text = formatLetterPlanForChat({
      plan: plan({ highlights: [], whyThisCompany: null, angle: null }),
      earlierVersion: null,
    });

    expect(text).toContain("### Highlights\nNone chosen yet (a complete plan has 2 or 3).");
    expect(text).toContain("### Why this company\nNot chosen yet.");
    expect(text).toContain("### Angle\nNot chosen yet.");
  });

  it("lists Example Work added from the plan that isn't a Highlight yet", () => {
    const text = formatLetterPlanForChat({
      plan: plan({
        pendingHighlights: [
          { documentId: "doc-1", title: "Pricing study", requirement: { text: "Pricing experience", importance: "nice_to_have", category: "experience" } },
        ],
      }),
      earlierVersion: null,
    });

    expect(text).toContain('- Pricing study, for "Pricing experience": becomes a Highlight when the Career Story Rebuild finishes.');
  });

  it("says when the plan is an Earlier version, and why", () => {
    const text = formatLetterPlanForChat({
      plan: plan(),
      earlierVersion: { matchReportRerun: true, resumeSwitched: false, highlights: { h1: ["item_changed"], h2: ["item_gone", "requirement_gone"] } },
    });

    expect(text).toContain("This Letter Plan (and its Draft) is an Earlier version:");
    expect(text).toContain("- The Match Report has been rerun since the plan was made.");
    expect(text).toContain("1. SQL: 4 years writing reporting queries [Earlier version: its Career Story item has changed since]");
    expect(text).toContain(
      "2. Led the checkout redesign, +12% conversion [Earlier version: its Career Story item is gone; the Match Report no longer has its Requirement]",
    );
  });

  it("says when the plan was made from another Resume's Match Report", () => {
    const text = formatLetterPlanForChat({ plan: plan(), earlierVersion: { matchReportRerun: false, resumeSwitched: true, highlights: {} } });

    expect(text).toContain("- The Job has switched Resume since the plan was made, so the plan was made from another Resume's Match Report.");
    expect(text).not.toContain("rerun");
  });

  it("doesn't call a current plan an Earlier version", () => {
    expect(formatLetterPlanForChat({ plan: plan(), earlierVersion: null })).not.toContain("Earlier version");
  });

  it("shows the Draft with its Tone and Length", () => {
    const current = plan();
    const text = formatLetterPlanForChat({ plan: { ...current, draft: draft(current) }, earlierVersion: null });

    expect(text).toContain("## Draft\nTone: Warm. Length: Short (about 200 words). Written from the plan as it is now.");
    expect(text).toContain("<draft>\nDear hiring team,\n\nI'd love to join Acme.\n</draft>");
  });

  it("says when the user has edited the Draft, and when the plan has changed since it was written", () => {
    const current = plan();
    const text = formatLetterPlanForChat({
      plan: { ...current, angle: "A new Angle.", draft: draft(current, { edited: true, tone: "formal", length: "standard" }) },
      earlierVersion: null,
    });

    expect(text).toContain("Tone: Formal. Length: Standard (about 350 words).");
    expect(text).toContain("The user has edited it since it was written.");
    expect(text).toContain("The plan has changed since it was written, so it may not match the plan above.");
  });
});
