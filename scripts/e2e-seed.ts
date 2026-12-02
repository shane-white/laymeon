/**
 * npm run e2e:seed [persona ...]
 *
 * Creates the test personas' accounts if they're missing, resets them to their
 * fixtures and saves a fresh sign-in to e2e/.auth/<persona>.json. With no
 * names it does every persona. Playwright's global setup does the same before
 * each test run.
 */
import { seedPersona } from "../e2e/support/seed";
import { signInPersona } from "../e2e/support/sign-in";
import { runForPersonas } from "./e2e-cli";

runForPersonas(async (persona) => {
  await seedPersona(persona);
  const file = await signInPersona(persona);
  console.log(`${persona}: reset to its fixture, signed in to ${file}`);
});
