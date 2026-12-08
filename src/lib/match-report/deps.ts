/** The Match Report module's production adapters, for the signed-in user. */
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadProfile } from "@/lib/profile/rebuild";
import { claudeMatchReportSteps } from "./claude-steps";
import { readMatchReport } from "./lifecycle";
import type { MatchReportDeps, MatchReportReader } from "./match-report";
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

/** Reads the signed-in user's Jobs' Match Reports, for the modules that need them. */
export function matchReportReader(supabase: SupabaseClient, userId: string): MatchReportReader {
  const deps = matchReportDeps(supabase, userId);
  return async (jobId) => {
    const result = await readMatchReport(deps, jobId);
    if (result.ok) return result.read;
    if (result.kind === "not_found") return null;
    throw new Error(`Couldn't load the Job's Match Report: ${result.message}`);
  };
}
