import { ACCESSIBILITY_PATH } from "@drdustinedwards/site-helpers/accessibility";
import { llmsResponse } from "@drdustinedwards/site-helpers/llms";
import { getEnv } from "@dustinedwards/site-runtime/context";
import type { Route } from "./+types/llms";
import { listEntries, type EntrySummary } from "~/lib/content.server";
import { entryPath } from "~/lib/site";
import { PRIVACY_PATH, ROBLOX_GROUP_URL, SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "~/lib/site";

const link = (entry: EntrySummary) => ({
  title: entry.title,
  url: `${SITE_URL}${entryPath(entry)}`,
  description: entry.summary,
});

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = getEnv(context);
  const [games, posts] = await Promise.all([listEntries(env, "game"), listEntries(env, "devlog")]);
  return llmsResponse({
    origin: SITE_URL,
    request,
    title: SITE_NAME,
    summary: SITE_DESCRIPTION,
    sections: [
      ...(games.length ? [{ heading: "Games", links: games.map(link) }] : []),
      ...(posts.length ? [{ heading: "Devlog", links: posts.map(link) }] : []),
      {
        heading: "Site",
        links: [
          { title: "Mailing list", url: `${SITE_URL}/subscribe` },
          { title: "Roblox group", url: ROBLOX_GROUP_URL },
          { title: "Accessibility", url: `${SITE_URL}${ACCESSIBILITY_PATH}` },
          { title: "Privacy", url: `${SITE_URL}${PRIVACY_PATH}` },
        ],
      },
    ],
  });
}
