import { feedResponse, rssDocument } from "@drdustinedwards/site-helpers/feeds";
import { getEnv } from "@dustinedwards/site-runtime/context";
import type { Route } from "./+types/devlog.feed";
import { listEntries } from "~/lib/content.server";
import { DEVLOG_FEED_PATH, SITE_NAME, SITE_URL } from "~/lib/site";

/** The newest posts a reader's first fetch gets. */
const FEED_POSTS = 20;

// Each item is the post's title, summary and link; the post itself is read on the site.
export async function loader({ context }: Route.LoaderArgs) {
  const posts = await listEntries(getEnv(context), "devlog", { limit: FEED_POSTS });
  return feedResponse(
    "rss",
    rssDocument({
      title: `${SITE_NAME} devlog`,
      link: `${SITE_URL}/devlog`,
      description: `Notes from ${SITE_NAME} on the games as they are made.`,
      selfUrl: `${SITE_URL}${DEVLOG_FEED_PATH}`,
      origin: SITE_URL,
      itemPath: "/devlog",
      lastBuildDate: posts[0]?.updatedAt,
      posts: posts.map((post) => ({
        slug: post.slug,
        title: post.title,
        html: null,
        description: post.summary,
        publishAt: post.publishedAt,
        tags: post.tags,
      })),
    }),
  );
}
