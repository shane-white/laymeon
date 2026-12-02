/**
 * Before every run: reset each persona's account to its fixture and sign it in
 * fresh, so tests start from the baseline with a session that lasts the run.
 */
import { PERSONA_NAMES } from "./personas";
import { seedPersona } from "./support/seed";
import { signInPersona } from "./support/sign-in";

export default async function globalSetup(): Promise<void> {
  for (const persona of PERSONA_NAMES) {
    await seedPersona(persona);
    await signInPersona(persona);
  }
}
