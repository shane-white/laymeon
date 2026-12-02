/**
 * The test personas: named test accounts that UI tests and Claude's browser
 * sessions sign in as. To add one, add a fixture under `e2e/personas/<name>/`
 * and one line here. Its email is derived from E2E_EMAIL, so no new env vars.
 */
import { defaultPersona } from "./default/fixture";
import type { PersonaFixture } from "./fixture";

export const PERSONAS = {
  default: defaultPersona,
} satisfies Record<string, PersonaFixture>;

export type PersonaName = keyof typeof PERSONAS;

export const PERSONA_NAMES = Object.keys(PERSONAS) as PersonaName[];

export function isPersonaName(name: string): name is PersonaName {
  return Object.hasOwn(PERSONAS, name);
}
