import { describe, expect, it } from "vitest";
import { Archive, Bookmark, MessagesSquare, Send } from "lucide-react";
import { statusIcon, statusLabel } from "@/lib/jobs/statuses";

describe("statusIcon", () => {
  it("gives each status an icon for what happened", () => {
    expect(statusIcon("interested")).toBe(Bookmark);
    expect(statusIcon("applied")).toBe(Send);
    expect(statusIcon("interviewing")).toBe(MessagesSquare);
    expect(statusIcon("closed")).toBe(Archive);
  });

  it("has no icon for a value that isn't a status", () => {
    expect(statusIcon("hired")).toBeUndefined();
  });
});

describe("statusLabel", () => {
  it("gives each status its word", () => {
    expect(statusLabel("interested")).toBe("Interested");
    expect(statusLabel("applied")).toBe("Applied");
    expect(statusLabel("interviewing")).toBe("Interviewing");
    expect(statusLabel("closed")).toBe("Closed");
  });

  it("falls back to the raw value for an unknown status", () => {
    expect(statusLabel("hired")).toBe("hired");
  });
});
