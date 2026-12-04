/** The Draft's production adapters, for the signed-in user. */
import type { SupabaseClient } from "@supabase/supabase-js";
import { claudeDraftWriter } from "./claude-draft";
import { letterPlanDeps } from "./deps";
import type { DraftDeps } from "./draft";

export function draftDeps(supabase: SupabaseClient, userId: string): DraftDeps {
  return { ...letterPlanDeps(supabase, userId), writer: claudeDraftWriter };
}
