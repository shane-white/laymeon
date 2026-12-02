/**
 * Mocked AI: run Resume Match Analysis on a baseline Job with the AI route
 * stubbed, and check the fixed Match Report renders. No Claude call.
 *
 * The UI ignores the analyze response: it refetches `GET /api/jobs` and renders
 * the Job's `match_report` from there. So the spec mocks two routes: the
 * analyze POST, and the Jobs list once the analysis has "run".
 */
import { test, expect, E2E_MARK } from "./fixtures";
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

test("Resume Match Analysis renders a mocked Match Report", async ({ page }) => {
  // Set by the analyze mock: the user Job ID from its URL.
  let analyzedJobId: string | null = null;

  await page.route("**/api/jobs/*/analyze", async (route) => {
    expect(route.request().postDataJSON()).toEqual({ type: "match_analysis" });
    analyzedJobId = new URL(route.request().url()).pathname.split("/")[3];
    await route.fulfill({ json: { report: REPORT } });
  });

  // Only the exact list path: `/api/jobs/<id>/...` doesn't match this glob.
  await page.route("**/api/jobs", async (route) => {
    if (route.request().method() !== "GET" || !analyzedJobId) return route.fallback();
    const response = await route.fetch();
    const jobs = (await response.json()) as { id: string; match_report: unknown; match_analysis: unknown }[];
    for (const job of jobs) {
      if (job.id === analyzedJobId) Object.assign(job, { match_report: REPORT, match_analysis: null });
    }
    await route.fulfill({ response, json: jobs });
  });

  await page.goto("/jobs");
  await page.getByRole("button").filter({ hasText: "Fleetwise" }).click();
  await expect(page.getByRole("heading", { name: "Data Engineer", level: 1 })).toBeVisible();

  await page.getByRole("button", { name: "Add tab" }).click();
  await page.getByRole("menuitem", { name: "Resume Match Analysis" }).click();
  await expect(page.getByRole("tab", { name: "Resume Match Analysis" })).toHaveAttribute("aria-selected", "true");

  // Disabled until the Documents load and show the persona has a Resume.
  const analyze = page.getByRole("button", { name: "Analyze", exact: true });
  await expect(analyze).toBeEnabled();
  await analyze.click();

  await expect(page.getByText(REPORT.overall.reason)).toBeVisible();
  // The badge is recomputed from the requirements: two strong must-haves make it "Perfect".
  await expect(page.getByText("Perfect match").first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Requirements checklist" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Search words" })).toBeVisible();
  await expect(page.getByText(REPORT.firstImpression)).toBeVisible();
  expect(analyzedJobId).not.toBeNull();
});
