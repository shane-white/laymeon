/**
 * npm run e2e:auth [persona ...]
 *
 * Makes sure e2e/.auth/<persona>.json holds a session the auth server accepts
 * with at least five minutes left, signing in again if not. Doesn't touch the
 * account's data: use npm run e2e:seed for that. With no names it does every
 * persona.
 */
import { authStatePath } from "../e2e/support/env";
import { ensureSignedIn } from "../e2e/support/sign-in";
import { runForPersonas } from "./e2e-cli";

runForPersonas(async (persona) => {
  const signedIn = await ensureSignedIn(persona);
  console.log(`${persona}: ${signedIn ? "signed in to" : "still signed in at"} ${authStatePath(persona)}`);
});
