import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { documentExampleWorks } from "@/lib/documents/example-works";
import { letterPlanDeps } from "@/lib/letter-plan/deps";
import {
  letterPlanJob,
  memoryCareerStory,
  memoryExampleWorks,
  memoryJobs,
  memoryLetterPlanStore,
  requirement,
  withReport,
} from "@/lib/letter-plan/testing";
import { POST } from "./route";

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/letter-plan/deps", () => ({ letterPlanDeps: vi.fn() }));
vi.mock("@/lib/documents/example-works", () => ({ documentExampleWorks: vi.fn() }));

function signIn(user: { id: string } | null) {
  vi.mocked(createClient).mockResolvedValue({ auth: { getUser: async () => ({ data: { user } }) } } as never);
}

const post = (body: unknown) =>
  POST(
    new NextRequest("http://localhost/api/jobs/job-1/letter-plan/something-new", {
      method: "POST",
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
    { params: Promise.resolve({ id: "job-1" }) },
  );

let exampleWorks: ReturnType<typeof memoryExampleWorks>;

beforeEach(() => {
  const job = withReport(letterPlanJob(), { requirements: [requirement("5+ years of SQL")] });
  vi.mocked(letterPlanDeps).mockReturnValue({ jobs: memoryJobs(job), store: memoryLetterPlanStore(), careerStory: memoryCareerStory() });
  exampleWorks = memoryExampleWorks();
  vi.mocked(documentExampleWorks).mockReturnValue(exampleWorks);
  signIn({ id: "u1" });
});

describe("/api/jobs/[id]/letter-plan/something-new", () => {
  it("needs a signed-in user", async () => {
    signIn(null);
    expect((await post({ title: "A", description: "B", requirement: "5+ years of SQL" })).status).toBe(401);
  });

  it("adds the Example Work and sends back the plan with its pending Highlight", async () => {
    const response = await post({ title: "Reporting warehouse", description: "Built it in SQL.", requirement: "5+ years of SQL" });
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      plan: { pendingHighlights: [{ documentId: "example-work-1", title: "Reporting warehouse", requirement: { text: "5+ years of SQL" } }] },
    });
    expect(exampleWorks.added()).toHaveLength(1);
  });

  it("refuses a malformed request, and sends a failure with its status", async () => {
    expect((await post("not json")).status).toBe(400);
    expect((await post({ title: "A", description: "B" })).status).toBe(400);
    const response = await post({ title: "A", description: "B", requirement: "Go" });
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ kind: "invalid_change" });
  });
});
