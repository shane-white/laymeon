import { describe, expect, it } from "vitest";
import { careerStory } from "@/lib/tailoring/testing";
import { careerStoryItem } from "./career-story-hash";
import type { CareerProfile } from "./schema";

const copy = (profile: CareerProfile): CareerProfile => JSON.parse(JSON.stringify(profile));

describe("careerStoryItem", () => {
  it("gives an item's label, its line as Claude sees it, and a hash of that line", () => {
    const { profile } = careerStory();
    const sql = profile.skills.find((s) => s.name === "SQL")!;
    const item = careerStoryItem(profile, "skill", sql.key);
    expect(item).toMatchObject({ label: expect.stringContaining("SQL"), line: expect.stringContaining("SQL") });
    expect(item!.hash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("is null for an item the Career Story doesn't have", () => {
    expect(careerStoryItem(careerStory().profile, "skill", "no-such-skill")).toBeNull();
  });

  it("keeps an item's hash when other items change or are numbered differently", () => {
    const { profile } = careerStory();
    const accomplishment = profile.accomplishments[0];
    const before = careerStoryItem(profile, "accomplishment", accomplishment.key)!;

    const changed = copy(profile);
    changed.skills = changed.skills.filter((s) => s.name !== "SQL");
    // An earlier Job listed first renumbers the Jobs (P1 becomes P2).
    changed.positions.unshift({ ...changed.positions[0], key: "earlier-job", title: "Analyst", employer: "Bank" });

    expect(careerStoryItem(changed, "accomplishment", accomplishment.key)!.hash).toBe(before.hash);
  });

  it("changes an item's hash when the item itself changes", () => {
    const { profile } = careerStory();
    const position = profile.positions[0];
    const before = careerStoryItem(profile, "position", position.key)!;

    const changed = copy(profile);
    changed.positions[0].location = "Berlin";

    expect(careerStoryItem(changed, "position", position.key)!.hash).not.toBe(before.hash);
  });
});
