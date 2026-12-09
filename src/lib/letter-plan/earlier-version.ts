/**
 * Telling when a Letter Plan (and its Draft) is an Earlier version: its Match
 * Report has been rerun since it was made (or the Job has none now), the Job has switched to another
 * Resume (whose Match Report, if any, isn't the plan's), or a Career Story item
 * behind one of its Highlights has changed or is gone. Only the chosen items count, so a
 * Rebuild that leaves them as they were flags nothing.
 */
import { careerStoryItem, isCurrentItemHash } from "@/lib/profile/career-story-hash";
import type { CareerProfile } from "@/lib/profile/schema";
import type { EarlierVersion, HighlightChange, LetterPlan, LetterPlanJob } from "./letter-plan";

/** How the plan's Highlight differs from the Career Story and Match Report now; empty if it doesn't. */
function highlightChanges(highlight: LetterPlan["highlights"][number], job: LetterPlanJob, profile: CareerProfile | null): HighlightChange[] {
  const changes: HighlightChange[] = [];
  const item = profile && careerStoryItem(profile, highlight.item.section, highlight.item.key);
  if (!item) changes.push("item_gone");
  // A hash of an earlier version can't tell whether the item changed: it isn't flagged.
  else if (isCurrentItemHash(highlight.item.hash) && item.hash !== highlight.item.hash) changes.push("item_changed");
  // Requirements have no IDs, so the rerun report's are matched by text.
  if (!job.matchReport?.report.requirements.some((r) => r.text === highlight.requirement.text)) {
    changes.push("requirement_gone");
  }
  return changes;
}

/**
 * How the plan is an Earlier version, or null if it isn't. `profile` is the
 * Career Story now (null if it hasn't been built); it's only read when the
 * plan has Highlights.
 */
export function earlierVersion(plan: LetterPlan, job: LetterPlanJob, profile: CareerProfile | null): EarlierVersion | null {
  // A plan made before its Resume was recorded can only tell that the Match Report changed. A Job
  // with no Resume hasn't switched to another: it reads like the Job having no Match Report.
  const resumeSwitched =
    plan.matchReportResumeId !== null && job.resumeId !== null && plan.matchReportResumeId !== job.resumeId;
  const matchReportRerun = !resumeSwitched && plan.matchReportGeneratedAt !== job.matchReport?.generatedAt;
  const highlights: EarlierVersion["highlights"] = {};
  for (const highlight of plan.highlights) {
    const changes = highlightChanges(highlight, job, profile);
    if (changes.length > 0) highlights[highlight.id] = changes;
  }
  return matchReportRerun || resumeSwitched || Object.keys(highlights).length > 0
    ? { matchReportRerun, resumeSwitched, highlights }
    : null;
}
