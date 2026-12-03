import { describe, expect, it } from "vitest";
import { firstSentence } from "./sentence";

describe("firstSentence", () => {
  it("takes the first sentence of the report's reason", () => {
    expect(firstSentence("Your resume covers every must-have. Two nice-to-haves are partial.")).toBe(
      "Your resume covers every must-have.",
    );
  });

  it("keeps abbreviations and numbers inside the sentence", () => {
    expect(firstSentence("You show 4.5 yrs of SQL, e.g. at Acme. More follows.")).toBe(
      "You show 4.5 yrs of SQL, e.g. at Acme.",
    );
  });

  it("keeps a reason that is one sentence, or has no full stop", () => {
    expect(firstSentence("  Strong on every must-have!  ")).toBe("Strong on every must-have!");
    expect(firstSentence("Strong on every must-have")).toBe("Strong on every must-have");
  });
});
