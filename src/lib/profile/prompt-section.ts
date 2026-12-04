import { formatCareerStoryForPrompt } from "./for-prompt";
import type { CareerProfile } from "./schema";

/**
 * The Career Story (with the user's removals left out) as a prompt section,
 * or null when there's none to give. A problem loading it is logged and
 * leaves it out, so it never stops the request that wanted it.
 *
 * @param purpose What it's for, in the log line: "Couldn't load the Career Story for <purpose>".
 */
export async function careerStoryPromptSection(
  load: () => Promise<CareerProfile | null>,
  purpose: string,
): Promise<string | null> {
  let profile: CareerProfile | null;
  try {
    profile = await load();
  } catch (err) {
    console.error(`Couldn't load the Career Story for ${purpose}`, err);
    return null;
  }
  const text = profile && formatCareerStoryForPrompt(profile).text;
  if (!text) return null;
  return `## Career Story (not the resume)
Built from all the user's documents and their own edits. Items marked "(stated by the candidate)" are the candidate's own statement rather than read from a document. Don't mention its item IDs (P1, S3…).

${text}`;
}
