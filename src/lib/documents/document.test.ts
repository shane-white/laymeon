import { describe, expect, it } from "vitest";
import { canBeDefault } from "./document";

describe("canBeDefault", () => {
  it("is true only for a Resume", () => {
    expect(canBeDefault("resume")).toBe(true);
    expect(canBeDefault("cover_letter")).toBe(false);
    expect(canBeDefault("project")).toBe(false);
  });
});
