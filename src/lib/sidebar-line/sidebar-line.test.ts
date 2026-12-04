import { describe, expect, it } from "vitest";
import { activeSidebarStop, pickOnPath, sidebarStopForPath, tripBetween } from "./sidebar-line";

describe("sidebarStopForPath", () => {
  it.each([
    ["/jobs", "jobs"],
    ["/jobs/42", "jobs"],
    ["/documents", "documents"],
    ["/documents/abc/review", "documents"],
    ["/profile", "career_story"],
    ["/profile/edit", "career_story"],
  ])("puts %s on the %s stop", (path, stop) => {
    expect(sidebarStopForPath(path)).toBe(stop);
  });

  it.each(["/how-we-review", "/", "/missing-page", "/jobseekers"])("puts %s on no stop", (path) => {
    expect(sidebarStopForPath(path)).toBeNull();
  });
});

describe("activeSidebarStop", () => {
  it("follows the path when nothing was clicked", () => {
    expect(activeSidebarStop("/documents/abc", null)).toBe("documents");
  });

  it("takes a clicked stop at once, before the next page loads", () => {
    expect(activeSidebarStop("/jobs", { stop: "documents", from: "/jobs" })).toBe("documents");
  });

  it("drops the click once the path changes, so going Back lets the path decide again", () => {
    let pick = pickOnPath({ stop: "documents", from: "/jobs" }, "/jobs");
    pick = pickOnPath(pick, "/documents");
    expect(activeSidebarStop("/documents", pick)).toBe("documents");
    pick = pickOnPath(pick, "/jobs");
    expect(activeSidebarStop("/jobs", pick)).toBe("jobs");
  });
});

describe("tripBetween", () => {
  it("travels one row from Jobs to Documents with the prototype's timing", () => {
    expect(tripBetween("jobs", "documents", false)).toEqual({
      rows: 1,
      travels: true,
      fade: 160,
      travel: 420,
      arrive: 300,
      ease: "cubic-bezier(0.65, 0, 0.35, 1)",
    });
  });

  it("travels two rows from Career Story up to Jobs, taking longer", () => {
    expect(tripBetween("career_story", "jobs", false)).toMatchObject({ rows: 2, travels: true, travel: 620, arrive: 500 });
  });

  const still = { travels: false, travel: 0, arrive: 0 };

  it("doesn't travel when leaving for a page with no stop", () => {
    expect(tripBetween("jobs", null, false)).toMatchObject({ rows: 0, fade: 160, ...still });
  });

  it("doesn't travel when arriving from no stop: first paint or a page with no stop", () => {
    expect(tripBetween(null, "career_story", false)).toMatchObject({ rows: 0, fade: 160, ...still });
  });

  it("doesn't travel to the same stop again", () => {
    expect(tripBetween("documents", "documents", false)).toMatchObject({ rows: 0, fade: 160, ...still });
  });

  it("with reduced motion, switches stops at once: no travel and no fade", () => {
    expect(tripBetween("jobs", "career_story", true)).toMatchObject({ rows: 2, fade: 0, ...still });
    expect(tripBetween("jobs", "documents", true)).toMatchObject({ rows: 1, fade: 0, ...still });
    expect(tripBetween(null, "jobs", true)).toMatchObject({ rows: 0, fade: 0, ...still });
    expect(tripBetween("jobs", null, true)).toMatchObject({ rows: 0, fade: 0, ...still });
    expect(tripBetween("documents", "documents", true)).toMatchObject({ rows: 0, fade: 0, ...still });
  });
});
