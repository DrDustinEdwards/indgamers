import { Links, Meta, Outlet, useLocation, useRouteError, useRouteLoaderData } from "react-router";
import { SITE_SCRIPT } from "virtual:islands";
import { markup } from "capsomer/behavior/trusted-html";
import { ErrorPage, errorTitle } from "capsomer/react/error-page";
import { ThemeColor } from "capsomer/react/theme-switch";
import { iconLinks } from "@drdustinedwards/site-helpers/icons";
import { getEnv } from "@dustinedwards/site-runtime/context";
import { cloudflareBeaconPinned, searchForAgentsMeta } from "@dustinedwards/site-runtime/csp";
import type { Route } from "./+types/root";
import { SiteChrome } from "./components/Chrome";
import { listEntries } from "./lib/content.server";
import { GROUND, SITE_NAME, SITE_URL, WEB_ANALYTICS_TOKEN } from "./lib/site";
import { THEME_SCRIPT } from "./lib/theme";
import "./app.css";

/** Which sections have something published, for the menus. */
export async function loader({ context }: Route.LoaderArgs) {
  const env = getEnv(context);
  const [games, devlog] = await Promise.all([
    listEntries(env, "game", { limit: 1 }),
    listEntries(env, "devlog", { limit: 1 }),
  ]);
  return { shelves: { games: games.length > 0, devlog: devlog.length > 0 } };
}

// Each page writes its own head; this is only the title of a page that failed.
export const meta: Route.MetaFunction = ({ error }) =>
  error ? [{ title: errorTitle(error, SITE_NAME) }] : [];

export const links: Route.LinksFunction = () => iconLinks();

export function Layout({ children }: { children: React.ReactNode }) {
  const data = useRouteLoaderData<typeof loader>("root");
  const path = useLocation().pathname;
  return (
    <html lang="en" data-theme="dark" data-family="mint" data-cap-site="indgamers">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="text-scale" content="scale" />
        {/* Dark unless the visitor chose light, which only the browser knows (THEME_SCRIPT). */}
        <ThemeColor choice="dark" ground={GROUND} />
        <Meta />
        <Links />
        <script dangerouslySetInnerHTML={markup(THEME_SCRIPT)} />
        {/* Every page leaves with no-transform (workers/app.ts), so Cloudflare adds neither of these and the page
            writes them itself: the Search for Agents lines and the Web Analytics beacon. */}
        {searchForAgentsMeta(SITE_URL).map((line) => (
          <meta key={line.name} {...line} />
        ))}
        <script {...cloudflareBeaconPinned(WEB_ANALYTICS_TOKEN)} suppressHydrationWarning />
      </head>
      <body>
        <SiteChrome shelves={data?.shelves} path={path}>
          {children}
        </SiteChrome>
        <script {...SITE_SCRIPT} defer />
      </body>
    </html>
  );
}

export default function App() {
  return <Outlet />;
}

// The Layout already holds the page's main.
export function ErrorBoundary() {
  return <ErrorPage error={useRouteError()} home="/" as="div" dev={import.meta.env.DEV} />;
}
