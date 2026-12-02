/**
 * Creates each persona's account if it's missing and resets it to its
 * fixture. Idempotent: rows have IDs derived from the user ID and the fixture
 * key, so running it again updates them in place.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { UPLOAD_BUCKET } from "../../src/lib/documents/files";
import { careerProfileSchema, PROFILE_VERSION } from "../../src/lib/profile/schema";
import { PERSONAS, type PersonaName } from "../personas";
import { adminClient, assertPersonaUser, emailOf, fail, findPersonaUser } from "./admin";
import { deleteDocuments, deleteJobs } from "./cleanup";
import { requireEnv } from "./env";
import { passwordWorks } from "./sign-in";

/** When the baseline Documents were added, and when the Career Story was built from them. */
const DOCUMENTS_ADDED_AT = "2026-11-01T00:00:00.000Z";
const PROFILE_BUILT_AT = "2026-11-02T00:00:00.000Z";

/** Tables of AI output and history, which the baseline leaves empty. */
const DERIVED_TABLES = [
  "job_chat_messages",
  "tailorings",
  "interview_preps",
  "resume_reviews",
  "career_profile_changes",
  "career_profile_rebuilds",
  "career_profile_extractions",
];

/** A UUID (v5 layout) derived from the user ID and a fixture key. */
function stableId(userId: string, key: string): string {
  const hash = createHash("sha1").update(`laymeon-e2e:${userId}:${key}`).digest();
  hash[6] = (hash[6] & 0x0f) | 0x50;
  hash[8] = (hash[8] & 0x3f) | 0x80;
  const hex = hash.subarray(0, 16).toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/**
 * The persona's account, created with a confirmed email if it's missing.
 * Returns its user ID.
 */
async function ensureAccount(persona: PersonaName): Promise<string> {
  const admin = adminClient().auth.admin;
  const password = requireEnv("E2E_PASSWORD");
  const existing = await findPersonaUser(persona);
  if (existing) {
    await assertPersonaUser(existing.id);
    // Sets the password only when E2E_PASSWORD has changed: setting it ends
    // the persona's sessions, such as a browser session in use elsewhere.
    if (!(await passwordWorks(persona))) {
      const { error } = await admin.updateUserById(existing.id, { password });
      fail("set the account's password", error);
    }
    return existing.id;
  }
  const { data, error } = await admin.createUser({ email: emailOf(persona), password, email_confirm: true });
  fail("create the account", error);
  return data.user!.id;
}

/** Resets one persona's account to its fixture. Returns its user ID. */
export async function seedPersona(persona: PersonaName): Promise<string> {
  const fixture = PERSONAS[persona];
  const userId = await ensureAccount(persona);
  await assertPersonaUser(userId);
  const db = adminClient();

  for (const table of DERIVED_TABLES) {
    const { error } = await db.from(table).delete().eq("user_id", userId);
    fail(`clear ${table}`, error);
  }

  // Documents and Jobs not in the fixture go.
  const documentIds = fixture.documents.map((d) => stableId(userId, `document:${d.key}`));
  const jobIds = fixture.jobs.map((j) => stableId(userId, `job:${j.key}`));
  const listingIds = fixture.jobs.map((j) => stableId(userId, `listing:${j.key}`));

  const { data: jobs, error: jobsError } = await db.from("user_job_listings").select("id, job_listing_id").eq("user_id", userId);
  fail("read Jobs", jobsError);
  const extraJobs = (jobs ?? []).filter((j) => !jobIds.includes(j.id));
  await deleteJobs(
    userId,
    extraJobs.map((j) => j.id),
    extraJobs.map((j) => j.job_listing_id),
  );

  const { data: documents, error: docsError } = await db.from("documents").select("id, storage_path").eq("user_id", userId);
  fail("read Documents", docsError);
  await deleteDocuments(
    userId,
    (documents ?? []).filter((d) => !documentIds.includes(d.id)),
  );

  // Documents, with their files.
  const documentRows = [];
  for (const [i, doc] of fixture.documents.entries()) {
    const bytes = readFileSync(doc.file);
    const filename = doc.file.split("/").pop()!;
    const storagePath = `${doc.type === "resume" ? "resumes" : "cover-letters"}/${userId}/e2e-baseline-${filename}`;
    const { error } = await db.storage.from(UPLOAD_BUCKET).upload(storagePath, bytes, { contentType: doc.mimeType, upsert: true });
    fail(`upload ${doc.file}`, error);
    documentRows.push({
      id: documentIds[i],
      user_id: userId,
      document_type: doc.type,
      source: "uploaded",
      display_name: doc.displayName,
      target_role: doc.targetRole,
      is_default: doc.isDefault,
      original_filename: filename,
      mime_type: doc.mimeType,
      file_size_bytes: bytes.length,
      storage_bucket: UPLOAD_BUCKET,
      storage_path: storagePath,
      parsed_markdown: readFileSync(doc.markdown, "utf8"),
      created_at: DOCUMENTS_ADDED_AT,
      updated_at: DOCUMENTS_ADDED_AT,
      deleted_at: null,
    });
  }
  if (documentRows.length > 0) {
    const { error } = await db.from("documents").upsert(documentRows, { onConflict: "id" });
    fail("upsert Documents", error);
  }

  // Jobs: the listing, then the user's Job pointing at it.
  if (fixture.jobs.length > 0) {
    const { error: listingError } = await db.from("job_listings").upsert(
      fixture.jobs.map((job, i) => ({
        id: listingIds[i],
        url: job.url,
        extracted_job_title: job.title,
        extracted_company_name: job.company,
        description: job.description,
        location: job.location,
        salary: job.salary,
        work_arrangement: job.workArrangement,
        seniority_level: job.seniorityLevel,
        deleted_at: null,
      })),
      { onConflict: "id" },
    );
    fail("upsert listings", listingError);

    const { error: jobError } = await db.from("user_job_listings").upsert(
      fixture.jobs.map((job, i) => ({
        id: jobIds[i],
        user_id: userId,
        job_listing_id: listingIds[i],
        status: job.status,
        sort_order: i + 1,
        custom_job_title: null,
        custom_job_company: null,
        notes: null,
        match_report: null,
        match_analysis: null,
        cover_letter_suggestions: null,
        interview_suggestions: null,
        resume_suggestions: null,
        resume_document_id: null,
        cover_letter_document_id: null,
        analysis_documents: null,
        deleted_at: null,
      })),
      { onConflict: "id" },
    );
    fail("upsert Jobs", jobError);
  }

  // The Career Story, built from exactly the baseline Documents so it isn't shown as out of date.
  if (fixture.profile) {
    const profile = careerProfileSchema.parse({
      ...fixture.profile,
      version: PROFILE_VERSION,
      builtAt: PROFILE_BUILT_AT,
      sources: fixture.documents.map((doc, i) => ({
        documentId: documentIds[i],
        documentName: doc.displayName,
        documentType: doc.type,
        asOf: DOCUMENTS_ADDED_AT.slice(0, 10),
      })),
    });
    const { error } = await db.from("career_profiles").upsert(
      { user_id: userId, version: PROFILE_VERSION, base: profile, data: profile, built_at: PROFILE_BUILT_AT },
      { onConflict: "user_id" },
    );
    fail("upsert the Career Story", error);
  } else {
    const { error } = await db.from("career_profiles").delete().eq("user_id", userId);
    fail("clear the Career Story", error);
  }

  return userId;
}
