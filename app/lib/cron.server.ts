// The scheduled jobs, keyed by the cron that fires them (wrangler.jsonc triggers.crons): site-runtime's standard set,
// which is site-api's maintenance every minute and, at 03:37 UTC, the D1 dump, the media dump and the 404 prune.
import { standardCron } from "@dustinedwards/site-runtime/site-kit";
import { backup } from "~/lib/backup.server";
import { runCarrelMaintenance } from "~/lib/carrel/handler.server";

export const { cronJobs, allCronJobs, operator } = standardCron<Env>({
  db: (env) => env.DB,
  backup,
  maintenance: runCarrelMaintenance,
});
