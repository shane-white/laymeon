/**
 * Signs a persona in and saves the browser state (Supabase's auth cookies) to
 * e2e/.auth/<persona>.json, for Playwright tests and browser sessions.
 *
 * Signs in from Node with @supabase/ssr, the same library the app reads the
 * cookies with, so it needs no running app.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createServerClient } from "@supabase/ssr";
import type { PersonaName } from "../personas";
import { emailOf } from "./admin";
import { authStatePath, baseUrl, requireEnv } from "./env";

interface StateCookie {
  name: string;
  value: string;
  domain: string;
  path: string;
  expires: number;
  httpOnly: boolean;
  secure: boolean;
  sameSite: "Lax" | "Strict" | "None";
}

/** Signs the persona in and writes its state file. Returns the file's path. */
export async function signInPersona(persona: PersonaName): Promise<string> {
  const jar = new Map<string, string>();
  const supabase = createServerClient(requireEnv("NEXT_PUBLIC_SUPABASE_URL"), requireEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"), {
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (cookies) => {
        for (const { name, value } of cookies) {
          if (value) jar.set(name, value);
          else jar.delete(name);
        }
      },
    },
  });
  const { error } = await supabase.auth.signInWithPassword({ email: emailOf(persona), password: requireEnv("E2E_PASSWORD") });
  if (error) throw new Error(`Sign-in failed for persona "${persona}": ${error.message}. Run npm run e2e:seed to create or reset it.`);

  // The cookies are written from an auth event that runs just after sign-in resolves.
  for (let i = 0; i < 50 && jar.size === 0; i++) await new Promise((r) => setTimeout(r, 20));
  if (jar.size === 0) throw new Error(`Sign-in for persona "${persona}" produced no cookies`);

  const url = new URL(baseUrl());
  const yearFromNow = Math.floor(Date.now() / 1000) + 365 * 24 * 60 * 60;
  const cookies: StateCookie[] = [...jar].map(([name, value]) => ({
    name,
    value,
    domain: url.hostname,
    path: "/",
    expires: yearFromNow,
    httpOnly: false,
    secure: url.protocol === "https:",
    sameSite: "Lax",
  }));

  const file = authStatePath(persona);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify({ cookies, origins: [] }, null, 2));
  return file;
}

/**
 * When the session saved for the persona expires (Unix seconds), or null if
 * there's no state file or it's for another host.
 */
export function savedSessionExpiry(persona: PersonaName): number | null {
  let state: { cookies: StateCookie[] };
  try {
    state = JSON.parse(readFileSync(authStatePath(persona), "utf8"));
  } catch {
    return null;
  }
  const host = new URL(baseUrl()).hostname;
  // Supabase splits a long session cookie into sb-<ref>-auth-token.0, .1, ...
  const parts = state.cookies
    .filter((c) => c.domain === host && /^sb-.+-auth-token(\.\d+)?$/.test(c.name))
    .sort((a, b) => a.name.localeCompare(b.name, "en", { numeric: true }));
  if (parts.length === 0) return null;
  try {
    const encoded = parts.map((c) => c.value).join("").replace(/^base64-/, "");
    const session = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    return typeof session.expires_at === "number" ? session.expires_at : null;
  } catch {
    return null;
  }
}

/**
 * Signs the persona in again unless its saved session has at least five
 * minutes left. Returns true if it signed in.
 */
export async function ensureSignedIn(persona: PersonaName): Promise<boolean> {
  const expiry = savedSessionExpiry(persona);
  if (expiry !== null && expiry - 300 > Date.now() / 1000) return false;
  await signInPersona(persona);
  return true;
}
