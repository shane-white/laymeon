/**
 * "Update the plan": the way out of an Earlier version. The plan takes the
 * Job's current Match Report (the one for the Job's Resume now), and each Highlight whose Career Story item and
 * Requirement are both still there is copied in again as it is now. A
 * Highlight whose item or Requirement is gone stays, marked, for the user to
 * replace; if an item is gone, the Highlight candidates are written again so
 * there's something to replace it with. Nothing else is redone.
 */
import { careerStoryItem } from "@/lib/profile/career-story-hash";
import { writeHighlightCandidates } from "./highlight-candidates";
import { failure, type Highlight, type HighlightCandidateDeps, type LetterPlanResult } from "./letter-plan";
import { getLetterPlan, isFailure, loadCareerStory, updateLetterPlan } from "./lifecycle";

/** Brings the Job's Letter Plan up to date (see above). A plan that isn't an Earlier version is sent back as it is. */
export async function updatePlan(deps: HighlightCandidateDeps, jobId: string): Promise<LetterPlanResult> {
  const current = await getLetterPlan(deps, jobId);
  if (!current.ok) return current;
  if (!current.plan) return failure("not_found", "This Job has no Letter Plan yet.");
  if (!current.earlierVersion) return current;

  const profile = await loadCareerStory(deps);
  if (isFailure(profile)) return profile;

  const updated = await updateLetterPlan(deps, jobId, (plan, job) => {
    if (!job.matchReport) return failure("no_match_report", "Run a Match Report for this Job first.");
    const { requirements } = job.matchReport.report;
    const highlights = plan.highlights.map((h): Highlight => {
      const item = profile && careerStoryItem(profile, h.item.section, h.item.key);
      const requirement = requirements.find((r) => r.text === h.requirement.text);
      if (!item || !requirement) return h;
      return {
        ...h,
        item: { section: h.item.section, key: h.item.key, ...item },
        requirement: { text: requirement.text, importance: requirement.importance, category: requirement.category },
      };
    });
    return {
      matchReportGeneratedAt: job.matchReport.generatedAt,
      matchReportResumeId: job.resumeId,
      highlights,
      // Candidates kept without where they're from were written from the plan's own Match Report: keep saying so.
      ...(plan.options.candidates &&
        !plan.options.candidatesFrom && {
          options: { ...plan.options, candidatesFrom: plan.matchReportGeneratedAt },
        }),
    };
  });
  if (!updated.ok) return updated;

  const itemGone = Object.values(updated.earlierVersion?.highlights ?? {}).some((changes) => changes.includes("item_gone"));
  return itemGone ? writeHighlightCandidates(deps, jobId, { again: true }) : updated;
}
