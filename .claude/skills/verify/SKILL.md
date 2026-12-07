---
name: verify
description: Use before committing or opening a pull request that changes what indgamers.com shows or does (app/, app/app.css, workers/, drizzle/). Boots the site in Vite on workerd with a local D1, drives the page in Chromium with Playwright, runs the node tests that cover the area, and reports the evidence. Carrel's writes and the live edge are proved by the tests and the post-merge check, not here.
---

# Verify an indgamers.com change

Do it before every commit that touches `app/`, `workers/` or `drizzle/`, and before the
pull request. The local D1 holds no entries; a sample row you add to see a layout is
plainly a sample and is never committed.

## 1. Boot the site on a local D1

From the repo root, on the repo's Node (`.nvmrc`; in a cloud session put a Node 26
on PATH, the one the SessionStart hook installs under `~/.cache/capsid-node/`):

```sh
npm ci
[ -f wrangler.jsonc ] || cp wrangler.jsonc.example wrangler.jsonc
[ -f .dev.vars ] || cp .dev.vars.example .dev.vars
npm run db:migrate
```

`db:migrate` applies `drizzle/` to the local D1 under `.wrangler/state`. It starts with no
entries, so the Games and Devlog menus are hidden; to see a game page or a post, insert a
plainly named sample row into `entries` (`drizzle/0000_entries.sql` and
`app/lib/carrel/source.ts` give the shape) and never commit it. Local dev needs no
Cloudflare sign-in.

Check the port is free, then start Vite (`npm run dev` runs `npm run headers` first).
Other sessions share the machine, so use `--strictPort` on a port nobody answers on:

```sh
curl -s -o /dev/null -m 2 http://localhost:5317/ && echo "5317 is busy: pick another" || echo "5317 free"
nohup npm run dev -- --port 5317 --strictPort > <scratchpad>/dev.log 2>&1 &
```

Wait until `curl -s -o /dev/null -w '%{http_code}' http://localhost:5317/` prints 200
(the first request compiles), then confirm it is this app:

```sh
curl -s http://localhost:5317/ | grep -o '<title>[^<]*'
curl -s http://localhost:5317/health | head -c 80
```

The title is `Ind[ie] Gamers` and `/health`
answers `"db":"up"` (its `warn` about backups is normal). Any other title means the port
is someone else's: pick another.

Local cannot show Carrel's edits and previews (`test/` proves them), the backup, the
media library's R2 files and Images resizing, the edge cache, media suggestions (they need
`ANTHROPIC_API_KEY`) or a real email. The dev server sends `/site.js` with no integrity, so
the browser blocks it: to drive the theme button or the phone menu, run `npm run build` and
`npx vite preview --port 5317 --strictPort` instead of `npm run dev`.

## 2. Drive the changed flow

The repo has no browser driver; use the container's Playwright. In a cloud session
`require('playwright')` works from any directory in a `.cjs` script and
`chromium.launch()` needs no options. Write the driver as devkit docs/verify.md says.

```js
// <scratchpad>/drive.cjs: cd <scratchpad> && node drive.cjs http://localhost:5317/
const { chromium } = require("playwright");
(async () => {
  const base = process.argv[2];
  const browser = await chromium.launch();
  const page = await browser.newPage();
  // errors, log and step(): the helpers in devkit docs/verify.md
  try {
    await step("open the home page", async () => {
      const r = await page.goto(base);
      if (!r.ok()) throw new Error(`status ${r.status()}`);
      await page.getByRole("heading", { name: "Ind[ie] Gamers", level: 1 }).waitFor();
    });
    await step("join the mailing list", async () => {
      await page.getByRole("textbox", { name: "Email address" }).fill("tester@example.com");
      await page.getByRole("checkbox").check();
      await page.getByRole("button", { name: "Subscribe" }).click();
      await page.getByText("check your inbox").waitFor();
    });
    await step("go to Accessibility from the footer", async () => {
      await page
        .getByRole("navigation", { name: "Footer" })
        .getByRole("link", { name: "Accessibility" })
        .click();
      await page.getByRole("heading", { level: 1 }).waitFor();
      if (!page.url().endsWith("/accessibility")) throw new Error(`url ${page.url()}`);
    });
    await step("reload and see it hold", async () => {
      await page.reload();
      await page.getByRole("heading", { level: 1 }).waitFor();
    });
    // ...the changed flow: click, fill, then assert the visible result.
    await page.screenshot({ path: "after.png", fullPage: true });
  } finally {
    console.log(log.join("\n"));
    console.log("console errors:", errors.length ? errors : "none");
    await browser.close();
  }
})();
```

The changed flow is usually a page's look, the header's menu and mobile sheet, the theme
button, the mailing list form or an entry's page. A script-off pass
(`browser.newContext({ javaScriptEnabled: false })`) should still show all the copy.

Known dev-only console noise, which production does not show: `Cannot set
properties of null (setting 'hidden')` and `Cannot read properties of null (reading
'replaceChildren')` from the devkit toolbar (`/@devkit/toolbar.js`), an aborted
`/@devkit/axe.js`, and a 405 for the Web Analytics beacon's post to `/cdn-cgi/rum`. Production shows one warning, `Unrecognized feature: 'web-share'`, from the shared
Permissions-Policy. Anything else in the list is a finding.

Stop the dev server you started. `npm run dev` leaves
`react-router dev` running when its own process is killed, so find it by the port
(only your server holds it, thanks to `--strictPort`), and remove `.dev.vars` and
`wrangler.jsonc` if you made them:

```sh
kill $(pgrep -f "react-router dev --port 5317 --strictPort")
```

## 3. Run the tests that cover the area

`npm test` runs `test/*.test.ts` with `node --test` over the site's own migrations in
node:sqlite; it takes seconds and needs no server. Run it all, or one file
(`node --test test/entries.test.ts`):

| Area changed                                                 | File                      |
| ------------------------------------------------------------ | ------------------------- |
| Entries, their source, Carrel's writes (`app/lib/carrel/`)   | `test/entries.test.ts`    |
| Carrel's media library, `/media`, used-by and deletes        | `test/media.test.ts`      |
| The mailing list: signup, confirm, unsubscribe               | `test/newsletter.test.ts` |
| Layout, CSS, components, the header, headers and CSP, routes | this skill's drive        |

Before the pull request also run `npm run typecheck`, `npm run lint`,
`npm run format:check` and, as the change calls for, `npm run check:console`,
`npm run check:migrations` (a migration is never edited; a new one only adds, unless it
says `-- contract: <reason>`) and `npm run bloat`. A new migration also goes in
`app/db/schema.ts`.

## Rules and report

Follow the Rules and the report in [devkit's docs/verify.md](https://github.com/DrDustinEdwards/devkit/blob/main/docs/verify.md). For this repo:

- The live check after a merge is CI's
  `deploy` job (`.github/workflows/ci.yml`, while `CF_DEPLOY` is `true`): it waits for
  https://indgamers.com/health to report the commit, checks the home page and rolls
  back on a failure.
