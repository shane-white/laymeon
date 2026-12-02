/**
 * Shared by the npm run e2e:* scripts: loads .env.local, reads persona names
 * from the command line (every persona when there are none), runs the action
 * for each in turn, and exits with the error's message if one fails.
 */
import { PERSONA_NAMES, isPersonaName, type PersonaName } from "../e2e/personas";
import { loadEnvLocal } from "../e2e/support/env";

export function runForPersonas(action: (persona: PersonaName) => Promise<void>): void {
  async function main() {
    loadEnvLocal();
    const names = process.argv.slice(2);
    const unknown = names.filter((n) => !isPersonaName(n));
    if (unknown.length > 0) throw new Error(`Unknown persona: ${unknown.join(", ")}. Known: ${PERSONA_NAMES.join(", ")}`);
    const personas = names.length > 0 ? names.filter(isPersonaName) : PERSONA_NAMES;
    for (const persona of personas) await action(persona);
  }

  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
