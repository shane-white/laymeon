/** The signed-in user's Jobs in production, as a Letter Plan needs them. */
import type { SupabaseClient } from "@supabase/supabase-js";
import { matchReportEntry, type AnalysisDocumentsEntry } from "@/lib/jobs/analysis-documents";
import { matchReportSchema } from "@/lib/match-report/schema";
import type { LetterPlanJob, LetterPlanJobs, LetterPlanMatchReport } from "./letter-plan";

interface JobRow {
  id: string;
  custom_job_title: string | null;
  custom_job_company: string | null;
  match_report: unknown;
  /** Saved by the analyze route; fields can be missing on old rows. */
  analysis_documents: { match_analysis?: Partial<AnalysisDocumentsEntry> } | null;
  job_listing: { extracted_job_title: string | null; extracted_company_name: string | null; description: string | null } | null;
}

/** The Job's Match Report, or null if it has none or it's in an older format. */
function matchReportOf(row: JobRow): LetterPlanMatchReport | null {
  const parsed = matchReportSchema.safeParse(row.match_report);
  if (!parsed.success) return null;
  return { report: parsed.data, generatedAt: matchReportEntry(row)?.generated_at ?? "" };
}

export function supabaseLetterPlanJobs(supabase: SupabaseClient, userId: string): LetterPlanJobs {
  return {
    async find(jobId) {
      const { data: job, error } = await supabase
        .from("user_job_listings")
        .select(
          `id, custom_job_title, custom_job_company, match_report, analysis_documents,
          job_listing:job_listings ( extracted_job_title, extracted_company_name, description )`,
        )
        .eq("id", jobId)
        .eq("user_id", userId)
        .is("deleted_at", null)
        .maybeSingle<JobRow>();
      if (error) throw new Error(`Couldn't load the Job: ${error.message}`);
      if (!job) return null;
      return {
        id: job.id,
        title: job.custom_job_title || job.job_listing?.extracted_job_title || null,
        company: job.custom_job_company || job.job_listing?.extracted_company_name || null,
        description: job.job_listing?.description ?? null,
        matchReport: matchReportOf(job),
      } satisfies LetterPlanJob;
    },
  };
}
