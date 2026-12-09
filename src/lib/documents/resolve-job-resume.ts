import type { SupabaseClient } from "@supabase/supabase-js";

export type DocumentType = "resume" | "cover_letter";

export interface JobDocument {
  id: string;
  document_type: DocumentType;
  display_name: string;
  target_role: string | null;
  is_default: boolean;
  parsed_markdown: string | null;
  /** Where its file is kept. Part of its Source material's identity (`resumeContentHash`). */
  storage_path: string | null;
}

export interface JobResume {
  resume: JobDocument | null;
}

export interface JobResumeSelection {
  resume_document_id: string | null;
}

/**
 * Picks the selected Resume from the user's live uploaded Resumes, falling
 * back to the default when nothing is selected or the selection is gone.
 */
export function pickResume<T extends Pick<JobDocument, "id" | "is_default">>(selectedId: string | null, resumes: T[]): T | null {
  if (selectedId) {
    const selected = resumes.find((d) => d.id === selectedId);
    if (selected) return selected;
  }
  return resumes.find((d) => d.is_default) ?? null;
}

/** Loads the Resume a Job uses. A Job never uses a Cover letter: those only feed the Career Story. */
export async function resolveJobResume(
  supabase: SupabaseClient,
  userId: string,
  job: JobResumeSelection,
): Promise<JobResume> {
  const { data, error } = await supabase
    .from("documents")
    .select("id, document_type, display_name, target_role, is_default, parsed_markdown, storage_path")
    .eq("user_id", userId)
    .eq("source", "uploaded")
    .eq("document_type", "resume")
    .is("deleted_at", null);

  if (error) throw new Error(`Failed to load documents: ${error.message}`);

  return { resume: pickResume(job.resume_document_id, (data ?? []) as JobDocument[]) };
}

/** "PM Resume (targeting Product Manager)" or just the name. */
export function describeDocument(doc: Pick<JobDocument, "display_name" | "target_role">): string {
  return doc.target_role
    ? `${doc.display_name} (targeting ${doc.target_role})`
    : doc.display_name;
}
