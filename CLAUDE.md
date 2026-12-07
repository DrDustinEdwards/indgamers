# CLAUDE.md - indgamers

indgamers.com: the site of Ind[ie] Gamers, an independent game studio and a Foxing LLC brand. React Router 8 on a Worker, D1, R2; devlog posts and game pages are written through Carrel. `README.md` is the reference.

## Rules for this repo

- **The name.** Always written `Ind[ie] Gamers`, brackets included. The one exception is search: the home description and `SITE_ALTERNATE_NAMES` (structured data) also carry Indie Gamers, IndGamers, Ind Gamers and indgamers.com, the spellings people type (Dustin, 2026-12-07). No person's name anywhere on the site.
- **Art.** The site's art is pixel grids drawn in code (`app/lib/sprite.ts`), not image files.
- **Production.** Deploy, release, tag or change a live database only when Dustin tells you to; otherwise a merge deploys. Back up and restore D1 only with d1-dump.

## Commands

- `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test`.
