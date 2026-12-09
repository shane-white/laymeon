/** The Letter Plan module's production adapters, for the signed-in user. */
import type { SupabaseClient } from "@supabase/supabase-js";
import { documentExampleWorks } from "@/lib/documents/example-works";
import { withStuckResearchFailed } from "@/lib/interview-prep/sections";
import { matchReportReader } from "@/lib/match-report/deps";
import { supabaseInterviewPrepStore } from "@/lib/interview-prep/supabase-store";
import { loadProfile } from "@/lib/profile/rebuild";
import { claudeDraftWriter } from "./claude-draft";
import { claudeMatchCandidates } from "./highlight-candidates-claude";
import type {
  CompanyBriefings,
  DraftDeps,
  HighlightCandidateDeps,
  LetterPlanDeps,
  ShortOptionDeps,
  SomethingNewDeps,
} from "./letter-plan";
import { claudeShortOptionSteps } from "./short-options-claude";
import { supabaseLetterPlanJobs } from "./supabase-jobs";
import { supabaseLetterPlanStore } from "./supabase-store";

export function letterPlanDeps(supabase: SupabaseClient, userId: string): LetterPlanDeps {
  return {
    jobs: supabaseLetterPlanJobs(supabase, userId, matchReportReader(supabase, userId)),
    store: supabaseLetterPlanStore(supabase, userId),
    careerStory: { load: () => loadProfile(supabase, userId) },
  };
}

/** For writing Highlight candidates, and for Update the plan, which can write them again. */
export function highlightCandidateDeps(supabase: SupabaseClient, userId: string): HighlightCandidateDeps {
  return { ...letterPlanDeps(supabase, userId), matchCandidates: claudeMatchCandidates };
}

/** The company briefings from the user's Interview Preps. */
function interviewPrepCompanyBriefings(supabase: SupabaseClient, userId: string): CompanyBriefings {
  return {
    async find(jobId) {
      const prep = await supabaseInterviewPrepStore(supabase, userId).find(jobId);
      return (prep && withStuckResearchFailed(prep, new Date().toISOString()).sections.company.data) ?? null;
    },
  };
}

/** For writing Why this company and Angle options. */
export function shortOptionDeps(supabase: SupabaseClient, userId: string): ShortOptionDeps {
  return {
    ...letterPlanDeps(supabase, userId),
    companyBriefings: interviewPrepCompanyBriefings(supabase, userId),
    steps: claudeShortOptionSteps,
  };
}

/** For writing the Draft. */
export function draftDeps(supabase: SupabaseClient, userId: string): DraftDeps {
  return { ...letterPlanDeps(supabase, userId), writer: claudeDraftWriter };
}

/** For "Add something new". */
export function somethingNewDeps(supabase: SupabaseClient, userId: string): SomethingNewDeps {
  return { ...letterPlanDeps(supabase, userId), exampleWorks: documentExampleWorks(supabase, userId) };
}
