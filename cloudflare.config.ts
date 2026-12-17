/// <reference types="node" />
// The Worker's configuration (cf 1, @cloudflare/vite-plugin 2). The D1 database's id stays out of git (public repo): CI's
// deploy sets INDGAMERS_D1_DATABASE_ID from the repository variable D1_DATABASE_ID, and the placeholder stands in for a
// local build and the tests. Secrets are set with `cf workers secrets`, never here: CARREL_SITE_KEY (Carrel's key for this
// site), ANTHROPIC_API_KEY (the media suggestions, straight at Anthropic) and, optionally, OPERATOR_TOKEN (the bearer Capsid
// Admin calls /api/operator with), and SUBSCRIBE_LINK_KEY (64 hex characters, `openssl rand -hex 32`: signs the mailing
// list's confirmation links).
import { bindings, defineConfig, exports, triggers } from "cf/config";

const ZERO_D1 = "00000000-0000-4000-8000-000000000000";

export default defineConfig({
  worker: {
    name: "indgamers",
    compatibilityDate: "2026-10-19",
    compatibilityFlags: ["nodejs_compat", "enable_request_signal"],
    entrypoint: "./workers/app.ts",
    // The site is served on its Custom Domains only, as they are attached today: workers.dev and preview URLs are off,
    // and a deploy cannot turn them back on.
    workersDev: false,
    previewUrls: false,
    domains: ["indgamers.com", "www.indgamers.com"],
    // Run the gateway next to D1 (primary in ENAM). A page or API call waits on D1 round trips, each a few ms
    // from there instead of tens of ms or more from the visitor's colo. Static assets and stored pages are still served
    // from the visitor's colo; the Renderer and the cron read the nearest copy instead (site-runtime ./d1-session).
    placement: {
      region: "aws:us-east-1",
    },
    // The page's edge cache (workers/app.ts). The default export is the GATEWAY, cache disabled, so it runs on every
    // request (the CSP report receiver, /media and Carrel's API). It calls the Renderer through ctx.exports with the path
    // as the cache key, and the Renderer's responses are stored. Only a response a route marks shared
    // (site-runtime ./edge-cache, publicPageHeaders) is kept; the rest are sent no-store. Carrel's writes purge the tag. No
    // `cross_version_cache`, so the Worker version stays in the key and every deploy starts cold.
    cache: {
      enabled: true,
    },
    observability: {
      enabled: true,
      // Every invocation's logs are kept: the site's traffic is far under Workers Logs' daily cap.
      logs: {
        enabled: true,
        headSamplingRate: 1,
      },
      // Traces at 10%, as the other sites: they show which colo answers each D1 query, which placement is tuned by.
      traces: {
        enabled: true,
        headSamplingRate: 0.1,
      },
    },
    // Every minute: site-api's maintenance (failed publish hooks run again). 03:37 UTC nightly: the D1 dump, the media
    // files backup and the 404 prune (app/lib/cron.server.ts).
    triggers: [
      triggers.scheduled({
        schedule: "* * * * *",
      }),
      triggers.scheduled({
        schedule: "37 3 * * *",
      }),
    ],
    env: {
      // Turnstile site key (public, safe to commit) of the indgamers.com widget. A plain-text var set in the dashboard is
      // dropped from a deploy's config, and `cf deploy` stops on the difference, so it is declared here. The secret
      // half, TURNSTILE_SECRET_KEY, is a dashboard secret, which a deploy keeps.
      TURNSTILE_SITE_KEY: bindings.text("0x4AAAAAAGxS5h5UdqS0ZuNQ"),
      // The deployed commit for /health's `sha`: the deploy job's build reads GITHUB_SHA. Empty for a local build.
      DEPLOY_SHA: bindings.text(process.env.GITHUB_SHA ?? ""),
      // The devlog posts and game pages Carrel writes, the media library's rows and the mailing list.
      DB: bindings.d1({
        name: "indgamers",
        id: process.env.INDGAMERS_D1_DATABASE_ID || ZERO_D1,
      }),
      // BACKUPS: nightly D1 dumps, and copies of the media files under files/media/ (d1-dump, app/lib/backup.server.ts).
      // MEDIA: the media library Carrel uploads to (app/lib/media), each file under uploads/ and served at /media/<key>, with
      // the earlier bytes of a replaced or turned file under history/, which is never served. Both buckets must exist before
      // the deploy that names them.
      BACKUPS: bindings.r2({
        name: "indgamers-backups",
      }),
      MEDIA: bindings.r2({
        name: "indgamers-media",
      }),
      // The mailing list's confirmation mail (app/lib/newsletter.server.ts), from news@indgamers.com through Cloudflare Email
      // Sending. The domain must be onboarded for sending before the first deploy that names the binding.
      SEND_EMAIL: bindings.sendEmail({}),
      // Cloudflare Images: each library picture's sizes for the page (site-runtime ./image, /media/<key>?w=), and the
      // turns, mirrors and shrinks an editor asks for in Carrel. Carries no id.
      IMAGES: bindings.images({}),
      // The deployed version's id and time: /health's cron check holds a job's "never ran" warning until its first window
      // since the deploy has passed.
      CF_VERSION_METADATA: bindings.versionMetadata(),
      // CSP violation reports (/csp-report), per address. Loose, because a page tripping ten rules sends ten.
      // namespace must be this site's own: sites sharing one share counters.
      CSP_REPORT_RATE_LIMIT: bindings.rateLimit({
        namespace: "7601",
        simple: {
          limit: 60,
          period: 60,
        },
      }),
      // Per-key rate limits for the operator API (/api/operator, site-runtime ./operator) and Carrel's site API: site-runtime's
      // RateLimiter, exported from workers/app.ts, one SQLite-backed instance per key.
      RATE_LIMITER: bindings.durableObject({
        worker: "indgamers",
        exportName: "RateLimiter",
      }),
    },
    // The class already lives as a SQLite Durable Object (the old `migrations` v1, now retired: moving to `exports` needs no
    // data migration). Gradual deploys are not offered for a Worker with these, so the deploy ships at 0.
    exports: {
      RateLimiter: exports.durableObject({
        storage: "sqlite",
      }),
      default: exports.worker({
        cache: {
          enabled: false,
        },
      }),
      Renderer: exports.worker({
        cache: {
          enabled: true,
        },
      }),
    },
  },
});
