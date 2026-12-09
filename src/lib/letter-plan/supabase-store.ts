/** The Letter Plan store in production: the `letter_plans` table. */
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  NO_OPTIONS,
  type Draft,
  type Highlight,
  type LetterPlan,
  type LetterPlanParts,
  type LetterPlanStore,
  type LetterPlanOptions,
  type PendingHighlight,
} from "./letter-plan";

interface LetterPlanRow {
  id: string;
  user_job_id: string;
  version: number;
  match_report_generated_at: string;
  /** Null for plans made before it was recorded. */
  match_report_resume_id: string | null;
  highlights: Highlight[];
  pending_highlights: PendingHighlight[];
  why_this_company: string | null;
  angle: string | null;
  /** The plan's `options`: the column keeps its first name. */
  suggestions: Partial<LetterPlanOptions> | null;
  draft: Draft | null;
  created_at: string;
  updated_at: string;
}

const COLUMNS =
  "id, user_job_id, version, match_report_generated_at, match_report_resume_id, highlights, pending_highlights, why_this_company, angle, suggestions, draft, created_at, updated_at";

function fromRow(row: LetterPlanRow): LetterPlan {
  return {
    id: row.id,
    jobId: row.user_job_id,
    version: row.version,
    matchReportGeneratedAt: row.match_report_generated_at,
    matchReportResumeId: row.match_report_resume_id,
    highlights: row.highlights,
    pendingHighlights: row.pending_highlights,
    whyThisCompany: row.why_this_company,
    angle: row.angle,
    options: { ...NO_OPTIONS, ...row.suggestions },
    draft: row.draft,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** The columns to write for the parts given. Parts left out aren't written. */
function partColumns(parts: Partial<LetterPlanParts>): Partial<LetterPlanRow> {
  const columns: Partial<LetterPlanRow> = {};
  if (parts.matchReportGeneratedAt !== undefined) columns.match_report_generated_at = parts.matchReportGeneratedAt;
  if (parts.matchReportResumeId !== undefined) columns.match_report_resume_id = parts.matchReportResumeId;
  if (parts.highlights !== undefined) columns.highlights = parts.highlights;
  if (parts.pendingHighlights !== undefined) columns.pending_highlights = parts.pendingHighlights;
  if (parts.whyThisCompany !== undefined) columns.why_this_company = parts.whyThisCompany;
  if (parts.angle !== undefined) columns.angle = parts.angle;
  if (parts.options !== undefined) columns.suggestions = parts.options;
  if (parts.draft !== undefined) columns.draft = parts.draft;
  return columns;
}

/**
 * Now, or just after `readAt` if that's not earlier, so a save always changes
 * `updated_at`, even two in the same millisecond.
 */
function laterThan(readAt: string): string {
  const read = Date.parse(readAt);
  return new Date(Number.isNaN(read) ? Date.now() : Math.max(Date.now(), read + 1)).toISOString();
}

export function supabaseLetterPlanStore(supabase: SupabaseClient, userId: string): LetterPlanStore {
  return {
    async find(jobId) {
      const { data, error } = await supabase
        .from("letter_plans")
        .select(COLUMNS)
        .eq("user_id", userId)
        .eq("user_job_id", jobId)
        .maybeSingle<LetterPlanRow>();
      if (error) throw new Error(`Couldn't load the Letter Plan: ${error.message}`);
      return data ? fromRow(data) : null;
    },

    async create(plan) {
      // Does nothing if the Job already has one: another request made it first.
      const { data, error } = await supabase
        .from("letter_plans")
        .upsert(
          {
            user_id: userId,
            user_job_id: plan.jobId,
            version: plan.version,
            ...partColumns(plan),
          },
          { onConflict: "user_job_id", ignoreDuplicates: true },
        )
        .select(COLUMNS)
        .maybeSingle<LetterPlanRow>();
      if (error) throw new Error(`Couldn't save the Letter Plan: ${error.message}`);
      return data ? fromRow(data) : null;
    },

    async update(planId, parts, readAt) {
      // Only if no other save has changed it since it was read.
      const { data, error } = await supabase
        .from("letter_plans")
        .update({ ...partColumns(parts), updated_at: laterThan(readAt) })
        .eq("id", planId)
        .eq("user_id", userId)
        .eq("updated_at", readAt)
        .select(COLUMNS)
        .maybeSingle<LetterPlanRow>();
      if (error) throw new Error(`Couldn't save the Letter Plan: ${error.message}`);
      return data ? fromRow(data) : null;
    },
  };
}
