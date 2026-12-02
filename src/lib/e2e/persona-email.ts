/**
 * Email addresses of test personas: the accounts UI tests and Claude's browser
 * sessions sign in as. See docs/adr/0001-e2e-tests-use-production-database.md.
 */

/** The address split at its plus tag, or null if it has none. */
function splitPlusTag(email: string): { local: string; tag: string; domain: string } | null {
  const match = /^([^+@\s]+)\+([^+@\s]+)(@[^@\s]+)$/.exec(email.trim());
  return match ? { local: match[1], tag: match[2], domain: match[3] } : null;
}

/** True if `tag` is `suffix` or ends in `-<suffix>`, compared without case. */
function tagEndsIn(tag: string, suffix: string): boolean {
  const t = tag.toLowerCase();
  return t === suffix || t.endsWith(`-${suffix}`);
}

/**
 * A persona's email: the base address with `-<persona>` added to its plus tag,
 * so `you+e2e@…` becomes `you+e2e-default@…`. Throws if the base address's tag
 * doesn't end in `e2e`.
 */
export function personaEmail(baseEmail: string, persona: string): string {
  const parts = splitPlusTag(baseEmail);
  if (!parts || !tagEndsIn(parts.tag, "e2e")) {
    throw new Error("E2E_EMAIL must have a plus tag ending in e2e, such as you+e2e@example.com");
  }
  return `${parts.local}+${parts.tag}-${persona}${parts.domain}`;
}

/**
 * True if `email` belongs to `persona`: its plus tag ends in `e2e-<persona>`.
 * Guards anything that writes or deletes with the admin client.
 */
export function isPersonaEmail(email: string, persona: string): boolean {
  const parts = splitPlusTag(email);
  return !!parts && persona.length > 0 && tagEndsIn(parts.tag, `e2e-${persona.toLowerCase()}`);
}
