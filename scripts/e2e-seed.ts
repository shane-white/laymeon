/**
 * npm run e2e:seed [persona ...]
 *
 * Creates the test personas' accounts if they're missing, resets them to their
 * fixtures and saves a fresh sign-in to e2e/.auth/<persona>.json. With no
 * names it does every persona. Playwright's global setup does the same before
 * each test run.
 */
import { loadEnvLocal } from "../e2e/support/env";
import { PERSONA_NAMES, isPersonaName } from "../e2e/personas";
import { seedPersona } from "../e2e/support/seed";
import { signInPersona } from "../e2e/support/sign-in";

async function main() {
  loadEnvLocal();
  const names = process.argv.slice(2);
  const unknown = names.filter((n) => !isPersonaName(n));
  if (unknown.length > 0) throw new Error(`Unknown persona: ${unknown.join(", ")}. Known: ${PERSONA_NAMES.join(", ")}`);
  const personas = names.length > 0 ? names.filter(isPersonaName) : PERSONA_NAMES;
  for (const persona of personas) {
    await seedPersona(persona);
    const file = await signInPersona(persona);
    console.log(`${persona}: reset to its fixture, signed in to ${file}`);
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
