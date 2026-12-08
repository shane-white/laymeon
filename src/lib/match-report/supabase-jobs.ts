/** The signed-in user's Jobs and Resumes in production, as the Match Report module needs them. */
import type { SupabaseClient } from "@supabase/supabase-js";
import { resumeContentHash } from "@/lib/resume-review/content-hash";
import type { MatchReportJob, MatchReportJobs, MatchReportResume, MatchReportResumes } from "./match-report";

interface JobRow {
  id: string;
  custom_job_title: string | null;
  resume_document_id: string | null;
  job_listing: { extracted_job_title: string | null; description: string | null } | null;
}

const JOB_COLUMNS = `id, custom_job_title, resume_document_id,
  job_listing:job_listings ( extracted_job_title, description )`;

function fromJobRow(row: JobRow): MatchReportJob {
  return {
    id: row.id,
    title: row.custom_job_title || row.job_listing?.extracted_job_title || null,
    description: row.job_listing?.description || null,
    pickedResumeId: row.resume_document_id,
  };
}

export function supabaseMatchReportJobs(supabase: SupabaseClient, userId: string): MatchReportJobs {
  return {
    async find(jobId) {
      const { data, error } = await supabase
        .from("user_job_listings")
        .select(JOB_COLUMNS)
        .eq("id", jobId)
        .eq("user_id", userId)
        .is("deleted_at", null)
        .maybeSingle<JobRow>();
      if (error) throw new Error(`Couldn't load the Job: ${error.message}`);
      return data ? fromJobRow(data) : null;
    },

    async findMany(jobIds) {
      if (jobIds.length === 0) return [];
      const { data, error } = await supabase
        .from("user_job_listings")
        .select(JOB_COLUMNS)
        .in("id", jobIds)
        .eq("user_id", userId)
        .is("deleted_at", null);
      if (error) throw new Error(`Couldn't load the Jobs: ${error.message}`);
      return ((data ?? []) as unknown as JobRow[]).map(fromJobRow);
    },
  };
}

interface ResumeRow {
  id: string;
  display_name: string;
  target_role: string | null;
  is_default: boolean;
  parsed_markdown: string | null;
  storage_path: string | null;
  updated_at: string;
}

export function supabaseMatchReportResumes(supabase: SupabaseClient, userId: string): MatchReportResumes {
  return {
    async live() {
      const { data, error } = await supabase
        .from("documents")
        .select("id, display_name, target_role, is_default, parsed_markdown, storage_path, updated_at")
        .eq("user_id", userId)
        .eq("source", "uploaded")
        .eq("document_type", "resume")
        .is("deleted_at", null);
      if (error) throw new Error(`Couldn't load the Resumes: ${error.message}`);
      return ((data ?? []) as ResumeRow[]).map(
        (r): MatchReportResume => ({
          id: r.id,
          name: r.display_name,
          text: r.parsed_markdown,
          contentHash: resumeContentHash(r.storage_path, r.target_role, r.parsed_markdown),
          updatedAt: r.updated_at,
          isDefault: r.is_default,
        }),
      );
    },
  };
}
