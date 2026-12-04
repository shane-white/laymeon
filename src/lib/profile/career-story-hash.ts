/**
 * A hash of the Career Story as Claude sees it, so a result built from it (a
 * Practice card's hint) can tell when the Career Story has changed since. It
 * changes exactly when the prompt text does: after a Rebuild that changed
 * something or a User change, but not when `updated_at` moves on its own.
 */
import { createHash } from "node:crypto";
import { formatCareerStoryForPrompt, itemLineKey, type CareerStoryRef } from "./for-prompt";
import type { CareerProfile } from "./schema";

export function careerStoryHash(profile: CareerProfile): string {
  return createHash("sha256").update(formatCareerStoryForPrompt(profile).text).digest("hex");
}

/** One Career Story item as Claude sees it, to keep a copy of and tell later whether it changed. */
export interface CareerStoryItem {
  /** e.g. "SQL · 4 yrs 6 mos". */
  label: string;
  /** The item's own line in the Career Story's prompt text (see `CareerStoryContext.lines`). */
  line: string;
  /** A hash of `line`: it changes when the item does, but not when other items change. */
  hash: string;
}

/** The item, or null if the Career Story has no item with that key in that section. */
export function careerStoryItem(profile: CareerProfile, section: CareerStoryRef["section"], key: string): CareerStoryItem | null {
  const { refs, lines } = formatCareerStoryForPrompt(profile);
  const line = lines.get(itemLineKey(section, key));
  const ref = [...refs.values()].find((r) => r.section === section && r.key === key);
  if (line === undefined || !ref) return null;
  return { label: ref.label, line, hash: createHash("sha256").update(line).digest("hex") };
}
