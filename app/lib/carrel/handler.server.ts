// Carrel's site API at /api/carrel/v1 and its preview links at /preview/<token>. CARREL_SITE_KEY reaches only those.
import { standardSiteApi } from "@dustinedwards/site-api";
import { INDEXNOW_KEY, SITE_URL } from "~/lib/site";
import { createCarrelAdapter } from "./adapter.server";

export function carrelApi(env: Env, origin: string, stylesheets: string[]) {
  return standardSiteApi({
    adapter: createCarrelAdapter(env, { origin, stylesheets }),
    key: env.CARREL_SITE_KEY,
    limiter: env.RATE_LIMITER,
    db: env.DB,
    indexNow: { origin: SITE_URL, key: INDEXNOW_KEY },
    hooks: ({ indexNow, webmention }) => [indexNow, webmention],
  });
}

/** The per-minute cron's job: site-api's maintenance (failed hooks, the store, the trash). Carrel holds scheduled changes. */
export async function runCarrelMaintenance(env: Env, now: Date): Promise<void> {
  await carrelApi(env, SITE_URL, []).runMaintenance({ now });
}
