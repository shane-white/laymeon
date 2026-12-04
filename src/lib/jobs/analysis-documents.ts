/**
 * Which documents an analysis was generated with (names are snapshots), as
 * the analyze route records it in `user_job_listings.analysis_documents`, by
 * analysis type.
 */
export interface AnalysisDocumentsEntry {
  resume_id: string;
  resume_name: string;
  /** `resumeContentHash` of the Resume then. Missing on analyses saved before LAY-99. */
  resume_content_hash?: string;
  /** The Cover letter it used. Only on analyses saved before LAY-181; nothing reads it. */
  cover_letter_id?: string | null;
  /** Only on analyses saved before LAY-181; nothing reads it. */
  cover_letter_name?: string | null;
  generated_at: string;
}

/** What the Job's Match Report was made from and when, if it was recorded. */
export function matchReportEntry<E>(job: { analysis_documents?: { match_analysis?: E } | null }): E | undefined {
  return job.analysis_documents?.match_analysis;
}
