import { describe, expect, it } from "vitest";
import { nextStepCopy } from "./next-step-copy";

describe("nextStepCopy", () => {
  it("explains each Match Stop step", () => {
    expect(nextStepCopy({ kind: "add_resume" })).toEqual({
      explanation: "Upload a resume to see how it matches this job.",
      action: "Add a resume",
      busy: false,
    });
    expect(nextStepCopy({ kind: "run_match" })).toEqual({
      explanation: "Let's compare how this resume will match for recruiters.",
      action: "Analyze resume",
      busy: false,
    });
    expect(nextStepCopy({ kind: "match_running" })).toEqual({
      explanation: "Comparing your resume with this job…",
      action: "Analyzing…",
      busy: true,
    });
    expect(nextStepCopy({ kind: "match_failed" })).toEqual({
      explanation: "The match analysis didn't finish.",
      action: "Try again",
      busy: false,
    });
    expect(nextStepCopy({ kind: "rerun_match" })).toEqual({
      explanation: "Your resume has changed since this match was run.",
      action: "Rerun resume match",
      busy: false,
    });
  });

  it("explains each Tailoring step, with its counts", () => {
    expect(nextStepCopy({ kind: "start_tailoring", toStrengthen: 3 })).toEqual({
      explanation: "3 Requirements to strengthen.",
      action: "Tailor your resume",
      busy: false,
    });
    expect(nextStepCopy({ kind: "start_tailoring", toStrengthen: 1 }).explanation).toBe("1 Requirement to strengthen.");
    expect(nextStepCopy({ kind: "start_tailoring", toStrengthen: 0 })).toEqual({
      explanation: "Tailoring can sharpen your resume for this job.",
      action: "Tailor your resume",
      busy: false,
    });
    expect(nextStepCopy({ kind: "preparing_suggestions" })).toEqual({
      explanation: "Writing Suggestions for your resume…",
      action: "Preparing Suggestions…",
      busy: true,
    });
    expect(nextStepCopy({ kind: "work_through_suggestions", count: 4 })).toEqual({
      explanation: "4 Suggestions to decide.",
      action: "Continue tailoring",
      busy: false,
    });
    expect(nextStepCopy({ kind: "work_through_suggestions", count: 1 }).explanation).toBe("1 Suggestion to decide.");
    expect(nextStepCopy({ kind: "update_tailoring" })).toEqual({
      explanation: "The match has changed since these Suggestions were made.",
      action: "Update tailoring",
      busy: false,
    });
  });

  it("explains Mark as applied by why the resume is ready", () => {
    expect(nextStepCopy({ kind: "mark_as_applied", reason: "tailored" })).toEqual({
      explanation: "Your resume is ready for this job.",
      action: "Mark as applied",
      busy: false,
    });
    expect(nextStepCopy({ kind: "mark_as_applied", reason: "nothing_to_tailor" }).explanation).toBe(
      "Your resume already meets every must-have.",
    );
  });

  it("explains preparing for the interview", () => {
    expect(nextStepCopy({ kind: "prepare_for_interview" })).toEqual({
      explanation: "Research the company and practice likely questions.",
      action: "Prepare for the interview",
      busy: false,
    });
  });

  it("counts the Practice cards to practice more and not tried yet", () => {
    expect(nextStepCopy({ kind: "practice", practiceMore: 2, notTriedYet: 5, allFeelGood: false })).toEqual({
      explanation: "2 cards to practice more · 5 not tried yet.",
      action: "Practice",
      busy: false,
    });
    expect(nextStepCopy({ kind: "practice", practiceMore: 1, notTriedYet: 0, allFeelGood: false }).explanation).toBe(
      "1 card to practice more.",
    );
    expect(nextStepCopy({ kind: "practice", practiceMore: 0, notTriedYet: 1, allFeelGood: false }).explanation).toBe(
      "1 card not tried yet.",
    );
  });

  it("says when every Practice card feels good", () => {
    expect(nextStepCopy({ kind: "practice", practiceMore: 0, notTriedYet: 0, allFeelGood: true }).explanation).toBe(
      "Every card feels good. Run a quick mix to stay sharp.",
    );
  });

  it("waits while Interview Prep research runs", () => {
    expect(nextStepCopy({ kind: "researching_interview_prep" })).toEqual({
      explanation: "Researching the company and likely questions…",
      action: "Researching…",
      busy: true,
    });
  });

  it("opens Practice to add questions when there are no Practice cards", () => {
    expect(nextStepCopy({ kind: "open_practice" })).toEqual({
      explanation: "No practice questions yet. Add some to start a quick mix.",
      action: "Open Practice",
      busy: false,
    });
  });
});
