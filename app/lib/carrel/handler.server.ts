// Carrel's site API at /api/carrel/v1 and its preview links at /preview/<token>. CARREL_SITE_KEY reaches only those.
import { standardSiteApi, webmentionHook } from "@dustinedwards/site-api";
import { d1SiteApiStore } from "@dustinedwards/site-api/store";
import { rateLimiterOf } from "~/lib/bindings.server";
import { INDEXNOW_KEY, SITE_URL } from "~/lib/site";
import { createCarrelAdapter } from "./adapter.server";
import { ownPagesFetch } from "./self-fetch.server";

/** `render` draws one of the site's own pages in-process; the cron, which has no request, reads them over the network. */
export function carrelApi(
  env: Env,
  origin: string,
  stylesheets: string[],
  render?: (request: Request) => Promise<Response>,
) {
  return standardSiteApi({
    adapter: createCarrelAdapter(env, { origin, stylesheets }),
    key: env.CARREL_SITE_KEY,
    limiter: rateLimiterOf(env),
    db: env.DB,
    indexNow: { origin: SITE_URL, key: INDEXNOW_KEY },
    hooks: ({ indexNow, webmention }) => [
      indexNow,
      render
        ? webmentionHook({
            store: d1SiteApiStore(env.DB),
            fetch: ownPagesFetch(origin, render),
          })
        : webmention,
    ],
  });
}

/** The per-minute cron's job: site-api's maintenance (failed hooks, the store, the trash). Carrel holds scheduled changes. */
export async function runCarrelMaintenance(env: Env, now: Date): Promise<void> {
  await carrelApi(env, SITE_URL, []).runMaintenance({ now });
}
