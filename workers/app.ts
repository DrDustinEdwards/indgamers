// aislop-ignore-next-line ai-slop/hallucinated-import -- a Workers built-in, not an npm package
import { WorkerEntrypoint } from "cloudflare:workers";
import type { ServerBuild } from "react-router";
import { siteApiStep } from "@dustinedwards/site-api";
import { standardFiles } from "@drdustinedwards/site-helpers/files";
import { markdownCopies } from "@drdustinedwards/site-helpers/markdown-copy";
import { operatorJobTools } from "@dustinedwards/site-runtime/cron";
import { defineSite, siteRenderer, siteWorker } from "@dustinedwards/site-runtime/worker";
import { allCronJobs, cronJobs } from "../app/lib/cron.server";
import { carrelApi } from "../app/lib/carrel/handler.server";
import { backup } from "../app/lib/backup.server";
import { serveMedia } from "../app/lib/media/serve.server";
import {
  CONTACT_EMAIL,
  GROUND,
  INDEXNOW_KEY,
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_URL,
} from "../app/lib/site";
import { withSecurityHeaders } from "./security-headers";
import { FONT_PRELOADS } from "../app/lib/preloads";

// Bound as RATE_LIMITER (wrangler.jsonc).
export { RateLimiter } from "@dustinedwards/site-runtime/rate-limit/durable-object";

/** Paths with no Markdown copy: files, the APIs, and the pages that answer one reader. */
const NO_COPY = ["/media/", "/api/", "/preview/", "/subscribe", "/unsubscribe"];

const site = defineSite<Env>({
  name: SITE_NAME,
  serverBuild: () => import("virtual:react-router/server-build") as Promise<ServerBuild>,
  mode: import.meta.env.MODE,
  withSecurityHeaders,
  canonical: { host: new URL(SITE_URL).hostname },
  // security.txt lists the studio's own address, so the site names no person.
  securityContact: CONTACT_EMAIL,
  files: standardFiles({
    origin: SITE_URL,
    indexNowKey: INDEXNOW_KEY,
    ai: { name: SITE_NAME, contact: CONTACT_EMAIL },
    manifest: {
      name: SITE_NAME,
      description: SITE_DESCRIPTION,
      themeColor: GROUND.dark,
      backgroundColor: GROUND.dark,
      lang: "en",
    },
  }),
  operator: (env) =>
    operatorJobTools({
      db: env.DB,
      jobs: () => allCronJobs(env),
      backupStatus: () => backup.status(env),
      files: ["media"],
    }),
  steps: [
    // Each size cached at the edge.
    (request, env, _ctx, { url }) =>
      url.pathname.startsWith("/media/")
        ? serveMedia(request, env, (caches as CacheStorage & { default: Cache }).default)
        : undefined,
    siteApiStep(async (env, kit) => carrelApi(env, kit.url.origin, await kit.stylesheets())),
  ],
  preloads: FONT_PRELOADS,
  // Every HTML page leaves with no-transform, so the edge edits none and each keeps its ETag; the page writes the
  // Web Analytics beacon and the Search for Agents lines itself (app/root.tsx).
  untransformedPages: true,
  // A Markdown copy of every public page at its path plus .md, which llms.txt promises.
  wrap: (handler) =>
    markdownCopies(handler, {
      origin: SITE_URL,
      siteMarkdown: false,
      skip: (path) => NO_COPY.some((prefix) => path.startsWith(prefix)),
    }),
  cron: cronJobs,
});

export class Renderer extends siteRenderer(WorkerEntrypoint<Env>, site) {}

export default siteWorker(site) satisfies ExportedHandler<Env>;
