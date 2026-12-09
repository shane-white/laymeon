/**
 * The Letter Plan and its Draft as context for the Job chat (LAY-195), so it
 * can coach on them. The chat reads them only; it has no tools to change them.
 */
import { planChangedSinceDraft } from "./draft-key";
import {
  MAX_HIGHLIGHTS,
  MIN_HIGHLIGHTS,
  type DraftLength,
  type DraftTone,
  type EarlierVersion,
  type HighlightChange,
  type HighlightRequirement,
  type LetterPlan,
  type LetterPlanState,
} from "./letter-plan";

const NOT_CHOSEN = "Not chosen yet.";

const HIGHLIGHT_CHANGES: Record<HighlightChange, string> = {
  item_changed: "its Career Story item has changed since",
  item_gone: "its Career Story item is gone",
  requirement_gone: "the Match Report no longer has its Requirement",
};

const TONES: Record<DraftTone, string> = { warm: "Warm", direct: "Direct", formal: "Formal" };
const LENGTHS: Record<DraftLength, string> = { short: "Short (about 200 words)", standard: "Standard (about 350 words)" };

/** Why the plan is an Earlier version, or nothing if it isn't. */
function earlierVersionBlock(earlier: EarlierVersion | null): string[] {
  if (!earlier) return [];
  const lines = ["This Letter Plan (and its Draft) is an Earlier version:"];
  if (earlier.matchReportRerun) lines.push("- The Match Report has been rerun since the plan was made.");
  if (earlier.resumeSwitched) {
    lines.push("- The Job has switched Resume since the plan was made, so the plan was made from another Resume's Match Report.");
  }
  if (Object.keys(earlier.highlights).length) {
    lines.push("- Some Highlights differ from what they were chosen from (marked below).");
  }
  lines.push("The user's choices are kept; they can review the plan in the Cover Letter tab.");
  return [lines.join("\n")];
}

function requirementLine(requirement: HighlightRequirement): string {
  return `"${requirement.text}" (${requirement.importance.replace("_", " ")}, ${requirement.category})`;
}

function highlightsBlock(plan: LetterPlan, earlier: EarlierVersion | null): string {
  const lines = ["### Highlights"];
  if (!plan.highlights.length) {
    lines.push(`None chosen yet (a complete plan has ${MIN_HIGHLIGHTS} or ${MAX_HIGHLIGHTS}).`);
  }
  plan.highlights.forEach((h, i) => {
    const changes = earlier?.highlights[h.id];
    const mark = changes?.length ? ` [Earlier version: ${changes.map((c) => HIGHLIGHT_CHANGES[c]).join("; ")}]` : "";
    lines.push(`${i + 1}. ${h.item.line}${mark}\n   Proves: ${requirementLine(h.requirement)}`);
  });
  const waiting = plan.pendingHighlights.filter((p) => !p.outcome);
  if (waiting.length) {
    lines.push(
      "Example Work the user just added from the plan:",
      ...waiting.map(
        (p) => `- ${p.title}, for "${p.requirement.text}": becomes a Highlight when the Career Story Rebuild finishes.`,
      ),
    );
  }
  return lines.join("\n");
}

function draftSection(plan: LetterPlan): string {
  const { draft } = plan;
  if (!draft) return "## Draft\nNo Draft yet.";
  const notes = [`Tone: ${TONES[draft.tone]}. Length: ${LENGTHS[draft.length]}.`];
  if (draft.edited) notes.push("The user has edited it since it was written.");
  notes.push(
    planChangedSinceDraft(plan)
      ? "The plan has changed since it was written, so it may not match the plan above."
      : "Written from the plan as it is now.",
  );
  // Keeps the Draft's text from closing its block early.
  const text = draft.text.replace(/<\s*\/?\s*draft\b/gi, (tag) => tag.replace("<", "&lt;"));
  return `## Draft\n${notes.join(" ")}\n<draft>\n${text}\n</draft>`;
}

/** The Job's Letter Plan and its Draft, as system prompt sections: `## Letter Plan`, then `## Draft` if there's a plan. */
export function formatLetterPlanForChat({ plan, earlierVersion }: Pick<LetterPlanState, "plan" | "earlierVersion">): string {
  if (!plan) {
    return "## Letter Plan\nThis Job has no Letter Plan yet.";
  }
  const sections = [
    "## Letter Plan",
    ...earlierVersionBlock(earlierVersion),
    highlightsBlock(plan, earlierVersion),
    `### Why this company\n${plan.whyThisCompany ?? NOT_CHOSEN}`,
    `### Angle\n${plan.angle ?? NOT_CHOSEN}`,
  ];
  return [sections.join("\n\n"), draftSection(plan)].join("\n\n");
}
