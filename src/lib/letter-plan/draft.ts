/**
 * Writing, editing and rewriting a Letter Plan's Draft. Like the rest of the
 * module, operations never throw. The Draft never updates itself: it's only
 * written when the user asks, and `planChangedSinceDraft` (in `draft-key.ts`) tells
 * when the plan changed since.
 */
import { draftPlanKey, type DraftSettings } from "./draft-key";
import { failure, type Draft, type Failure, type LetterPlanDeps, type LetterPlanResult } from "./letter-plan";
import { getLetterPlan, isComplete, updateLetterPlan } from "./lifecycle";

/** The most text a Draft can hold. */
export const MAX_DRAFT_LENGTH = 10_000;

/** What Claude writes a Draft from: only what the plan holds, so every claim is one a Highlight backs up. */
export interface DraftRequest extends DraftSettings {
  jobTitle: string | null;
  company: string | null;
  /** In the order chosen: each Highlight's Career Story line and the Requirement it proves. */
  highlights: { line: string; requirement: string }[];
  whyThisCompany: string;
  angle: string;
}

/** Writes a Draft's prose. */
export interface DraftWriter {
  write(request: DraftRequest): Promise<string>;
}

export interface DraftDeps extends LetterPlanDeps {
  writer: DraftWriter;
}

/** A request to write (or rewrite) the Draft. */
export interface WriteDraftRequest extends DraftSettings {
  /** The user confirmed replacing their edits to the Draft. */
  replaceEdits?: boolean;
}

const EDITED_MESSAGE = "This replaces your edits to the Draft. Confirm to rewrite it.";

/**
 * Now, or just after the Draft being replaced was written if that's not
 * earlier: `writtenAt` tells Drafts apart, so an edit to one is never saved
 * into the next (see `editDraft`).
 */
function writtenAfter(previous: Draft | null): string {
  const before = previous ? Date.parse(previous.writtenAt) : NaN;
  return new Date(Number.isNaN(before) ? Date.now() : Math.max(Date.now(), before + 1)).toISOString();
}

/** Whether writing now would replace the user's edits without their say-so. */
const replacesEdits = (draft: Draft | null, request: WriteDraftRequest) => !!draft?.edited && !request.replaceEdits;

/**
 * Writes the Job's Draft from its complete Letter Plan, with the Tone and
 * Length asked for, replacing any Draft it had. Refuses to replace a Draft
 * the user has edited unless the request confirms it.
 */
export async function writeDraft(deps: DraftDeps, jobId: string, request: WriteDraftRequest): Promise<LetterPlanResult> {
  const current = await getLetterPlan(deps, jobId);
  if (!current.ok) return current;
  const { plan } = current;
  if (!plan) return failure("not_found", "Make a Letter Plan for this Job first.");
  if (!isComplete(plan)) {
    return failure("incomplete_plan", "Choose two or three Highlights, Why this company and an Angle before writing a Draft.");
  }
  if (replacesEdits(plan.draft, request)) return failure("draft_edited", EDITED_MESSAGE);

  const settings: DraftSettings = { tone: request.tone, length: request.length };
  let text: string;
  try {
    text = (
      await deps.writer.write({
        jobTitle: current.jobTitle,
        company: current.company,
        highlights: plan.highlights.map((h) => ({ line: h.item.line, requirement: h.requirement.text })),
        whyThisCompany: plan.whyThisCompany!,
        angle: plan.angle!,
        ...settings,
      })
    ).trim();
  } catch (err) {
    console.error("Couldn't write a Draft", err);
    text = "";
  }
  if (!text) return failure("write_failed", "Couldn't write your Draft. Please try again.");

  // Keyed by the plan it was written from: if the plan changed meanwhile, the Draft says the plan changed since.
  const draft: Omit<Draft, "writtenAt"> = { text, ...settings, planKey: draftPlanKey(plan, settings), edited: false };
  return updateLetterPlan(deps, jobId, (latest) =>
    replacesEdits(latest.draft, request)
      ? failure("draft_edited", EDITED_MESSAGE)
      : { draft: { ...draft, writtenAt: writtenAfter(latest.draft) } },
  );
}

/** The user's edit to the Draft they're looking at. */
export interface EditDraftRequest {
  text: string;
  /** The `writtenAt` of the Draft the user edited. */
  writtenAt: string;
}

const REWRITTEN_MESSAGE = "Your Draft was rewritten, so this edit wasn't saved.";

/**
 * Saves the user's edit to the Job's Draft. Saving the same text isn't an
 * edit. Refused (`conflict`) if the Draft has been written again since the
 * one the user edited, so a late edit never replaces a newer Draft.
 */
export async function editDraft(deps: LetterPlanDeps, jobId: string, request: EditDraftRequest): Promise<LetterPlanResult> {
  const trimmed = request.text.trim();
  if (!trimmed) return failure("invalid_change", "A Draft can't be empty.");
  if (trimmed.length > MAX_DRAFT_LENGTH) {
    return failure("invalid_change", `A Draft can be at most ${MAX_DRAFT_LENGTH.toLocaleString("en-US")} characters.`);
  }
  const current = await getLetterPlan(deps, jobId);
  if (!current.ok) return current;
  if (!current.plan?.draft) return noDraft();

  return updateLetterPlan(deps, jobId, (plan) => {
    if (!plan.draft) return noDraft();
    if (plan.draft.writtenAt !== request.writtenAt) return failure("conflict", REWRITTEN_MESSAGE);
    if (plan.draft.text === trimmed) return {};
    return { draft: { ...plan.draft, text: trimmed, edited: true } };
  });
}

function noDraft(): Failure {
  return failure("not_found", "This Letter Plan has no Draft yet.");
}
