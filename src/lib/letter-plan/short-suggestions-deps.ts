/** The production adapters for Why this company and Angle suggestions, for the signed-in user. */
import type { SupabaseClient } from "@supabase/supabase-js";
import { withStuckResearchFailed } from "@/lib/interview-prep/sections";
import { supabaseInterviewPrepStore } from "@/lib/interview-prep/supabase-store";
import { letterPlanDeps } from "./deps";
import { claudeShortSuggestionSteps } from "./short-suggestions-claude";
import type { CompanyBriefings, ShortSuggestionDeps } from "./short-suggestions";

/** The company briefings from the user's Interview Preps. */
function interviewPrepCompanyBriefings(supabase: SupabaseClient, userId: string): CompanyBriefings {
  return {
    async find(jobId) {
      const prep = await supabaseInterviewPrepStore(supabase, userId).find(jobId);
      return (prep && withStuckResearchFailed(prep, new Date().toISOString()).sections.company.data) ?? null;
    },
  };
}

export function shortSuggestionDeps(supabase: SupabaseClient, userId: string): ShortSuggestionDeps {
  return {
    ...letterPlanDeps(supabase, userId),
    companyBriefings: interviewPrepCompanyBriefings(supabase, userId),
    steps: claudeShortSuggestionSteps,
  };
}
