/**
 * Test adapters for the Match Report module's seams: in-memory Jobs, Resumes,
 * store and Career Story, and scripted Claude steps. No Supabase or Claude.
 */
import type { CareerProfile } from "@/lib/profile/schema";
import { emptyMatchReport } from "@/lib/tailoring/testing";
import type { MatchReportInput } from "./generate";
import type {
  MatchReportCareerStory,
  MatchReportDeps,
  MatchReportJob,
  MatchReportJobs,
  MatchReportResume,
  MatchReportResumes,
  MatchReportSteps,
  MatchReportStore,
  NewMatchReport,
  SavedMatchReport,
} from "./match-report";
import type { MatchReport } from "./schema";

export { emptyMatchReport, requirement } from "@/lib/tailoring/testing";

/** A Job with a posting and no picked Resume (so it uses the Default document). */
export function matchReportJob(overrides: Partial<MatchReportJob> = {}): MatchReportJob {
  return {
    id: "job-1",
    title: "Product Manager",
    description: "Acme is hiring a Product Manager.",
    pickedResumeId: null,
    ...overrides,
  };
}

/** A Resume: the Default document, `resume-1`, unless overridden. */
export function resume(overrides: Partial<MatchReportResume> = {}): MatchReportResume {
  return {
    id: "resume-1",
    name: "PM Resume",
    text: "Jane Doe\nProduct Manager at Ledgerly",
    contentHash: "hash-1",
    updatedAt: "2026-11-01T00:00:00.000Z",
    isDefault: true,
    ...overrides,
  };
}

/** A saved Match Report for `job-1` and `resume-1`, made from `hash-1`. */
export function savedReport(overrides: Partial<SavedMatchReport> = {}): SavedMatchReport {
  return {
    jobId: "job-1",
    resumeId: "resume-1",
    report: emptyMatchReport(),
    generatedAt: "2026-11-02T00:00:00.000Z",
    resumeContentHash: "hash-1",
    seenAt: null,
    ...overrides,
  };
}

export interface MemoryJobs extends MatchReportJobs {
  /** Replaces a Job, or adds it. */
  set(job: MatchReportJob): void;
}

/** The given Jobs, held in memory, or failing to load. */
export function memoryJobs(...jobs: (MatchReportJob | Error)[]): MemoryJobs {
  const fail = jobs.find((j): j is Error => j instanceof Error);
  const held = new Map((jobs.filter((j) => !(j instanceof Error)) as MatchReportJob[]).map((j) => [j.id, j]));
  return {
    async find(jobId) {
      if (fail) throw fail;
      return held.get(jobId) ?? null;
    },
    async findMany(jobIds) {
      if (fail) throw fail;
      return jobIds.flatMap((id) => held.get(id) ?? []);
    },
    set(job) {
      held.set(job.id, job);
    },
  };
}

export interface MemoryResumes extends MatchReportResumes {
  /** Replaces the user's live Resumes, as if they changed. */
  set(...resumes: MatchReportResume[]): void;
}

/** The user's live Resumes, held in memory, or failing to load. */
export function memoryResumes(...resumes: (MatchReportResume | Error)[]): MemoryResumes {
  const fail = resumes.find((r): r is Error => r instanceof Error);
  let held = resumes.filter((r) => !(r instanceof Error)) as MatchReportResume[];
  return {
    async live() {
      if (fail) throw fail;
      return [...held];
    },
    set(...next) {
      held = next;
    },
  };
}

export interface MemoryMatchReportStoreOptions {
  failFind?: boolean;
  failSave?: boolean;
}

export interface MemoryMatchReportStore extends MatchReportStore {
  /** The saved Match Reports. */
  reports(): SavedMatchReport[];
}

/** Match Reports held in memory, one per Job and Resume pair, starting with the given ones. */
export function memoryMatchReportStore(
  initial: SavedMatchReport[] = [],
  options: MemoryMatchReportStoreOptions = {},
): MemoryMatchReportStore {
  // Saved rows go through JSON like the jsonb column, so nothing shares objects with the caller.
  const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value));
  const saved: SavedMatchReport[] = copy(initial);
  const indexOf = (jobId: string, resumeId: string) =>
    saved.findIndex((r) => r.jobId === jobId && r.resumeId === resumeId);

  return {
    async find(jobId, resumeId) {
      if (options.failFind) throw new Error("find failed");
      const i = indexOf(jobId, resumeId);
      return i === -1 ? null : copy(saved[i]);
    },
    async findForJobs(jobIds) {
      if (options.failFind) throw new Error("find failed");
      return copy(saved.filter((r) => jobIds.includes(r.jobId)));
    },
    async save(report: NewMatchReport) {
      if (options.failSave) throw new Error("save failed");
      // Like the upsert on (user_job_id, resume_document_id): the pair's row is replaced.
      const row: SavedMatchReport = { ...copy(report), seenAt: null };
      const i = indexOf(report.jobId, report.resumeId);
      if (i === -1) saved.push(row);
      else saved[i] = row;
      return copy(row);
    },
    async markSeen(jobId, resumeId, generatedAt) {
      const i = indexOf(jobId, resumeId);
      if (i === -1 || saved[i].generatedAt !== generatedAt) return null;
      saved[i] = { ...saved[i], seenAt: new Date().toISOString() };
      return copy(saved[i]);
    },
    reports: () => copy(saved),
  };
}

/** A Career Story held in memory, or a failing one. */
export function memoryCareerStory(profile: CareerProfile | null | Error = null): MatchReportCareerStory {
  return {
    async load() {
      if (profile instanceof Error) throw profile;
      return profile;
    },
  };
}

/** Claude steps that return the given report (an empty one by default), or throw it if it's an error. */
export function scriptedSteps(report: Partial<MatchReport> | Error = {}): MatchReportSteps & {
  /** What each `generate` call was given, in order. */
  inputs: MatchReportInput[];
} {
  const steps = {
    inputs: [] as MatchReportInput[],
    async generate(input: MatchReportInput) {
      steps.inputs.push(input);
      if (report instanceof Error) throw report;
      return emptyMatchReport(report);
    },
  };
  return steps;
}

/** Test deps: one Job with the Default document and no Match Report, unless overridden. */
export function memoryDeps(overrides: Partial<MatchReportDeps> = {}): MatchReportDeps {
  return {
    jobs: memoryJobs(matchReportJob()),
    resumes: memoryResumes(resume()),
    store: memoryMatchReportStore(),
    steps: scriptedSteps(),
    careerStory: memoryCareerStory(),
    ...overrides,
  };
}
