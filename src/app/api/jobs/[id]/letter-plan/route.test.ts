import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { letterPlanDeps } from "@/lib/letter-plan/deps";
import type { LetterPlanDeps } from "@/lib/letter-plan/letter-plan";
import {
  careerStory,
  letterPlanJob,
  memoryCareerStory,
  memoryJobs,
  memoryExampleWorks,
  memoryLetterPlanStore,
  requirement,
  withExampleWork,
  withReport,
} from "@/lib/letter-plan/testing";
import { addSomethingNew } from "@/lib/letter-plan/pending-highlights";
import { GET, PATCH } from "./route";

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/letter-plan/deps", () => ({ letterPlanDeps: vi.fn() }));

let deps: LetterPlanDeps;
let story: ReturnType<typeof careerStory>;

function signIn(user: { id: string } | null) {
  vi.mocked(createClient).mockResolvedValue({ auth: { getUser: async () => ({ data: { user } }) } } as never);
}

const params = (id = "job-1") => ({ params: Promise.resolve({ id }) });
const get = () => GET(new NextRequest("http://localhost/api/jobs/job-1/letter-plan"), params());
const patch = (body: unknown) =>
  PATCH(
    new NextRequest("http://localhost/api/jobs/job-1/letter-plan", {
      method: "PATCH",
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
    params(),
  );

beforeEach(() => {
  story = careerStory();
  const job = withReport(letterPlanJob(), { requirements: [requirement("5+ years of SQL")] });
  deps = { jobs: memoryJobs(job), store: memoryLetterPlanStore(), careerStory: memoryCareerStory(story.profile) };
  vi.mocked(letterPlanDeps).mockReturnValue(deps);
  signIn({ id: "u1" });
});

describe("/api/jobs/[id]/letter-plan", () => {
  it("needs a signed-in user", async () => {
    signIn(null);
    expect((await get()).status).toBe(401);
    expect((await patch({ kind: "angle", text: "A" })).status).toBe(401);
  });

  it("gets no plan before one is made", async () => {
    const response = await get();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ plan: null, earlierVersion: null, startBlocker: null, jobTitle: "Product Manager", company: "Acme" });
  });

  it("saves changes to the plan's parts and sends the plan back", async () => {
    const sql = story.ref("skill", "SQL");
    await patch({ kind: "add_highlight", section: "skill", key: sql.key, requirement: "5+ years of SQL" });
    await patch({ kind: "why_this_company", text: "Their API." });
    const response = await patch({ kind: "angle", text: "I ship payments." });
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      plan: {
        highlights: [{ item: { section: "skill", key: sql.key }, requirement: { text: "5+ years of SQL" } }],
        whyThisCompany: "Their API.",
        angle: "I ship payments.",
      },
    });
    expect(await (await get()).json()).toMatchObject({ plan: { angle: "I ship payments." } });
  });

  it("gets the plan with a pending Highlight made a Highlight once the Career Story is rebuilt from its Example Work", async () => {
    const exampleWorks = memoryExampleWorks();
    await addSomethingNew({ ...deps, exampleWorks }, "job-1", {
      title: "Reporting warehouse",
      description: "Built it in SQL.",
      requirement: "5+ years of SQL",
    });
    expect(await (await get()).json()).toMatchObject({ plan: { highlights: [], pendingHighlights: [{ documentId: "example-work-1" }] } });

    deps.careerStory = memoryCareerStory(withExampleWork(story.profile, "example-work-1", "Built a reporting warehouse in SQL"));
    expect(await (await get()).json()).toMatchObject({
      plan: {
        pendingHighlights: [],
        highlights: [{ item: { section: "accomplishment", label: "Built a reporting warehouse in SQL" }, requirement: { text: "5+ years of SQL" } }],
      },
    });
  });

  it("stops waiting for a pending Highlight", async () => {
    await addSomethingNew({ ...deps, exampleWorks: memoryExampleWorks() }, "job-1", {
      title: "Reporting warehouse",
      description: "Built it in SQL.",
      requirement: "5+ years of SQL",
    });
    const response = await patch({ kind: "remove_pending_highlight", documentId: "example-work-1" });
    expect(await response.json()).toMatchObject({ plan: { pendingHighlights: [] } });
  });

  it("refuses a malformed change", async () => {
    expect((await patch("not json")).status).toBe(400);
    expect((await patch({ kind: "rename", text: "A" })).status).toBe(400);
    expect((await patch({ kind: "add_highlight", section: "skill", key: "", requirement: "R" })).status).toBe(400);
  });

  it("sends a failure with its kind and status", async () => {
    deps.jobs = memoryJobs(letterPlanJob({ matchReport: null }));
    const response = await patch({ kind: "angle", text: "A" });
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ kind: "no_match_report", error: expect.any(String) });
  });
});
