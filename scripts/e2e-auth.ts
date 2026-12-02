/**
 * npm run e2e:auth [persona ...]
 *
 * Makes sure e2e/.auth/<persona>.json holds a session with at least five
 * minutes left, signing in again if not. Doesn't touch the account's data:
 * use npm run e2e:seed for that. With no names it does every persona.
 */
import { authStatePath, loadEnvLocal } from "../e2e/support/env";
import { PERSONA_NAMES, isPersonaName } from "../e2e/personas";
import { ensureSignedIn } from "../e2e/support/sign-in";

async function main() {
  loadEnvLocal();
  const names = process.argv.slice(2);
  const unknown = names.filter((n) => !isPersonaName(n));
  if (unknown.length > 0) throw new Error(`Unknown persona: ${unknown.join(", ")}. Known: ${PERSONA_NAMES.join(", ")}`);
  const personas = names.length > 0 ? names.filter(isPersonaName) : PERSONA_NAMES;
  for (const persona of personas) {
    const signedIn = await ensureSignedIn(persona);
    console.log(`${persona}: ${signedIn ? "signed in to" : "still signed in at"} ${authStatePath(persona)}`);
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
