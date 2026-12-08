/**
 * Reading and running a Job's Match Report. Operations never throw: every
 * seam call is wrapped and turned into a `Failure`. Routes only check who's
 * signed in and send back the result (see `http.ts`).
 */
import { pickResume } from "@/lib/documents/resolve-job-resume";
import { overallLabelOf } from "./label";
import {
  failure,
  type Failure,
  type JobMatchReportRead,
  type MatchReportDeps,
  type MatchReportFreshness,
  type MatchReportJob,
  type MatchReportRatings,
  type MatchReportResult,
  type MatchReportResume,
  type RatingsResult,
  type ReadResult,
  type SavedMatchReport,
} from "./match-report";

/**
 * The Job's Resume: the one picked for it, or the Default document when none
 * is picked or the picked one is gone.
 */
function jobResume(job: MatchReportJob, resumes: MatchReportResume[]): MatchReportResume | null {
  const picked = pickResume(
    job.pickedResumeId,
    resumes.map((resume) => ({ id: resume.id, is_default: resume.isDefault, resume })),
  );
  return picked?.resume ?? null;
}

/**
 * How a saved Match Report stands against its Resume now. A report saved
 * before its Resume's Source material was recorded is current if the Resume
 * hasn't changed since it was made.
 */
function freshnessOf(saved: SavedMatchReport | null, resume: MatchReportResume | null): MatchReportFreshness {
  if (!saved || !resume) return "none";
  const current =
    saved.resumeContentHash !== null
      ? saved.resumeContentHash === resume.contentHash
      : Date.parse(resume.updatedAt) <= Date.parse(saved.generatedAt);
  return current ? "current" : "earlier_version";
}

/** The Job's Resume and its saved Match Report, as another module reads them. */
function toRead(resume: MatchReportResume | null, saved: SavedMatchReport | null): JobMatchReportRead {
  return {
    resume,
    matchReport: saved && {
      report: saved.report,
      generatedAt: saved.generatedAt,
      resumeId: saved.resumeId,
      seenAt: saved.seenAt,
    },
    freshness: freshnessOf(saved, resume),
  };
}

/** The Job's Resume and its saved Match Report, as an operation's result: the Resume only by ID and name. */
function toResult(resume: MatchReportResume | null, saved: SavedMatchReport | null): MatchReportResult {
  const { matchReport, freshness } = toRead(resume, saved);
  return { ok: true, resume: resume && { id: resume.id, name: resume.name }, matchReport, freshness };
}

interface Loaded {
  job: MatchReportJob;
  resume: MatchReportResume | null;
  saved: SavedMatchReport | null;
}

/** The Job, its Resume and that Resume's Match Report. */
async function load(deps: MatchReportDeps, jobId: string): Promise<Loaded | Failure> {
  let job: MatchReportJob | null;
  let resume: MatchReportResume | null;
  try {
    job = await deps.jobs.find(jobId);
    if (!job) return failure("not_found", "Job not found");
    resume = jobResume(job, await deps.resumes.live());
  } catch (err) {
    console.error("Couldn't load a Job for its Match Report", err);
    return failure("load_failed", "Couldn't load this Job. Please try again.");
  }
  try {
    const saved = resume ? await deps.store.find(job.id, resume.id) : null;
    return { job, resume, saved };
  } catch (err) {
    console.error("Couldn't load a Match Report", err);
    return failure("load_failed", "Couldn't load this Job's Match Report. Please try again.");
  }
}

/** The Job's Match Report: the one for the Job's Resume, and how it stands. */
export async function getMatchReport(deps: MatchReportDeps, jobId: string): Promise<MatchReportResult> {
  const loaded = await load(deps, jobId);
  if ("ok" in loaded) return loaded;
  return toResult(loaded.resume, loaded.saved);
}

/**
 * The Job's Match Report with the Job's whole Resume, for another module on
 * the server (see `MatchReportReader`), so it needn't load the Resume again.
 */
export async function readMatchReport(deps: MatchReportDeps, jobId: string): Promise<ReadResult> {
  const loaded = await load(deps, jobId);
  if ("ok" in loaded) return loaded;
  return { ok: true, read: toRead(loaded.resume, loaded.saved) };
}

/**
 * The rating of each Job's Match Report (the one for the Job's Resume, current
 * or not), for the Jobs list. Loads the Jobs, the Resumes and their Match
 * Reports once each, however many Jobs. Jobs the user doesn't have are left out.
 */
export async function matchReportRatings(deps: MatchReportDeps, jobIds: string[]): Promise<RatingsResult> {
  try {
    const [jobs, resumes, saved] = await Promise.all([
      deps.jobs.findMany(jobIds),
      deps.resumes.live(),
      deps.store.findForJobs(jobIds),
    ]);
    const ratings: MatchReportRatings = {};
    for (const job of jobs) {
      const resume = jobResume(job, resumes);
      const report = resume && saved.find((r) => r.jobId === job.id && r.resumeId === resume.id);
      ratings[job.id] = report ? overallLabelOf(report.report) : null;
    }
    return { ok: true, ratings };
  } catch (err) {
    console.error("Couldn't load the ratings of Jobs' Match Reports", err);
    return failure("load_failed", "Couldn't load your Jobs' Match Reports. Please try again.");
  }
}

const CHANGED_MESSAGE = "The Match Report has changed since it was shown.";

/**
 * Records that the Job's Match Report's arrival panel was shown, so it doesn't
 * play again on any device. Only the run that was shown (made at
 * `generatedAt`) is marked: if it was run again since, or the Job's Resume
 * changed, the newer one still plays.
 */
export async function markSeen(deps: MatchReportDeps, jobId: string, generatedAt: string): Promise<MatchReportResult> {
  const loaded = await load(deps, jobId);
  if ("ok" in loaded) return loaded;
  const { resume, saved } = loaded;
  if (!resume || saved?.generatedAt !== generatedAt) return failure("conflict", CHANGED_MESSAGE);
  try {
    const seen = await deps.store.markSeen(saved.jobId, saved.resumeId, generatedAt);
    return seen ? toResult(resume, seen) : failure("conflict", CHANGED_MESSAGE);
  } catch (err) {
    console.error("Couldn't mark a Match Report seen", err);
    return failure("save_failed", "Couldn't save that the Match Report was seen.");
  }
}

/**
 * Runs a Match Report for the Job's current Resume, replacing that Job and
 * Resume pair's. Other Resumes' Match Reports for the Job stay.
 */
export async function runMatchReport(deps: MatchReportDeps, jobId: string): Promise<MatchReportResult> {
  const loaded = await load(deps, jobId);
  if ("ok" in loaded) return loaded;
  const { job, resume } = loaded;
  if (!resume?.text?.trim()) return failure("no_resume", "No Resume found. Please upload a Resume first.");
  if (!job.description) return failure("no_job_description", "This Job has no description to compare your Resume with.");

  // Recorded before generating, as it was made from the Resume as it is now.
  const generatedAt = new Date().toISOString();
  // The Career Story shows what this Resume could add. A problem loading it shouldn't stop the report.
  const profile = await deps.careerStory.load().catch((err) => {
    console.error("Couldn't load the Career Story for a Match Report", err);
    return null;
  });

  let report;
  try {
    report = await deps.steps.generate({
      resume: resume.text,
      jobDescription: job.description,
      jobTitle: job.title ?? "",
      profile,
    });
  } catch (err) {
    console.error("Couldn't generate a Match Report", err);
    return failure("step_failed", "Couldn't run the Match Report. Please try again.");
  }

  try {
    const saved = await deps.store.save({
      jobId: job.id,
      resumeId: resume.id,
      report,
      generatedAt,
      resumeContentHash: resume.contentHash,
    });
    return toResult(resume, saved);
  } catch (err) {
    console.error("Couldn't save a Match Report", err);
    return failure("save_failed", "Couldn't save the Match Report. Please try again.");
  }
}
