import { describe, expect, it } from "vitest";
import { careerStoryItem } from "@/lib/profile/career-story-hash";
import type { CandidateMatch, MatchCandidatesInput } from "./letter-plan";
import { changeLetterPlan, getLetterPlan } from "./lifecycle";
import { careerStory, letterPlanJob, memoryCareerStory, memoryJobs, memoryLetterPlanStore, requirement, withReport } from "./testing";
import { updatePlan } from "./update-plan";

const REQUIREMENTS = [
  requirement("5+ years of SQL", { importance: "must_have", category: "skill" }),
  requirement("Payments domain", { importance: "nice_to_have", category: "experience" }),
];
const RERUN = "2026-12-01T00:00:00.000Z";

/** A plan featuring SQL and Payments, with Claude's candidate matching recorded. */
async function setup() {
  const story = careerStory();
  const job = withReport(letterPlanJob(), { requirements: REQUIREMENTS });
  const jobs = memoryJobs(job);
  const asked: MatchCandidatesInput[] = [];
  const deps = {
    jobs,
    store: memoryLetterPlanStore(),
    careerStory: memoryCareerStory(story.profile),
    matchCandidates: async (input: MatchCandidatesInput): Promise<CandidateMatch[]> => {
      asked.push(input);
      return [{ item: "S1", requirement: 1, strength: "strong", reason: "SQL every day." }];
    },
  };
  for (const [name, req] of [["SQL", "5+ years of SQL"], ["Payments", "Payments domain"]] as const) {
    await changeLetterPlan(deps, "job-1", { kind: "add_highlight", section: "skill", key: story.ref("skill", name).key, requirement: req });
  }
  const plan = (await deps.store.find("job-1"))!;
  const [sql, payments] = plan.highlights;
  return { deps, job, jobs, story, asked, sql, payments };
}

describe("updatePlan", () => {
  it("brings a plan made from an earlier Match Report and Career Story up to date, keeping the user's choices", async () => {
    const { deps, job, jobs, story, asked, sql } = await setup();
    await changeLetterPlan(deps, "job-1", { kind: "angle", text: "I ship payments." });
    const rerunRequirements = [requirement("5+ years of SQL", { importance: "nice_to_have", category: "skill" }), REQUIREMENTS[1]];
    jobs.set(withReport(job, { requirements: rerunRequirements }, RERUN));
    const changed = structuredClone(story.profile);
    changed.skills.find((s) => s.name === "SQL")!.aliases = ["PostgreSQL"];
    deps.careerStory.set(changed);

    const result = await updatePlan(deps, "job-1");
    expect(result).toMatchObject({ ok: true, earlierVersion: null, plan: { matchReportGeneratedAt: RERUN, angle: "I ship payments." } });
    if (!result.ok) throw new Error(result.message);
    expect(result.plan!.highlights[0]).toEqual({
      id: sql.id,
      item: { section: "skill", key: sql.item.key, ...careerStoryItem(changed, "skill", sql.item.key) },
      requirement: { text: "5+ years of SQL", importance: "nice_to_have", category: "skill" },
    });
    // Nothing else is redone.
    expect(asked).toHaveLength(0);
  });

  it("takes the Match Report of the Resume the Job switched to", async () => {
    const { deps, job, jobs } = await setup();
    jobs.set({ ...withReport(job, { requirements: REQUIREMENTS }, RERUN), resumeId: "resume-2" });
    expect(await updatePlan(deps, "job-1")).toMatchObject({
      ok: true,
      earlierVersion: null,
      plan: { matchReportGeneratedAt: RERUN, matchReportResumeId: "resume-2" },
    });
  });

  it("leaves a Highlight whose Requirement is gone in place, still marked", async () => {
    const { deps, job, jobs, payments } = await setup();
    jobs.set(withReport(job, { requirements: [REQUIREMENTS[0]] }, RERUN));
    const result = await updatePlan(deps, "job-1");
    expect(result).toMatchObject({
      ok: true,
      plan: { matchReportGeneratedAt: RERUN },
      earlierVersion: { matchReportRerun: false, highlights: { [payments.id]: ["requirement_gone"] } },
    });
    expect(result.ok && result.plan?.highlights[1]).toEqual(payments);
  });

  it("leaves a Highlight whose item is gone in place, and writes the candidates again to replace it", async () => {
    const { deps, story, asked, payments } = await setup();
    const changed = structuredClone(story.profile);
    changed.skills = changed.skills.filter((s) => s.name !== "Payments");
    deps.careerStory.set(changed);

    const result = await updatePlan(deps, "job-1");
    expect(result).toMatchObject({
      ok: true,
      earlierVersion: { highlights: { [payments.id]: ["item_gone"] } },
      plan: { options: { candidates: [{ item: { section: "skill" }, reason: "SQL every day." }] } },
    });
    expect(result.ok && result.plan?.highlights[1]).toEqual(payments);
    expect(asked).toHaveLength(1);
  });

  it("sends a plan that isn't an Earlier version back as it is", async () => {
    const { deps, asked } = await setup();
    const before = await getLetterPlan(deps, "job-1");
    expect(await updatePlan(deps, "job-1")).toEqual(before);
    expect(asked).toHaveLength(0);
  });

  it("can't update a Job without a plan", async () => {
    const { deps } = await setup();
    expect(await updatePlan(deps, "job-2")).toMatchObject({ ok: false, kind: "not_found" });
  });
});
