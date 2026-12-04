import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { highlightCandidateDeps } from "@/lib/letter-plan/deps";
import { claudeMatchCandidates } from "@/lib/letter-plan/highlight-candidates-claude";
import { formatCareerStoryForPrompt } from "@/lib/profile/for-prompt";
import {
  careerStory,
  letterPlanJob,
  memoryCareerStory,
  memoryJobs,
  memoryLetterPlanStore,
  requirement,
  withReport,
} from "@/lib/letter-plan/testing";
import { POST } from "./route";

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/letter-plan/deps", () => ({ highlightCandidateDeps: vi.fn() }));
vi.mock("@/lib/letter-plan/highlight-candidates-claude", () => ({ claudeMatchCandidates: vi.fn() }));

function signIn(user: { id: string } | null) {
  vi.mocked(createClient).mockResolvedValue({ auth: { getUser: async () => ({ data: { user } }) } } as never);
}

const post = (body: unknown) =>
  POST(
    new NextRequest("http://localhost/api/jobs/job-1/letter-plan/candidates", {
      method: "POST",
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
    { params: Promise.resolve({ id: "job-1" }) },
  );

let story: ReturnType<typeof careerStory>;

beforeEach(() => {
  story = careerStory();
  const job = withReport(letterPlanJob(), { requirements: [requirement("5+ years of SQL")] });
  vi.mocked(highlightCandidateDeps).mockReturnValue({
    matchCandidates: claudeMatchCandidates,
    jobs: memoryJobs(job),
    store: memoryLetterPlanStore(),
    careerStory: memoryCareerStory(story.profile),
  });
  const sql = story.ref("skill", "SQL");
  const [sqlId] = [...formatCareerStoryForPrompt(story.profile).refs].find(([, r]) => r.key === sql.key)!;
  vi.mocked(claudeMatchCandidates).mockReset().mockResolvedValue([{ item: sqlId, requirement: 1, strength: "strong", reason: "You use SQL." }]);
  signIn({ id: "u1" });
});

describe("/api/jobs/[id]/letter-plan/candidates", () => {
  it("needs a signed-in user", async () => {
    signIn(null);
    expect((await post({})).status).toBe(401);
  });

  it("writes the Highlight candidates once and sends the plan back", async () => {
    const response = await post({});
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      plan: { options: { candidates: [{ item: { section: "skill" }, requirement: { text: "5+ years of SQL" }, reason: "You use SQL." }] } },
    });
    await post({});
    expect(claudeMatchCandidates).toHaveBeenCalledTimes(1);
  });

  it("writes them again when asked", async () => {
    await post({});
    await post({ again: true });
    expect(claudeMatchCandidates).toHaveBeenCalledTimes(2);
  });

  it("refuses a malformed request", async () => {
    expect((await post("not json")).status).toBe(400);
    expect((await post({ again: "yes" })).status).toBe(400);
  });

  it("sends a failure with its kind and status", async () => {
    vi.mocked(highlightCandidateDeps).mockReturnValue({
    matchCandidates: claudeMatchCandidates,
      jobs: memoryJobs(letterPlanJob({ matchReport: null })),
      store: memoryLetterPlanStore(),
      careerStory: memoryCareerStory(story.profile),
    });
    const response = await post({});
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ kind: "no_match_report" });
  });
});
