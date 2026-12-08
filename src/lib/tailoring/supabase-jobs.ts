/** The signed-in user's Jobs in production, as a Tailoring needs them. */
import type { SupabaseClient } from "@supabase/supabase-js";
import { matchReportDeps } from "@/lib/match-report/deps";
import { getMatchReport } from "@/lib/match-report/lifecycle";
import type { MatchReportState } from "@/lib/match-report/match-report";
import { matchReportSchema } from "@/lib/match-report/schema";
import { resumeContentHash } from "@/lib/resume-review/content-hash";
import type { JobMatchReport, TailoringJob, TailoringJobs } from "./tailoring";

interface JobRow {
  id: string;
  custom_job_title: string | null;
  custom_job_company: string | null;
  job_listing: { extracted_job_title: string | null; extracted_company_name: string | null } | null;
}

interface ResumeRow {
  id: string;
  display_name: string;
  target_role: string | null;
  parsed_markdown: string | null;
  storage_path: string | null;
}

/** The Job's Match Report, or null if its Resume has none or it's in an older format. */
function matchReportOf({ matchReport, freshness }: MatchReportState): JobMatchReport | null {
  const parsed = matchReportSchema.safeParse(matchReport?.report);
  if (!matchReport || !parsed.success) return null;
  return { report: parsed.data, generatedAt: matchReport.generatedAt, earlierVersion: freshness === "earlier_version" };
}

export function supabaseTailoringJobs(supabase: SupabaseClient, userId: string): TailoringJobs {
  /** The Resume's text and Source material, or null if it's gone. */
  async function findResume(resumeId: string): Promise<ResumeRow | null> {
    const { data, error } = await supabase
      .from("documents")
      .select("id, display_name, target_role, parsed_markdown, storage_path")
      .eq("id", resumeId)
      .eq("user_id", userId)
      .is("deleted_at", null)
      .maybeSingle<ResumeRow>();
    if (error) throw new Error(`Couldn't load the Job's Resume: ${error.message}`);
    return data;
  }

  return {
    async find(jobId) {
      const { data: job, error } = await supabase
        .from("user_job_listings")
        .select(
          `id, custom_job_title, custom_job_company,
          job_listing:job_listings ( extracted_job_title, extracted_company_name )`,
        )
        .eq("id", jobId)
        .eq("user_id", userId)
        .is("deleted_at", null)
        .maybeSingle<JobRow>();
      if (error) throw new Error(`Couldn't load the Job: ${error.message}`);
      if (!job) return null;

      // The Match Report module decides which Resume is the Job's.
      const matchReport = await getMatchReport(matchReportDeps(supabase, userId), job.id);
      if (!matchReport.ok) throw new Error(`Couldn't load the Job's Match Report: ${matchReport.message}`);
      const resume = matchReport.resume && (await findResume(matchReport.resume.id));

      return {
        id: job.id,
        title: job.custom_job_title || job.job_listing?.extracted_job_title || null,
        company: job.custom_job_company || job.job_listing?.extracted_company_name || null,
        resume: resume && {
          id: resume.id,
          name: resume.display_name,
          text: resume.parsed_markdown,
          contentHash: resumeContentHash(resume.storage_path, resume.target_role, resume.parsed_markdown),
        },
        matchReport: matchReportOf(matchReport),
      } satisfies TailoringJob;
    },
  };
}
