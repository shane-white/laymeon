import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { DraftDeps } from "@/lib/letter-plan/draft";
import { draftDeps } from "@/lib/letter-plan/draft-deps";
import { changeLetterPlan } from "@/lib/letter-plan/lifecycle";
import {
  careerStory,
  letterPlanJob,
  memoryCareerStory,
  memoryJobs,
  memoryLetterPlanStore,
  requirement,
  withReport,
} from "@/lib/letter-plan/testing";
import { PATCH, POST } from "./route";

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/letter-plan/draft-deps", () => ({ draftDeps: vi.fn() }));

let deps: DraftDeps;

function signIn(user: { id: string } | null) {
  vi.mocked(createClient).mockResolvedValue({ auth: { getUser: async () => ({ data: { user } }) } } as never);
}

const params = () => ({ params: Promise.resolve({ id: "job-1" }) });
const send = (handler: typeof POST, method: string, body: unknown) =>
  handler(
    new NextRequest("http://localhost/api/jobs/job-1/letter-plan/draft", {
      method,
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
    params(),
  );
const write = (body: unknown) => send(POST, "POST", body);
const edit = (body: unknown) => send(PATCH, "PATCH", body);

beforeEach(async () => {
  const story = careerStory();
  const job = withReport(letterPlanJob(), { requirements: [requirement("5+ years of SQL"), requirement("Payments")] });
  let written = 0;
  deps = {
    jobs: memoryJobs(job),
    store: memoryLetterPlanStore(),
    careerStory: memoryCareerStory(story.profile),
    writer: { write: async () => `Letter ${++written}` },
  };
  for (const [name, req] of [["SQL", "5+ years of SQL"], ["Payments", "Payments"]] as const) {
    await changeLetterPlan(deps, "job-1", { kind: "add_highlight", section: "skill", key: story.ref("skill", name).key, requirement: req });
  }
  await changeLetterPlan(deps, "job-1", { kind: "why_this_company", text: "Their API." });
  await changeLetterPlan(deps, "job-1", { kind: "angle", text: "I ship payments." });
  vi.mocked(draftDeps).mockReturnValue(deps);
  signIn({ id: "u1" });
});

describe("/api/jobs/[id]/letter-plan/draft", () => {
  it("needs a signed-in user", async () => {
    signIn(null);
    expect((await write({ tone: "warm", length: "short" })).status).toBe(401);
    expect((await edit({ text: "Hi" })).status).toBe(401);
  });

  it("writes the Draft, saves edits, and asks before a rewrite replaces them", async () => {
    const written = await write({ tone: "warm", length: "short" });
    expect(written.status).toBe(200);
    const writtenPlan = await written.json();
    expect(writtenPlan).toMatchObject({ plan: { draft: { text: "Letter 1", tone: "warm", length: "short", edited: false } } });
    const { writtenAt } = writtenPlan.plan.draft;

    const edited = await edit({ text: "My own words.", writtenAt });
    expect(await edited.json()).toMatchObject({ plan: { draft: { text: "My own words.", edited: true } } });

    const refused = await write({ tone: "formal", length: "standard" });
    expect(refused.status).toBe(409);
    expect(await refused.json()).toMatchObject({ kind: "draft_edited", error: expect.any(String) });

    const rewritten = await write({ tone: "formal", length: "standard", replaceEdits: true });
    expect(await rewritten.json()).toMatchObject({ plan: { draft: { text: "Letter 2", tone: "formal", edited: false } } });

    // A late edit to the first Draft doesn't replace the rewritten one.
    const late = await edit({ text: "Late words.", writtenAt });
    expect(late.status).toBe(409);
    expect(await late.json()).toMatchObject({ kind: "conflict" });
  });

  it("refuses a malformed request", async () => {
    expect((await write("not json")).status).toBe(400);
    expect((await write({ tone: "casual", length: "short" })).status).toBe(400);
    expect((await edit({})).status).toBe(400);
    expect((await edit({ text: "No Draft named." })).status).toBe(400);
  });

  it("sends a failure with its kind and status", async () => {
    deps.writer = { write: async () => Promise.reject(new Error("down")) };
    const response = await write({ tone: "warm", length: "short" });
    expect(response.status).toBe(502);
    expect(await response.json()).toMatchObject({ kind: "write_failed" });
  });
});
