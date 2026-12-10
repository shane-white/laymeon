import { describe, expect, it } from "vitest";
import { overallRating } from "./match-rating";

describe("overallRating", () => {
  it("reads a Perfect match as a good-toned, ringed dot", () => {
    expect(overallRating("perfect")).toEqual({
      text: "Perfect",
      fullLabel: "Perfect match",
      tone: "good",
      fill: "perfect",
    });
  });

  it("reads a Strong match as a good-toned, full dot", () => {
    expect(overallRating("strong")).toEqual({ text: "Strong", fullLabel: "Strong match", tone: "good", fill: "full" });
  });

  it("reads a Partial match as a partial-toned, half dot", () => {
    expect(overallRating("partial")).toEqual({ text: "Partial", fullLabel: "Partial match", tone: "partial", fill: "half" });
  });

  it("reads a Weak match as a neutral, empty dot", () => {
    expect(overallRating("weak")).toEqual({ text: "Weak", fullLabel: "Weak match", tone: "absent", fill: "empty" });
  });
});
