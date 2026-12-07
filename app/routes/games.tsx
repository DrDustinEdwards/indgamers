import { useLoaderData } from "react-router";
import { Empty } from "capsomer/react/empty";
import { getEnv } from "@dustinedwards/site-runtime/context";
import { publicPageHeaders } from "@dustinedwards/site-runtime/edge-cache";
import type { Route } from "./+types/games";
import { GameGrid } from "~/components/EntryPage";
import { listEntries } from "~/lib/content.server";
import { pageHead, SITE_NAME, titled } from "~/lib/site";

export const headers = () => publicPageHeaders();

export async function loader({ context }: Route.LoaderArgs) {
  return { games: await listEntries(getEnv(context), "game") };
}

export const meta: Route.MetaFunction = () =>
  pageHead({
    path: "/games",
    title: titled("Games"),
    description: `The games ${SITE_NAME} makes.`,
    pageType: "CollectionPage",
  });

export default function Games() {
  const { games } = useLoaderData<typeof loader>();
  return (
    <section className="cap-page ig-page">
      <h1 className="ig-title">Games</h1>
      {games.length > 0 ? (
        <GameGrid games={games} />
      ) : (
        <Empty
          kind="nothing-yet"
          title="No games are out yet"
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
