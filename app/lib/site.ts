import { defineHead } from "@drdustinedwards/site-helpers/head";
import { organization } from "@drdustinedwards/site-helpers/schema";

export const SITE_URL = "https://indgamers.com";
/** The name, always written with its brackets. */
export const SITE_NAME = "Ind[ie] Gamers";
/** What the studio is, in the words its Roblox group uses. */
export const SITE_DESCRIPTION = "Independent game studio.";

/** The studio's Roblox group: where its games are published and where players join. */
export const ROBLOX_GROUP_URL = "https://www.roblox.com/communities/737815293/Ind-ie-Gamers";

/** The other ways people write and search the name; search engines read them from the site's structured data. */
export const SITE_ALTERNATE_NAMES = ["Indie Gamers", "IndGamers", "Ind Gamers", "indgamers.com"];

/** Where a visitor writes to the studio. */
export const CONTACT_EMAIL = "hello@indgamers.com";

/** The Cloudflare Web Analytics site token for indgamers.com: public, it is in every page's beacon tag. */
export const WEB_ANALYTICS_TOKEN = "7c69e7a3b35748d8afaf309d09ccd30d";

/** The site's IndexNow key, public by the protocol's design: served as /<key>.txt and sent with each changed page. */
export const INDEXNOW_KEY = "62335c958f9c9eafba60e12f76e4d0f6";

/** The day the accessibility statement was last reviewed: the date it states, and its sitemap lastmod. */
export const ACCESSIBILITY_REVIEWED = "2026-12-06";

/** The day the sign-up page and the home page's own text last changed: their sitemap lastmod until an entry is newer. */
export const PAGES_REVIEWED = "2026-12-07";

export const PRIVACY_PATH = "/privacy";
export const PRIVACY_REVIEWED = "2026-12-12";

export const DEVLOG_FEED_PATH = "/devlog/feed.xml";

/** The dark ground the site opens on (the mint family's), for the browser's own chrome and the web manifest. */
export const GROUND = { light: "#f2fdfa", dark: "#080f0d" };

type Page = Parameters<ReturnType<typeof defineHead>>[0];

const head = defineHead({
  origin: SITE_URL,
  siteName: SITE_NAME,
  image: {
    url: "/opengraph-image.png",
    width: 1200,
    height: 630,
    alt: `${SITE_NAME}, the name in a pixel face over a game controller`,
  },
  locale: "en_US",
  feeds: [{ type: "rss", href: DEVLOG_FEED_PATH, title: `${SITE_NAME} devlog` }],
});

/** A page's head, under the share card every page names. Each page passes its whole title (`titled`), with no trail. */
export const pageHead = (page: Page) => head({ fullTitle: true, breadcrumbs: false, ...page });

/** A page's title with the site's name after it. */
export const titled = (title: string) => `${title} | ${SITE_NAME}`;

/** Where an entry is read: /games/<slug> or /devlog/<slug>. */
export const entryPath = (entry: { kind: "devlog" | "game"; slug: string }) =>
  `/${entry.kind === "game" ? "games" : "devlog"}/${entry.slug}`;

/** The studio as structured data: its name and the others it goes by, its logo and its Roblox group. */
export const studio = () => ({
  ...organization({
    name: SITE_NAME,
    url: SITE_URL,
    logo: `${SITE_URL}/icon-192.png`,
    sameAs: [ROBLOX_GROUP_URL],
  }),
  alternateName: SITE_ALTERNATE_NAMES,
});
