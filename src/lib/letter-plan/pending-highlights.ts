/**
 * "Add something new": the user adds experience the Career Story doesn't
 * have yet as an Example Work, for one of the Job's Requirements. Adding it
 * requests a Rebuild; until that finishes the Example Work waits in the plan
 * as a pending Highlight. Once the Career Story has an item citing it, the
 * item becomes a Highlight (see `resolvePendingHighlights`).
 */
import type { ExampleWorks } from "@/lib/documents/example-works";
import { careerStoryItem } from "@/lib/profile/career-story-hash";
import type { CareerProfile, Evidence, ProfileSection } from "@/lib/profile/schema";
import { writtenExampleWorkProblem } from "@/lib/projects";
import {
  failure,
  MAX_HIGHLIGHTS,
  type HighlightCandidate,
  type HighlightItem,
  type LetterPlan,
  type LetterPlanDeps,
  type LetterPlanParts,
  type LetterPlanResult,
  type PendingHighlight,
} from "./letter-plan";
import { findJob, getLetterPlan, isFailure, updateLetterPlan } from "./lifecycle";

/** What the user gives for "Add something new": the Example Work, and the text of the Requirement it shows. */
export interface SomethingNewInput {
  title: string;
  description: string;
  requirement: string;
}

export interface SomethingNewDeps extends LetterPlanDeps {
  exampleWorks: ExampleWorks;
}

const REQUIREMENT_GONE_MESSAGE = "That Requirement isn't in this Job's Match Report anymore. Reload the page and try again.";

/**
 * Adds the user's written Example Work (which requests a Rebuild, without
 * waiting for it) and keeps a pending Highlight for it in the Job's Letter
 * Plan, making the plan if the Job has none.
 */
export async function addSomethingNew(deps: SomethingNewDeps, jobId: string, input: SomethingNewInput): Promise<LetterPlanResult> {
  const job = await findJob(deps, jobId);
  if (isFailure(job)) return job;
  if (!job.matchReport) return failure("no_match_report", "Run a Match Report for this Job first.");
  const requirement = job.matchReport.report.requirements.find((r) => r.text === input.requirement);
  if (!requirement) return failure("invalid_change", REQUIREMENT_GONE_MESSAGE);

  const exampleWork = { title: input.title.trim(), description: input.description.trim() };
  const problem = writtenExampleWorkProblem(exampleWork);
  if (problem) return failure("invalid_change", problem);

  let added;
  try {
    added = await deps.exampleWorks.add(exampleWork);
  } catch (err) {
    console.error("Couldn't add an Example Work for a Letter Plan", err);
    return failure("save_failed", "Couldn't save your project. Please try again.");
  }
  if (!added.ok) return failure(added.invalid ? "invalid_change" : "save_failed", added.message);

  const pending: PendingHighlight = {
    documentId: added.documentId,
    title: added.title,
    requirement: { text: requirement.text, importance: requirement.importance, category: requirement.category },
  };
  return updateLetterPlan(deps, jobId, (plan) => ({ pendingHighlights: [...plan.pendingHighlights, pending] }));
}

/** The order an Example Work's items are looked through for the one to feature: what it achieved first. */
const SECTIONS = [
  ["accomplishment", (p: CareerProfile) => p.accomplishments],
  ["position", (p: CareerProfile) => p.positions],
  ["skill", (p: CareerProfile) => p.skills],
  ["certification", (p: CareerProfile) => p.certifications],
  ["education", (p: CareerProfile) => p.education],
  ["language", (p: CareerProfile) => p.languages],
] as const satisfies readonly (readonly [ProfileSection, (p: CareerProfile) => { key: string; evidence: Evidence[] }[]])[];

/** The Career Story item that best shows the Example Work: the first one citing it, by `SECTIONS`. */
function itemCiting(profile: CareerProfile, documentId: string): HighlightItem | null {
  for (const [section, items] of SECTIONS) {
    for (const { key, evidence } of items(profile)) {
      if (!evidence.some((e) => e.documentId === documentId)) continue;
      const item = careerStoryItem(profile, section, key);
      if (item) return { section, key, ...item };
    }
  }
  return null;
}

/**
 * What resolving the plan's pending Highlights against the Career Story
 * changes, or null if nothing: each Example Work the Career Story has been
 * rebuilt from stops waiting, and the item that shows it becomes a
 * Highlight for its Requirement, or a candidate if the plan already has
 * three. One the Rebuild found nothing in to feature, or whose item is
 * already a Highlight, stays with an `outcome`, so the user is told until
 * they dismiss it.
 */
export function resolvedParts(plan: LetterPlan, profile: CareerProfile): Partial<LetterPlanParts> | null {
  const read = new Set(profile.sources.map((s) => s.documentId));
  const resolving = (p: PendingHighlight) => !p.outcome && read.has(p.documentId);
  if (!plan.pendingHighlights.some(resolving)) return null;

  const highlights = [...plan.highlights];
  let candidates = plan.suggestions.candidates;
  const same = (a: Pick<HighlightItem, "section" | "key">, b: Pick<HighlightItem, "section" | "key">) =>
    a.section === b.section && a.key === b.key;
  const pendingHighlights = plan.pendingHighlights.flatMap((pending): PendingHighlight[] => {
    if (!resolving(pending)) return [pending];
    const item = itemCiting(profile, pending.documentId);
    if (!item) return [{ ...pending, outcome: "nothing_to_feature" }];
    if (highlights.some((h) => same(h.item, item))) return [{ ...pending, outcome: "already_highlight" }];
    if (highlights.length < MAX_HIGHLIGHTS) {
      highlights.push({ id: crypto.randomUUID(), item, requirement: pending.requirement });
    } else if (!candidates?.some((c) => same(c.item, item))) {
      const candidate: HighlightCandidate = {
        item: { section: item.section, key: item.key, label: item.label },
        requirement: pending.requirement,
        reason: `The Example Work you added: ${pending.title}`,
      };
      candidates = [candidate, ...(candidates ?? [])];
    }
    return [];
  });
  return {
    highlights,
    pendingHighlights,
    ...(candidates !== plan.suggestions.candidates && { suggestions: { ...plan.suggestions, candidates } }),
  };
}

/**
 * The Job's Letter Plan (as `getLetterPlan`), with any pending Highlights
 * whose Example Work the Career Story has since been rebuilt from resolved
 * (see `resolvedParts`) and saved. If they can't be resolved now, the plan
 * is sent back as it is and they're tried again next time.
 */
export async function resolvePendingHighlights(deps: LetterPlanDeps, jobId: string): Promise<LetterPlanResult> {
  const current = await getLetterPlan(deps, jobId);
  if (!current.ok || !current.plan?.pendingHighlights.some((p) => !p.outcome)) return current;

  let profile: CareerProfile | null;
  try {
    profile = await deps.careerStory.load();
  } catch (err) {
    console.error("Couldn't load the Career Story to resolve pending Highlights", err);
    return current;
  }
  if (!profile || !resolvedParts(current.plan, profile)) return current;

  const resolved = await updateLetterPlan(deps, jobId, (plan) => resolvedParts(plan, profile) ?? {});
  return resolved.ok ? resolved : current;
}
