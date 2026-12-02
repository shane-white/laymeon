---
status: accepted
---

# End-to-end tests run against the production database

Playwright tests, and Claude's browser sessions against the running app, use the production Supabase project, because there's no local or branch database yet. To keep that safe, they sign in only as test personas: accounts whose email's plus tag ends in `e2e-<persona>` (such as `+e2e-default`), created and seeded by the test setup. Everything a test creates is marked `[e2e]` and deleted afterward by a cleanup helper that refuses any user ID that isn't a test persona. Tests mock the app's AI and scraping routes instead of calling Anthropic or Firecrawl, with one exception: the Job-creation spec makes one real Claude call through the Add Job form's pasted-text path, because Job creation runs AI on the server where the browser can't mock it. It never uses a URL, so it never calls Firecrawl. The suite runs locally only, so the production secret key never goes into CI.

## Considered options

- **Local Supabase stack:** not set up, and slow to run on Windows today.
- **Supabase branch database:** not set up yet. This is the preferred destination.

## Revisit when

A local or branch database exists, or before running the suite in CI. At that point, point the suite at the new database and move the persona seeding to it.
