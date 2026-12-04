/** The bodies of requests to the Draft route. Responses are sent with `letterPlanResponse`. */
import { z } from "zod";
import type { EditDraftRequest, WriteDraftRequest } from "./draft";

/** Write (or rewrite) the Draft. `replaceEdits` confirms replacing the user's edits. */
export const writeDraftRequestSchema = z.object({
  tone: z.enum(["warm", "direct", "formal"]),
  length: z.enum(["short", "standard"]),
  replaceEdits: z.boolean().optional(),
}) satisfies z.ZodType<WriteDraftRequest>;

/** Save the user's edit to the Draft written at `writtenAt`. */
export const editDraftRequestSchema = z.object({ text: z.string(), writtenAt: z.string().min(1) }) satisfies z.ZodType<EditDraftRequest>;
