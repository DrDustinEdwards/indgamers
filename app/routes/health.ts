// /health: 503 only when D1 does not answer, since no page renders without it; everything else warns. Not probed:
// BACKUPS (a dead bucket shows as a stale backup) and CSP_REPORT_RATE_LIMIT (every read spends a request's count).
import {
  durableObjectCheck,
  imagesCheck,
  r2Check,
  siteHealthResponse,
} from "@dustinedwards/site-runtime/health";
import type { Route } from "./+types/health";
import { backup } from "~/lib/backup.server";
import { getEnv } from "@dustinedwards/site-runtime/context";
import { allCronJobs } from "~/lib/cron.server";

export function loader({ context }: Route.LoaderArgs) {
  const env = getEnv(context);
  return siteHealthResponse(env, {
    backup: () => backup.status(env),
    jobs: allCronJobs(env),
    checks: [
      { ...r2Check("media", env.MEDIA), level: "warn" },
      imagesCheck("images", env.IMAGES),
      durableObjectCheck("rate_limiter", env.RATE_LIMITER),
    ],
  });
}
