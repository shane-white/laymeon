/** The Match Report store in production: the `match_reports` table. */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { MatchReportStore, SavedMatchReport } from "./match-report";
import { MATCH_REPORT_VERSION, type MatchReport } from "./schema";

interface MatchReportRow {
  user_job_id: string;
  resume_document_id: string;
  report: MatchReport;
  generated_at: string;
  resume_content_hash: string | null;
  seen_at: string | null;
}

const COLUMNS = "user_job_id, resume_document_id, report, generated_at, resume_content_hash, seen_at";

function fromRow(row: MatchReportRow): SavedMatchReport {
  return {
    jobId: row.user_job_id,
    resumeId: row.resume_document_id,
    report: row.report,
    generatedAt: row.generated_at,
    resumeContentHash: row.resume_content_hash,
    seenAt: row.seen_at,
  };
}

export function supabaseMatchReportStore(supabase: SupabaseClient, userId: string): MatchReportStore {
  return {
    async find(jobId, resumeId) {
      const { data, error } = await supabase
        .from("match_reports")
        .select(COLUMNS)
        .eq("user_id", userId)
        .eq("user_job_id", jobId)
        .eq("resume_document_id", resumeId)
        .maybeSingle<MatchReportRow>();
      if (error) throw new Error(`Couldn't load the Match Report: ${error.message}`);
      return data ? fromRow(data) : null;
    },

    async findForJobs(jobIds) {
      if (jobIds.length === 0) return [];
      const { data, error } = await supabase
        .from("match_reports")
        .select(COLUMNS)
        .eq("user_id", userId)
        .in("user_job_id", jobIds);
      if (error) throw new Error(`Couldn't load the Match Reports: ${error.message}`);
      return ((data ?? []) as MatchReportRow[]).map(fromRow);
    },

    async save(report) {
      const { data, error } = await supabase
        .from("match_reports")
        .upsert(
          {
            user_id: userId,
            user_job_id: report.jobId,
            resume_document_id: report.resumeId,
            version: MATCH_REPORT_VERSION,
            report: report.report,
            generated_at: report.generatedAt,
            resume_content_hash: report.resumeContentHash,
            // A new run's arrival hasn't been seen.
            seen_at: null,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "user_job_id,resume_document_id" },
        )
        .select(COLUMNS)
        .single<MatchReportRow>();
      if (error) throw new Error(`Couldn't save the Match Report: ${error.message}`);
      return fromRow(data);
    },

    async markSeen(jobId, resumeId, generatedAt) {
      // Only if it's still the run that was shown.
      const { data, error } = await supabase
        .from("match_reports")
        .update({ seen_at: new Date().toISOString() })
        .eq("user_id", userId)
        .eq("user_job_id", jobId)
        .eq("resume_document_id", resumeId)
        .eq("generated_at", generatedAt)
        .select(COLUMNS)
        .maybeSingle<MatchReportRow>();
      if (error) throw new Error(`Couldn't save that the Match Report was seen: ${error.message}`);
      return data ? fromRow(data) : null;
    },
  };
}
