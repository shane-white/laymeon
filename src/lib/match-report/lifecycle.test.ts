import { describe, expect, it, vi } from "vitest";
import { getMatchReport, markSeen, matchReportRatings, readMatchReport, runMatchReport } from "./lifecycle";
import type { MatchReportState } from "./match-report";
import {
  emptyMatchReport,
  matchReportJob,
  memoryCareerStory,
  memoryDeps,
  memoryJobs,
  memoryMatchReportStore,
  memoryResumes,
  requirement,
  resume,
  savedReport,
  scriptedSteps,
} from "./testing";

const other = resume({ id: "resume-2", name: "Ops Resume", contentHash: "hash-2", isDefault: false });

/** The Job's Match Report state, failing the test if it couldn't be loaded. */
async function loadedMatchReportState(...args: Parameters<typeof getMatchReport>): Promise<MatchReportState> {
  const result = await getMatchReport(...args);
  if (!result.ok) throw new Error(`Expected a Match Report, got ${result.kind}`);
  return result;
}

describe("the Job's Match Report", () => {
  it("is none when the Job's Resume has no Match Report", async () => {
    expect(await getMatchReport(memoryDeps(), "job-1")).toEqual({
      ok: true,
      resume: { id: "resume-1", name: "PM Resume" },
      matchReport: null,
      freshness: "none",
    });
  });

  it("is current when made from the Job's Resume as it is now", async () => {
    const store = memoryMatchReportStore([savedReport({ seenAt: "2026-11-03T00:00:00.000Z" })]);
    expect(await getMatchReport(memoryDeps({ store }), "job-1")).toEqual({
      ok: true,
      resume: { id: "resume-1", name: "PM Resume" },
      matchReport: {
        report: emptyMatchReport(),
        generatedAt: "2026-11-02T00:00:00.000Z",
        resumeId: "resume-1",
        seenAt: "2026-11-03T00:00:00.000Z",
      },
      freshness: "current",
    });
  });

  it("is an Earlier version when its Resume's Source material has changed since", async () => {
    const store = memoryMatchReportStore([savedReport({ resumeContentHash: "hash-old" })]);
    expect((await loadedMatchReportState(memoryDeps({ store }), "job-1")).freshness).toBe("earlier_version");
  });

  describe("saved before hashes were recorded", () => {
    const store = () => memoryMatchReportStore([savedReport({ resumeContentHash: null })]);

    it("is current when the Resume hasn't changed since it was made", async () => {
      const resumes = memoryResumes(resume({ updatedAt: "2026-11-01T00:00:00.000Z" }));
      expect((await loadedMatchReportState(memoryDeps({ store: store(), resumes }), "job-1")).freshness).toBe("current");
    });

    it("is an Earlier version when the Resume changed after it was made", async () => {
      const resumes = memoryResumes(resume({ updatedAt: "2026-11-05T00:00:00.000Z" }));
      expect((await loadedMatchReportState(memoryDeps({ store: store(), resumes }), "job-1")).freshness).toBe("earlier_version");
    });
  });

  describe("the Job's Resume", () => {
    it("is the picked Resume, with its own Match Report", async () => {
      const deps = memoryDeps({
        jobs: memoryJobs(matchReportJob({ pickedResumeId: "resume-2" })),
        resumes: memoryResumes(resume(), other),
        store: memoryMatchReportStore([savedReport(), savedReport({ resumeId: "resume-2", resumeContentHash: "hash-2", generatedAt: "2026-11-04T00:00:00.000Z" })]),
      });
      const result = await loadedMatchReportState(deps, "job-1");
      expect(result.resume).toEqual({ id: "resume-2", name: "Ops Resume" });
      expect(result.matchReport).toMatchObject({ resumeId: "resume-2", generatedAt: "2026-11-04T00:00:00.000Z" });
      expect(result.freshness).toBe("current");
    });

    it("has no Match Report when only another Resume has one", async () => {
      const deps = memoryDeps({
        jobs: memoryJobs(matchReportJob({ pickedResumeId: "resume-2" })),
        resumes: memoryResumes(resume(), other),
        store: memoryMatchReportStore([savedReport()]),
      });
      expect(await loadedMatchReportState(deps, "job-1")).toMatchObject({ resume: { id: "resume-2" }, matchReport: null, freshness: "none" });
    });

    it("is the Default document when the picked Resume is gone", async () => {
      const deps = memoryDeps({
        jobs: memoryJobs(matchReportJob({ pickedResumeId: "deleted-resume" })),
        resumes: memoryResumes(other, resume()),
        store: memoryMatchReportStore([savedReport()]),
      });
      expect(await loadedMatchReportState(deps, "job-1")).toMatchObject({ resume: { id: "resume-1" }, freshness: "current" });
    });

    it("is none without a picked Resume or a Default document", async () => {
      const deps = memoryDeps({ resumes: memoryResumes(other), store: memoryMatchReportStore([savedReport()]) });
      expect(await getMatchReport(deps, "job-1")).toEqual({ ok: true, resume: null, matchReport: null, freshness: "none" });
    });
  });

  it("isn't found for a Job the user doesn't have", async () => {
    expect(await getMatchReport(memoryDeps(), "job-2")).toMatchObject({ ok: false, kind: "not_found" });
  });

  it("fails to load when a seam fails", async () => {
    expect(await getMatchReport(memoryDeps({ resumes: memoryResumes(new Error("down")) }), "job-1")).toMatchObject({
      ok: false,
      kind: "load_failed",
    });
    expect(
      await getMatchReport(memoryDeps({ store: memoryMatchReportStore([], { failFind: true }) }), "job-1"),
    ).toMatchObject({ ok: false, kind: "load_failed" });
  });
});

describe("reading the Job's Match Report for another module", () => {
  it("carries the Job's whole Resume, its text and Source material, with the Match Report and how it stands", async () => {
    const store = memoryMatchReportStore([savedReport({ resumeContentHash: "hash-old" })]);
    expect(await readMatchReport(memoryDeps({ store }), "job-1")).toEqual({
      ok: true,
      read: {
        resume: resume(),
        matchReport: {
          report: savedReport().report,
          generatedAt: savedReport().generatedAt,
          resumeId: "resume-1",
          seenAt: null,
        },
        freshness: "earlier_version",
      },
    });
  });

  it("has no Resume or Match Report when the Job has no Resume", async () => {
    expect(await readMatchReport(memoryDeps({ resumes: memoryResumes() }), "job-1")).toEqual({
      ok: true,
      read: { resume: null, matchReport: null, freshness: "none" },
    });
  });

  it("isn't found for a Job the user doesn't have", async () => {
    expect(await readMatchReport(memoryDeps(), "job-2")).toMatchObject({ ok: false, kind: "not_found" });
  });
});

describe("running a Match Report", () => {
  it("makes one for the Job's current Resume, from its text, the posting and the Career Story", async () => {
    const steps = scriptedSteps({ requirements: [requirement("Roadmapping", { match: "strong" })] });
    const store = memoryMatchReportStore();
    const result = await runMatchReport(memoryDeps({ steps, store }), "job-1");

    expect(steps.inputs).toEqual([
      {
        resume: "Jane Doe\nProduct Manager at Ledgerly",
        jobDescription: "Acme is hiring a Product Manager.",
        jobTitle: "Product Manager",
        profile: null,
      },
    ]);
    expect(result).toMatchObject({
      ok: true,
      resume: { id: "resume-1" },
      matchReport: { resumeId: "resume-1", seenAt: null, report: { requirements: [{ text: "Roadmapping" }] } },
      freshness: "current",
    });
    expect(store.reports()).toMatchObject([{ jobId: "job-1", resumeId: "resume-1", resumeContentHash: "hash-1" }]);
    expect(await getMatchReport(memoryDeps({ store }), "job-1")).toEqual(result);
  });

  it("replaces only the current pair's Match Report", async () => {
    const store = memoryMatchReportStore([
      savedReport({ seenAt: "2026-11-03T00:00:00.000Z", resumeContentHash: "hash-old" }),
      savedReport({ resumeId: "resume-2", resumeContentHash: "hash-2" }),
      savedReport({ jobId: "job-2" }),
    ]);
    const result = await runMatchReport(memoryDeps({ store }), "job-1");
    expect(result).toMatchObject({ ok: true, freshness: "current", matchReport: { seenAt: null } });
    if (!result.ok) return;

    const reports = store.reports();
    expect(reports).toHaveLength(3);
    expect(reports.find((r) => r.jobId === "job-1" && r.resumeId === "resume-1")).toMatchObject({
      generatedAt: result.matchReport!.generatedAt,
      resumeContentHash: "hash-1",
      seenAt: null,
    });
    expect(reports.find((r) => r.resumeId === "resume-2")).toEqual(savedReport({ resumeId: "resume-2", resumeContentHash: "hash-2" }));
    expect(reports.find((r) => r.jobId === "job-2")).toEqual(savedReport({ jobId: "job-2" }));
  });

  it("still runs when the Career Story can't be loaded", async () => {
    const steps = scriptedSteps();
    const result = await runMatchReport(memoryDeps({ steps, careerStory: memoryCareerStory(new Error("down")) }), "job-1");
    expect(result).toMatchObject({ ok: true, freshness: "current" });
    expect(steps.inputs[0].profile).toBeNull();
  });

  it("needs a Resume with text", async () => {
    expect(await runMatchReport(memoryDeps({ resumes: memoryResumes() }), "job-1")).toMatchObject({ ok: false, kind: "no_resume" });
    expect(await runMatchReport(memoryDeps({ resumes: memoryResumes(resume({ text: " " })) }), "job-1")).toMatchObject({
      ok: false,
      kind: "no_resume",
    });
  });

  it("needs the Job's posting", async () => {
    const deps = memoryDeps({ jobs: memoryJobs(matchReportJob({ description: null })) });
    expect(await runMatchReport(deps, "job-1")).toMatchObject({ ok: false, kind: "no_job_description" });
  });

  it("saves nothing when generating fails", async () => {
    const store = memoryMatchReportStore([savedReport()]);
    const result = await runMatchReport(memoryDeps({ store, steps: scriptedSteps(new Error("Claude down")) }), "job-1");
    expect(result).toMatchObject({ ok: false, kind: "step_failed" });
    expect(store.reports()).toEqual([savedReport()]);
  });

  it("fails when it can't be saved", async () => {
    const result = await runMatchReport(memoryDeps({ store: memoryMatchReportStore([], { failSave: true }) }), "job-1");
    expect(result).toMatchObject({ ok: false, kind: "save_failed" });
  });

  it("isn't found for a Job the user doesn't have", async () => {
    expect(await runMatchReport(memoryDeps(), "job-2")).toMatchObject({ ok: false, kind: "not_found" });
  });
});

describe("marking a Match Report seen", () => {
  it("records when the shown run was seen", async () => {
    const store = memoryMatchReportStore([savedReport()]);
    const result = await markSeen(memoryDeps({ store }), "job-1", "2026-11-02T00:00:00.000Z");
    expect(result).toMatchObject({ ok: true, matchReport: { seenAt: expect.any(String) } });
    expect((await loadedMatchReportState(memoryDeps({ store }), "job-1")).matchReport?.seenAt).toEqual(expect.any(String));
  });

  it("doesn't mark a newer run than the one shown", async () => {
    const store = memoryMatchReportStore([savedReport({ generatedAt: "2026-11-09T00:00:00.000Z" })]);
    const result = await markSeen(memoryDeps({ store }), "job-1", "2026-11-02T00:00:00.000Z");
    expect(result).toMatchObject({ ok: false, kind: "conflict" });
    expect(store.reports()[0].seenAt).toBeNull();
  });

  it("only marks the run for the Job's current Resume", async () => {
    const store = memoryMatchReportStore([savedReport(), savedReport({ resumeId: "resume-2", resumeContentHash: "hash-2" })]);
    const deps = memoryDeps({
      store,
      jobs: memoryJobs(matchReportJob({ pickedResumeId: "resume-2" })),
      resumes: memoryResumes(resume(), other),
    });
    // Both Resumes' runs were made at the same time.
    const result = await markSeen(deps, "job-1", "2026-11-02T00:00:00.000Z");
    expect(result).toMatchObject({ ok: true, resume: { id: "resume-2" } });
    expect(store.reports().find((r) => r.resumeId === "resume-1")?.seenAt).toBeNull();
  });

  it("conflicts when the Job's Resume has no Match Report", async () => {
    expect(await markSeen(memoryDeps(), "job-1", "2026-11-02T00:00:00.000Z")).toMatchObject({ ok: false, kind: "conflict" });
  });
});

describe("the ratings of many Jobs' Match Reports", () => {
  const strong = { requirements: [requirement("Roadmapping", { match: "strong" })] };
  const missing = { requirements: [requirement("Roadmapping", { match: "missing" })] };

  function manyJobs() {
    return memoryDeps({
      jobs: memoryJobs(
        matchReportJob({ id: "job-1" }),
        matchReportJob({ id: "job-2", pickedResumeId: "resume-2" }),
        matchReportJob({ id: "job-3", pickedResumeId: "deleted-resume" }),
        matchReportJob({ id: "job-4" }),
      ),
      resumes: memoryResumes(resume(), other),
      store: memoryMatchReportStore([
        savedReport({ jobId: "job-1", report: emptyMatchReport(strong) }),
        // job-2 uses resume-2, so its resume-1 report doesn't count.
        savedReport({ jobId: "job-2", report: emptyMatchReport(strong) }),
        savedReport({ jobId: "job-2", resumeId: "resume-2", report: emptyMatchReport(missing) }),
        // job-3's picked Resume is gone, so it uses the Default document's, even an Earlier version.
        savedReport({ jobId: "job-3", report: emptyMatchReport(strong), resumeContentHash: "hash-old" }),
      ]),
    });
  }

  it("rates each Job by the Match Report for its Resume, or null when it has none", async () => {
    expect(await matchReportRatings(manyJobs(), ["job-1", "job-2", "job-3", "job-4"])).toEqual({
      ok: true,
      ratings: { "job-1": "perfect", "job-2": "weak", "job-3": "perfect", "job-4": null },
    });
  });

  it("loads the Jobs, Resumes and Match Reports once each, however many Jobs", async () => {
    const deps = manyJobs();
    const calls = [
      vi.spyOn(deps.jobs, "findMany"),
      vi.spyOn(deps.resumes, "live"),
      vi.spyOn(deps.store, "findForJobs"),
    ];
    const find = [vi.spyOn(deps.jobs, "find"), vi.spyOn(deps.store, "find")];
    await matchReportRatings(deps, ["job-1", "job-2", "job-3", "job-4"]);
    for (const spy of calls) expect(spy).toHaveBeenCalledTimes(1);
    for (const spy of find) expect(spy).not.toHaveBeenCalled();
  });

  it("leaves out Jobs the user doesn't have", async () => {
    expect(await matchReportRatings(manyJobs(), ["job-1", "job-9"])).toEqual({ ok: true, ratings: { "job-1": "perfect" } });
  });

  it("fails to load when a seam fails", async () => {
    const deps = memoryDeps({ store: memoryMatchReportStore([], { failFind: true }) });
    expect(await matchReportRatings(deps, ["job-1"])).toMatchObject({ ok: false, kind: "load_failed" });
  });
});
