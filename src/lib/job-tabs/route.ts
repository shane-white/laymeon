/**
 * The Job's Route: the state of each Stop (Resume Match, Tailoring, Interview
 * Prep), which Stop is next, and the next step the Match Stop offers. Pure:
 * the caller loads the Job's Match Report, Tailoring and Interview Prep and
 * passes what's in the page now (a Match Report running or failed).
 */
import type { MatchReport, OverallLabel } from "@/lib/match-report/schema";
import type { SectionStatus } from "@/lib/interview-prep/interview-prep";
import type { JobStatus } from "@/lib/jobs/statuses";
import type { Decision, MatchReportFreshness } from "@/lib/tailoring/tailoring";

export const STOP_KEYS = ["match", "suggestions", "interview_prep"] as const;
export type StopKey = (typeof STOP_KEYS)[number];

/** A Match Report run in the open page. Not saved: after a reload it's `idle`. */
export type MatchRun = "idle" | "running" | "failed";

export interface RouteInput {
  jobStatus: JobStatus;
  /**
   * How the Job's Match Report stands against the Job's Resume now, as the
   * server works it out, or `unknown` until that has loaded. While it's
   * unknown, the report isn't treated as current.
   */
  matchReportFreshness: MatchReportFreshness | "unknown";
  /** The Job's structured Match Report and when it was made, or null. */
  matchReport: RouteMatchReport | null;
  /** The Job has the older free-text match analysis. */
  hasOlderAnalysis: boolean;
  matchRun: MatchRun;
  /** The Job's Tailoring for its current Resume, or null if none was started. */
  tailoring: RouteTailoring | null;
  /** A Tailoring is being started in the open page. */
  tailoringPreparing: boolean;
  /** The Job's Interview Prep, or null if it was never prepared. */
  interviewPrep: RouteInterviewPrep | null;
}

type Freshness = RouteInput["matchReportFreshness"];

export interface RouteMatchReport {
  report: Pick<MatchReport, "overall" | "requirements">;
  generatedAt: string;
  /** When its arrival panel was seen, or null if it wasn't. */
  seenAt: string | null;
}

export interface RouteTailoring {
  items: { decision: Pick<Decision, "status"> }[];
  /** Its Match Report was rerun, or its Resume's Source material changed. */
  earlierVersion: boolean;
  /** The user took an output (Copy prompt or Download Markdown) with at least one edit. */
  outputTaken: boolean;
}

export interface RouteInterviewPrep {
  sections: { status: SectionStatus; researchedAt: string | null }[];
  /** Some Practice card's hint is an Earlier version. */
  hintsEarlierVersion: boolean;
}

export type MatchState =
  | { kind: "not_run" | "running" | "failed" | "older_analysis" }
  | { kind: "rated" | "earlier_version" | "other_resume"; label: OverallLabel };

export type SuggestionsState =
  | {
      kind:
        | "waiting_on_match"
        | "preparing"
        | "all_decided"
        | "nothing_to_tailor"
        | "earlier_version"
        | "other_resume";
    }
  /** `toStrengthen`: the report's partial and missing Requirements. */
  | { kind: "not_started"; toStrengthen: number }
  | { kind: "to_decide"; count: number };

export type InterviewPrepStopState = { kind: "not_started" | "researching" | "ready" | "hints_earlier_version" };

export interface Stop<S> {
  state: S;
  /** The user has nothing left to do here. */
  finished: boolean;
}

/** What the Match Stop offers to do next, for a Perfect or Strong match. */
export type NextStep =
  | { kind: "start_tailoring"; toStrengthen: number }
  | { kind: "preparing_suggestions" }
  | { kind: "work_through_suggestions"; count: number }
  | { kind: "mark_as_applied" }
  | { kind: "prepare_for_interview" };

/** The ratings that are a high point: they get an arrival panel and a next step. */
export type HighPoint = Extract<OverallLabel, "perfect" | "strong">;

export interface Route {
  match: Stop<MatchState>;
  suggestions: Stop<SuggestionsState>;
  interviewPrep: Stop<InterviewPrepStopState>;
  /** The first Stop that isn't finished, or null when all are. */
  nextStop: StopKey | null;
  /** The next step, for a Perfect or Strong match made from the Job's Resume now; otherwise null. */
  nextStep: NextStep | null;
  /** The label of a Perfect or Strong match made from the Job's Resume now; otherwise null. */
  highPoint: HighPoint | null;
  /** Show the arrival panel: a new Perfect or Strong report whose arrival wasn't seen. */
  playArrival: boolean;
  /**
   * Whether the stretch of line leading into each Stop is filled: the Stops
   * at both its ends are finished. Description, where the line starts, counts
   * as finished.
   */
  line: Record<StopKey, boolean>;
}

function matchState(input: RouteInput, freshness: Freshness): MatchState {
  if (input.matchRun !== "idle") return { kind: input.matchRun };
  const report = input.matchReport?.report;
  if (!report) return { kind: input.hasOlderAnalysis ? "older_analysis" : "not_run" };
  const label = report.overall.label;
  if (freshness === "earlier_version" || freshness === "other_resume") return { kind: freshness, label };
  return { kind: "rated", label };
}

/** The report's Requirements a Tailoring would strengthen: its partial and missing ones. */
function toStrengthen(report: RouteMatchReport["report"]): number {
  return report.requirements.filter((r) => r.match !== "strong").length;
}

function suggestionsStop(input: RouteInput, freshness: Freshness): Stop<SuggestionsState> {
  const report = input.matchReport?.report;
  const { tailoring } = input;
  // Suggestions wait on a report until it's known to be current.
  if (!report || freshness === "unknown") return { state: { kind: "waiting_on_match" }, finished: false };
  if (freshness === "earlier_version" || freshness === "other_resume") return { state: { kind: freshness }, finished: false };
  // A Tailoring started over an Earlier version is preparing.
  if (input.tailoringPreparing) return { state: { kind: "preparing" }, finished: false };
  if (tailoring?.earlierVersion) return { state: { kind: "earlier_version" }, finished: false };
  if (!tailoring) {
    if (report.overall.label === "perfect") return { state: { kind: "nothing_to_tailor" }, finished: true };
    return { state: { kind: "not_started", toStrengthen: toStrengthen(report) }, finished: false };
  }
  if (tailoring.items.length === 0) return { state: { kind: "nothing_to_tailor" }, finished: true };
  const count = tailoring.items.filter((i) => i.decision.status === "undecided").length;
  if (count === 0) return { state: { kind: "all_decided" }, finished: true };
  return { state: { kind: "to_decide", count }, finished: tailoring.outputTaken };
}

/**
 * Research is ready once any section has a result, and stays ready while a
 * section is researched again. Practice marks don't count.
 */
function interviewPrepState(prep: RouteInterviewPrep | null): InterviewPrepStopState {
  if (!prep) return { kind: "not_started" };
  if (prep.sections.some((s) => s.researchedAt !== null)) {
    return { kind: prep.hintsEarlierVersion ? "hints_earlier_version" : "ready" };
  }
  if (prep.sections.some((s) => s.status === "researching")) return { kind: "researching" };
  return { kind: "not_started" };
}

/** A Perfect or Strong match known to be made from the Job's Resume now. */
function highPointOf(match: MatchState, freshness: Freshness): HighPoint | null {
  if (freshness === "unknown" || match.kind !== "rated") return null;
  return match.label === "perfect" || match.label === "strong" ? match.label : null;
}

/** Played once per report run: a rerun is newer than when the last one was seen. */
function arrivalUnseen(report: RouteMatchReport): boolean {
  if (report.seenAt === null) return true;
  return Date.parse(report.generatedAt) > Date.parse(report.seenAt);
}

function nextStep(jobStatus: JobStatus, suggestions: Stop<SuggestionsState>): NextStep | null {
  // A closed Job has nothing left to do.
  if (jobStatus === "closed") return null;
  const { state } = suggestions;
  if (state.kind === "not_started") return { kind: "start_tailoring", toStrengthen: state.toStrengthen };
  if (state.kind === "preparing") return { kind: "preparing_suggestions" };
  if (!suggestions.finished) {
    return state.kind === "to_decide" ? { kind: "work_through_suggestions", count: state.count } : null;
  }
  if (jobStatus === "interested") return { kind: "mark_as_applied" };
  return { kind: "prepare_for_interview" };
}

export function getRoute(input: RouteInput): Route {
  const freshness = input.matchReportFreshness;
  const match = matchState(input, freshness);
  const prep = interviewPrepState(input.interviewPrep);
  const stops = {
    match: { state: match, finished: match.kind === "rated" && freshness !== "unknown" },
    suggestions: suggestionsStop(input, freshness),
    interviewPrep: { state: prep, finished: prep.kind === "ready" || prep.kind === "hints_earlier_version" },
  };
  const finished: Record<StopKey, boolean> = {
    match: stops.match.finished,
    suggestions: stops.suggestions.finished,
    interview_prep: stops.interviewPrep.finished,
  };
  const highPoint = highPointOf(match, freshness);
  return {
    ...stops,
    nextStop: STOP_KEYS.find((stop) => !finished[stop]) ?? null,
    nextStep: highPoint ? nextStep(input.jobStatus, stops.suggestions) : null,
    highPoint,
    playArrival: highPoint !== null && arrivalUnseen(input.matchReport!),
    line: {
      match: finished.match,
      suggestions: finished.match && finished.suggestions,
      interview_prep: finished.suggestions && finished.interview_prep,
    },
  };
}
