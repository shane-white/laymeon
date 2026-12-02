---
name: browse-app
description: "Browse the running app in a headless browser, signed in as a test persona: read a screen's accessibility snapshot, take screenshots, click through flows. Use to check a copy, styling or layout change, to look at any signed-in screen, or to capture screens for design review."
---

# browse-app

Drive the app with the Playwright CLI (`npx playwright-cli`, a dev dependency), signed in as a **persona**: a test account whose data the seed controls (see `docs/adr/0001-e2e-tests-use-production-database.md`). Run every command from the repo root. `npx playwright-cli --help <command>` lists a command's options.

## 1. Server

The app is at `$E2E_BASE_URL` when that's set in the environment or `.env.local`; otherwise at `http://localhost:3000`. Probe it:

```sh
curl -s -o /dev/null -w "%{http_code}" -m 10 http://localhost:3000
```

Any HTTP status means a server is up: reuse it. On `000`, start `npm run dev` from the repo root as a background command (always `npm run dev`, never `npx next dev`), wait for its `Ready` line, and stop it when you're done by killing its whole process tree (`taskkill /PID <pid> /T /F`). The first visit to each route compiles it, which can take tens of seconds.

## 2. Session

Pick the persona: `default` unless the task needs another one (`e2e/personas/index.ts` lists them; the persona's `fixture.ts` lists its Jobs and Documents). Then:

```sh
npm run e2e:auth -- default
export PLAYWRIGHT_MCP_OUTPUT_DIR="<scratchpad>/browse-app"
npx playwright-cli -s=default open
npx playwright-cli -s=default state-load e2e/.auth/default.json
npx playwright-cli -s=default goto http://localhost:3000/jobs
```

- `e2e:auth` writes `e2e/.auth/<persona>.json`, signing in again only when the saved session is missing, has under five minutes left, or the auth server no longer accepts it.
- `PLAYWRIGHT_MCP_OUTPUT_DIR` must be set on the `open` command: the browser keeps it for the whole session, and it sends the snapshots and console logs the CLI writes on its own into the scratchpad instead of `.playwright-cli/` in the repo.
- `-s=<persona>` names the session; put it on every command.
- If `open` reports a missing browser, run `npx playwright-cli install-browser chromium` once.

The session is good when `goto`'s output shows `Page URL` on the page you asked for. Browsing and test runs share the persona, so a test run or `e2e:seed` resets its data to the fixture while you browse. If `goto` lands on `/login?redirectedFrom=...`, run `e2e:auth` again, then repeat `state-load` and `goto`.

## 3. Look

- **Structure, text and element refs:** `snapshot --filename=<scratchpad>/browse-app/<name>.yml`, then read the file. Refs such as `e12` feed `click`, `fill` and `hover`.
- **Visuals:** `screenshot --filename=<scratchpad>/browse-app/<name>.png`, then read the image.

Give every `--filename` an absolute scratchpad path: a relative one lands in the repo. Job detail is `/jobs?id=<id>`; find a Job by clicking its title in the list, since IDs differ per account.

### Tall content

Every page is one screen tall (`h-dvh`) and its panels scroll inside it, so `--full-page` and a plain screenshot both show only the viewport. To capture a whole panel, grow the viewport by the panel's hidden height, then shoot:

```sh
H=$(npx playwright-cli -s=default --raw eval "() => innerHeight + Math.max(0, ...[...document.querySelectorAll('*')].filter(e => /(auto|scroll)/.test(getComputedStyle(e).overflowY)).map(e => e.scrollHeight - e.clientHeight))")
npx playwright-cli -s=default resize 1440 $H
npx playwright-cli -s=default screenshot --filename=<scratchpad>/browse-app/profile-1440-dark.png
```

Resize back to the normal height before the next screen.

## 4. Design review captures

Capture each screen at mobile `390x844` and desktop `1440x900`, in light and dark, using the tall-content steps when a panel scrolls. Name files `<screen>-<width>-<theme>.png`.

The theme lives in localStorage `theme` (`light` or `dark`, dark by default) and ignores the OS color scheme. Set it while on an app page, then reload:

```sh
npx playwright-cli -s=default localstorage-set theme light
npx playwright-cli -s=default reload
```

`eval "() => document.documentElement.className"` includes `dark` only in dark mode.

## 5. Rules

These screens read and write the production database.

- Sign in only as a persona, through `e2e:auth`.
- Give anything you create a name starting with `[e2e]` (a Job's title, a Document's name), and delete it before you finish, in the app or with `npm run e2e:seed -- <persona>`, which resets the account to its fixture.
- AI actions (Match Report, Resume Review, Interview Prep, Career Story Rebuild, adding a Job from a link) spend real API tokens: run them only when the task is about them.

## 6. Finish

`npx playwright-cli -s=<persona> close`, stop the dev server if you started it, and check that `git status` shows no artifacts and no `.playwright-cli/` directory.
