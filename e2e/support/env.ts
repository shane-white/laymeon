import { existsSync } from "node:fs";
import path from "node:path";

/** Loads .env.local into process.env. Next loads it for the app; Playwright and the e2e scripts call this. */
export function loadEnvLocal(): void {
  if (existsSync(".env.local")) process.loadEnvFile(".env.local");
}

export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is missing. Set it in .env.local (see .env.example).`);
  return value;
}

/** The local dev server. */
export const LOCAL_URL = "http://localhost:3000";

/** Where the app under test runs: E2E_BASE_URL, or the local dev server. */
export function baseUrl(): string {
  return process.env.E2E_BASE_URL || LOCAL_URL;
}

/** The saved sign-in state for a persona. Gitignored. */
export function authStatePath(persona: string): string {
  return path.join("e2e", ".auth", `${persona}.json`);
}
