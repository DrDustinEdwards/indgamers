# indgamers.com

The site of Ind[ie] Gamers, an independent game studio and a Foxing LLC brand: a home page, game pages, a devlog and a mailing list.

## Run locally

    cp wrangler.jsonc.example wrangler.jsonc
    cp .dev.vars.example .dev.vars
    npm install
    npm run db:migrate   # creates the local D1, with no entries in it
    npm run dev          # http://localhost:5173

Local dev runs without a Cloudflare sign-in (`remoteBindings: false` in `vite.config.ts`). A media suggestion
calls Anthropic with `ANTHROPIC_API_KEY`; without that key in `.dev.vars` it is refused. The dev server sends no
integrity for `/site.js`, so the browser blocks it there: check the theme button and the phone menu on
`npm run preview`.

## Pixel art

The site's art is pixel grids in code, not image files. A grid is text, one line per row and one character per
pixel: `.` is empty, `#` the text color, `m` the brand mint and `o` a quiet shade, 3 to 32 pixels on a side
(`app/lib/sprite.ts`). `app/components/PixelArt.tsx` draws a grid as an inline SVG, puts one between the brand's
brackets, and draws the name. The controller and the home page's strip are in `app/lib/art.ts`. The icons and
the share image in `public/` are drawn from the same controller.

## Edit content

A game page or a devlog post is an entry in D1 (`drizzle/0000_entries.sql`), written in Carrel through the site
API at `/api/carrel/v1` (`app/lib/carrel/entries.server.ts`). An entry is Markdown with front matter
(`app/lib/carrel/source.ts`): `kind` (`game` or `devlog`), `title`, `excerpt` (the one-line summary lists show), `tags` and `sprite`, the entry's own
pixel grid; a game also takes `status` and `playUrl`, and a post takes `game`, the game it is about. The entry's id
is its address, `/games/<id>` or `/devlog/<id>`. A save is a draft nobody sees and a publish puts it on the site;
every earlier state is kept (`entry_revisions`). A preview link Carrel makes (`/preview/<token>`) shows a draft to
anyone holding it until it expires. A menu or home page section with nothing published in it is left out.

Pictures in an entry come from the media library Carrel's media page manages
(`app/lib/carrel/media-adapter.server.ts`): files in the `MEDIA` bucket under `uploads/`, with their alt text in
D1 (`drizzle/0001_media.sql`). An entry names a file by its address, `/media/uploads/...`, and a publish refuses
any other picture. A file an entry names, published or in a draft, cannot be deleted.

The rest of the copy (the home page, the privacy and accessibility pages) is in the routes under `app/routes/`.

## Mailing list

`/subscribe` takes an address and sends one confirmation email (site-runtime `./newsletter`,
`app/lib/newsletter.server.ts`, `drizzle/0004_newsletter.sql`); the address joins the list when its link is
followed, and every later email carries a one-click unsubscribe link. The site sends no newsletter itself.
It needs the `SUBSCRIBE_LINK_KEY` secret (`openssl rand -hex 32`) and Cloudflare Email Sending for
`news@indgamers.com`.

## How it runs

- `workers/app.ts`: Carrel's API, the CSP report sink, `/media/*` (the library's files and their sizes, through
  the Images binding), then React Router; every response gets the site-runtime security headers (the `indgamers`
  entry in site-runtime's registry), and `www` answers with a 301 to the apex. The build writes the same set into
  `public/_headers` for the static files. 404s are counted per path and referring host. Every minute a cron runs
  site-api's maintenance; the nightly cron runs the d1-dump backup, the media files backup and the 404 prune.
  `/health` reports the backups' age, the MEDIA bucket and the jobs. `.github/workflows/restore-drill.yml`
  restores the newest dump weekly.
- The page ships no React to the browser: `/site.js` (`app/site.ts`) runs Capsomer's site header and theme
  button, and the pre-paint theme script is trusted by hash. The site is dark unless a visitor picks light.
- The look is Capsomer's mint family and the `indgamers` site layer (`app/app.css`).

## Checks

    npm run typecheck && npm run lint && npm run format:check && npm test
