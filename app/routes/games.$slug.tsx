import { useLoaderData } from "react-router";
import { getEnv } from "@dustinedwards/site-runtime/context";
import { publicPageHeaders } from "@dustinedwards/site-runtime/edge-cache";
import type { Route } from "./+types/games.$slug";
import { EntryPage, PostList } from "~/components/EntryPage";
import { getEntry, listEntries } from "~/lib/content.server";
import { entryPath } from "~/lib/site";
import { pageHead, titled } from "~/lib/site";

export const headers = () => publicPageHeaders();

export async function loader({ context, params }: Route.LoaderArgs) {
  const env = getEnv(context);
  const [entry, posts] = await Promise.all([
    getEntry(env, "game", params.slug),
    listEntries(env, "devlog", { game: params.slug }),
  ]);
  if (!entry) throw new Response("Not Found", { status: 404 });
  return { entry, posts };
}

export const meta: Route.MetaFunction = ({ loaderData: data }) =>
  data
    ? pageHead({
        path: entryPath(data.entry),
        title: titled(data.entry.title),
        description: data.entry.summary,
      })
    : [];

export default function Game() {
  const { entry, posts } = useLoaderData<typeof loader>();
  return (
    <>
      <EntryPage entry={entry} />
      {posts.length > 0 && (
        <section className="cap-page ig-section" aria-labelledby="game-devlog">
          <h2 className="ig-heading" id="game-devlog">
            Devlog
          </h2>
          <PostList posts={posts} />
        </section>
      )}
    </>
  );
}
