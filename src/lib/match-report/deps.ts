/** The Match Report module's production adapters, for the signed-in user. */
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadProfile } from "@/lib/profile/rebuild";
import { claudeMatchReportSteps } from "./claude-steps";
import type { MatchReportDeps } from "./match-report";
import { supabaseMatchReportJobs, supabaseMatchReportResumes } from "./supabase-jobs";
import { supabaseMatchReportStore } from "./supabase-store";

export function matchReportDeps(supabase: SupabaseClient, userId: string): MatchReportDeps {
  return {
    jobs: supabaseMatchReportJobs(supabase, userId),
    resumes: supabaseMatchReportResumes(supabase, userId),
    store: supabaseMatchReportStore(supabase, userId),
    steps: claudeMatchReportSteps,
    careerStory: { load: () => loadProfile(supabase, userId) },
  };
}
