/**
 * Highlight candidates: Career Story items proposed as Highlights, each tied
 * to the Match Report Requirement it proves best, ranked by how well they
 * cover the Job's must-have Requirements.
 */
import type { Requirement } from "@/lib/match-report/schema";
import { formatCareerStoryForPrompt, type CareerStoryRef } from "@/lib/profile/for-prompt";
import type { CareerProfile } from "@/lib/profile/schema";
import { failure, type Failure, type HighlightCandidate, type LetterPlanDeps, type LetterPlanResult } from "./letter-plan";
import { findJob, getLetterPlan, isFailure, updateLetterPlan } from "./lifecycle";

/** The most Highlight candidates proposed for a plan. */
export const MAX_CANDIDATES = 8;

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

/**
 * The candidates Claude's matches point at, mapped back to Career Story items
 * and Requirements in code (matches pointing at neither, repeated items and
 * blank reasons are dropped), best first: must-haves first; within them,
 * each Requirement's best proof before more proofs of one already covered;
 * then strong proof before partial. At most `MAX_CANDIDATES`.
 */
export function rankCandidates(
  matches: CandidateMatch[],
  refs: Map<string, CareerStoryRef>,
  requirements: Requirement[],
): HighlightCandidate[] {
  const seenItems = new Set<string>();
  const mapped = matches.flatMap((m) => {
    const ref = refs.get(m.item);
    const req = Number.isInteger(m.requirement) && m.requirement >= 1 ? requirements[m.requirement - 1] : undefined;
    const reason = m.reason.trim();
    if (!ref || !req || !reason || seenItems.has(m.item)) return [];
    seenItems.add(m.item);
    const candidate: HighlightCandidate = {
      item: { section: ref.section, key: ref.key, label: ref.label },
      requirement: { text: req.text, importance: req.importance, category: req.category },
      reason,
    };
    return [{ candidate, requirement: m.requirement, mustHave: req.importance === "must_have", strong: m.strength === "strong" }];
  });

  // Array.prototype.sort is stable, so Claude's order is kept within a rank.
  const byProof = mapped.sort((a, b) => Number(b.mustHave) - Number(a.mustHave) || Number(b.strong) - Number(a.strong));
  // A Requirement's best proof covers it; more proofs of it come after every
  // Requirement of the same importance is covered.
  const covered = new Set<number>();
  const ranked = byProof.map((m) => {
    const repeat = covered.has(m.requirement);
    covered.add(m.requirement);
    return { ...m, repeat };
  });
  return ranked
    .sort((a, b) => Number(b.mustHave) - Number(a.mustHave) || Number(a.repeat) - Number(b.repeat) || Number(b.strong) - Number(a.strong))
    .slice(0, MAX_CANDIDATES)
    .map((m) => m.candidate);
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

/** What's wrong with Claude's matches, for it to fix: items or Requirements that don't exist, and repeated items. */
export function candidateProblems(matches: CandidateMatch[], input: MatchCandidatesInput): string[] {
  const ids = new Set(input.itemIds);
  const seen = new Set<string>();
  return matches.flatMap((m) => {
    const problems: string[] = [];
    if (!ids.has(m.item)) problems.push(`There is no Career Story item "${m.item}".`);
    if (!Number.isInteger(m.requirement) || m.requirement < 1 || m.requirement > input.requirements.length) {
      problems.push(`There is no Requirement ${m.requirement}.`);
    }
    if (seen.has(m.item)) {
      problems.push(`Item "${m.item}" is listed more than once. List each item once, with the Requirement it proves best.`);
    }
    seen.add(m.item);
    return problems;
  });
}

/** The Claude step: for each Career Story item that proves a Requirement, the one it proves best. */
export type MatchCandidates = (input: MatchCandidatesInput) => Promise<CandidateMatch[]>;

export interface HighlightCandidateDeps extends LetterPlanDeps {
  matchCandidates: MatchCandidates;
}

const WRITE_FAILED_MESSAGE = "Couldn't suggest Highlights. Please try again.";

async function loadCareerStory(deps: LetterPlanDeps): Promise<CareerProfile | null | Failure> {
  try {
    return await deps.careerStory.load();
  } catch (err) {
    console.error("Couldn't load the Career Story for Highlight candidates", err);
    return failure("load_failed", "Couldn't load your Career Story. Please try again.");
  }
}

/**
 * Writes the Job's Highlight candidates and keeps them with its Letter Plan,
 * making the plan if the Job has none. They're written once: if the plan
 * already has them, they're sent back as they are unless `again` is set (the
 * user asked, or the plan is an Earlier version). Without a Match Report
 * there are none; without a Career Story there are none to propose.
 */
export async function writeHighlightCandidates(
  deps: HighlightCandidateDeps,
  jobId: string,
  { again = false }: { again?: boolean } = {},
): Promise<LetterPlanResult> {
  if (!again) {
    const current = await getLetterPlan(deps, jobId);
    if (!current.ok || current.plan?.suggestions.candidates) return current;
  }
  const job = await findJob(deps, jobId);
  if (isFailure(job)) return job;
  if (!job.matchReport) return failure("no_match_report", "Run a Match Report for this Job first.");
  const generatedAt = job.matchReport.generatedAt;
  const requirements = job.matchReport.report.requirements;

  const profile = await loadCareerStory(deps);
  if (isFailure(profile)) return profile;

  let candidates: HighlightCandidate[] = [];
  if (profile && requirements.length > 0) {
    const context = formatCareerStoryForPrompt(profile);
    try {
      const matches = await deps.matchCandidates({ careerStory: context.text, itemIds: [...context.refs.keys()], requirements });
      candidates = rankCandidates(matches, context.refs, requirements);
    } catch (err) {
      console.error("Couldn't write Highlight candidates", err);
      return failure("write_failed", WRITE_FAILED_MESSAGE);
    }
  }

  return updateLetterPlan(deps, jobId, (plan, current) => {
    // Another request wrote them while these were written: keep those.
    if (!again && plan.suggestions.candidates) return {};
    if (current.matchReport?.generatedAt !== generatedAt) {
      return failure("conflict", "This Job's Match Report changed while Highlights were suggested. Please try again.");
    }
    return { suggestions: { ...plan.suggestions, candidates, candidatesFrom: generatedAt } };
  });
}
