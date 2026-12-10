/**
 * What the Job's header says about the Next step: the line explaining why,
 * and its button's label. `busy`: the step is under way, so the button is
 * shown disabled.
 */
import { plural } from "@/lib/utils";
import type { NextStep } from "./route";

export interface NextStepCopy {
  explanation: string;
  action: string;
  busy: boolean;
}

function copy(explanation: string, action: string, busy = false): NextStepCopy {
  return { explanation, action, busy };
}

/** "2 cards to practice more · 5 not tried yet." Counts of zero are left out. */
function practiceCounts(practiceMore: number, notTriedYet: number): string {
  const parts = [
    practiceMore > 0 && `${plural(practiceMore, "card")} to practice more`,
    notTriedYet > 0 && (practiceMore > 0 ? `${notTriedYet} not tried yet` : `${plural(notTriedYet, "card")} not tried yet`),
  ].filter(Boolean);
  return `${parts.join(" · ")}.`;
}

export function nextStepCopy(step: NextStep): NextStepCopy {
  switch (step.kind) {
    case "add_resume":
      return copy("Upload a resume to see how it matches this job.", "Add a resume");
    case "run_match":
      return copy("Let's compare how this resume will match for recruiters.", "Analyze resume");
    case "match_running":
      return copy("Comparing your resume with this job…", "Analyzing…", true);
    case "match_failed":
      return copy("The match analysis didn't finish.", "Try again");
    case "rerun_match":
      return copy("Your resume has changed since this match was run.", "Rerun resume match");
    case "start_tailoring":
      return copy(`${plural(step.toStrengthen, "Requirement")} to strengthen.`, "Tailor your resume");
    case "preparing_suggestions":
      return copy("Writing Suggestions for your resume…", "Preparing Suggestions…", true);
    case "work_through_suggestions":
      return copy(`${plural(step.count, "Suggestion")} to decide.`, "Continue tailoring");
    case "update_tailoring":
      return copy("The match has changed since these Suggestions were made.", "Update tailoring");
    case "mark_as_applied":
      return copy(
        step.reason === "nothing_to_tailor" ? "Your resume already meets every must-have." : "Your resume is ready for this job.",
        "Mark as applied",
      );
    case "prepare_for_interview":
      return copy("Research the company and practice likely questions.", "Prepare for the interview");
    case "practice":
      if (step.allFeelGood) return copy("Every card feels good. Run a quick mix to stay sharp.", "Practice");
      if (step.practiceMore === 0 && step.notTriedYet === 0) return copy("Practice likely questions with a quick mix.", "Practice");
      return copy(practiceCounts(step.practiceMore, step.notTriedYet), "Practice");
  }
}
