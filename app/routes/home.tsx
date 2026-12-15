import { useLoaderData } from "react-router";
import { Hero } from "capsomer/react/hero";
import { jsonLd, website } from "@drdustinedwards/site-helpers/schema";
import { getEnv } from "@dustinedwards/site-runtime/context";
import { publicPageHeaders } from "@dustinedwards/site-runtime/edge-cache";
import type { Route } from "./+types/home";
import { GameGrid, PostList } from "~/components/EntryPage";
import { Bracketed, Wordmark } from "~/components/PixelArt";
import { CONTROLLER, STRIP } from "~/lib/art";
import { listEntries } from "~/lib/content.server";
import {
  pageHead,
  ROBLOX_GROUP_URL,
  SITE_ALTERNATE_NAMES,
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_URL,
  studio,
} from "~/lib/site";
import { turnstileSiteKey } from "@dustinedwards/site-runtime/turnstile";
import { SubscribeForm } from "./subscribe";

/** How many devlog posts the home page lists before it links to the rest. */
const LATEST_POSTS = 3;

// Stored at the edge until Carrel's next write purges it.
export const headers = () => publicPageHeaders();

export async function loader({ context }: Route.LoaderArgs) {
  const env = getEnv(context);
  const [games, posts] = await Promise.all([
    listEntries(env, "game"),
    listEntries(env, "devlog", { limit: LATEST_POSTS }),
  ]);
  return { games, posts, turnstileSiteKey: turnstileSiteKey(env) };
}

export const meta: Route.MetaFunction = () => [
  ...pageHead({
    path: "/",
    title: `${SITE_NAME} | Independent game studio`,
    description: HOME_DESCRIPTION,
  }),
  jsonLd({
    ...website({
      origin: SITE_URL,
      name: SITE_NAME,
      description: HOME_DESCRIPTION,
      publisher: studio(),
    }),
    alternateName: SITE_ALTERNATE_NAMES,
  }),
];

const HOME_DESCRIPTION = `${SITE_NAME}, also written Indie Gamers and IndGamers, is an independent game studio. Join for news, updates and playtests.`;

export default function Home() {
  const { games, posts, turnstileSiteKey: siteKey } = useLoaderData<typeof loader>();
  return (
    <>
      <div className="cap-page">
        <Hero
          title={<Wordmark stacked />}
          lead={`${SITE_DESCRIPTION} Join for news, updates and playtests.`}
          actions={
            <>
              <a className="cap-btn" data-variant="primary" data-size="lg" href="/subscribe">
                Join the mailing list
              </a>
              <a className="cap-btn" data-size="lg" href={ROBLOX_GROUP_URL}>
                Join the Roblox group
              </a>
            </>
          }
          aside={<Bracketed sprite={CONTROLLER} className="ig-hero-art" />}
        />
      </div>

      <ul className="ig-strip" aria-hidden="true">
        {STRIP.map(({ name, sprite }) => (
          <li key={name}>
            <Bracketed sprite={sprite} />
          </li>
        ))}
      </ul>

      {games.length > 0 && (
        <section className="cap-page ig-section" aria-labelledby="home-games">
          <h2 className="ig-heading" id="home-games">
            Games
          </h2>
          <GameGrid games={games} />
        </section>
      )}

      {posts.length > 0 && (
        <section className="cap-page ig-section" aria-labelledby="home-devlog">
          <h2 className="ig-heading" id="home-devlog">
            Devlog
          </h2>
          <PostList posts={posts} />
          <p>
            <a href="/devlog">Every devlog post</a>
          </p>
        </section>
      )}

      <div className="cap-page ig-section">
        <SubscribeForm compact turnstileSiteKey={siteKey} />
      </div>
    </>
  );
}
