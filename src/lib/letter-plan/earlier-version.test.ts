import { describe, expect, it } from "vitest";
import { recomputeDerived } from "@/lib/profile/derive";
import { changeLetterPlan, getLetterPlan } from "./lifecycle";
import { careerStory, letterPlanJob, memoryCareerStory, memoryJobs, memoryLetterPlanStore, requirement, withReport } from "./testing";

const REQUIREMENTS = [
  requirement("5+ years of SQL", { importance: "must_have", category: "skill" }),
  requirement("Payments domain", { importance: "nice_to_have", category: "experience" }),
];

/** A Job whose plan features SQL (for "5+ years of SQL") and Payments (for "Payments domain"). */
async function planWithHighlights() {
  const story = careerStory();
  const job = withReport(letterPlanJob(), { requirements: REQUIREMENTS });
  const jobs = memoryJobs(job);
  const careerStoryMemory = memoryCareerStory(story.profile);
  const deps = { jobs, store: memoryLetterPlanStore(), careerStory: careerStoryMemory };
  const sql = story.ref("skill", "SQL");
  const payments = story.ref("skill", "Payments");
  await changeLetterPlan(deps, "job-1", { kind: "add_highlight", section: "skill", key: sql.key, requirement: "5+ years of SQL" });
  const added = await changeLetterPlan(deps, "job-1", {
    kind: "add_highlight",
    section: "skill",
    key: payments.key,
    requirement: "Payments domain",
  });
  if (!added.ok || !added.plan) throw new Error("couldn't set up the plan");
  const [sqlHighlight, paymentsHighlight] = added.plan.highlights;
  return { deps, job, jobs, story, careerStory: careerStoryMemory, sqlHighlight, paymentsHighlight };
}

describe("an Earlier version of a Letter Plan", () => {
  it("isn't one while its Match Report and Career Story items are as they were", async () => {
    const { deps } = await planWithHighlights();
    expect(await getLetterPlan(deps, "job-1")).toMatchObject({ ok: true, earlierVersion: null });
  });

  it("is one once the Match Report is rerun, keeping the user's choices", async () => {
    const { deps, job, jobs } = await planWithHighlights();
    await changeLetterPlan(deps, "job-1", { kind: "angle", text: "I ship payments." });
    jobs.set(withReport(job, { requirements: REQUIREMENTS }, "2026-12-01T00:00:00.000Z"));
    const result = await getLetterPlan(deps, "job-1");
    expect(result).toMatchObject({
      ok: true,
      earlierVersion: { matchReportRerun: true, highlights: {} },
      plan: { angle: "I ship payments.", matchReportGeneratedAt: "2026-11-02T00:00:00.000Z" },
    });
    expect(result.ok && result.plan?.highlights).toHaveLength(2);
  });

  it("is one, made from another Resume's Match Report, once the Job switches Resume", async () => {
    const { deps, job, jobs } = await planWithHighlights();
    expect(deps.store.plans()[0]).toMatchObject({ matchReportResumeId: "resume-1" });
    jobs.set({ ...withReport(job, { requirements: REQUIREMENTS }, "2026-12-01T00:00:00.000Z"), resumeId: "resume-2" });
    expect(await getLetterPlan(deps, "job-1")).toMatchObject({
      ok: true,
      earlierVersion: { resumeSwitched: true, matchReportRerun: false, highlights: {} },
    });
  });

  it("is one when the Job switches to a Resume that has no Match Report", async () => {
    const { deps, job, jobs } = await planWithHighlights();
    jobs.set({ ...job, resumeId: "resume-2", matchReport: null });
    expect(await getLetterPlan(deps, "job-1")).toMatchObject({
      ok: true,
      earlierVersion: { resumeSwitched: true, matchReportRerun: false },
    });
  });

  it("isn't a Resume switch once the Job has no Resume at all: it reads like the Job having no Match Report", async () => {
    const { deps, job, jobs } = await planWithHighlights();
    jobs.set({ ...job, resumeId: null, matchReport: null });
    const noResume = await getLetterPlan(deps, "job-1");
    jobs.set({ ...job, matchReport: null });
    const noMatchReport = await getLetterPlan(deps, "job-1");
    expect(noResume).toMatchObject({ ok: true, earlierVersion: { resumeSwitched: false } });
    expect(noResume.ok && noResume.earlierVersion).toEqual(noMatchReport.ok && noMatchReport.earlierVersion);
  });

  it("isn't one once the Job switches back to the plan's Resume", async () => {
    const { deps, job, jobs } = await planWithHighlights();
    jobs.set({ ...withReport(job, { requirements: REQUIREMENTS }, "2026-12-01T00:00:00.000Z"), resumeId: "resume-2" });
    jobs.set(job);
    expect(await getLetterPlan(deps, "job-1")).toMatchObject({ ok: true, earlierVersion: null });
  });

  it("is a rerun when the plan's Match Report is rerun for the same Resume", async () => {
    const { deps, job, jobs } = await planWithHighlights();
    jobs.set(withReport(job, { requirements: REQUIREMENTS }, "2026-12-01T00:00:00.000Z"));
    expect(await getLetterPlan(deps, "job-1")).toMatchObject({
      earlierVersion: { resumeSwitched: false, matchReportRerun: true },
    });
  });

  it("reads a Resume switch as a rerun for a plan made before its Resume was recorded", async () => {
    const { deps, job, jobs } = await planWithHighlights();
    const [plan] = deps.store.plans();
    await deps.store.update(plan.id, { matchReportResumeId: null }, plan.updatedAt);
    jobs.set({ ...withReport(job, { requirements: REQUIREMENTS }, "2026-12-01T00:00:00.000Z"), resumeId: "resume-2" });
    expect(await getLetterPlan(deps, "job-1")).toMatchObject({
      earlierVersion: { resumeSwitched: false, matchReportRerun: true },
    });
  });
});

describe("a Letter Plan's Highlights in an Earlier version", () => {
  it("marks a Highlight whose Career Story item has changed", async () => {
    const { deps, story, careerStory, sqlHighlight } = await planWithHighlights();
    const changed = structuredClone(story.profile);
    changed.skills.find((s) => s.name === "SQL")!.aliases = ["PostgreSQL"];
    careerStory.set(changed);
    expect(await getLetterPlan(deps, "job-1")).toMatchObject({
      ok: true,
      earlierVersion: { matchReportRerun: false, highlights: { [sqlHighlight.id]: ["item_changed"] } },
    });
  });

  it("marks a Highlight whose Career Story item is gone, keeping the Highlight", async () => {
    const { deps, story, careerStory, paymentsHighlight } = await planWithHighlights();
    const changed = structuredClone(story.profile);
    changed.skills = changed.skills.filter((s) => s.name !== "Payments");
    careerStory.set(changed);
    const result = await getLetterPlan(deps, "job-1");
    expect(result).toMatchObject({ ok: true, earlierVersion: { highlights: { [paymentsHighlight.id]: ["item_gone"] } } });
    expect(result.ok && result.plan?.highlights.map((h) => h.id)).toContain(paymentsHighlight.id);
  });

  it("marks every Highlight's item as gone when the Career Story is gone", async () => {
    const { deps, careerStory, sqlHighlight, paymentsHighlight } = await planWithHighlights();
    careerStory.set(null);
    expect(await getLetterPlan(deps, "job-1")).toMatchObject({
      earlierVersion: { highlights: { [sqlHighlight.id]: ["item_gone"], [paymentsHighlight.id]: ["item_gone"] } },
    });
  });

  it("marks a Highlight whose Requirement isn't in the rerun Match Report", async () => {
    const { deps, job, jobs, paymentsHighlight } = await planWithHighlights();
    jobs.set(withReport(job, { requirements: [REQUIREMENTS[0], requirement("Team lead")] }, "2026-12-01T00:00:00.000Z"));
    expect(await getLetterPlan(deps, "job-1")).toMatchObject({
      earlierVersion: { matchReportRerun: true, highlights: { [paymentsHighlight.id]: ["requirement_gone"] } },
    });
  });

  it("flags nothing after a Rebuild that leaves the chosen items as they were", async () => {
    const { deps, story, careerStory } = await planWithHighlights();
    const rebuilt = structuredClone(story.profile);
    const sql = rebuilt.skills.find((s) => s.name === "SQL")!;
    rebuilt.skills.unshift({ ...sql, key: "skill-python", name: "Python", aliases: [] });
    rebuilt.positions[0].location = "Remote";
    rebuilt.builtAt = "2026-12-02T00:00:00Z";
    careerStory.set(rebuilt);
    expect(await getLetterPlan(deps, "job-1")).toMatchObject({ ok: true, earlierVersion: null });
  });

  it("flags nothing after a Rebuild that only adds a newer, unrelated Example Work", async () => {
    // "present" is the newest Document's month, so a newer Example Work makes
    // every current job (and the skills used in it) longer.
    const { deps, story, careerStory, sqlHighlight } = await planWithHighlights();
    const role = story.profile.roles[0];
    const position = story.profile.positions[0];
    await changeLetterPlan(deps, "job-1", { kind: "remove_highlight", highlightId: sqlHighlight.id });
    await changeLetterPlan(deps, "job-1", { kind: "add_highlight", section: "role", key: role.key, requirement: "5+ years of SQL" });
    await changeLetterPlan(deps, "job-1", { kind: "add_highlight", section: "position", key: position.key, requirement: "Payments domain" });
    const rebuilt = recomputeDerived({
      ...structuredClone(story.profile),
      sources: [
        ...story.profile.sources,
        { documentId: "doc-new", documentName: "Gardening club site", documentType: "project", asOf: "2027-06-01T00:00:00Z" },
      ],
    });
    expect(rebuilt.positions[0].months).not.toBe(position.months);
    careerStory.set(rebuilt);
    const result = await getLetterPlan(deps, "job-1");
    expect(result.ok && result.plan?.highlights).toHaveLength(3);
    expect(result).toMatchObject({ ok: true, earlierVersion: null });
  });

  it("doesn't flag a Highlight kept with an earlier version's hash as changed, but still says when its item is gone", async () => {
    const { deps, story, careerStory, sqlHighlight, paymentsHighlight } = await planWithHighlights();
    // Version 1 hashes were a bare hash of the item's prompt line.
    const [plan] = deps.store.plans();
    const v1 = plan.highlights.map((h) => ({ ...h, item: { ...h.item, hash: "a".repeat(64) } }));
    await deps.store.update(plan.id, { highlights: v1 }, plan.updatedAt);
    const changed = structuredClone(story.profile);
    changed.skills.find((s) => s.name === "SQL")!.aliases = ["PostgreSQL"];
    changed.skills = changed.skills.filter((s) => s.name !== "Payments");
    careerStory.set(changed);
    const result = await getLetterPlan(deps, "job-1");
    expect(result).toMatchObject({ ok: true, earlierVersion: { highlights: { [paymentsHighlight.id]: ["item_gone"] } } });
    expect(result.ok && result.earlierVersion?.highlights[sqlHighlight.id]).toBeUndefined();
  });

  it("says so after a change too", async () => {
    const { deps, story, careerStory, sqlHighlight } = await planWithHighlights();
    const changed = structuredClone(story.profile);
    changed.skills.find((s) => s.name === "SQL")!.aliases = ["PostgreSQL"];
    careerStory.set(changed);
    expect(await changeLetterPlan(deps, "job-1", { kind: "angle", text: "I ship payments." })).toMatchObject({
      ok: true,
      earlierVersion: { highlights: { [sqlHighlight.id]: ["item_changed"] } },
    });
  });

  it("fails without throwing when the Career Story can't be loaded to check the Highlights", async () => {
    const { deps } = await planWithHighlights();
    expect(await getLetterPlan({ ...deps, careerStory: memoryCareerStory(new Error("down")) }, "job-1")).toMatchObject({
      ok: false,
      kind: "load_failed",
    });
  });
});
