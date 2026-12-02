/**
 * Reads the Supabase session out of a saved Playwright browser state: the
 * state files that UI tests and Claude's browser sessions sign in with.
 */

/** The parts of a saved session needed to check it with the auth server. */
export interface SavedSession {
  accessToken: string;
  /** Unix seconds. */
  expiresAt: number;
}

// Supabase splits a long session cookie into sb-<ref>-auth-token.0, .1, ...
const AUTH_COOKIE = /^sb-.+-auth-token(?:\.(\d+))?$/;

/**
 * The session in `state`'s Supabase auth cookies for `host`, or null if there
 * are none or they can't be read.
 */
export function readSavedSession(state: unknown, host: string): SavedSession | null {
  const cookies = (state as { cookies?: unknown } | null)?.cookies;
  if (!Array.isArray(cookies)) return null;
  const parts = cookies
    .filter((c): c is { name: string; value: string; domain: string } => c?.domain === host && AUTH_COOKIE.test(c?.name))
    .map((c) => ({ index: Number(AUTH_COOKIE.exec(c.name)![1] ?? 0), value: c.value }))
    .sort((a, b) => a.index - b.index);
  if (parts.length === 0) return null;
  try {
    const encoded = parts.map((p) => p.value).join("").replace(/^base64-/, "");
    const session = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    if (typeof session.access_token !== "string" || typeof session.expires_at !== "number") return null;
    return { accessToken: session.access_token, expiresAt: session.expires_at };
  } catch {
    return null;
  }
}
