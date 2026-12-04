/** Sends a Letter Plan operation's result from a route, and reads what routes are sent. */
import { NextResponse } from "next/server";
import { z } from "zod";
import { profileSectionSchema } from "@/lib/profile/schema";
import type { EditDraftRequest, WriteDraftRequest } from "./draft";
import type {
  FailureKind,
  LetterPlanChange,
  LetterPlanResult,
  LetterPlanState,
  SomethingNewInput,
  WriteAgainRequest,
} from "./letter-plan";

/** What a successful Letter Plan request sends back. */
export type LetterPlanResponse = Omit<LetterPlanState, "ok">;

/** The body of a request to change one part of the plan (see `LetterPlanChange`). */
export const changeRequestSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("add_highlight"),
    section: z.union([profileSectionSchema, z.literal("role")]),
    key: z.string().min(1),
    requirement: z.string().min(1),
  }),
  z.object({ kind: z.literal("remove_highlight"), highlightId: z.string().min(1) }),
  z.object({ kind: z.literal("remove_pending_highlight"), documentId: z.string().min(1) }),
  z.object({ kind: z.literal("why_this_company"), text: z.string() }),
  z.object({ kind: z.literal("angle"), text: z.string() }),
]) satisfies z.ZodType<LetterPlanChange>;

/** The body of a request to write options or candidates: `{ again? }` (see `WriteAgainRequest`). */
export const againRequestSchema = z.object({ again: z.boolean().optional() }) satisfies z.ZodType<WriteAgainRequest>;

/** Write (or rewrite) the Draft. `replaceEdits` confirms replacing the user's edits. */
export const writeDraftRequestSchema = z.object({
  tone: z.enum(["warm", "direct", "formal"]),
  length: z.enum(["short", "standard"]),
  replaceEdits: z.boolean().optional(),
}) satisfies z.ZodType<WriteDraftRequest>;

/** Save the user's edit to the Draft written at `writtenAt`. */
export const editDraftRequestSchema = z.object({ text: z.string(), writtenAt: z.string().min(1) }) satisfies z.ZodType<EditDraftRequest>;

/** "Add something new": the Example Work, and the text of the Match Report Requirement it shows. */
export const somethingNewRequestSchema = z.object({
  title: z.string(),
  description: z.string(),
  requirement: z.string().min(1),
}) satisfies z.ZodType<SomethingNewInput>;

const STATUS: Record<FailureKind, number> = {
  not_found: 404,
  no_match_report: 409,
  invalid_change: 400,
  load_failed: 500,
  save_failed: 500,
  conflict: 409,
  incomplete_plan: 409,
  draft_edited: 409,
  write_failed: 502,
  suggest_failed: 502,
};

/** A success is sent as a `LetterPlanResponse`; a failure as `{ error, kind }` with the status for its kind. */
export function letterPlanResponse(result: LetterPlanResult): NextResponse {
  if (!result.ok) {
    return NextResponse.json({ error: result.message, kind: result.kind }, { status: STATUS[result.kind] });
  }
  const { plan, earlierVersion, startBlocker, jobTitle, company } = result;
  return NextResponse.json({ plan, earlierVersion, startBlocker, jobTitle, company } satisfies LetterPlanResponse);
}
