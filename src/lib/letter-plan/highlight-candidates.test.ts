import { describe, expect, it } from "vitest";
import { formatCareerStoryForPrompt, type CareerStoryRef } from "@/lib/profile/for-prompt";
import {
  candidateProblems,
  MAX_CANDIDATES,
  rankCandidates,
  writeHighlightCandidates,
  type CandidateMatch,
  type HighlightCandidateDeps,
  type MatchCandidatesInput,
} from "./highlight-candidates";
import type { LetterPlanJob } from "./letter-plan";
import { changeLetterPlan, getLetterPlan } from "./lifecycle";
import {
  careerStory,
  letterPlanJob,
  memoryCareerStory,
  memoryJobs,
  memoryLetterPlanStore,
  requirement,
  withReport,
} from "./testing";

const refs = new Map<string, CareerStoryRef>([
  ["S1", { section: "skill", key: "sql", label: "SQL · 4 yrs", byUser: false }],
  ["S2", { section: "skill", key: "payments", label: "Payments · 4 yrs", byUser: false }],
  ["A1", { section: "accomplishment", key: "ach", label: "Built ACH payouts", byUser: false }],
  ["P1", { section: "position", key: "pm-ledgerly", label: "Product Manager at Ledgerly", byUser: true }],
]);

const match = (item: string, req: number, strength: CandidateMatch["strength"] = "strong", reason = `${item} shows it.`): CandidateMatch => ({
  item,
  requirement: req,
  strength,
  reason,
});

describe("rankCandidates", () => {
  it("maps short IDs and Requirement numbers back to Career Story items and Requirements", () => {
    const requirements = [requirement("5+ years of SQL", { category: "skill" })];
    expect(rankCandidates([match("S1", 1, "strong", "  Four years of SQL at Ledgerly. ")], refs, requirements)).toEqual([
      {
        item: { section: "skill", key: "sql", label: "SQL · 4 yrs" },
        requirement: { text: "5+ years of SQL", importance: "must_have", category: "skill" },
        reason: "Four years of SQL at Ledgerly.",
      },
    ]);
  });

  const labels = (candidates: ReturnType<typeof rankCandidates>) => candidates.map((c) => `${c.item.key} → ${c.requirement.text}`);

  it("puts must-haves first, then the strongest proof", () => {
    const requirements = [
      requirement("Stripe experience", { importance: "nice_to_have" }),
      requirement("5+ years of SQL"),
      requirement("Payments domain"),
    ];
    const ranked = rankCandidates(
      [match("A1", 1, "strong"), match("S1", 2, "partial"), match("S2", 3, "strong"), match("P1", 1, "partial")],
      refs,
      requirements,
    );
    expect(labels(ranked)).toEqual([
      "payments → Payments domain",
      "sql → 5+ years of SQL",
      "ach → Stripe experience",
      "pm-ledgerly → Stripe experience",
    ]);
  });

  it("covers each must-have once before proving any of them again", () => {
    const requirements = [requirement("5+ years of SQL"), requirement("Payments domain")];
    const ranked = rankCandidates([match("S1", 1), match("A1", 1), match("S2", 2)], refs, requirements);
    expect(labels(ranked)).toEqual(["sql → 5+ years of SQL", "payments → Payments domain", "ach → 5+ years of SQL"]);
  });

  it("drops items and Requirements that don't exist, repeated items and blank reasons", () => {
    const requirements = [requirement("5+ years of SQL"), requirement("Payments domain")];
    const ranked = rankCandidates(
      [match("S9", 1), match("S1", 3), match("S1", 0), match("A1", 1, "strong", "  "), match("S2", 2), match("S2", 1)],
      refs,
      requirements,
    );
    expect(labels(ranked)).toEqual(["payments → Payments domain"]);
  });

  it(`keeps at most ${MAX_CANDIDATES}`, () => {
    const many = new Map([...Array(12)].map((_, i) => [`S${i + 1}`, { section: "skill" as const, key: `s${i}`, label: `S${i}`, byUser: false }]));
    const ranked = rankCandidates([...many.keys()].map((id) => match(id, 1)), many, [requirement("SQL")]);
    expect(ranked).toHaveLength(MAX_CANDIDATES);
  });
});

describe("writeHighlightCandidates", () => {
  const requirements = [requirement("Payments domain", { importance: "nice_to_have" }), requirement("5+ years of SQL", { category: "skill" })];

  function setup(job: LetterPlanJob = withReport(letterPlanJob(), { requirements })) {
    const story = careerStory();
    const { refs } = formatCareerStoryForPrompt(story.profile);
    const idOf = (section: "skill" | "accomplishment", name: string) => {
      const { key } = story.ref(section, name);
      return [...refs].find(([, r]) => r.section === section && r.key === key)![0];
    };
    const calls: MatchCandidatesInput[] = [];
    let answer: CandidateMatch[] | Error = [
      match(idOf("skill", "Payments"), 1, "strong", "Payments is your domain."),
      match(idOf("skill", "SQL"), 2, "partial", "You use SQL every day."),
    ];
    const store = memoryLetterPlanStore();
    const careerStoryStore = memoryCareerStory(story.profile);
    const deps: HighlightCandidateDeps = {
      jobs: memoryJobs(job),
      store,
      careerStory: careerStoryStore,
      async matchCandidates(input) {
        calls.push(input);
        if (answer instanceof Error) throw answer;
        return answer;
      },
    };
    return {
      deps,
      store,
      story,
      careerStoryStore,
      calls,
      idOf,
      answer(next: CandidateMatch[] | Error) {
        answer = next;
      },
    };
  }

  it("asks Claude to match the Career Story to the Requirements, and keeps the ranked candidates with the plan", async () => {
    const { deps, calls, story } = setup();
    const result = await writeHighlightCandidates(deps, "job-1");
    expect(calls).toHaveLength(1);
    expect(calls[0].careerStory).toBe(formatCareerStoryForPrompt(story.profile).text);
    expect(calls[0].requirements.map((r) => r.text)).toEqual(["Payments domain", "5+ years of SQL"]);
    const sql = story.ref("skill", "SQL");
    const payments = story.ref("skill", "Payments");
    expect(result).toMatchObject({
      ok: true,
      plan: {
        suggestions: {
          candidates: [
            {
              item: { section: "skill", key: sql.key },
              requirement: { text: "5+ years of SQL", importance: "must_have", category: "skill" },
              reason: "You use SQL every day.",
            },
            {
              item: { section: "skill", key: payments.key },
              requirement: { text: "Payments domain", importance: "nice_to_have" },
              reason: "Payments is your domain.",
            },
          ],
          whyThisCompany: null,
          angles: null,
        },
      },
    });
    expect(await getLetterPlan(deps, "job-1")).toEqual(result);
  });

  it("writes them once: later visits get the kept candidates without asking Claude", async () => {
    const { deps, calls } = setup();
    const first = await writeHighlightCandidates(deps, "job-1");
    expect(await writeHighlightCandidates(deps, "job-1")).toEqual(first);
    expect(calls).toHaveLength(1);
  });

  it("writes them again when the user asks", async () => {
    const t = setup();
    await writeHighlightCandidates(t.deps, "job-1");
    t.answer([match(t.idOf("accomplishment", "Built ACH payouts for invoice payments"), 1, "strong", "You built payouts.")]);
    const again = await writeHighlightCandidates(t.deps, "job-1", { again: true });
    expect(t.calls).toHaveLength(2);
    expect(again).toMatchObject({ ok: true, plan: { suggestions: { candidates: [{ reason: "You built payouts." }] } } });
  });

  it("records which Match Report they were written from, so a rerun report can have them written again", async () => {
    const { deps } = setup(withReport(letterPlanJob(), { requirements }, "2026-11-20T09:00:00.000Z"));
    const result = await writeHighlightCandidates(deps, "job-1");
    expect(result).toMatchObject({ ok: true, plan: { suggestions: { candidatesFrom: "2026-11-20T09:00:00.000Z" } } });
  });

  it("keeps the plan's other parts and Suggestions", async () => {
    const { deps } = setup();
    await changeLetterPlan(deps, "job-1", { kind: "angle", text: "I ship payments." });
    const result = await writeHighlightCandidates(deps, "job-1");
    expect(result).toMatchObject({ ok: true, plan: { angle: "I ship payments." } });
  });

  it("has no candidates without a Match Report, and doesn't ask Claude", async () => {
    const { deps, calls, store } = setup(letterPlanJob({ matchReport: null }));
    expect(await writeHighlightCandidates(deps, "job-1")).toMatchObject({ ok: false, kind: "no_match_report" });
    expect(calls).toHaveLength(0);
    expect(store.plans()).toEqual([]);
  });

  it("has no candidates without a Career Story, and doesn't ask Claude", async () => {
    const t = setup();
    t.careerStoryStore.set(null);
    expect(await writeHighlightCandidates(t.deps, "job-1")).toMatchObject({ ok: true, plan: { suggestions: { candidates: [] } } });
    expect(t.calls).toHaveLength(0);
  });

  it("fails without throwing or saving when Claude can't write them", async () => {
    const t = setup();
    t.answer(new Error("Claude is down"));
    expect(await writeHighlightCandidates(t.deps, "job-1")).toMatchObject({ ok: false, kind: "write_failed" });
    expect(t.store.plans()).toEqual([]);
  });

  it("fails without throwing when the Career Story can't be loaded", async () => {
    const t = setup();
    t.careerStoryStore.set(null);
    const deps = { ...t.deps, careerStory: memoryCareerStory(new Error("down")) };
    expect(await writeHighlightCandidates(deps, "job-1")).toMatchObject({ ok: false, kind: "load_failed" });
    expect(t.calls).toHaveLength(0);
  });
});

describe("candidateProblems", () => {
  const input = { careerStory: "", itemIds: ["S1", "A1"], requirements: [requirement("SQL"), requirement("Payments")] };

  it("finds nothing wrong with matches that point at real items and Requirements", () => {
    expect(candidateProblems([match("S1", 1), match("A1", 2)], input)).toEqual([]);
  });

  it("names unknown items, Requirement numbers out of range and repeated items", () => {
    expect(candidateProblems([match("S9", 1), match("S1", 3), match("A1", 1), match("A1", 2)], input)).toEqual([
      'There is no Career Story item "S9".',
      "There is no Requirement 3.",
      'Item "A1" is listed more than once. List each item once, with the Requirement it proves best.',
    ]);
  });
});
