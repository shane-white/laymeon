import { describe, expect, it } from "vitest";
import { planChangedSinceDraft } from "./draft-key";
import { editDraft, writeDraft } from "./draft";
import type { DraftDeps, DraftRequest, DraftWriter } from "./letter-plan";
import { changeLetterPlan } from "./lifecycle";
import {
  careerStory,
  letterPlanJob,
  memoryCareerStory,
  memoryJobs,
  memoryLetterPlanStore,
  requirement,
  withReport,
} from "./testing";

/** A Draft writer that answers with numbered letters and keeps what it was asked. */
function fakeWriter(fail = false): DraftWriter & { requests: DraftRequest[] } {
  const requests: DraftRequest[] = [];
  return {
    requests,
    async write(request) {
      requests.push(request);
      if (fail) throw new Error("Claude is down");
      return `  Letter ${requests.length}  `;
    },
  };
}

async function setup({ complete = true, writer = fakeWriter() } = {}) {
  const story = careerStory();
  const job = withReport(letterPlanJob(), {
    requirements: [requirement("5+ years of SQL"), requirement("Led a team", { importance: "nice_to_have" })],
  });
  const store = memoryLetterPlanStore();
  const deps: DraftDeps & { writer: typeof writer } = {
    jobs: memoryJobs(job),
    store,
    careerStory: memoryCareerStory(story.profile),
    writer,
  };
  const sql = story.ref("skill", "SQL");
  await changeLetterPlan(deps, "job-1", { kind: "add_highlight", section: "skill", key: sql.key, requirement: "5+ years of SQL" });
  if (complete) {
    const payments = story.ref("skill", "Payments");
    await changeLetterPlan(deps, "job-1", { kind: "add_highlight", section: "skill", key: payments.key, requirement: "Led a team" });
    await changeLetterPlan(deps, "job-1", { kind: "why_this_company", text: "Their payments API is the one I use." });
    await changeLetterPlan(deps, "job-1", { kind: "angle", text: "I ship payments software." });
  }
  return { deps, store, writer };
}

const warmShort = { tone: "warm", length: "short" } as const;

/** Edits the Job's Draft as it is now (the edit carries when that Draft was written). */
async function editCurrent(deps: DraftDeps, jobId: string, text: string) {
  const writtenAt = (await deps.store.find(jobId))?.draft?.writtenAt ?? "never";
  return editDraft(deps, jobId, { text, writtenAt });
}

describe("writeDraft", () => {
  it("writes a Draft from the complete plan and saves it, unedited", async () => {
    const { deps, writer } = await setup();
    const result = await writeDraft(deps, "job-1", warmShort);
    expect(result).toMatchObject({ ok: true, plan: { draft: { text: "Letter 1", tone: "warm", length: "short", edited: false } } });
    if (!result.ok) throw new Error("expected a plan");
    expect(planChangedSinceDraft(result.plan!)).toBe(false);
    expect(result.plan!.draft!.writtenAt).toEqual(expect.any(String));
    expect(writer.requests).toHaveLength(1);
  });

  it("gives the writer only what the plan holds: Highlights with their lines and Requirements, the reasons, the Job and the settings", async () => {
    const { deps, writer, store } = await setup();
    await writeDraft(deps, "job-1", { tone: "formal", length: "standard" });
    const [plan] = store.plans();
    expect(writer.requests[0]).toEqual({
      jobTitle: "Product Manager",
      company: "Acme",
      highlights: plan.highlights.map((h) => ({ line: h.item.line, requirement: h.requirement.text })),
      whyThisCompany: "Their payments API is the one I use.",
      angle: "I ship payments software.",
      tone: "formal",
      length: "standard",
    });
    expect(writer.requests[0].highlights).toHaveLength(2);
  });

  it("can't write a Draft until the plan is complete", async () => {
    const { deps, writer } = await setup({ complete: false });
    expect(await writeDraft(deps, "job-1", warmShort)).toMatchObject({ ok: false, kind: "incomplete_plan" });
    expect(writer.requests).toHaveLength(0);
  });

  it("can't write a Draft for a Job with no plan", async () => {
    const { deps } = await setup();
    expect(await writeDraft(deps, "job-2", warmShort)).toMatchObject({ ok: false, kind: "not_found" });
  });

  it("rewrites the Draft when it hasn't been edited, replacing it", async () => {
    const { deps, store } = await setup();
    await writeDraft(deps, "job-1", warmShort);
    await changeLetterPlan(deps, "job-1", { kind: "angle", text: "I make payments simple." });
    expect(planChangedSinceDraft(store.plans()[0])).toBe(true);
    const result = await writeDraft(deps, "job-1", { tone: "direct", length: "short" });
    expect(result).toMatchObject({ ok: true, plan: { draft: { text: "Letter 2", tone: "direct", edited: false } } });
    expect(planChangedSinceDraft(store.plans()[0])).toBe(false);
  });

  it("won't replace the user's edits unless the request confirms it", async () => {
    const { deps, writer } = await setup();
    await writeDraft(deps, "job-1", warmShort);
    await editCurrent(deps, "job-1", "My own words.");
    expect(await writeDraft(deps, "job-1", warmShort)).toMatchObject({ ok: false, kind: "draft_edited" });
    expect(writer.requests).toHaveLength(1);
    expect(await writeDraft(deps, "job-1", { ...warmShort, replaceEdits: true })).toMatchObject({
      ok: true,
      plan: { draft: { text: "Letter 2", edited: false } },
    });
  });

  it("keeps the plan's other parts when they change while the Draft is written", async () => {
    const { deps, store } = await setup();
    store.raceNextUpdate(() => changeLetterPlan(deps, "job-1", { kind: "why_this_company", text: "Their docs are great." }));
    const result = await writeDraft(deps, "job-1", warmShort);
    expect(result).toMatchObject({ ok: true, plan: { whyThisCompany: "Their docs are great.", draft: { text: "Letter 1" } } });
    // It was written from the plan before the change, so it says so.
    expect(planChangedSinceDraft(store.plans()[0])).toBe(true);
  });

  it("fails without throwing when the writer fails, and keeps the Draft it had", async () => {
    const { deps } = await setup();
    await writeDraft(deps, "job-1", warmShort);
    const failing = { ...deps, writer: fakeWriter(true) };
    expect(await writeDraft(failing, "job-1", warmShort)).toMatchObject({ ok: false, kind: "write_failed" });
    expect((await deps.store.find("job-1"))!.draft!.text).toBe("Letter 1");
  });
});

describe("editDraft", () => {
  it("saves the user's edit and marks the Draft edited, without saying the plan changed", async () => {
    const { deps, store } = await setup();
    await writeDraft(deps, "job-1", warmShort);
    const result = await editCurrent(deps, "job-1", "Dear Acme,\n\nMy own words.");
    expect(result).toMatchObject({ ok: true, plan: { draft: { text: "Dear Acme,\n\nMy own words.", edited: true, tone: "warm" } } });
    expect(planChangedSinceDraft(store.plans()[0])).toBe(false);
  });

  it("doesn't count saving the same text as an edit", async () => {
    const { deps } = await setup();
    await writeDraft(deps, "job-1", warmShort);
    expect(await editCurrent(deps, "job-1", "Letter 1")).toMatchObject({ ok: true, plan: { draft: { edited: false } } });
  });

  it("refuses an empty or overlong Draft", async () => {
    const { deps } = await setup();
    await writeDraft(deps, "job-1", warmShort);
    expect(await editCurrent(deps, "job-1", "   ")).toMatchObject({ ok: false, kind: "invalid_change" });
    expect(await editCurrent(deps, "job-1", "x".repeat(10_001))).toMatchObject({ ok: false, kind: "invalid_change" });
  });

  it("refuses an edit to a Draft that has since been rewritten, keeping the new Draft", async () => {
    const { deps } = await setup();
    const first = await writeDraft(deps, "job-1", warmShort);
    if (!first.ok) throw new Error("expected a plan");
    await writeDraft(deps, "job-1", { tone: "formal", length: "short" });
    expect(await editDraft(deps, "job-1", { text: "Late words.", writtenAt: first.plan!.draft!.writtenAt })).toMatchObject({
      ok: false,
      kind: "conflict",
    });
    expect((await deps.store.find("job-1"))!.draft).toMatchObject({ text: "Letter 2", edited: false });
  });

  it("can't edit a Draft that hasn't been written", async () => {
    const { deps } = await setup();
    expect(await editCurrent(deps, "job-1", "My words.")).toMatchObject({ ok: false, kind: "not_found" });
    expect(await editCurrent(deps, "job-2", "My words.")).toMatchObject({ ok: false, kind: "not_found" });
  });
});
