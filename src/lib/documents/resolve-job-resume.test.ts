import { describe, expect, it } from "vitest";
import { pickResume, describeDocument, type JobDocument } from "./resolve-job-resume";

function doc(overrides: Partial<JobDocument>): JobDocument {
  return {
    id: "id",
    document_type: "resume",
    display_name: "Resume",
    target_role: null,
    is_default: false,
    parsed_markdown: "text",
    storage_path: null,
    ...overrides,
  };
}

const pm = doc({ id: "pm", display_name: "PM Resume", is_default: true });
const data = doc({ id: "data", display_name: "Data Resume" });
const resumes = [pm, data];

describe("pickResume", () => {
  it("uses the selected Resume", () => {
    expect(pickResume("data", resumes)).toBe(data);
  });

  it("falls back to the default when nothing is selected", () => {
    expect(pickResume(null, resumes)).toBe(pm);
  });

  it("falls back to the default when the selection is gone", () => {
    expect(pickResume("deleted", resumes)).toBe(pm);
  });

  it("returns null when there is no Resume", () => {
    expect(pickResume(null, [])).toBeNull();
  });
});

describe("describeDocument", () => {
  it("includes the target role when set", () => {
    expect(describeDocument({ display_name: "PM", target_role: "Product Manager" })).toBe(
      "PM (targeting Product Manager)",
    );
    expect(describeDocument({ display_name: "PM", target_role: null })).toBe("PM");
  });
});
