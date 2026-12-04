import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { changeLetterPlan } from "@/lib/letter-plan/lifecycle";
import { shortSuggestionDeps } from "@/lib/letter-plan/short-suggestions-deps";
import type { ShortSuggestionDeps } from "@/lib/letter-plan/short-suggestions";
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
} from "@/lib/letter-plan/testing";
import { POST } from "./route";

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/letter-plan/short-suggestions-deps", () => ({ shortSuggestionDeps: vi.fn() }));

let deps: ShortSuggestionDeps;
let steps: ReturnType<typeof scriptedShortSuggestionSteps>;
let story: ReturnType<typeof careerStory>;

function signIn(user: { id: string } | null) {
  vi.mocked(createClient).mockResolvedValue({ auth: { getUser: async () => ({ data: { user } }) } } as never);
}

const post = (body: unknown) =>
  POST(new NextRequest("http://localhost/api/jobs/job-1/letter-plan/angles", { method: "POST", body: JSON.stringify(body) }), {
    params: Promise.resolve({ id: "job-1" }),
  });

async function chooseHighlights(...refs: [string, string][]) {
  for (const [name, req] of refs) {
    const ref = story.ref(name === "SQL" ? "skill" : "position", name);
    await changeLetterPlan(deps, "job-1", { kind: "add_highlight", section: ref.section as "skill", key: ref.key, requirement: req });
  }
}

beforeEach(() => {
  story = careerStory();
  steps = scriptedShortSuggestionSteps();
  deps = {
    jobs: memoryJobs(withReport(letterPlanJob(), { requirements: [requirement("5+ years of SQL"), requirement("Led a team")] })),
    store: memoryLetterPlanStore(),
    careerStory: memoryCareerStory(story.profile),
    companyBriefings: memoryCompanyBriefings(),
    steps,
  };
  vi.mocked(shortSuggestionDeps).mockReturnValue(deps);
  signIn({ id: "u1" });
});

describe("POST /api/jobs/[id]/letter-plan/angles", () => {
  it("needs a signed-in user", async () => {
    signIn(null);
    expect((await post({})).status).toBe(401);
  });

  it("suggests Angles from the chosen Highlights and sends the plan back", async () => {
    await chooseHighlights(["SQL", "5+ years of SQL"], ["Product Manager", "Led a team"]);
    steps.angles.answer(["An Angle"]);
    const response = await post({});
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ plan: { suggestions: { angles: { options: ["An Angle"] } } } });
  });

  it("sends a 400 before two Highlights are chosen", async () => {
    await chooseHighlights(["SQL", "5+ years of SQL"]);
    expect((await post({})).status).toBe(400);
  });
});
