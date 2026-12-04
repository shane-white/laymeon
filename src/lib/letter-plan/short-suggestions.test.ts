import { describe, expect, it } from "vitest";
import type { CompanyData } from "@/lib/interview-prep/interview-prep";
import { changeLetterPlan } from "./lifecycle";
import type { LetterPlanJob } from "./letter-plan";
import { anglesAreCurrent, suggestAngles, suggestWhyThisCompany, type ShortSuggestionDeps } from "./short-suggestions";
import {
  careerStory,
  letterPlanJob,
  memoryCareerStory,
  memoryCompanyBriefings,
  memoryJobs,
  memoryLetterPlanStore,
  requirement,
  scriptedShortSuggestionSteps,
  withReport,
} from "./testing";

const briefing: CompanyData = {
  whatTheyDo: { text: "Acme sells payments software to small shops.", sources: [] },
  news: [{ date: "2026-10-01", headline: "Acme launched instant payouts.", howItMightComeUp: "Expect payouts questions.", sources: [] }],
  values: [{ text: "We sweat the small stuff.", sources: [] }],
};

function setup(job: LetterPlanJob = letterPlanJob(), options: { briefing?: CompanyData | null | Error } = {}) {
  const story = careerStory();
  const steps = scriptedShortSuggestionSteps();
  const store = memoryLetterPlanStore();
  const deps: ShortSuggestionDeps = {
    jobs: memoryJobs(
      withReport(job, {
        requirements: [requirement("5+ years of SQL"), requirement("Led a team")],
      }),
    ),
    store,
    careerStory: memoryCareerStory(story.profile),
    companyBriefings: memoryCompanyBriefings(options.briefing ?? null),
    steps,
  };
  return { deps, steps, store, story };
}

const add = (ref: { section: string; key: string }, requirement: string) =>
  ({ kind: "add_highlight", section: ref.section as "skill", key: ref.key, requirement }) as const;

/** Adds two Highlights to the plan. */
async function chooseTwoHighlights({ deps, story }: ReturnType<typeof setup>) {
  const sql = story.ref("skill", "SQL");
  const lead = story.ref("position", "Product Manager");
  await changeLetterPlan(deps, "job-1", add(sql, "5+ years of SQL"));
  const result = await changeLetterPlan(deps, "job-1", add(lead, "Led a team"));
  if (!result.ok || !result.plan) throw new Error("couldn't choose Highlights");
  return result.plan.highlights;
}

describe("suggestWhyThisCompany", () => {
  it("suggests reasons from the Job description and company briefing, and keeps them with the plan", async () => {
    const ctx = setup(letterPlanJob(), { briefing });
    ctx.steps.whyThisCompany.answer([
      { text: "You use their payments API every day.", source: "job_description" },
      { text: "Their instant payouts launch is the kind of work you want to do.", source: "company_briefing" },
    ]);

    const result = await suggestWhyThisCompany(ctx.deps, "job-1");

    expect(result).toMatchObject({
      ok: true,
      plan: {
        suggestions: {
          whyThisCompany: [
            { text: "You use their payments API every day.", source: "job_description" },
            { text: "Their instant payouts launch is the kind of work you want to do.", source: "company_briefing" },
          ],
        },
        whyThisCompany: null,
      },
    });
    expect(ctx.steps.whyThisCompany.inputs).toEqual([
      { jobTitle: "Product Manager", company: "Acme", description: "Acme builds payments software.", briefing },
    ]);
    expect(ctx.store.plans()[0].suggestions.whyThisCompany).toHaveLength(2);
  });

  it("keeps the reasons it suggested, rather than writing them again, unless asked again", async () => {
    const ctx = setup();
    ctx.steps.whyThisCompany.answer([{ text: "First", source: "job_description" }, { text: "Second", source: "job_description" }]);
    await suggestWhyThisCompany(ctx.deps, "job-1");
    ctx.steps.whyThisCompany.answer([{ text: "Third", source: "job_description" }, { text: "Fourth", source: "job_description" }]);

    expect(await suggestWhyThisCompany(ctx.deps, "job-1")).toMatchObject({
      ok: true,
      plan: { suggestions: { whyThisCompany: [{ text: "First" }, { text: "Second" }] } },
    });
    expect(ctx.steps.whyThisCompany.inputs).toHaveLength(1);

    expect(await suggestWhyThisCompany(ctx.deps, "job-1", { again: true })).toMatchObject({
      ok: true,
      plan: { suggestions: { whyThisCompany: [{ text: "Third" }, { text: "Fourth" }] } },
    });
  });

  it("drops reasons said to come from a briefing the Job doesn't have, empty ones, and any past four", async () => {
    const ctx = setup();
    ctx.steps.whyThisCompany.answer([
      { text: "  One  ", source: "job_description" },
      { text: "From nowhere", source: "company_briefing" },
      { text: "   ", source: "job_description" },
      { text: "Two", source: "job_description" },
      { text: "Three", source: "job_description" },
      { text: "Four", source: "job_description" },
      { text: "Five", source: "job_description" },
    ]);
    const result = await suggestWhyThisCompany(ctx.deps, "job-1");
    expect(result.ok && result.plan?.suggestions.whyThisCompany?.map((s) => s.text)).toEqual(["One", "Two", "Three", "Four"]);
  });

  it("works from the description alone when the company briefing can't be loaded", async () => {
    const ctx = setup(letterPlanJob(), { briefing: new Error("down") });
    ctx.steps.whyThisCompany.answer([{ text: "One", source: "job_description" }, { text: "Two", source: "job_description" }]);
    expect(await suggestWhyThisCompany(ctx.deps, "job-1")).toMatchObject({ ok: true });
    expect(ctx.steps.whyThisCompany.inputs[0].briefing).toBeNull();
  });

  it("needs a Job description or a company briefing", async () => {
    const ctx = setup(letterPlanJob({ description: "  " }));
    expect(await suggestWhyThisCompany(ctx.deps, "job-1")).toMatchObject({ ok: false, kind: "invalid_change" });
    expect(ctx.steps.whyThisCompany.inputs).toHaveLength(0);

    const withBriefing = setup(letterPlanJob({ description: null }), { briefing });
    withBriefing.steps.whyThisCompany.answer([{ text: "One", source: "company_briefing" }]);
    expect(await suggestWhyThisCompany(withBriefing.deps, "job-1")).toMatchObject({ ok: true });
  });

  it("needs the Job's Match Report, like the rest of the plan", async () => {
    const ctx = setup();
    ctx.deps.jobs = memoryJobs(letterPlanJob({ matchReport: null }));
    expect(await suggestWhyThisCompany(ctx.deps, "job-1")).toMatchObject({ ok: false, kind: "no_match_report" });
    expect(ctx.steps.whyThisCompany.inputs).toHaveLength(0);
  });

  it("fails without throwing, and saves nothing, when Claude fails or suggests nothing", async () => {
    const ctx = setup();
    ctx.steps.whyThisCompany.fail(new Error("We couldn't suggest reasons just now."));
    expect(await suggestWhyThisCompany(ctx.deps, "job-1")).toEqual({
      ok: false,
      kind: "suggest_failed",
      message: "We couldn't suggest reasons just now.",
    });
    ctx.steps.whyThisCompany.answer([{ text: " ", source: "job_description" }]);
    expect(await suggestWhyThisCompany(ctx.deps, "job-1")).toMatchObject({ ok: false, kind: "suggest_failed" });
    expect(ctx.store.plans()).toEqual([]);
  });

  it("keeps the user's own Why this company and the Angles when it saves", async () => {
    const ctx = setup();
    await changeLetterPlan(ctx.deps, "job-1", { kind: "why_this_company", text: "My own reason" });
    ctx.steps.whyThisCompany.answer([{ text: "One", source: "job_description" }]);
    ctx.store.raceNextUpdate(() => changeLetterPlan(ctx.deps, "job-1", { kind: "angle", text: "My Angle" }));
    expect(await suggestWhyThisCompany(ctx.deps, "job-1")).toMatchObject({
      ok: true,
      plan: { whyThisCompany: "My own reason", angle: "My Angle", suggestions: { whyThisCompany: [{ text: "One" }] } },
    });
  });
});

describe("suggestAngles", () => {
  it("suggests Angles from the chosen Highlights, and keeps them with the plan", async () => {
    const ctx = setup();
    const highlights = await chooseTwoHighlights(ctx);
    ctx.steps.angles.answer(["A data-minded PM who leads.", "  Someone who ships.  ", "A builder."]);

    const result = await suggestAngles(ctx.deps, "job-1");

    expect(result).toMatchObject({
      ok: true,
      plan: {
        angle: null,
        suggestions: {
          angles: { highlightIds: highlights.map((h) => h.id), options: ["A data-minded PM who leads.", "Someone who ships.", "A builder."] },
        },
      },
    });
    expect(ctx.steps.angles.inputs).toEqual([{ jobTitle: "Product Manager", company: "Acme", highlights }]);
  });

  it("writes them again when the Highlights change, and otherwise keeps them unless asked again", async () => {
    const ctx = setup();
    const highlights = await chooseTwoHighlights(ctx);
    ctx.steps.angles.answer(["First"]);
    await suggestAngles(ctx.deps, "job-1");

    ctx.steps.angles.answer(["Second"]);
    expect(await suggestAngles(ctx.deps, "job-1")).toMatchObject({ plan: { suggestions: { angles: { options: ["First"] } } } });
    expect(await suggestAngles(ctx.deps, "job-1", { again: true })).toMatchObject({
      plan: { suggestions: { angles: { options: ["Second"] } } },
    });

    await changeLetterPlan(ctx.deps, "job-1", { kind: "remove_highlight", highlightId: highlights[0].id });
    await changeLetterPlan(ctx.deps, "job-1", add(ctx.story.ref("skill", "SQL"), "5+ years of SQL"));
    ctx.steps.angles.answer(["Third"]);
    expect(await suggestAngles(ctx.deps, "job-1")).toMatchObject({ plan: { suggestions: { angles: { options: ["Third"] } } } });
    expect(ctx.steps.angles.inputs).toHaveLength(3);
  });

  it("keeps at most three Angles, and drops empty ones and ones too long to be an Angle", async () => {
    const ctx = setup();
    await chooseTwoHighlights(ctx);
    ctx.steps.angles.answer(["One", "", "x".repeat(301), "Two", "Three", "Four"]);
    const result = await suggestAngles(ctx.deps, "job-1");
    expect(result.ok && result.plan?.suggestions.angles?.options).toEqual(["One", "Two", "Three"]);
  });

  it("needs at least two Highlights", async () => {
    const ctx = setup();
    await changeLetterPlan(ctx.deps, "job-1", add(ctx.story.ref("skill", "SQL"), "5+ years of SQL"));
    expect(await suggestAngles(ctx.deps, "job-1")).toMatchObject({ ok: false, kind: "invalid_change" });
    expect(ctx.steps.angles.inputs).toHaveLength(0);
  });

  it("fails without throwing when Claude fails or suggests nothing", async () => {
    const ctx = setup();
    await chooseTwoHighlights(ctx);
    ctx.steps.angles.fail(new Error("We couldn't suggest Angles just now."));
    expect(await suggestAngles(ctx.deps, "job-1")).toMatchObject({ ok: false, kind: "suggest_failed" });
    ctx.steps.angles.answer([" "]);
    expect(await suggestAngles(ctx.deps, "job-1")).toMatchObject({ ok: false, kind: "suggest_failed" });
    expect(ctx.store.plans()[0].suggestions.angles).toBeNull();
  });
});

describe("anglesAreCurrent", () => {
  const plan = (highlightIds: string[], angles: string[] | null) => ({
    highlights: highlightIds.map((id) => ({ id })),
    suggestions: { angles: angles && { highlightIds: ["a", "b"], options: angles } },
  });

  it("is true only when the Angles were written from the plan's Highlights, in any order", () => {
    expect(anglesAreCurrent(plan(["a", "b"], ["One"]))).toBe(true);
    expect(anglesAreCurrent(plan(["b", "a"], ["One"]))).toBe(true);
    expect(anglesAreCurrent(plan(["a"], ["One"]))).toBe(false);
    expect(anglesAreCurrent(plan(["a", "c"], ["One"]))).toBe(false);
    expect(anglesAreCurrent(plan(["a", "b", "c"], ["One"]))).toBe(false);
    expect(anglesAreCurrent(plan(["a", "b"], null))).toBe(false);
  });
});
