// /health: 503 only when D1 does not answer, since no page renders without it; everything else warns. The standard
// checks (media, images, rate limiter) plus the Send Email binding, which the mailing list needs. Not probed: BACKUPS (a
// dead bucket shows as a stale backup) and CSP_REPORT_RATE_LIMIT (every read spends a request's count).
import { getEnv } from "@dustinedwards/site-runtime/context";
import {
  durableObjectCheck,
  emailCheck,
  imagesCheck,
  r2Check,
  siteHealthResponse,
} from "@dustinedwards/site-runtime/health";
import type { Route } from "./+types/health";
import { backup } from "~/lib/backup.server";
import { allCronJobs } from "~/lib/cron.server";

export function loader({ context }: Route.LoaderArgs) {
  const env = getEnv(context);
  return siteHealthResponse(env, {
    backup: () => backup.status(env),
    jobs: allCronJobs(env),
    checks: [
      { ...r2Check("media", env.MEDIA), level: "warn" },
      imagesCheck("images", env.IMAGES),
      emailCheck("email", env.SEND_EMAIL),
      durableObjectCheck("rate_limiter", env.RATE_LIMITER),
    ],
  });
}
