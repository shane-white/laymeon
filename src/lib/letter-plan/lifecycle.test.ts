import { describe, expect, it } from "vitest";
import { careerStoryItem } from "@/lib/profile/career-story-hash";
import { changeLetterPlan, getLetterPlan, isComplete } from "./lifecycle";
import type { LetterPlan, LetterPlanJob } from "./letter-plan";
import {
  careerStory,
  letterPlanJob,
  memoryCareerStory,
  memoryJobs,
  memoryLetterPlanStore,
  requirement,
  withReport,
} from "./testing";

function setup(job: LetterPlanJob = letterPlanJob()) {
  const jobs = memoryJobs(job);
  const store = memoryLetterPlanStore();
  const careerStory = memoryCareerStory();
  return { deps: { jobs, store, careerStory }, jobs, store, careerStory };
}

describe("getLetterPlan", () => {
  it("has no plan before one is made, and says one can be made", async () => {
    const { deps } = setup();
    expect(await getLetterPlan(deps, "job-1")).toEqual({
      ok: true,
      plan: null,
      earlierVersion: null,
      startBlocker: null,
      jobTitle: "Product Manager",
      company: "Acme",
    });
  });

  it("says a plan needs the Job's Match Report", async () => {
    const { deps } = setup(letterPlanJob({ matchReport: null }));
    expect(await getLetterPlan(deps, "job-1")).toMatchObject({ ok: true, plan: null, startBlocker: "no_match_report" });
  });

  it("fails when there's no such Job", async () => {
    const { deps } = setup();
    expect(await getLetterPlan(deps, "job-2")).toMatchObject({ ok: false, kind: "not_found" });
  });

  it("fails without throwing when the Job or plan can't be loaded", async () => {
    expect(await getLetterPlan({ ...setup().deps, jobs: memoryJobs(new Error("down")) }, "job-1")).toMatchObject({
      ok: false,
      kind: "load_failed",
    });
    expect(await getLetterPlan({ ...setup().deps, store: memoryLetterPlanStore({ failFind: true }) }, "job-1")).toMatchObject({
      ok: false,
      kind: "load_failed",
    });
  });
});

describe("changeLetterPlan", () => {
  it("makes the plan on the first change, from the Job's current Match Report", async () => {
    const { deps } = setup();
    const result = await changeLetterPlan(deps, "job-1", { kind: "why_this_company", text: "  Their payments API is the one I use.  " });
    expect(result).toMatchObject({
      ok: true,
      plan: {
        jobId: "job-1",
        matchReportGeneratedAt: "2026-11-02T00:00:00.000Z",
        highlights: [],
        pendingHighlights: [],
        whyThisCompany: "Their payments API is the one I use.",
        angle: null,
        suggestions: { candidates: null, whyThisCompany: null, angles: null },
        draft: null,
      },
    });
    expect(await getLetterPlan(deps, "job-1")).toEqual(result);
  });

  it("can't make a plan without the Job's Match Report", async () => {
    const { deps, store } = setup(letterPlanJob({ matchReport: null }));
    expect(await changeLetterPlan(deps, "job-1", { kind: "angle", text: "I ship payments." })).toMatchObject({
      ok: false,
      kind: "no_match_report",
    });
    expect(store.plans()).toEqual([]);
  });

  it("clears a part set to empty text, and refuses text that's too long", async () => {
    const { deps } = setup();
    await changeLetterPlan(deps, "job-1", { kind: "angle", text: "I ship payments." });
    expect(await changeLetterPlan(deps, "job-1", { kind: "angle", text: "   " })).toMatchObject({ ok: true, plan: { angle: null } });
    expect(await changeLetterPlan(deps, "job-1", { kind: "angle", text: "x".repeat(301) })).toMatchObject({
      ok: false,
      kind: "invalid_change",
    });
  });

  it("keeps a change another request saved to another part in the meantime", async () => {
    const { deps, store } = setup();
    await changeLetterPlan(deps, "job-1", { kind: "angle", text: "I ship payments." });
    store.raceNextUpdate(() => changeLetterPlan(deps, "job-1", { kind: "angle", text: "I ship payments fast." }));
    const result = await changeLetterPlan(deps, "job-1", { kind: "why_this_company", text: "Their API." });
    expect(result).toMatchObject({ ok: true, plan: { angle: "I ship payments fast.", whyThisCompany: "Their API." } });
  });

  it("gives up when the plan keeps changing", async () => {
    const { deps, store } = setup();
    await changeLetterPlan(deps, "job-1", { kind: "angle", text: "I ship payments." });
    for (let i = 0; i < 4; i++) store.raceNextUpdate(async () => store.touch());
    expect(await changeLetterPlan(deps, "job-1", { kind: "why_this_company", text: "Their API." })).toMatchObject({
      ok: false,
      kind: "conflict",
    });
  });

  it("uses the plan another request made first", async () => {
    const { deps, store } = setup();
    const create = store.create;
    store.create = async (plan) => {
      await create({ ...plan, angle: "Made first." });
      return create(plan);
    };
    expect(await changeLetterPlan(deps, "job-1", { kind: "why_this_company", text: "Their API." })).toMatchObject({
      ok: true,
      plan: { angle: "Made first.", whyThisCompany: "Their API." },
    });
    expect(store.plans()).toHaveLength(1);
  });

  it("fails without throwing when the plan can't be saved", async () => {
    const deps = { ...setup().deps, store: memoryLetterPlanStore({ failCreate: true }) };
    expect(await changeLetterPlan(deps, "job-1", { kind: "angle", text: "A" })).toMatchObject({ ok: false, kind: "save_failed" });
    const failing = memoryLetterPlanStore({ failUpdate: true });
    expect(await changeLetterPlan({ ...deps, store: failing }, "job-1", { kind: "angle", text: "A" })).toMatchObject({
      ok: false,
      kind: "save_failed",
    });
  });
});

describe("changing Highlights", () => {
  function withStory() {
    const story = careerStory();
    const job = withReport(letterPlanJob(), {
      requirements: [
        requirement("5+ years of SQL", { importance: "must_have", category: "skill", match: "strong" }),
        requirement("Payments domain", { importance: "nice_to_have", category: "experience", match: "partial" }),
        requirement("Team lead", { importance: "must_have", category: "experience" }),
        requirement("Billing", { importance: "nice_to_have", category: "experience" }),
      ],
    });
    const { deps, store, careerStory: memory } = setup(job);
    memory.set(story.profile);
    return { deps, store, story, memory };
  }

  const add = (ref: { section: string; key: string }, requirement: string) =>
    ({ kind: "add_highlight", section: ref.section as "skill", key: ref.key, requirement }) as const;

  it("features a Career Story item, keeping a copy of it and of the Requirement it proves", async () => {
    const { deps, story } = withStory();
    const sql = story.ref("skill", "SQL");
    const result = await changeLetterPlan(deps, "job-1", add(sql, "5+ years of SQL"));
    const expected = careerStoryItem(story.profile, "skill", sql.key)!;
    expect(result).toMatchObject({
      ok: true,
      plan: {
        highlights: [
          {
            id: expect.any(String),
            item: { section: "skill", key: sql.key, label: expected.label, line: expected.line, hash: expected.hash },
            requirement: { text: "5+ years of SQL", importance: "must_have", category: "skill" },
          },
        ],
      },
    });
  });

  it("removes a Highlight", async () => {
    const { deps, story } = withStory();
    await changeLetterPlan(deps, "job-1", add(story.ref("skill", "SQL"), "5+ years of SQL"));
    const second = await changeLetterPlan(deps, "job-1", add(story.ref("skill", "Payments"), "Payments domain"));
    const [first] = second.ok ? second.plan!.highlights : [];
    const result = await changeLetterPlan(deps, "job-1", { kind: "remove_highlight", highlightId: first.id });
    expect(result).toMatchObject({ ok: true, plan: { highlights: [{ requirement: { text: "Payments domain" } }] } });
    expect(await changeLetterPlan(deps, "job-1", { kind: "remove_highlight", highlightId: first.id })).toMatchObject({
      ok: false,
      kind: "not_found",
    });
  });

  it("refuses an item the Career Story doesn't have, a Requirement the Match Report doesn't have, or an item already featured", async () => {
    const { deps, story } = withStory();
    const sql = story.ref("skill", "SQL");
    expect(await changeLetterPlan(deps, "job-1", { ...add(sql, "5+ years of SQL"), key: "no-such-skill" })).toMatchObject({
      ok: false,
      kind: "invalid_change",
    });
    expect(await changeLetterPlan(deps, "job-1", add(sql, "Cooking"))).toMatchObject({ ok: false, kind: "invalid_change" });
    await changeLetterPlan(deps, "job-1", add(sql, "5+ years of SQL"));
    expect(await changeLetterPlan(deps, "job-1", add(sql, "Payments domain"))).toMatchObject({ ok: false, kind: "invalid_change" });
  });

  it("features at most three items", async () => {
    const { deps, story } = withStory();
    await changeLetterPlan(deps, "job-1", add(story.ref("skill", "SQL"), "5+ years of SQL"));
    await changeLetterPlan(deps, "job-1", add(story.ref("skill", "Payments"), "Payments domain"));
    await changeLetterPlan(deps, "job-1", add(story.ref("position", "Product Manager"), "Team lead"));
    expect(
      await changeLetterPlan(deps, "job-1", add(story.ref("accomplishment", "Built ACH payouts for invoice payments"), "Billing")),
    ).toMatchObject({ ok: false, kind: "invalid_change", message: expect.stringContaining("three") });
  });

  it("needs the Career Story to feature an item", async () => {
    const { deps, story, memory } = withStory();
    const sql = story.ref("skill", "SQL");
    memory.set(null);
    expect(await changeLetterPlan(deps, "job-1", add(sql, "5+ years of SQL"))).toMatchObject({ ok: false, kind: "invalid_change" });
    const failing = { ...deps, careerStory: memoryCareerStory(new Error("down")) };
    expect(await changeLetterPlan(failing, "job-1", add(sql, "5+ years of SQL"))).toMatchObject({ ok: false, kind: "load_failed" });
  });
});

describe("isComplete", () => {
  it("is complete with two or three Highlights, Why this company and an Angle", () => {
    const highlight = (id: string) => ({ id }) as LetterPlan["highlights"][number];
    const plan = { highlights: [highlight("a"), highlight("b")], whyThisCompany: "Their API.", angle: "I ship payments." };
    expect(isComplete(plan)).toBe(true);
    expect(isComplete({ ...plan, highlights: [highlight("a")] })).toBe(false);
    expect(isComplete({ ...plan, angle: null })).toBe(false);
    expect(isComplete({ ...plan, whyThisCompany: null })).toBe(false);
  });
});
