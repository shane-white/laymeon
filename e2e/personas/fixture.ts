/**
 * The shape of a persona's fixture: the baseline its account is reset to
 * before every test run. Keep fixture content fictional: Job listings are
 * readable by every account.
 */
import type { z } from "zod";
import type { careerProfileSchema } from "../../src/lib/profile/schema";

export type JobStatus = "interested" | "applied" | "interviewing" | "closed";

export interface FixtureDocument {
  /** Stable within the persona: the Document's ID is derived from it. Don't rename it. */
  key: string;
  type: "resume" | "cover_letter";
  displayName: string;
  targetRole: string | null;
  isDefault: boolean;
  /** The uploaded file, relative to the repo root. */
  file: string;
  mimeType: string;
  /** The text the app shows and reads for the file, relative to the repo root. Keep it in step with `file`. */
  markdown: string;
}

export interface FixtureJob {
  /** Stable within the persona: the Job's IDs are derived from it. Don't rename it. */
  key: string;
  title: string;
  company: string;
  status: JobStatus;
  url: string | null;
  location: string | null;
  salary: string | null;
  workArrangement: "on_site" | "hybrid" | "remote" | null;
  seniorityLevel: "intern" | "junior" | "mid" | "senior" | "staff" | "principal" | "lead" | "manager" | "director" | "vp" | "executive" | null;
  /** The job description, in markdown. */
  description: string;
}

/** The Career Story, without the fields the seed fills in from the Documents. */
export type FixtureProfile = Omit<z.input<typeof careerProfileSchema>, "version" | "builtAt" | "sources">;

export interface PersonaFixture {
  /** Listed in the order they're shown. */
  documents: FixtureDocument[];
  /** Listed in the order they're shown in the Jobs list, top first. */
  jobs: FixtureJob[];
  /** Null for an account with no Career Story yet. */
  profile: FixtureProfile | null;
}
