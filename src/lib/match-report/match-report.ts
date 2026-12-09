/**
 * The Match Report module's types and the seams it works through. It's the
 * only code that knows how Match Reports are stored: one per Job and Resume
 * pair, and the Job's Match Report is the one for the Job's Resume. The
 * operations are in `lifecycle.ts`; the production adapters are in
 * `supabase-store.ts`, `supabase-jobs.ts`, `claude-steps.ts` and `deps.ts`,
 * and the test adapters in `testing.ts`. How a report is generated is in
 * `generate.ts`.
 */
import type { MatchReportInput } from "./generate";
import type { MatchReport, OverallLabel } from "./schema";
import type { CareerProfile } from "@/lib/profile/schema";

/**
 * How the Job's Match Report stands against the Job's Resume now:
 * - `current`: made from the Job's Resume as it is now.
 * - `earlier_version`: made from the Job's Resume before it last changed.
 * - `none`: the Job's Resume has no Match Report, or the Job has no Resume.
 */
export type MatchReportFreshness = "none" | "current" | "earlier_version";

/** A saved Match Report: one per Job and Resume pair. */
export interface SavedMatchReport {
  /** The Job (`user_job_listings.id`). */
  jobId: string;
  /** The Resume it compared. */
  resumeId: string;
  report: MatchReport;
  /** When it was made, as text, so copies of it compare as equal strings. */
  generatedAt: string;
  /** `resumeContentHash` of the Resume then. Null for reports saved before it was recorded. */
  resumeContentHash: string | null;
  /** When its arrival panel was shown, or null. */
  seenAt: string | null;
}

/** A Match Report to save. It hasn't been seen. */
export type NewMatchReport = Omit<SavedMatchReport, "seenAt">;

/** One of the user's live uploaded Resumes. */
export interface MatchReportResume {
  id: string;
  name: string;
  /** The text read from the file. */
  text: string | null;
  /** `resumeContentHash` of its Source material now. */
  contentHash: string;
  updatedAt: string;
  /** Whether it's the Default document. */
  isDefault: boolean;
}

/** What the Match Report module needs to know about a Job. */
export interface MatchReportJob {
  id: string;
  /** The Job's title, as the user sees it. */
  title: string | null;
  /** The posting's text, or null if it has none. */
  description: string | null;
  /** The Resume picked for the Job, or null. It may have been deleted since. */
  pickedResumeId: string | null;
}

/** Loads the signed-in user's Jobs. */
export interface MatchReportJobs {
  /** The Job, or null if there's none. */
  find(jobId: string): Promise<MatchReportJob | null>;
  /** Those of the Jobs the user has, in one go. Unknown IDs are left out. */
  findMany(jobIds: string[]): Promise<MatchReportJob[]>;
}

/** Loads the signed-in user's Resumes. */
export interface MatchReportResumes {
  /** The user's live uploaded Resumes. */
  live(): Promise<MatchReportResume[]>;
}

/** Where the signed-in user's Match Reports are kept. */
export interface MatchReportStore {
  /** The Match Report for the Job and Resume pair, or null if there's none. */
  find(jobId: string, resumeId: string): Promise<SavedMatchReport | null>;
  /** Every Match Report of the given Jobs, for any Resume, in one go. */
  findForJobs(jobIds: string[]): Promise<SavedMatchReport[]>;
  /** Saves the Match Report, replacing any for the same Job and Resume pair. */
  save(report: NewMatchReport): Promise<SavedMatchReport>;
  /**
   * Records that the pair's Match Report was seen, now, if it's still the one
   * made at `generatedAt`. Null if it isn't, or there's none.
   */
  markSeen(jobId: string, resumeId: string, generatedAt: string): Promise<SavedMatchReport | null>;
}

/** The signed-in user's Career Story. */
export interface MatchReportCareerStory {
  /** The Career Story, or null if it hasn't been built. */
  load(): Promise<CareerProfile | null>;
}

/** The Claude steps that make a Match Report. */
export interface MatchReportSteps {
  generate(input: MatchReportInput): Promise<MatchReport>;
}

export interface MatchReportDeps {
  jobs: MatchReportJobs;
  resumes: MatchReportResumes;
  store: MatchReportStore;
  steps: MatchReportSteps;
  careerStory: MatchReportCareerStory;
}

/** The Job's Match Report: the one for the Job's Resume. */
export interface JobMatchReport {
  report: MatchReport;
  generatedAt: string;
  /** The Resume it was made from: the Job's Resume. */
  resumeId: string;
  /** When its arrival panel was shown, or null. */
  seenAt: string | null;
}

/** A Job's Match Report and how it stands. */
export interface MatchReportState {
  ok: true;
  /** The Job's Resume, or null if it has none. */
  resume: { id: string; name: string } | null;
  /** The Job's Match Report, or null if its Resume has none. */
  matchReport: JobMatchReport | null;
  freshness: MatchReportFreshness;
}

export type FailureKind =
  | "not_found"
  | "no_resume"
  | "no_job_description"
  | "step_failed"
  | "load_failed"
  | "save_failed"
  /** The Match Report has changed since it was shown. */
  | "conflict";

export interface Failure {
  ok: false;
  kind: FailureKind;
  /** Shown to the user. */
  message: string;
}

export type MatchReportResult = MatchReportState | Failure;

/**
 * The Job's Match Report as another module on the server reads it: like
 * `MatchReportState`, but with the Job's whole Resume (its text and Source
 * material), so that module needn't load the Resume again.
 */
export interface JobMatchReportRead {
  /** The Job's Resume, or null if it has none. */
  resume: MatchReportResume | null;
  /** The Job's Match Report, or null if its Resume has none. */
  matchReport: JobMatchReport | null;
  freshness: MatchReportFreshness;
}

export type ReadResult = { ok: true; read: JobMatchReportRead } | Failure;

/**
 * Reads the Job's Match Report, for a module that needs it (the Tailoring, the
 * Letter Plan). Null if the user has no such Job; throws if it can't be loaded.
 */
export type MatchReportReader = (jobId: string) => Promise<JobMatchReportRead | null>;

/** The rating of each Job's Match Report, by Job ID: null when the Job's Resume has none. */
export type MatchReportRatings = Record<string, OverallLabel | null>;

export type RatingsResult = { ok: true; ratings: MatchReportRatings } | Failure;

export function failure(kind: FailureKind, message: string): Failure {
  return { ok: false, kind, message };
}
