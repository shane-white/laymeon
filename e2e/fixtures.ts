/**
 * The `test` every spec imports. It signs in as a persona (`default` unless the
 * spec says `test.use({ persona: "<name>" })`) and, after each test, deletes
 * the rows that test marked `[e2e]`. Call `cleanup()` to delete them sooner.
 */
import { test as base } from "@playwright/test";
import type { PersonaName } from "./personas";
import { personaUserId } from "./support/admin";
import { cleanupE2eRows, type CleanupResult } from "./support/cleanup";
import { authStatePath } from "./support/env";

export { expect } from "@playwright/test";
export { E2E_MARK } from "./support/cleanup";

interface PersonaFixtures {
  /** Which persona the test signs in as. */
  persona: PersonaName;
  /** The persona's user ID. */
  personaUserId: string;
  /** Deletes the persona's rows marked `[e2e]`. Also runs after every test. */
  cleanup: () => Promise<CleanupResult>;
}

// Fixture bodies name the callback `provide`, not Playwright's usual `use`, so the React hooks lint rule leaves them alone.
export const test = base.extend<PersonaFixtures>({
  persona: ["default", { option: true }],
  storageState: async ({ persona }, provide) => {
    await provide(authStatePath(persona));
  },
  personaUserId: async ({ persona }, provide) => {
    await provide(await personaUserId(persona));
  },
  cleanup: async ({ personaUserId }, provide) => {
    const cleanup = () => cleanupE2eRows(personaUserId);
    await provide(cleanup);
    await cleanup();
  },
});
