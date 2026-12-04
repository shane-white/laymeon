import { describe, expect, it } from "vitest";
import { careerStoryItem } from "@/lib/profile/career-story-hash";
import { addSomethingNew, resolvePendingHighlights } from "./pending-highlights";
import { changeLetterPlan, getLetterPlan } from "./lifecycle";
import type { LetterPlanJob } from "./letter-plan";
import {
  careerStory,
  letterPlanJob,
  withExampleWork,
  memoryCareerStory,
  memoryExampleWorks,
  memoryJobs,
  memoryLetterPlanStore,
  requirement,
  withReport,
} from "./testing";

const job = withReport(letterPlanJob(), {
  requirements: [requirement("Ship payments products"), requirement("Kafka", { importance: "nice_to_have", category: "skill" })],
});

function setup(j: LetterPlanJob = job, exampleWorks = memoryExampleWorks()) {
  const store = memoryLetterPlanStore();
  const careerStory = memoryCareerStory();
  return { deps: { jobs: memoryJobs(j), store, careerStory, exampleWorks }, store, careerStory, exampleWorks };
}

const input = { title: "  Ledger migration  ", description: " Moved 2M ledgers to Kafka. ", requirement: "Kafka" };

describe("addSomethingNew", () => {
  it("adds the Example Work and keeps a pending Highlight for it, tied to the Requirement", async () => {
    const { deps, exampleWorks } = setup();
    const result = await addSomethingNew(deps, "job-1", input);
    expect(exampleWorks.added()).toEqual([
      { documentId: "example-work-1", title: "Ledger migration", description: "Moved 2M ledgers to Kafka." },
    ]);
    expect(result).toMatchObject({
      ok: true,
      plan: {
        highlights: [],
        pendingHighlights: [
          {
            documentId: "example-work-1",
            title: "Ledger migration",
            requirement: { text: "Kafka", importance: "nice_to_have", category: "skill" },
          },
        ],
      },
    });
  });

  it("adds nothing for a Requirement the Match Report doesn't have, or an empty Example Work", async () => {
    const { deps, exampleWorks, store } = setup();
    expect(await addSomethingNew(deps, "job-1", { ...input, requirement: "Go" })).toMatchObject({ ok: false, kind: "invalid_change" });
    expect(await addSomethingNew(deps, "job-1", { ...input, description: "  " })).toMatchObject({
      ok: false,
      kind: "invalid_change",
      message: "Describe the project",
    });
    expect(exampleWorks.added()).toEqual([]);
    expect(store.plans()).toEqual([]);
  });

  it("can't add one without the Job's Match Report", async () => {
    const { deps, exampleWorks } = setup(letterPlanJob({ matchReport: null }));
    expect(await addSomethingNew(deps, "job-1", input)).toMatchObject({ ok: false, kind: "no_match_report" });
    expect(exampleWorks.added()).toEqual([]);
  });

  it("passes on why the Example Work couldn't be added, keeping no pending Highlight", async () => {
    const { deps, store } = setup(job, memoryExampleWorks({ ok: false, invalid: true, message: "You can keep up to 50." }));
    expect(await addSomethingNew(deps, "job-1", input)).toEqual({ ok: false, kind: "invalid_change", message: "You can keep up to 50." });
    const threw = setup(job, memoryExampleWorks(new Error("down")));
    expect(await addSomethingNew(threw.deps, "job-1", input)).toMatchObject({ ok: false, kind: "save_failed" });
    expect(store.plans()).toEqual([]);
  });
});

describe("resolvePendingHighlights", () => {
  async function added(j: LetterPlanJob = job) {
    const s = setup(j);
    s.careerStory.set(careerStory().profile);
    await addSomethingNew(s.deps, "job-1", input);
    return s;
  }

  it("keeps the pending Highlight while the Rebuild hasn't read its Example Work", async () => {
    const { deps } = await added();
    expect(await resolvePendingHighlights(deps, "job-1")).toMatchObject({
      ok: true,
      plan: { highlights: [], pendingHighlights: [{ documentId: "example-work-1" }] },
    });
  });

  it("makes the Career Story item citing the Example Work a Highlight, for its Requirement", async () => {
    const { deps, careerStory: story } = await added();
    const rebuilt = withExampleWork(careerStory().profile, "example-work-1", "Moved 2M ledgers to Kafka with no downtime");
    story.set(rebuilt);
    const item = rebuilt.accomplishments.find((a) => a.evidence.some((e) => e.documentId === "example-work-1"))!;

    const result = await resolvePendingHighlights(deps, "job-1");
    expect(result).toMatchObject({
      ok: true,
      earlierVersion: null,
      plan: {
        pendingHighlights: [],
        highlights: [
          {
            item: {
              section: "accomplishment",
              key: item.key,
              label: "Moved 2M ledgers to Kafka with no downtime",
              ...careerStoryItem(rebuilt, "accomplishment", item.key),
            },
            requirement: { text: "Kafka", importance: "nice_to_have", category: "skill" },
          },
        ],
      },
    });
    expect(await getLetterPlan(deps, "job-1")).toEqual(result);
  });

  it("makes it a candidate instead when the plan already has three Highlights", async () => {
    const { deps, careerStory: story } = await added();
    const { profile, ref } = careerStory();
    for (const [section, name] of [["skill", "SQL"], ["skill", "Payments"], ["position", "Product Manager"]] as const) {
      const { key } = ref(section, name);
      await changeLetterPlan(deps, "job-1", { kind: "add_highlight", section, key, requirement: "Ship payments products" });
    }
    const rebuilt = withExampleWork(profile, "example-work-1", "Moved 2M ledgers to Kafka with no downtime");
    story.set(rebuilt);

    const result = await resolvePendingHighlights(deps, "job-1");
    if (!result.ok) throw new Error(result.message);
    expect(result.plan!.pendingHighlights).toEqual([]);
    expect(result.plan!.highlights).toHaveLength(3);
    expect(result.plan!.suggestions.candidates).toEqual([
      {
        item: { section: "accomplishment", key: expect.any(String), label: "Moved 2M ledgers to Kafka with no downtime" },
        requirement: { text: "Kafka", importance: "nice_to_have", category: "skill" },
        reason: "The Example Work you added: Ledger migration",
      },
    ]);
  });

  it("keeps a note, until dismissed, when the Rebuild read its Example Work but found nothing to feature", async () => {
    const { deps, careerStory: story } = await added();
    const { profile } = careerStory();
    story.set({ ...profile, sources: [...profile.sources, { documentId: "example-work-1", documentName: "Ledger migration", documentType: "project", asOf: "2026-12-04" }] });
    expect(await resolvePendingHighlights(deps, "job-1")).toMatchObject({
      ok: true,
      plan: { highlights: [], pendingHighlights: [{ documentId: "example-work-1", title: "Ledger migration", outcome: "nothing_to_feature" }] },
    });
    // It stays after a reload, and isn't resolved again.
    expect(await resolvePendingHighlights(deps, "job-1")).toMatchObject({
      plan: { pendingHighlights: [{ documentId: "example-work-1", outcome: "nothing_to_feature" }] },
    });
    expect(await changeLetterPlan(deps, "job-1", { kind: "remove_pending_highlight", documentId: "example-work-1" })).toMatchObject({
      plan: { pendingHighlights: [] },
    });
  });

  it("keeps a note when the item the Example Work became is already a Highlight", async () => {
    const { deps, careerStory: story } = await added();
    const rebuilt = withExampleWork(careerStory().profile, "example-work-1", "Moved 2M ledgers to Kafka with no downtime");
    const item = rebuilt.accomplishments.at(-1)!;
    // The user chose the item themselves before the plan resolved the pending Highlight.
    story.set({ ...rebuilt, sources: careerStory().profile.sources });
    await changeLetterPlan(deps, "job-1", { kind: "add_highlight", section: "accomplishment", key: item.key, requirement: "Kafka" });
    story.set(rebuilt);
    const result = await resolvePendingHighlights(deps, "job-1");
    expect(result).toMatchObject({ ok: true, plan: { pendingHighlights: [{ documentId: "example-work-1", outcome: "already_highlight" }] } });
    expect(result.ok && result.plan?.highlights).toHaveLength(1);
  });

  it("leaves a plan with nothing pending as it is", async () => {
    const { deps, store } = setup();
    await changeLetterPlan(deps, "job-1", { kind: "angle", text: "I ship payments." });
    const before = store.plans();
    expect(await resolvePendingHighlights(deps, "job-1")).toEqual(await getLetterPlan(deps, "job-1"));
    expect(store.plans()).toEqual(before);
  });
});

describe("remove_pending_highlight", () => {
  it("stops waiting for the Example Work, which stays in the Example Works", async () => {
    const { deps, exampleWorks } = setup();
    await addSomethingNew(deps, "job-1", input);
    expect(await changeLetterPlan(deps, "job-1", { kind: "remove_pending_highlight", documentId: "example-work-1" })).toMatchObject({
      ok: true,
      plan: { pendingHighlights: [] },
    });
    expect(exampleWorks.added()).toHaveLength(1);
  });
});
