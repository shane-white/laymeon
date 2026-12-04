import { describe, expect, it } from "vitest";
import {
  getInitialTabs,
  getOpeningTab,
  getTabsWithContent,
  isClosable,
  parseClosedTabs,
  parseStoredTab,
  parseStoredTabs,
  withTabAdded,
  withTabClosed,
  type TabKey,
} from "./tabs";
import type { MatchReport } from "@/lib/match-report/schema";

const emptyJob = {
  match_analysis: null,
  match_report: null,
  interview_suggestions: null,
  has_interview_prep: false,
  has_letter_plan: false,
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
        interview_suggestions: "i",
        has_interview_prep: false,
        has_letter_plan: true,
        notes: "n",
      }),
    ).toEqual(["match_analysis", "interview_prep", "cover_letter_suggestions", "notes"]);
  });

  it("shows the Cover Letter tab once the Job has a Letter Plan", () => {
    expect(getTabsWithContent({ ...emptyJob, has_letter_plan: true })).toEqual(["cover_letter_suggestions"]);
  });

  it("doesn't show the Cover Letter tab for old Cover Letter suggestions", () => {
    const legacyJob = { ...emptyJob, cover_letter_suggestions: "old suggestions" };
    expect(getTabsWithContent(legacyJob)).toEqual([]);
  });
});

const STOPS = ["description", "match_analysis", "resume_suggestions", "interview_prep"];

describe("getInitialTabs", () => {
  it("shows Description and the three Stops on every Job", () => {
    expect(getInitialTabs(emptyJob, null, [])).toEqual(STOPS);
  });

  it("adds extra tabs with content when nothing is stored", () => {
    expect(getInitialTabs({ ...emptyJob, notes: "n" }, null, [])).toEqual([...STOPS, "notes"]);
  });

  it("keeps stored extra tabs in their order and appends extra tabs with content", () => {
    expect(
      getInitialTabs({ ...emptyJob, notes: "n" }, ["description", "cover_letter_suggestions", "interview_prep"], []),
    ).toEqual([...STOPS, "cover_letter_suggestions", "notes"]);
  });

  it("keeps the Stops in Route order whatever order they were stored in", () => {
    expect(getInitialTabs(emptyJob, ["description", "interview_prep", "notes", "match_analysis"], [])).toEqual([
      ...STOPS,
      "notes",
    ]);
  });

  it("doesn't reopen an extra tab with content that was closed on this device", () => {
    expect(
      getInitialTabs({ ...emptyJob, notes: "n" }, ["description", "cover_letter_suggestions"], ["notes"]),
    ).toEqual([...STOPS, "cover_letter_suggestions"]);
  });
});

describe("closing and adding extra tabs", () => {
  it("remembers a closed extra tab, once", () => {
    expect(withTabClosed(["notes"], "cover_letter_suggestions")).toEqual(["notes", "cover_letter_suggestions"]);
    expect(withTabClosed(["notes"], "notes")).toEqual(["notes"]);
  });

  it("forgets it was closed when it's added again", () => {
    expect(withTabAdded(["notes", "cover_letter_suggestions"], "notes")).toEqual(["cover_letter_suggestions"]);
  });

  it("only closes extra tabs: Description and the Stops can't be closed", () => {
    expect(isClosable("notes")).toBe(true);
    expect(isClosable("cover_letter_suggestions")).toBe(true);
    for (const tab of STOPS) expect(isClosable(tab as TabKey)).toBe(false);
  });
});

describe("parseClosedTabs", () => {
  it("reads the extra tabs closed on this device", () => {
    expect(parseClosedTabs('["notes"]')).toEqual(["notes"]);
  });

  it("ignores nothing saved, a broken value, and tabs that can't be closed", () => {
    expect(parseClosedTabs(null)).toEqual([]);
    expect(parseClosedTabs("{not json")).toEqual([]);
    expect(parseClosedTabs('"notes"')).toEqual([]);
    expect(parseClosedTabs('["notes","match_analysis","gone"]')).toEqual(["notes"]);
  });
});

describe("parseStoredTabs", () => {
  it("reads the tabs saved in this browser", () => {
    expect(parseStoredTabs('["description","notes"]')).toEqual(["description", "notes"]);
  });

  it("still opens a saved Cover Letter tab", () => {
    expect(parseStoredTabs('["description","cover_letter_suggestions"]')).toEqual([
      "description",
      "cover_letter_suggestions",
    ]);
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
