/**
 * Smoke: the main screens load for the `default` persona and show its
 * baseline (see e2e/personas/default/fixture.ts). Reads only.
 */
import { test, expect } from "./fixtures";

/** A Job in the Jobs list, found by its company. */
function jobInList(page: import("@playwright/test").Page, company: string) {
  return page.getByRole("button").filter({ hasText: company });
}

test("Jobs, a Job, Documents and Career Story load", async ({ page }) => {
  await page.goto("/jobs");
  await expect(page.getByRole("heading", { name: "Jobs", level: 2 })).toBeVisible();
  await expect(jobInList(page, "Fleetwise")).toContainText("Data Engineer");
  await expect(jobInList(page, "Lumen Grocers")).toContainText("Senior Analytics Engineer");

  // Job detail is /jobs?id=<listing ID>: open it by clicking, not by a hard-coded ID.
  await jobInList(page, "Fleetwise").click();
  await expect(page).toHaveURL(/\/jobs\?id=/);
  await expect(page.getByRole("heading", { name: "Data Engineer", level: 1 })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Description" })).toBeVisible();

  await page.getByRole("link", { name: "Documents" }).click();
  await expect(page.getByRole("heading", { name: "Documents", level: 2 })).toBeVisible();
  await expect(page.getByText("Priya Raman Resume").first()).toBeVisible();

  await page.getByRole("link", { name: "Career Story" }).click();
  await expect(page.getByRole("heading", { name: "Your Career Story", level: 1 })).toBeVisible();
});
