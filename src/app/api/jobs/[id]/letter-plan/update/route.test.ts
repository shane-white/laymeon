import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { highlightCandidateDeps } from "@/lib/letter-plan/deps";
import { claudeMatchCandidates } from "@/lib/letter-plan/highlight-candidates-claude";
import { changeLetterPlan } from "@/lib/letter-plan/lifecycle";
import {
  careerStory,
  letterPlanJob,
  memoryCareerStory,
  memoryJobs,
  memoryLetterPlanStore,
  requirement,
  withReport,
  type MemoryJobs,
} from "@/lib/letter-plan/testing";
import type { LetterPlanDeps } from "@/lib/letter-plan/letter-plan";
import { POST } from "./route";

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/letter-plan/deps", () => ({ highlightCandidateDeps: vi.fn() }));
vi.mock("@/lib/letter-plan/highlight-candidates-claude", () => ({ claudeMatchCandidates: vi.fn() }));

function signIn(user: { id: string } | null) {
  vi.mocked(createClient).mockResolvedValue({ auth: { getUser: async () => ({ data: { user } }) } } as never);
}

const post = () =>
  POST(new NextRequest("http://localhost/api/jobs/job-1/letter-plan/update", { method: "POST" }), {
    params: Promise.resolve({ id: "job-1" }),
  });

const job = withReport(letterPlanJob(), { requirements: [requirement("5+ years of SQL")] });
let deps: LetterPlanDeps & { jobs: MemoryJobs };

beforeEach(async () => {
  const story = careerStory();
  deps = { jobs: memoryJobs(job), store: memoryLetterPlanStore(), careerStory: memoryCareerStory(story.profile) };
  await changeLetterPlan(deps, "job-1", { kind: "add_highlight", section: "skill", key: story.ref("skill", "SQL").key, requirement: "5+ years of SQL" });
  vi.mocked(highlightCandidateDeps).mockReturnValue({ ...deps, matchCandidates: claudeMatchCandidates });
  signIn({ id: "u1" });
});

describe("/api/jobs/[id]/letter-plan/update", () => {
  it("needs a signed-in user", async () => {
    signIn(null);
    expect((await post()).status).toBe(401);
  });

  it("brings an Earlier version up to the Job's current Match Report", async () => {
    deps.jobs.set(withReport(job, { requirements: [requirement("5+ years of SQL")] }, "2026-12-01T00:00:00.000Z"));
    const response = await post();
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ plan: { matchReportGeneratedAt: "2026-12-01T00:00:00.000Z" }, earlierVersion: null });
  });
});
