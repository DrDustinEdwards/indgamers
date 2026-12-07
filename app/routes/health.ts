// /health: site-runtime's standard answer. 503 only when D1 does not answer, since no page renders without it.
import { getEnv } from "@dustinedwards/site-runtime/context";
import { standardHealth } from "@dustinedwards/site-runtime/site-kit";
import type { Route } from "./+types/health";
import { backup } from "~/lib/backup.server";
import { allCronJobs } from "~/lib/cron.server";

export function loader({ context }: Route.LoaderArgs) {
  const env = getEnv(context);
  return standardHealth(env, { backup: () => backup.status(env), jobs: allCronJobs(env) });
}
