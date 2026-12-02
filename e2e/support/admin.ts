/**
 * The Supabase admin client and the persona guard. The admin client bypasses
 * RLS, so every query made with it must filter on a persona's user ID that
 * `assertPersonaUser` has checked.
 */
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import { isPersonaEmail, personaEmail } from "../../src/lib/e2e/persona-email";
import { PERSONA_NAMES, type PersonaName } from "../personas";
import { requireEnv } from "./env";

let client: SupabaseClient | null = null;

export function adminClient(): SupabaseClient {
  client ??= createClient(requireEnv("NEXT_PUBLIC_SUPABASE_URL"), requireEnv("SUPABASE_SECRET_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return client;
}

/** Throws if a Supabase call returned an error, saying what it was doing. */
export function fail(what: string, error: { message: string } | null): void {
  if (error) throw new Error(`Failed to ${what}: ${error.message}`);
}

export function emailOf(persona: PersonaName): string {
  return personaEmail(requireEnv("E2E_EMAIL"), persona);
}

/** The persona whose account `userId` is. Throws for any other account. */
export async function assertPersonaUser(userId: string): Promise<PersonaName> {
  const { data, error } = await adminClient().auth.admin.getUserById(userId);
  if (error || !data.user) throw new Error(`Refusing to touch user ${userId}: no such account`);
  const email = data.user.email ?? "";
  const persona = PERSONA_NAMES.find((name) => isPersonaEmail(email, name));
  if (!persona) throw new Error(`Refusing to touch user ${userId}: not a test persona`);
  return persona;
}

/** The persona's account, or null if it hasn't been created. */
export async function findPersonaUser(persona: PersonaName): Promise<User | null> {
  const email = emailOf(persona).toLowerCase();
  const admin = adminClient().auth.admin;
  for (let page = 1; ; page++) {
    const { data, error } = await admin.listUsers({ page, perPage: 1000 });
    if (error) throw new Error(`Failed to list users: ${error.message}`);
    const user = data.users.find((u) => u.email?.toLowerCase() === email);
    if (user) return user;
    if (data.users.length < 1000) return null;
  }
}

/** The persona's user ID. Throws if the account doesn't exist yet. */
export async function personaUserId(persona: PersonaName): Promise<string> {
  const user = await findPersonaUser(persona);
  if (!user) throw new Error(`No account for persona "${persona}". Run npm run e2e:seed.`);
  return user.id;
}
