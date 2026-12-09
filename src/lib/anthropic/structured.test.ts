import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

// Claude is the boundary: answer with fixed responses. Reading the response stays real.
const create = vi.fn();
vi.mock("./client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./client")>()),
  anthropic: { messages: { create } },
}));

const { askStructured } = await import("./structured");

const usage = { input_tokens: 10, output_tokens: 20 };
const answer = (text: string, stop_reason = "end_turn") =>
  create.mockResolvedValueOnce({ model: "test-model", usage, stop_reason, content: [{ type: "text", text }] });

const onUsage = vi.fn();
const request = {
  system: "Name a fruit.",
  schema: z.object({ fruit: z.string() }),
  effort: "low" as const,
  content: "Any fruit.",
  onUsage,
  errors: { callFailed: "Couldn't reach Claude.", badAnswer: "Couldn't name a fruit." },
  label: "Fruit",
};

beforeEach(() => {
  create.mockReset();
  onUsage.mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("askStructured", () => {
  it("stops without asking again when the answer is cut off for length", async () => {
    answer('{"fruit": "ba', "max_tokens");

    await expect(askStructured(request)).rejects.toThrow("Couldn't name a fruit.");
    expect(create).toHaveBeenCalledTimes(1);
    expect(onUsage).toHaveBeenCalledWith(usage, "test-model");
  });

  it("asks once more with the problems when the answer doesn't fit the schema", async () => {
    answer('{"vegetable": "kale"}');
    answer('{"fruit": "pear"}');

    expect(await askStructured(request)).toEqual({ fruit: "pear" });
    expect(create).toHaveBeenCalledTimes(2);
    const retryMessages = create.mock.calls[1][0].messages;
    expect(retryMessages).toHaveLength(3);
    expect(retryMessages[2].content).toContain("fruit");
    expect(onUsage).toHaveBeenCalledTimes(2);
  });
});
