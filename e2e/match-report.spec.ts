/**
 * Mocked AI: run a Match Report on a baseline Job with the Match Report
 * routes stubbed, and check the fixed Match Report renders. No Claude call.
 *
 * The Resume Match tab reads `GET /api/jobs/<id>/match-report`, runs one with
 * `POST` to the same route, and records the arrival panel as seen with
 * `POST .../match-report/seen`. The spec mocks all three, so nothing is
 * written to the persona's Match Reports.
 */
import { test, expect, E2E_MARK } from "./fixtures";
import type { MatchReportResponse } from "../src/lib/match-report/http";
import { type MatchReport, matchReportSchema } from "../src/lib/match-report/schema";

// Parsed so the mock fails here, not in the UI, if the schema changes.
const REPORT: MatchReport = matchReportSchema.parse({
  version: 1,
  overall: {
    label: "strong",
    reason: `${E2E_MARK} Mocked: your resume covers the must-haves.`,
    topFixes: ["Mention Kafka by name"],
  },
  screeners: [],
  requirements: [
    { text: "Python", importance: "must_have", category: "skill", match: "strong", evidence: "Wrote Python services", action: null },
    { text: "Airflow", importance: "must_have", category: "tool", match: "strong", evidence: "Built and maintain Airflow DAGs", action: null },
    { text: "Terraform", importance: "nice_to_have", category: "tool", match: "missing", evidence: null, action: "If true, add Terraform." },
  ],
  searchWords: [{ term: "Snowflake", status: "found", resumeWording: "Snowflake", similarity: null }],
  firstImpression: `${E2E_MARK} Mocked first impression.`,
  nextSteps: [{ text: "Add a Terraform bullet if true.", relatesTo: "Terraform" }],
});

const RESUME = { id: "e2e-resume", name: `${E2E_MARK} Resume` };
const GENERATED_AT = "2026-12-01T00:00:00.000Z";

test("The Resume Match tab renders a mocked Match Report", async ({ page }) => {
  // The Job's Match Report as the mocked routes hold it: none until it's run.
  let state: MatchReportResponse = { resume: RESUME, matchReport: null, freshness: "none" };
  // Set by the run mock: the user Job ID from its URL.
  let ranJobId: string | null = null;
  let seenGeneratedAt: string | null = null;

  await page.route("**/api/jobs/*/match-report", async (route) => {
    const request = route.request();
    if (request.method() === "POST") {
      ranJobId = new URL(request.url()).pathname.split("/")[3];
      state = {
        resume: RESUME,
        matchReport: { report: REPORT, generatedAt: GENERATED_AT, resumeId: RESUME.id, seenAt: null },
        freshness: "current",
      };
    }
    await route.fulfill({ json: state });
  });

  await page.route("**/api/jobs/*/match-report/seen", async (route) => {
    seenGeneratedAt = (route.request().postDataJSON() as { generatedAt: string }).generatedAt;
    state = { ...state, matchReport: state.matchReport && { ...state.matchReport, seenAt: new Date().toISOString() } };
    await route.fulfill({ json: state });
  });

  await page.goto("/jobs");
  await page.getByRole("button").filter({ hasText: "Fleetwise" }).click();
  await expect(page.getByRole("heading", { name: "Data Engineer", level: 1 })).toBeVisible();

  // The tab's name carries its status too ("Resume Match, Not run").
  const matchTab = page.getByRole("tab", { name: /^Resume Match/ });
  await matchTab.click();
  await expect(matchTab).toHaveAttribute("aria-selected", "true");

  // Disabled until the Documents load and show the persona has a Resume.
  const analyze = page.getByRole("button", { name: "Analyze", exact: true });
  await expect(analyze).toBeEnabled();
  await analyze.click();

  await expect(page.getByText(REPORT.overall.reason).first()).toBeVisible();
  // The badge is recomputed from the requirements: two strong must-haves make it "Perfect".
  await expect(page.getByText("Perfect match").first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Requirements checklist" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Search words" })).toBeVisible();
  await expect(page.getByText(REPORT.firstImpression)).toBeVisible();
  // It says what it was made from: the Job's Resume.
  await expect(page.getByText(RESUME.name).first()).toBeVisible();
  expect(ranJobId).not.toBeNull();
  // A Perfect match plays its arrival once, and records the run as seen.
  await expect.poll(() => seenGeneratedAt).toBe(GENERATED_AT);
});
