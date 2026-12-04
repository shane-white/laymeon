import { afterEach, describe, expect, it, vi } from "vitest";
import { buildProfile } from "./build";
import { applyUserChanges } from "./changes";
import { careerStoryPromptSection } from "./prompt-section";

const empty = buildProfile([], "2026-11-01T00:00:00Z");
const withCertification = applyUserChanges(empty, [
  { id: "c1", section: "certification", kind: "add", targetKey: null, fields: { name: "PCI Professional" }, baseSnapshot: null, mergedKeys: null },
]).profile;

afterEach(() => vi.restoreAllMocks());

describe("careerStoryPromptSection", () => {
  it("gives the Career Story a heading and explains its marks and item IDs", async () => {
    const section = await careerStoryPromptSection(async () => withCertification, "chat");
    expect(section).toMatch(/^## Career Story \(not the resume\)\n/);
    expect(section).toContain('"(stated by the candidate)"');
    expect(section).toContain("item IDs (P1, S3…)");
    expect(section).toContain("[C1] PCI Professional (stated by the candidate)");
  });

  it("is null when there's no Career Story or it has no items", async () => {
    expect(await careerStoryPromptSection(async () => null, "chat")).toBeNull();
    expect(await careerStoryPromptSection(async () => empty, "chat")).toBeNull();
  });

  it("is null, and logs why, when the Career Story fails to load", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const failure = new Error("connection lost");
    const section = await careerStoryPromptSection(async () => {
      throw failure;
    }, "chat");
    expect(section).toBeNull();
    expect(log).toHaveBeenCalledWith("Couldn't load the Career Story for chat", failure);
  });
});
