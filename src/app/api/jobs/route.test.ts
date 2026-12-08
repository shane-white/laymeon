import { beforeEach, describe, expect, it, vi } from "vitest";
import { createClient } from "@/lib/supabase/server";
import { matchReportDeps } from "@/lib/match-report/deps";
import {
  emptyMatchReport,
  matchReportJob,
  memoryDeps,
  memoryJobs,
  memoryMatchReportStore,
  memoryResumes,
  requirement,
  resume,
  savedReport,
} from "@/lib/match-report/testing";
import { GET } from "./route";

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/match-report/deps", () => ({ matchReportDeps: vi.fn() }));

/** A row of the Jobs list query, as PostgREST sends it. */
function row(id: string) {
  return { id, status: "interested", interview_preps: null, letter_plans: [], job_listing: { id: `listing-${id}` } };
}

/** A signed-in user whose Jobs list query returns `rows`. */
function signIn(user: { id: string } | null, rows: unknown[] = []) {
  const query = {
    select: () => query,
    eq: () => query,
    is: () => query,
    order: () => query,
    then: (resolve: (value: unknown) => void) => resolve({ data: rows, error: null }),
  };
  vi.mocked(createClient).mockResolvedValue({
    auth: { getUser: async () => ({ data: { user } }) },
    from: () => query,
  } as never);
}

const strong = { requirements: [requirement("Roadmapping", { match: "strong" })] };
const missing = { requirements: [requirement("Roadmapping", { match: "missing" })] };

beforeEach(() => {
  vi.mocked(matchReportDeps).mockReturnValue(
    memoryDeps({
      jobs: memoryJobs(
        matchReportJob({ id: "job-1" }),
        matchReportJob({ id: "job-2", pickedResumeId: "resume-2" }),
        matchReportJob({ id: "job-3", pickedResumeId: "resume-2" }),
      ),
      resumes: memoryResumes(resume(), resume({ id: "resume-2", name: "Other", isDefault: false })),
      store: memoryMatchReportStore([
        savedReport({ jobId: "job-1", report: emptyMatchReport(strong) }),
        savedReport({ jobId: "job-2", resumeId: "resume-2", report: emptyMatchReport(missing) }),
        // job-3 uses resume-2, which has no report for it.
        savedReport({ jobId: "job-3", report: emptyMatchReport(strong) }),
      ]),
    }),
  );
});

describe("GET /api/jobs", () => {
  it("needs a signed-in user", async () => {
    signIn(null);
    expect((await GET()).status).toBe(401);
  });

  it("sends each Job's Match Report rating, for the Job's Resume, instead of the report", async () => {
    signIn({ id: "u1" }, [row("job-1"), row("job-2"), row("job-3")]);
    const response = await GET();
    expect(response.status).toBe(200);
    const jobs = await response.json();
    expect(jobs.map((j: { id: string; match_rating: unknown }) => [j.id, j.match_rating])).toEqual([
      ["job-1", "perfect"],
      ["job-2", "weak"],
      ["job-3", null],
    ]);
    expect(jobs[0]).toMatchObject({ has_interview_prep: false, has_letter_plan: false });
  });

  it("still sends the Jobs, unrated, when the ratings can't be loaded", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(matchReportDeps).mockReturnValue(memoryDeps({ resumes: memoryResumes(new Error("down")) }));
    signIn({ id: "u1" }, [row("job-1"), row("job-2")]);
    const response = await GET();
    expect(response.status).toBe(200);
    const jobs = await response.json();
    expect(jobs.map((j: { id: string; match_rating: unknown }) => [j.id, j.match_rating])).toEqual([
      ["job-1", null],
      ["job-2", null],
    ]);
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });
});
