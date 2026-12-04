import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { shortSuggestionDeps } from "@/lib/letter-plan/short-suggestions-deps";
import type { ShortSuggestionDeps } from "@/lib/letter-plan/short-suggestions";
import {
  letterPlanJob,
  memoryCareerStory,
  memoryCompanyBriefings,
  memoryJobs,
  memoryLetterPlanStore,
  scriptedShortSuggestionSteps,
} from "@/lib/letter-plan/testing";
import { POST } from "./route";

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/letter-plan/short-suggestions-deps", () => ({ shortSuggestionDeps: vi.fn() }));

let deps: ShortSuggestionDeps;
let steps: ReturnType<typeof scriptedShortSuggestionSteps>;

function signIn(user: { id: string } | null) {
  vi.mocked(createClient).mockResolvedValue({ auth: { getUser: async () => ({ data: { user } }) } } as never);
}

const post = (body: unknown) =>
  POST(
    new NextRequest("http://localhost/api/jobs/job-1/letter-plan/why-this-company", { method: "POST", body: JSON.stringify(body) }),
    { params: Promise.resolve({ id: "job-1" }) },
  );

beforeEach(() => {
  steps = scriptedShortSuggestionSteps();
  deps = {
    jobs: memoryJobs(letterPlanJob()),
    store: memoryLetterPlanStore(),
    careerStory: memoryCareerStory(),
    companyBriefings: memoryCompanyBriefings(),
    steps,
  };
  vi.mocked(shortSuggestionDeps).mockReturnValue(deps);
  signIn({ id: "u1" });
});

describe("POST /api/jobs/[id]/letter-plan/why-this-company", () => {
  it("needs a signed-in user", async () => {
    signIn(null);
    expect((await post({})).status).toBe(401);
  });

  it("suggests reasons, kept with the plan, and sends the plan back", async () => {
    steps.whyThisCompany.answer([{ text: "Their payments API", source: "job_description" }]);
    const response = await post({});
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      plan: { suggestions: { whyThisCompany: [{ text: "Their payments API", source: "job_description" }] } },
      startBlocker: null,
    });

    steps.whyThisCompany.answer([{ text: "Again", source: "job_description" }]);
    expect(await (await post({ again: true })).json()).toMatchObject({
      plan: { suggestions: { whyThisCompany: [{ text: "Again" }] } },
    });
  });

  it("sends a 502 when Claude fails, and a 400 for a bad body", async () => {
    steps.whyThisCompany.fail(new Error("We couldn't suggest reasons just now."));
    const response = await post({});
    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ error: "We couldn't suggest reasons just now.", kind: "suggest_failed" });
    expect((await post({ again: "yes" })).status).toBe(400);
  });
});
