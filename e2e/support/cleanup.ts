/**
 * Deletes what tests create. Tests mark everything they create by starting its
 * title or name with E2E_MARK; this removes those rows for one persona.
 */
import { UPLOAD_BUCKET } from "../../src/lib/documents/files";
import { adminClient, assertPersonaUser, fail } from "./admin";

export const E2E_MARK = "[e2e]";

/** LIKE pattern for "starts with [e2e]". Brackets aren't special in LIKE. */
const MARKED_LIKE_PATTERN = `${E2E_MARK}%`;

/** A Job with its listing's title, as cleanup reads it. */
interface JobRow {
  id: string;
  job_listing_id: string | null;
  custom_job_title: string | null;
  job_listing: { extracted_job_title: string | null } | null;
}

export interface CleanupResult {
  jobs: number;
  documents: number;
}

/**
 * Deletes the persona's Jobs and Documents marked `[e2e]`. Refuses any user ID
 * that isn't a test persona's.
 */
export async function cleanupE2eRows(userId: string): Promise<CleanupResult> {
  await assertPersonaUser(userId);
  const db = adminClient();

  // A Job is marked by its own title or by its listing's extracted title.
  const { data: jobs, error: jobsError } = await db
    .from("user_job_listings")
    .select("id, job_listing_id, custom_job_title, job_listing:job_listings(extracted_job_title)")
    .eq("user_id", userId)
    .returns<JobRow[]>();
  fail("read Jobs", jobsError);
  const marked = (jobs ?? []).filter(
    (job) => job.custom_job_title?.startsWith(E2E_MARK) || job.job_listing?.extracted_job_title?.startsWith(E2E_MARK),
  );
  await deleteJobs(
    userId,
    marked.map((j) => j.id),
    marked.map((j) => j.job_listing_id),
  );

  const { data: documents, error: docsError } = await db
    .from("documents")
    .select("id, storage_path")
    .eq("user_id", userId)
    .like("display_name", MARKED_LIKE_PATTERN);
  fail("read Documents", docsError);
  await deleteDocuments(userId, documents ?? []);

  return { jobs: marked.length, documents: documents?.length ?? 0 };
}

/**
 * Hard-deletes the persona's Jobs, then the listings no other Job uses.
 * Callers must have checked `userId` with assertPersonaUser.
 */
export async function deleteJobs(userId: string, userJobIds: string[], listingIds: (string | null)[]): Promise<void> {
  if (userJobIds.length === 0) return;
  const db = adminClient();
  const { error } = await db.from("user_job_listings").delete().eq("user_id", userId).in("id", userJobIds);
  fail("delete Jobs", error);

  const listings = [...new Set(listingIds.filter((id): id is string => !!id))];
  if (listings.length === 0) return;
  // Listings have no owner: only delete the ones no Job points at any more.
  const { data: stillUsed, error: usedError } = await db
    .from("user_job_listings")
    .select("job_listing_id")
    .in("job_listing_id", listings);
  fail("check listings", usedError);
  const used = new Set((stillUsed ?? []).map((r) => r.job_listing_id));
  const orphans = listings.filter((id) => !used.has(id));
  if (orphans.length === 0) return;
  const { error: listingError } = await db.from("job_listings").delete().in("id", orphans);
  fail("delete listings", listingError);
}

/**
 * Hard-deletes the persona's Documents and their files. Callers must have
 * checked `userId` with assertPersonaUser.
 */
export async function deleteDocuments(userId: string, documents: { id: string; storage_path: string | null }[]): Promise<void> {
  if (documents.length === 0) return;
  const db = adminClient();
  const { error } = await db
    .from("documents")
    .delete()
    .eq("user_id", userId)
    .in(
      "id",
      documents.map((d) => d.id),
    );
  fail("delete Documents", error);
  // Only files in the persona's own folders.
  const paths = documents.map((d) => d.storage_path).filter((p): p is string => !!p && p.split("/")[1] === userId);
  if (paths.length === 0) return;
  const { error: storageError } = await db.storage.from(UPLOAD_BUCKET).remove(paths);
  fail("delete files", storageError);
}
