import { describe, expect, it } from "vitest";
import { getInitialTabs, getOpeningTab, getTabsWithContent, parseStoredTab, parseStoredTabs } from "./tabs";
import type { MatchReport } from "@/lib/match-report/schema";

const emptyJob = {
  match_analysis: null,
  match_report: null,
  cover_letter_suggestions: null,
  interview_suggestions: null,
  has_interview_prep: false,
  notes: null,
};

describe("getTabsWithContent", () => {
  it("returns nothing for a job with no saved content", () => {
    expect(getTabsWithContent(emptyJob)).toEqual([]);
  });

  it("ignores empty and whitespace-only text", () => {
    expect(getTabsWithContent({ ...emptyJob, notes: "   ", interview_suggestions: "" })).toEqual([]);
  });

  it("shows the match tab for a structured report without legacy text", () => {
    expect(
      getTabsWithContent({ ...emptyJob, match_report: {} as MatchReport }),
    ).toEqual(["match_analysis"]);
  });

  it("shows the Interview Prep tab once the Job has an Interview Prep", () => {
    expect(getTabsWithContent({ ...emptyJob, has_interview_prep: true })).toEqual(["interview_prep"]);
  });

  it("returns tabs in menu order", () => {
    expect(
      getTabsWithContent({
        match_analysis: "a",
        match_report: null,
        cover_letter_suggestions: "c",
        interview_suggestions: "i",
        has_interview_prep: false,
        notes: "n",
      }),
    ).toEqual([
      "match_analysis",
      "cover_letter_suggestions",
      "interview_prep",
      "notes",
    ]);
  });
});

describe("getInitialTabs", () => {
  it("defaults to Description only", () => {
    expect(getInitialTabs(emptyJob, null)).toEqual(["description"]);
  });

  it("adds tabs with content when nothing is stored", () => {
    expect(getInitialTabs({ ...emptyJob, match_analysis: "a", notes: "n" }, null)).toEqual([
      "description",
      "match_analysis",
      "notes",
    ]);
  });

  it("keeps stored tabs in their order and appends missing content tabs", () => {
    expect(
      getInitialTabs({ ...emptyJob, match_analysis: "a", notes: "n" }, [
        "description",
        "notes",
        "interview_prep",
      ]),
    ).toEqual(["description", "notes", "interview_prep", "match_analysis"]);
  });

  it("keeps a stored Resume Suggestions tab", () => {
    expect(getInitialTabs(emptyJob, ["description", "resume_suggestions"])).toEqual([
      "description",
      "resume_suggestions",
    ]);
  });

  it("always puts Description first and drops duplicates", () => {
    expect(getInitialTabs(emptyJob, ["notes", "description", "notes"])).toEqual([
      "description",
      "notes",
    ]);
  });
});

describe("parseStoredTabs", () => {
  it("reads the tabs saved in this browser", () => {
    expect(parseStoredTabs('["description","notes"]')).toEqual(["description", "notes"]);
  });

  it("opens a tab saved under the older Interview Suggestions key as Interview Prep", () => {
    expect(parseStoredTabs('["description","interview_suggestions"]')).toEqual(["description", "interview_prep"]);
  });

  it("ignores nothing saved, a broken value, a list without Description and unknown tabs", () => {
    expect(parseStoredTabs(null)).toBeNull();
    expect(parseStoredTabs("{not json")).toBeNull();
    expect(parseStoredTabs('["notes"]')).toBeNull();
    expect(parseStoredTabs('["description","gone"]')).toEqual(["description"]);
  });
});

describe("getOpeningTab", () => {
  it("opens the tab asked for from elsewhere first", () => {
    expect(getOpeningTab({ requested: "interview_prep", last: "notes", hasMatchReport: true })).toBe("interview_prep");
  });

  it("then the tab last open on this Job", () => {
    expect(getOpeningTab({ requested: null, last: "notes", hasMatchReport: true })).toBe("notes");
  });

  it("then Match when the Job has a Match Report", () => {
    expect(getOpeningTab({ requested: null, last: null, hasMatchReport: true })).toBe("match_analysis");
  });

  it("otherwise Description", () => {
    expect(getOpeningTab({ requested: null, last: null, hasMatchReport: false })).toBe("description");
  });
});

describe("parseStoredTab", () => {
  it("reads a saved tab", () => {
    expect(parseStoredTab("notes")).toBe("notes");
  });

  it("opens a tab saved under an older key as the tab it is now", () => {
    expect(parseStoredTab("interview_suggestions")).toBe("interview_prep");
  });

  it("is null for nothing saved or an unknown tab", () => {
    expect(parseStoredTab(null)).toBeNull();
    expect(parseStoredTab("unknown")).toBeNull();
  });
});
