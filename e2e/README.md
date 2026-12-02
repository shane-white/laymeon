# UI tests (Playwright)

These tests drive the app in a real browser. They run against the **production** Supabase database, signed in as test accounts called personas. [ADR 0001](../docs/adr/0001-e2e-tests-use-production-database.md) explains why, and the rules below keep it safe. Follow them in every new test.

## Running the suite

1. In `.env.local`, set `E2E_EMAIL` and `E2E_PASSWORD` (see `.env.example`). They also need `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `SUPABASE_SECRET_KEY`, which the app already uses.
2. Run `npm run test:e2e`.

Playwright starts the dev server with `npm run dev`, or reuses one already running on port 3000. To test a running preview instead, set `E2E_BASE_URL`.

Before every run, global setup resets each persona's account to its fixture and signs it in fresh. You don't need to seed by hand.

Useful variations:

- `npx playwright test e2e/smoke.spec.ts` runs one spec.
- `npx playwright test --headed` or `--ui` shows the browser.
- `npx playwright show-report` opens the last HTML report. Failed tests keep a trace and a screenshot.

The suite runs locally only. It needs the production secret key, so it never goes into CI.

Tests run one at a time (`workers: 1`) because they share persona accounts.

## Writing a test

Import `test` and `expect` from `./fixtures`, not from `@playwright/test`:

```ts
import { test, expect, E2E_MARK } from "./fixtures";

test("the Jobs list loads", async ({ page }) => {
  await page.goto("/jobs");
  await expect(page.getByRole("heading", { name: "Jobs", level: 2 })).toBeVisible();
});
```

That `test` signs in as a persona and cleans up after each test. Its extra fixtures:

- `persona`: which persona the test runs as. `default` unless set.
- `personaUserId`: that persona's user ID.
- `cleanup()`: deletes the persona's `[e2e]` rows now. It also runs after every test.

Tips:

- Find things by role and name (`getByRole("button", { name: "Add Job" })`). If an icon-only button has no accessible name, add an `aria-label` to it in the app instead of reaching for CSS selectors.
- Find a Job by its title or company, never by ID. Job detail is `/jobs?id=<listing ID>`, and the IDs differ between accounts, so click the Job in the list to open it.
- The first visit to each route compiles it, which is slow on Windows. Timeouts in `playwright.config.ts` allow for that.

The three starter specs are worked examples:

- `smoke.spec.ts`: reads only. Checks the main screens show the `default` baseline.
- `create-job.spec.ts`: creates a Job through the UI, then cleans it up.
- `match-report.spec.ts`: mocks an AI route and checks the result renders.

## Personas

A persona is a named test account with a fixed baseline: its Documents, Jobs and Career Story. Each persona's email is `E2E_EMAIL` with a plus tag ending in `e2e-<persona>`, such as `you+e2e-default@example.com`. The test helpers refuse to touch any other account.

The `default` persona (`personas/default/fixture.ts`) has:

- one Resume, "Priya Raman Resume", which is the Default document;
- a Career Story built from it;
- two Jobs: "Data Engineer" at Fleetwise (Interested) and "Senior Analytics Engineer" at Lumen Grocers (Applied). Neither has a Match Report.

To run a test as another persona, add `test.use({ persona: "<name>" })` at the top of the spec.

### Adding a persona

1. Create `personas/<name>/fixture.ts` that exports a `PersonaFixture` (see `personas/fixture.ts`). Put any files it uploads next to it.
2. Add one line for it to `PERSONAS` in `personas/index.ts`.
3. Run `npm run e2e:seed -- <name>` to create the account and check the fixture seeds.

No new env vars are needed: the email comes from `E2E_EMAIL`. Keep fixture content fictional, because Job listings are readable by every account.

## The `[e2e]` marker and cleanup

Anything a test creates must be marked: its title or name starts with `[e2e]` (`E2E_MARK`). After each test, cleanup deletes the persona's marked rows:

- Jobs whose own title (`custom_job_title`) or listing title (`extracted_job_title`) starts with `[e2e]`, plus listings no other Job uses;
- Documents whose `display_name` starts with `[e2e]`, plus their files.

Unmarked rows survive cleanup until the next run's reset. So mark everything, and if a test edits a baseline row instead of creating one, expect the next run's reset to put it back, not cleanup.

Avoid Document writes for now: creating, editing or deleting a Document starts a real AI rebuild of the Career Story on the server.

## Mocking AI and scraping

Tests must not call Claude or Firecrawl. Mock the app's own `/api` route in the browser with `page.route`, and return a fixed response:

```ts
await page.route("**/api/jobs/*/analyze", (route) => route.fulfill({ json: { report: REPORT } }));
```

Things to know:

- **Check what the UI reads.** Some features ignore the POST response and refetch instead. Resume Match Analysis, for one, refetches `GET /api/jobs` and renders `match_report` from it. `match-report.spec.ts` shows how to patch a refetch: `route.fetch()` the real response, change it, and `route.fulfill({ response, json })`.
- **Globs match the whole path.** `**/api/jobs` matches only the list, not `/api/jobs/<id>/...`. Call `route.fallback()` for requests you don't mean to mock.
- **Keep fixed responses valid.** Parse them with the app's schema (as `match-report.spec.ts` does with `matchReportSchema`), so a schema change fails the test at the mock rather than somewhere in the UI.
- **Some AI runs on the server, where `page.route` can't reach it.** Creating a Job is one: `POST /api/jobs` calls Claude to read the listing. `create-job.spec.ts` is the one allowed exception: it makes one real Claude call through the pasted-text path, and never uses a URL, which would call Firecrawl. Any other test that needs server-side AI should mock the whole `/api` route or wait for a server-side test seam.
- **Streaming routes** such as `/api/chat` return an AI SDK UI message stream, not JSON. Mock them with a recorded stream body, or leave them out of tests until there's a helper.
- **Against a production build,** a service worker is registered and can hide requests from `page.route`. Set `serviceWorkers: "block"` when testing an `E2E_BASE_URL` build.
