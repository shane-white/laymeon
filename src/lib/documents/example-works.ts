/**
 * Adding a written Example Work from another feature (a Tailoring gap, or
 * "Add something new" in a Letter Plan): the seam those features add it
 * through, and its production adapter.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { documentDeps } from "./deps";
import { addWrittenExampleWork } from "./lifecycle";

/** A written Example Work, as the user gives it. */
export interface ExampleWorkInput {
  title: string;
  description: string;
}

/** The outcome of adding an Example Work. */
export type AddedExampleWork =
  | { ok: true; documentId: string; title: string }
  /** `invalid`: the user can fix it (for example, too long, or too many Example Works). */
  | { ok: false; invalid: boolean; message: string };

/** Adds the signed-in user's written Example Works (which requests a Rebuild). */
export interface ExampleWorks {
  add(input: ExampleWorkInput): Promise<AddedExampleWork>;
}

/** Adds written Example Works through the Document lifecycle, which requests a Rebuild in the background. */
export function documentExampleWorks(supabase: SupabaseClient, userId: string): ExampleWorks {
  return {
    async add(input) {
      const result = await addWrittenExampleWork(documentDeps(supabase, userId), input);
      if (!result.ok) {
        return { ok: false, invalid: result.kind === "invalid" || result.kind === "limit_reached", message: result.message };
      }
      const [document] = result.documents;
      return { ok: true, documentId: document.id, title: document.display_name };
    },
  };
}
