/**
 * Write and cleanup: create a Job through the Add Job form, see it in the
 * list, then delete it with the cleanup helper.
 *
 * Creating a Job always runs AI inside `POST /api/jobs` on the server, where
 * the browser can't mock it. So this spec makes one real Claude call, through
 * the pasted-text path. It never uses the URL path, which would call Firecrawl.
 * See docs/adr/0001-e2e-tests-use-production-database.md.
 */
import { test, expect, E2E_MARK } from "./fixtures";
import { assertPersonaUser } from "./support/admin";
import { deleteJobs } from "./support/cleanup";

const TITLE = `${E2E_MARK} Pipeline Test Engineer`;

// Short and fictional: Job listings are readable by every account.
const LISTING = `Job title: ${TITLE}
Company: Northwind Test Co
Location: Remote

Northwind Test Co is hiring a ${TITLE} to keep our data pipelines tested.

Requirements:
- 3+ years writing Python
- Experience with Airflow`;

interface CreatedJob {
  id: string;
  job_listing: { id: string; extracted_job_title: string | null };
}

test("a Job added through the form appears in the list and is cleaned up", async ({
  page,
  personaUserId,
  cleanup,
}) => {
  await page.goto("/jobs");
  await page.getByRole("button", { name: "Add Job" }).click();

  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Paste description").fill(LISTING);
  const created = page.waitForResponse((r) => r.url().endsWith("/api/jobs") && r.request().method() === "POST", {
    timeout: 60_000,
  });
  // The trigger and the submit button are both "Add Job": scope to the dialog.
  await dialog.getByRole("button", { name: "Add Job" }).click();

  const response = await created;
  expect(response.status()).toBe(201);
  const job = (await response.json()) as CreatedJob;
  try {
    // Cleanup finds the Job by its marked title, so Claude must have kept the mark.
    expect(job.job_listing.extracted_job_title).toMatch(/^\[e2e\]/);

    await expect(page.getByText("Job added successfully.")).toBeVisible();
    await expect(dialog).toBeHidden();
    const listed = page.getByRole("button").filter({ hasText: TITLE });
    await expect(listed).toBeVisible();

    // The fixture also cleans up after every test; calling it here shows it works.
    expect(await cleanup()).toEqual({ jobs: 1, documents: 0 });
    await page.reload();
    await expect(page.getByRole("button").filter({ hasText: "Fleetwise" })).toBeVisible();
    await expect(listed).toHaveCount(0);
  } finally {
    // If Claude dropped the mark, cleanup can't see the Job: delete it by ID.
    if (!job.job_listing.extracted_job_title?.startsWith(E2E_MARK)) {
      await assertPersonaUser(personaUserId);
      await deleteJobs(personaUserId, [job.id], [job.job_listing.id]);
    }
  }
});
