import { describe, expect, it } from "vitest";
import { stopForPath, tripBetween } from "./sidebar-line";

describe("stopForPath", () => {
  it.each([
    ["/jobs", "jobs"],
    ["/jobs/42", "jobs"],
    ["/documents", "documents"],
    ["/documents/abc/review", "documents"],
    ["/profile", "career_story"],
    ["/profile/edit", "career_story"],
  ])("puts %s on the %s stop", (path, stop) => {
    expect(stopForPath(path)).toBe(stop);
  });

  it.each(["/how-we-review", "/", "/missing-page", "/jobseekers"])("puts %s on no stop", (path) => {
    expect(stopForPath(path)).toBeNull();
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

  it("doesn't travel on first paint, which comes from no stop", () => {
    expect(tripBetween(null, "documents", false)).toMatchObject({ rows: 0, fade: 160, ...still });
  });

  it("doesn't travel when leaving for a page with no stop", () => {
    expect(tripBetween("jobs", null, false)).toMatchObject({ rows: 0, fade: 160, ...still });
  });

  it("doesn't travel when arriving from a page with no stop", () => {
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
  });
});
