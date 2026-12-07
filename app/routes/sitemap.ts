import { ACCESSIBILITY_PATH } from "@drdustinedwards/site-helpers/accessibility";
import { sitemapDocument } from "@drdustinedwards/site-helpers/sitemap";
import { getEnv } from "@dustinedwards/site-runtime/context";
import type { Route } from "./+types/sitemap";
import { latestChange, listEntries } from "~/lib/content.server";
import { entryPath } from "~/lib/site";
import { ACCESSIBILITY_REVIEWED, PRIVACY_PATH, PRIVACY_REVIEWED, SITE_URL } from "~/lib/site";

const at = (path: string) => new URL(path, SITE_URL).href;

// A list page's lastmod is the newest publish it shows; a statement's is the day it was reviewed.
export async function loader({ context }: Route.LoaderArgs) {
  const env = getEnv(context);
  const [games, posts, latest] = await Promise.all([
    listEntries(env, "game"),
    listEntries(env, "devlog"),
    latestChange(env),
  ]);
  const pages = [
    { loc: at("/"), lastmod: latest ?? undefined, priority: 1 },
    ...(games.length ? [{ loc: at("/games"), lastmod: games[0].updatedAt }] : []),
    ...(posts.length ? [{ loc: at("/devlog"), lastmod: posts[0].updatedAt }] : []),
    ...[...games, ...posts].map((entry) => ({
      loc: at(entryPath(entry)),
      lastmod: entry.updatedAt,
    })),
    { loc: at("/subscribe") },
    { loc: at(ACCESSIBILITY_PATH), lastmod: ACCESSIBILITY_REVIEWED },
    { loc: at(PRIVACY_PATH), lastmod: PRIVACY_REVIEWED },
  ];
  const xml = sitemapDocument(pages, { layout: "expanded", lastmodFormat: "datetime" });
  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
