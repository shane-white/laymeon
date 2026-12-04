/** The Letter Plan module's production adapters, for the signed-in user. */
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadProfile } from "@/lib/profile/rebuild";
import type { LetterPlanDeps } from "./letter-plan";
import { supabaseLetterPlanJobs } from "./supabase-jobs";
import { supabaseLetterPlanStore } from "./supabase-store";

export function letterPlanDeps(supabase: SupabaseClient, userId: string): LetterPlanDeps {
  return {
    jobs: supabaseLetterPlanJobs(supabase, userId),
    store: supabaseLetterPlanStore(supabase, userId),
    careerStory: { load: () => loadProfile(supabase, userId) },
  };
}
