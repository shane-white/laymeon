/** The signed-in user's Jobs in production, as a Letter Plan needs them. */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { MatchReportReader } from "@/lib/match-report/match-report";
import type { LetterPlanJob, LetterPlanJobs } from "./letter-plan";

interface JobRow {
  id: string;
  custom_job_title: string | null;
  custom_job_company: string | null;
  job_listing: { extracted_job_title: string | null; extracted_company_name: string | null; description: string | null } | null;
}

/** `readMatchReport` gives the Job's Resume (the Match Report module decides which it is) and its Match Report. */
export function supabaseLetterPlanJobs(supabase: SupabaseClient, userId: string, readMatchReport: MatchReportReader): LetterPlanJobs {
  return {
    async find(jobId) {
      const { data: job, error } = await supabase
        .from("user_job_listings")
        .select(
          `id, custom_job_title, custom_job_company,
          job_listing:job_listings ( extracted_job_title, extracted_company_name, description )`,
        )
        .eq("id", jobId)
        .eq("user_id", userId)
        .is("deleted_at", null)
        .maybeSingle<JobRow>();
      if (error) throw new Error(`Couldn't load the Job: ${error.message}`);
      if (!job) return null;
      const read = await readMatchReport(job.id);
      if (!read) return null;
      return {
        id: job.id,
        title: job.custom_job_title || job.job_listing?.extracted_job_title || null,
        company: job.custom_job_company || job.job_listing?.extracted_company_name || null,
        description: job.job_listing?.description ?? null,
        resumeId: read.resume?.id ?? null,
        matchReport: read.matchReport && { report: read.matchReport.report, generatedAt: read.matchReport.generatedAt },
      } satisfies LetterPlanJob;
    },
  };
}
