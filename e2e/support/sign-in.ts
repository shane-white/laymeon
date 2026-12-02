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
import { createClient } from "@supabase/supabase-js";
import { readSavedSession, type SavedSession } from "../../src/lib/e2e/saved-session";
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

/** The session saved for the persona, or null if there's no state file or it's for another host. */
function savedSession(persona: PersonaName): SavedSession | null {
  let state: unknown;
  try {
    state = JSON.parse(readFileSync(authStatePath(persona), "utf8"));
  } catch {
    return null;
  }
  return readSavedSession(state, new URL(baseUrl()).hostname);
}

/** A Supabase client that keeps no session of its own. */
function anonClient() {
  return createClient(requireEnv("NEXT_PUBLIC_SUPABASE_URL"), requireEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/**
 * Signs the persona in again unless its saved session has at least five
 * minutes left and the auth server still accepts it. Returns true if it
 * signed in.
 */
export async function ensureSignedIn(persona: PersonaName): Promise<boolean> {
  const session = savedSession(persona);
  if (session && session.expiresAt - 300 > Date.now() / 1000) {
    const { error } = await anonClient().auth.getUser(session.accessToken);
    if (!error) return false;
  }
  await signInPersona(persona);
  return true;
}

/**
 * True if the persona's account accepts E2E_PASSWORD. Signs in with a
 * throwaway session and ends only that one, so saved sessions stay valid.
 */
export async function passwordWorks(persona: PersonaName): Promise<boolean> {
  const client = anonClient();
  const { error } = await client.auth.signInWithPassword({ email: emailOf(persona), password: requireEnv("E2E_PASSWORD") });
  if (error) return false;
  await client.auth.signOut({ scope: "local" });
  return true;
}
