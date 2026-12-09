import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { matchReportDeps } from "@/lib/match-report/deps";
import type { MatchReportDeps } from "@/lib/match-report/match-report";
import {
  emptyMatchReport,
  memoryDeps,
  memoryMatchReportStore,
  requirement,
  savedReport,
  scriptedSteps,
} from "@/lib/match-report/testing";
import { GET, POST } from "./route";
import { POST as SEEN } from "./seen/route";

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/match-report/deps", () => ({ matchReportDeps: vi.fn() }));

let deps: MatchReportDeps;

function signIn(user: { id: string } | null) {
  vi.mocked(createClient).mockResolvedValue({ auth: { getUser: async () => ({ data: { user } }) } } as never);
}

const params = (id = "job-1") => ({ params: Promise.resolve({ id }) });
const get = () => new NextRequest("http://localhost/api/jobs/job-1/match-report");
const post = () => new NextRequest("http://localhost/api/jobs/job-1/match-report", { method: "POST" });
const seen = (body: unknown) =>
  new NextRequest("http://localhost/api/jobs/job-1/match-report/seen", {
    method: "POST",
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

beforeEach(() => {
  deps = memoryDeps({ steps: scriptedSteps({ requirements: [requirement("Roadmapping", { match: "strong" })] }) });
  vi.mocked(matchReportDeps).mockReturnValue(deps);
  signIn({ id: "u1" });
});

describe("/api/jobs/[id]/match-report", () => {
  it("needs a signed-in user", async () => {
    signIn(null);
    expect((await GET(get(), params())).status).toBe(401);
    expect((await POST(post(), params())).status).toBe(401);
    expect((await SEEN(seen({ generatedAt: "x" }), params())).status).toBe(401);
  });

  it("gets no Match Report before one is run", async () => {
    const response = await GET(get(), params());
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      resume: { id: "resume-1", name: "PM Resume" },
      matchReport: null,
      freshness: "none",
    });
  });

  it("gets the Job's Match Report", async () => {
    deps.store = memoryMatchReportStore([savedReport()]);
    expect(await (await GET(get(), params())).json()).toEqual({
      resume: { id: "resume-1", name: "PM Resume" },
      matchReport: {
        report: emptyMatchReport(),
        generatedAt: "2026-11-02T00:00:00.000Z",
        resumeId: "resume-1",
        seenAt: null,
      },
      freshness: "current",
    });
  });

  it("runs a Match Report, then gets it", async () => {
    const ran = await POST(post(), params());
    expect(ran.status).toBe(200);
    const body = await ran.json();
    expect(body).toMatchObject({
      freshness: "current",
      matchReport: { resumeId: "resume-1", report: { requirements: [{ text: "Roadmapping" }] } },
    });
    expect(await (await GET(get(), params())).json()).toEqual(body);
  });

  it("is 404 for a Job the user doesn't have", async () => {
    expect((await GET(get(), params("job-2"))).status).toBe(404);
    expect((await POST(post(), params("job-2"))).status).toBe(404);
  });

  it("sends a failed run's message and kind", async () => {
    deps.steps = scriptedSteps(new Error("Claude down"));
    const response = await POST(post(), params());
    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ error: expect.any(String), kind: "step_failed" });
  });

  describe("seen", () => {
    it("marks the shown run seen", async () => {
      deps.store = memoryMatchReportStore([savedReport()]);
      const response = await SEEN(seen({ generatedAt: "2026-11-02T00:00:00.000Z" }), params());
      expect(response.status).toBe(200);
      expect(await response.json()).toMatchObject({ matchReport: { seenAt: expect.any(String) } });
    });

    it("is 409 when the Match Report changed since it was shown", async () => {
      deps.store = memoryMatchReportStore([savedReport({ generatedAt: "2026-11-09T00:00:00.000Z" })]);
      const response = await SEEN(seen({ generatedAt: "2026-11-02T00:00:00.000Z" }), params());
      expect(response.status).toBe(409);
      expect(await response.json()).toMatchObject({ kind: "conflict" });
    });

    it("needs the shown run's generatedAt", async () => {
      expect((await SEEN(seen({}), params())).status).toBe(400);
      expect((await SEEN(seen("not json"), params())).status).toBe(400);
    });
  });
});
