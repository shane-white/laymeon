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

/**
 * The version of `CareerStoryItem.hash`, its prefix. Hashes without it
 * (version 1, a hash of the item's prompt line) also changed with durations
 * counted to "present", so they can't tell whether the item changed.
 */
export const ITEM_HASH_VERSION = "v2";

/** Whether `hash` is a current-version item hash, so comparing it with one made now says whether the item changed. */
export const isCurrentItemHash = (hash: string) => hash.startsWith(`${ITEM_HASH_VERSION}:`);

/** One Career Story item as Claude sees it, to keep a copy of and tell later whether it changed. */
export interface CareerStoryItem {
  /** e.g. "SQL · 4 yrs 6 mos". */
  label: string;
  /** The item's own line in the Career Story's prompt text (see `CareerStoryContext.itemLines`). */
  line: string;
  /**
   * A hash of the item's own fields, prefixed with `ITEM_HASH_VERSION`. It
   * changes when the item does, but not when other items change or when
   * values worked out from the rest of the Career Story (durations counted to
   * "present", the jobs a skill is linked to) move.
   */
  hash: string;
}

/** The fields an item's hash is made from: what the item itself says, without derived values. */
function ownFields(profile: CareerProfile, section: CareerStoryRef["section"], key: string): unknown[] | undefined {
  const find = <T extends { key: string }>(items: T[]) => items.find((i) => i.key === key);
  switch (section) {
    case "position": {
      const p = find(profile.positions);
      return p && [p.title, p.employer, p.start, p.end, p.location, p.peopleManaged];
    }
    case "role": {
      const r = find(profile.roles);
      return r && [r.titleFamily];
    }
    case "skill": {
      const s = find(profile.skills);
      return s && [s.name, s.aliases, s.monthsOverride];
    }
    case "accomplishment": {
      const a = find(profile.accomplishments);
      return a && [a.text, a.metric];
    }
    case "education": {
      const e = find(profile.education);
      return e && [e.school, e.degree, e.field, e.start, e.end];
    }
    case "certification": {
      const c = find(profile.certifications);
      return c && [c.name, c.issuer, c.issued, c.expires];
    }
    case "language": {
      const l = find(profile.languages);
      return l && [l.language, l.level];
    }
  }
}

/** The item, or null if the Career Story has no item with that key in that section. */
export function careerStoryItem(profile: CareerProfile, section: CareerStoryRef["section"], key: string): CareerStoryItem | null {
  const { refs, itemLines } = formatCareerStoryForPrompt(profile);
  const line = itemLines.get(itemLineKey(section, key));
  const ref = [...refs.values()].find((r) => r.section === section && r.key === key);
  const fields = ownFields(profile, section, key);
  if (line === undefined || !ref || !fields) return null;
  const digest = createHash("sha256").update(JSON.stringify([section, ...fields])).digest("hex");
  return { label: ref.label, line, hash: `${ITEM_HASH_VERSION}:${digest}` };
}
