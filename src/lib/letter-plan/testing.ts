/**
 * Test adapters for the Letter Plan module's seams: in-memory Jobs, store and
 * Career Story. No Supabase or Claude.
 */
import type { CompanyData } from "@/lib/interview-prep/interview-prep";
import type { MatchReport } from "@/lib/match-report/schema";
import type { CareerProfile } from "@/lib/profile/schema";
import { emptyMatchReport } from "@/lib/tailoring/testing";
import type {
  LetterPlan,
  LetterPlanCareerStory,
  LetterPlanJob,
  LetterPlanJobs,
  LetterPlanParts,
  LetterPlanStore,
  NewLetterPlan,
  WhyThisCompanySuggestion,
} from "./letter-plan";
import type { AnglesInput, CompanyBriefings, ShortSuggestionSteps, WhyThisCompanyInput } from "./short-suggestions";

export { careerStory, emptyMatchReport, memoryExampleWorks, requirement } from "@/lib/tailoring/testing";

/** A Job with a Match Report. Pass `matchReport: null` to leave it out. */
export function letterPlanJob(overrides: Partial<LetterPlanJob> = {}): LetterPlanJob {
  return {
    id: "job-1",
    title: "Product Manager",
    company: "Acme",
    description: "Acme builds payments software.",
    matchReport: { report: emptyMatchReport(), generatedAt: "2026-11-02T00:00:00.000Z" },
    ...overrides,
  };
}

/** The Job with its Match Report's contents replaced (keeping when it was made). */
export function withReport(job: LetterPlanJob, report: Partial<MatchReport>, generatedAt?: string): LetterPlanJob {
  return {
    ...job,
    matchReport: {
      report: emptyMatchReport(report),
      generatedAt: generatedAt ?? job.matchReport?.generatedAt ?? "2026-11-02T00:00:00.000Z",
    },
  };
}

export interface MemoryJobs extends LetterPlanJobs {
  /** Replaces a held Job, as if it changed. */
  set(job: LetterPlanJob): void;
}

/** Jobs held in memory, or failing to load. */
export function memoryJobs(...jobs: (LetterPlanJob | Error)[]): MemoryJobs {
  const fail = jobs.find((j): j is Error => j instanceof Error);
  const held = new Map((jobs.filter((j) => !(j instanceof Error)) as LetterPlanJob[]).map((j) => [j.id, j]));
  return {
    async find(jobId) {
      if (fail) throw fail;
      return held.get(jobId) ?? null;
    },
    set(job) {
      held.set(job.id, job);
    },
  };
}

export interface MemoryLetterPlanStoreOptions {
  failFind?: boolean;
  failCreate?: boolean;
  failUpdate?: boolean;
}

export interface MemoryLetterPlanStore extends LetterPlanStore {
  /** The saved Letter Plans. */
  plans(): LetterPlan[];
  /**
   * Runs `race` before the next `update` is applied, as if another request
   * changed the plan between that update's read and its write.
   */
  raceNextUpdate(race: () => Promise<unknown>): void;
  /** Changes every plan's `updatedAt` only, as another request's save would. */
  touch(): void;
}

/** Letter Plans held in memory, one per Job. */
export function memoryLetterPlanStore(options: MemoryLetterPlanStoreOptions = {}): MemoryLetterPlanStore {
  const saved: LetterPlan[] = [];
  const races: (() => Promise<unknown>)[] = [];
  let nextId = 1;
  // Saved rows go through JSON like the jsonb columns, so nothing shares objects with the caller.
  const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value));
  // Every write gets a later updatedAt, like the production store, even within a millisecond.
  let lastWrite = 0;
  const writeTime = () => new Date((lastWrite = Math.max(Date.now(), lastWrite + 1))).toISOString();

  return {
    async find(jobId) {
      if (options.failFind) throw new Error("find failed");
      const found = saved.find((p) => p.jobId === jobId);
      return found ? copy(found) : null;
    },
    async create(plan: NewLetterPlan) {
      if (options.failCreate) throw new Error("create failed");
      // Like the insert on unique (user_job_id) that does nothing on a conflict.
      if (saved.some((p) => p.jobId === plan.jobId)) return null;
      const now = writeTime();
      const row: LetterPlan = { ...copy(plan), id: `plan-${nextId++}`, createdAt: now, updatedAt: now };
      saved.push(row);
      return copy(row);
    },
    async update(planId: string, parts: Partial<LetterPlanParts>, readAt: string) {
      if (options.failUpdate) throw new Error("update failed");
      await races.shift()?.();
      const index = saved.findIndex((p) => p.id === planId);
      // Like the update conditional on updated_at: nothing is saved if it changed since it was read.
      if (index === -1 || saved[index].updatedAt !== readAt) return null;
      saved[index] = { ...saved[index], ...copy(parts), updatedAt: writeTime() };
      return copy(saved[index]);
    },
    plans: () => copy(saved),
    raceNextUpdate(race) {
      races.push(race);
    },
    touch() {
      for (const plan of saved) plan.updatedAt = writeTime();
    },
  };
}

/** A Career Story held in memory, or a failing one. */
export function memoryCareerStory(profile: CareerProfile | null | Error = null): LetterPlanCareerStory & {
  /** Replaces the Career Story, as after a Rebuild. */
  set(profile: CareerProfile | null): void;
} {
  let held = profile;
  return {
    async load() {
      if (held instanceof Error) throw held;
      return held;
    },
    set(next) {
      held = next;
    },
  };
}

/** Company briefings held in memory: the same one for every Job, none, or failing to load. */
export function memoryCompanyBriefings(briefing: CompanyData | null | Error = null): CompanyBriefings {
  return {
    async find() {
      if (briefing instanceof Error) throw briefing;
      return briefing;
    },
  };
}

/** A scripted Claude step: answers with what it was last told to, and records what it was asked. */
interface ScriptedStep<Input, Output> {
  (input: Input): Promise<Output>;
  inputs: Input[];
  answer(output: Output): void;
  fail(error: Error): void;
}

function scriptedStep<Input, Output>(initial: Output): ScriptedStep<Input, Output> {
  let next: Output | Error = initial;
  const step = (async (input: Input) => {
    step.inputs.push(JSON.parse(JSON.stringify(input)));
    if (next instanceof Error) throw next;
    return JSON.parse(JSON.stringify(next));
  }) as ScriptedStep<Input, Output>;
  step.inputs = [];
  step.answer = (output) => {
    next = output;
  };
  step.fail = (error) => {
    next = error;
  };
  return step;
}

/** Scripted Claude steps for Why this company and Angle suggestions. */
export function scriptedShortSuggestionSteps() {
  return {
    whyThisCompany: scriptedStep<WhyThisCompanyInput, WhyThisCompanySuggestion[]>([]),
    angles: scriptedStep<AnglesInput, string[]>([]),
  } satisfies ShortSuggestionSteps;
}

/**
 * The Career Story as a Rebuild that read a written Example Work would leave
 * it: the Example Work among its sources, and an accomplishment citing it.
 */
export function withExampleWork(profile: CareerProfile, documentId: string, accomplishment: string): CareerProfile {
  return {
    ...profile,
    sources: [...profile.sources, { documentId, documentName: "Example Work", documentType: "project", asOf: "2026-12-04" }],
    accomplishments: [
      ...profile.accomplishments,
      {
        key: `accomplishment-${documentId}`,
        text: accomplishment,
        metric: null,
        positionKey: null,
        evidence: [{ documentId, quote: accomplishment }],
      },
    ],
  };
}
