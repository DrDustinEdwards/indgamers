import { useLoaderData } from "react-router";
import { article, jsonLd, organization } from "@drdustinedwards/site-helpers/schema";
import { getEnv } from "@dustinedwards/site-runtime/context";
import { publicPageHeaders } from "@dustinedwards/site-runtime/edge-cache";
import type { Route } from "./+types/devlog.$slug";
import { EntryPage } from "~/components/EntryPage";
import { getEntry } from "~/lib/content.server";
import { entryPath } from "~/lib/site";
import { pageHead, SITE_NAME, SITE_URL, titled } from "~/lib/site";

export const headers = () => publicPageHeaders();

export async function loader({ context, params }: Route.LoaderArgs) {
  const entry = await getEntry(getEnv(context), "devlog", params.slug);
  if (!entry) throw new Response("Not Found", { status: 404 });
  return { entry };
}

export const meta: Route.MetaFunction = ({ loaderData: data }) => {
  if (!data) return [];
  const { entry } = data;
  const path = entryPath(entry);
  const dates = { published: entry.publishedAt, modified: entry.updatedAt };
  const studio = organization({ name: SITE_NAME, url: SITE_URL });
  return [
    ...pageHead({
      path,
      title: titled(entry.title),
      description: entry.summary,
      type: "article",
      article: { ...dates, tags: entry.tags },
    }),
    jsonLd(
      article({
        url: new URL(path, SITE_URL).href,
        headline: entry.title,
        description: entry.summary,
        ...dates,
        tags: entry.tags,
        author: studio,
        publisher: studio,
        type: "BlogPosting",
      }),
    ),
  ];
};

export default function DevlogPost() {
  return <EntryPage entry={useLoaderData<typeof loader>().entry} />;
}
