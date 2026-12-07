import { useLoaderData } from "react-router";
import { Empty } from "capsomer/react/empty";
import { getEnv } from "@dustinedwards/site-runtime/context";
import { publicPageHeaders } from "@dustinedwards/site-runtime/edge-cache";
import type { Route } from "./+types/devlog";
import { PostList } from "~/components/EntryPage";
import { listEntries } from "~/lib/content.server";
import { pageHead, SITE_NAME, titled } from "~/lib/site";

export const headers = () => publicPageHeaders();

export async function loader({ context }: Route.LoaderArgs) {
  return { posts: await listEntries(getEnv(context), "devlog") };
}

export const meta: Route.MetaFunction = () =>
  pageHead({
    path: "/devlog",
    title: titled("Devlog"),
    description: `Notes from ${SITE_NAME} on the games as they are made.`,
    pageType: "CollectionPage",
  });

export default function Devlog() {
  const { posts } = useLoaderData<typeof loader>();
  return (
    <section className="cap-page ig-page">
      <h1 className="ig-title">Devlog</h1>
      {posts.length > 0 ? (
        <PostList posts={posts} />
      ) : (
        <Empty
          kind="nothing-yet"
          title="No posts yet"
          action={
            <a className="cap-btn" data-variant="primary" href="/subscribe">
              Join the mailing list
            </a>
          }
        />
      )}
    </section>
  );
}
