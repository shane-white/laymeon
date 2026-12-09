/**
 * The Letter Plan module's types and the seams it works through. The
 * operations are in `lifecycle.ts`; the production adapters are in
 * `supabase-store.ts`, `supabase-jobs.ts` and `deps.ts`, and the test adapters
 * in `testing.ts`.
 */
import type { ExampleWorks } from "@/lib/documents/example-works";
import type { CompanyData } from "@/lib/interview-prep/interview-prep";
import type { MatchReport, Requirement } from "@/lib/match-report/schema";
import type { CareerStoryRef } from "@/lib/profile/for-prompt";
import type { CareerProfile } from "@/lib/profile/schema";
import type { DraftSettings } from "./draft-key";

/** Bump when the stored shape of a Letter Plan changes. */
export const LETTER_PLAN_VERSION = 1;

/** A complete Letter Plan has two or three Highlights. */
export const MIN_HIGHLIGHTS = 2;
export const MAX_HIGHLIGHTS = 3;

/** The most text Why this company and the Angle can hold. */
export const MAX_WHY_THIS_COMPANY_LENGTH = 600;
export const MAX_ANGLE_LENGTH = 300;

/**
 * The Match Report Requirement a Highlight proves, copied in as it was when
 * chosen. Requirements have no IDs, so a rerun report is matched by `text`.
 */
export interface HighlightRequirement {
  text: string;
  importance: Requirement["importance"];
  category: Requirement["category"];
}

/** Which Career Story item, as it was when chosen (see `careerStoryItem`). */
export interface HighlightItem {
  section: CareerStoryRef["section"];
  key: string;
  /** e.g. "SQL · 4 yrs 6 mos". */
  label: string;
  /** The item's line as Claude saw it. */
  line: string;
  /**
   * A hash of the item's own fields (see `careerStoryItem`). A different hash
   * now means the item changed. Hashes of an earlier version (see
   * `isCurrentItemHash`) are never read as changed.
   */
  hash: string;
}

/** One Career Story item the user chose to feature, tied to the Requirement it proves. */
export interface Highlight {
  /** Unique across Letter Plans. */
  id: string;
  item: HighlightItem;
  requirement: HighlightRequirement;
}

/**
 * An Example Work the user just added from the Letter Plan ("Add something
 * new"). It isn't a Career Story item until the Rebuild finishes; then it's
 * found by the Document it cites and becomes a Highlight.
 */
export interface PendingHighlight {
  documentId: string;
  title: string;
  requirement: HighlightRequirement;
  /**
   * Set once the Rebuild has read the Example Work but it didn't become a
   * Highlight, kept so the user is told until they dismiss it:
   * - `nothing_to_feature`: the Career Story has no item citing it.
   * - `already_highlight`: the item citing it is already a Highlight.
   * Missing while it waits for the Rebuild.
   */
  outcome?: PendingHighlightOutcome;
}

export type PendingHighlightOutcome = "nothing_to_feature" | "already_highlight";

/** A Career Story item proposed as a Highlight, with the Requirement it proves best. */
export interface HighlightCandidate {
  item: Pick<HighlightItem, "section" | "key" | "label">;
  requirement: HighlightRequirement;
  /** One line on why it proves the Requirement. */
  reason: string;
}

/** A suggested reason for Why this company, and where it came from. */
export interface WhyThisCompanyOption {
  text: string;
  source: "job_description" | "company_briefing";
}

/** Suggested Angles, and the Highlights they were written from. */
export interface AngleOptions {
  /** The IDs of the Highlights they were written from. */
  highlightIds: string[];
  options: string[];
}

/** What Lay Me On suggested for the plan, kept so it isn't written again on every visit. Null until written. */
export interface LetterPlanOptions {
  candidates: HighlightCandidate[] | null;
  /**
   * The `generatedAt` of the Match Report the candidates were written from.
   * Missing on candidates written before it was recorded: those are from the
   * plan's own Match Report.
   */
  candidatesFrom?: string;
  whyThisCompany: WhyThisCompanyOption[] | null;
  angles: AngleOptions | null;
}

export const NO_OPTIONS: LetterPlanOptions = { candidates: null, whyThisCompany: null, angles: null };

export type DraftTone = "warm" | "direct" | "formal";
/** Short is about 200 words; Standard about 350. */
export type DraftLength = "short" | "standard";

/** A cover letter written in prose from the Letter Plan. At most one per plan. */
export interface Draft {
  text: string;
  tone: DraftTone;
  length: DraftLength;
  /** A key of the plan (and Tone and Length) it was written from, to tell when the plan changed since. */
  planKey: string;
  /** The user has edited it since it was written. */
  edited: boolean;
  writtenAt: string;
}

/** A saved Letter Plan: one per Job. */
export interface LetterPlan {
  id: string;
  /** The Job (`user_job_listings.id`). */
  jobId: string;
  version: number;
  /** The Match Report it was made from: its `generated_at`. */
  matchReportGeneratedAt: string;
  /** The Resume that Match Report was for. Null for plans made before it was recorded. */
  matchReportResumeId: string | null;
  /** At most `MAX_HIGHLIGHTS`, in the order chosen. */
  highlights: Highlight[];
  pendingHighlights: PendingHighlight[];
  /** Null until chosen. */
  whyThisCompany: string | null;
  /** Null until chosen. */
  angle: string | null;
  options: LetterPlanOptions;
  draft: Draft | null;
  createdAt: string;
  updatedAt: string;
}

/** The parts of a Letter Plan a change can save. */
export type LetterPlanParts = Pick<
  LetterPlan,
  "matchReportGeneratedAt" | "matchReportResumeId" | "highlights" | "pendingHighlights" | "whyThisCompany" | "angle" | "options" | "draft"
>;

/** A Letter Plan to save. The store fills in its ID and timestamps. */
export type NewLetterPlan = Omit<LetterPlan, "id" | "createdAt" | "updatedAt">;

/** The Job's current Match Report and when it was made. */
export interface LetterPlanMatchReport {
  report: MatchReport;
  generatedAt: string;
}

/** What a Letter Plan needs to know about a Job. */
export interface LetterPlanJob {
  id: string;
  title: string | null;
  company: string | null;
  description: string | null;
  /** The Job's Resume, or null if it has none. */
  resumeId: string | null;
  /** The Job's Match Report: the one for the Job's Resume, or null if it has none. */
  matchReport: LetterPlanMatchReport | null;
}

/** Loads the signed-in user's Jobs. */
export interface LetterPlanJobs {
  /** The Job, or null if there's none. */
  find(jobId: string): Promise<LetterPlanJob | null>;
}

/** Where the signed-in user's Letter Plans are kept. */
export interface LetterPlanStore {
  /** The Job's Letter Plan, or null if it has none. */
  find(jobId: string): Promise<LetterPlan | null>;
  /** Saves a new Letter Plan, or null if the Job already has one (another request made it first). */
  create(plan: NewLetterPlan): Promise<LetterPlan | null>;
  /**
   * Saves parts of a Letter Plan, if it hasn't changed since it was read:
   * `readAt` is the `updatedAt` it had then. Every save changes `updatedAt`.
   * Null if it has changed, or there's no Letter Plan with that ID.
   */
  update(planId: string, parts: Partial<LetterPlanParts>, readAt: string): Promise<LetterPlan | null>;
}

/** The signed-in user's Career Story. */
export interface LetterPlanCareerStory {
  /** The Career Story, or null if it hasn't been built. */
  load(): Promise<CareerProfile | null>;
}

export interface LetterPlanDeps {
  jobs: LetterPlanJobs;
  store: LetterPlanStore;
  careerStory: LetterPlanCareerStory;
}

/** A request that can ask for options (or candidates) to be written again even when the plan has current ones. */
export interface WriteAgainRequest {
  again?: boolean;
}

// The Draft (see `draft.ts`).

/** What Claude writes a Draft from: only what the plan holds, so every claim is one a Highlight backs up. */
export interface DraftRequest extends DraftSettings {
  jobTitle: string | null;
  company: string | null;
  /** In the order chosen: each Highlight's Career Story line and the Requirement it proves. */
  highlights: { line: string; requirement: string }[];
  whyThisCompany: string;
  angle: string;
}

/** Writes a Draft's prose. */
export interface DraftWriter {
  write(request: DraftRequest): Promise<string>;
}

export interface DraftDeps extends LetterPlanDeps {
  writer: DraftWriter;
}

// Highlight candidates (see `highlight-candidates.ts`).

/**
 * How Claude says a Career Story item proves a Requirement: `item` is the
 * item's short ID (see `formatCareerStoryForPrompt`) and `requirement` the
 * Requirement's number, counted from 1.
 */
export interface CandidateMatch {
  item: string;
  requirement: number;
  /** strong: proves it outright. partial: shows part of it, or something close. */
  strength: "strong" | "partial";
  reason: string;
}

/** What Claude is given to match the Career Story to the Job's Requirements. */
export interface MatchCandidatesInput {
  /** The Career Story as Claude sees it, with short IDs (see `formatCareerStoryForPrompt`). */
  careerStory: string;
  /** The short IDs in `careerStory`, so answers pointing elsewhere can be caught. */
  itemIds: string[];
  /** The Match Report's Requirements, numbered from 1 in this order. */
  requirements: Requirement[];
}

/** The Claude step: for each Career Story item that proves a Requirement, the one it proves best. */
export type MatchCandidates = (input: MatchCandidatesInput) => Promise<CandidateMatch[]>;

export interface HighlightCandidateDeps extends LetterPlanDeps {
  matchCandidates: MatchCandidates;
}

// Why this company and Angle options (see `short-options.ts`).

/** What Claude writes reasons for Why this company from. */
export interface WhyThisCompanyInput {
  jobTitle: string | null;
  company: string | null;
  /** The Job description, or null if the Job has none. */
  description: string | null;
  /** The Interview Prep company briefing, or null if there's none. */
  briefing: CompanyData | null;
}

/** What Claude writes Angles from. */
export interface AnglesInput {
  jobTitle: string | null;
  company: string | null;
  highlights: Highlight[];
}

/** The Claude steps behind the options. Each throws an error with a message fit to show the user. */
export interface ShortOptionSteps {
  whyThisCompany(input: WhyThisCompanyInput): Promise<WhyThisCompanyOption[]>;
  /** About three one-sentence Angles. */
  angles(input: AnglesInput): Promise<string[]>;
}

/** The signed-in user's Interview Prep company briefings. */
export interface CompanyBriefings {
  /** The Job's company briefing, or null if it has none. */
  find(jobId: string): Promise<CompanyData | null>;
}

export interface ShortOptionDeps extends LetterPlanDeps {
  companyBriefings: CompanyBriefings;
  steps: ShortOptionSteps;
}

// "Add something new" (see `pending-highlights.ts`).

/** What the user gives for "Add something new": the Example Work, and the text of the Requirement it shows. */
export interface SomethingNewInput {
  title: string;
  description: string;
  requirement: string;
}

export interface SomethingNewDeps extends LetterPlanDeps {
  exampleWorks: ExampleWorks;
}

/** Why a Letter Plan can't be made for the Job now. */
export type StartBlocker = "no_match_report";

/**
 * A change the user makes to one part of the plan:
 * - `add_highlight`: feature the Career Story item, as proof of the Job's
 *   Requirement with that text.
 * - `remove_highlight`: stop featuring it.
 * - `remove_pending_highlight`: stop waiting for the Example Work added from
 *   the plan to become a Highlight, or dismiss the note on why it didn't. The
 *   Example Work stays.
 * - `why_this_company`, `angle`: set the text; empty clears it.
 */
export type LetterPlanChange =
  | { kind: "add_highlight"; section: CareerStoryRef["section"]; key: string; requirement: string }
  | { kind: "remove_highlight"; highlightId: string }
  | { kind: "remove_pending_highlight"; documentId: string }
  | { kind: "why_this_company"; text: string }
  | { kind: "angle"; text: string };

export type FailureKind =
  | "not_found"
  | StartBlocker
  | "invalid_change"
  | "load_failed"
  | "save_failed"
  /** The Letter Plan kept changing while a change to it was saved. */
  | "conflict"
  /** A Draft needs two or three Highlights, Why this company and an Angle. */
  | "incomplete_plan"
  /** Writing the Draft again would replace the user's edits, and the request didn't confirm that. */
  | "draft_edited"
  /** Claude couldn't write the Draft or Highlight candidates. */
  | "write_failed"
  /** Claude couldn't write options for the plan. */
  | "suggest_failed";

export interface Failure {
  ok: false;
  kind: FailureKind;
  /** Shown to the user. */
  message: string;
}

/**
 * How a Highlight differs from what it was chosen from:
 * - `item_changed`: its Career Story item has changed since.
 * - `item_gone`: the Career Story no longer has its item (a reworded
 *   accomplishment reads as gone).
 * - `requirement_gone`: the rerun Match Report has no Requirement with its text.
 */
export type HighlightChange = "item_changed" | "item_gone" | "requirement_gone";

/** How a Letter Plan (and its Draft) is an Earlier version (see `earlier-version.ts`). */
export interface EarlierVersion {
  /** The Job's Match Report has been rerun since the plan was made, for the same Resume. */
  matchReportRerun: boolean;
  /**
   * The Job has switched Resume since the plan was made, so its Match Report
   * (if any) is another Resume's than the plan's. Switching back clears it.
   */
  resumeSwitched: boolean;
  /** The Highlights that differ, by ID; the ones left out are as they were. */
  highlights: Record<string, HighlightChange[]>;
}

/** A Job's Letter Plan, and whether one can be made. */
export interface LetterPlanState {
  ok: true;
  /** The Job's Letter Plan, or null if it has none yet. */
  plan: LetterPlan | null;
  /** How the plan is an Earlier version, or null if it isn't (or there's no plan). The user's choices are kept either way. */
  earlierVersion: EarlierVersion | null;
  /** Why making (or changing) a plan would fail, or null if it can. */
  startBlocker: StartBlocker | null;
  /** The Job's title and company, or null if unknown. */
  jobTitle: string | null;
  company: string | null;
}

export type LetterPlanResult = LetterPlanState | Failure;

export function failure(kind: FailureKind, message: string): Failure {
  return { ok: false, kind, message };
}
