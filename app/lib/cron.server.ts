// The scheduled jobs, keyed by the cron that fires them (wrangler.jsonc triggers.crons). The nightly jobs take ten
// minutes in all, inside a scheduled invocation's 15.
import { backupJob, siteApiMaintenanceJob, type CronJob } from "@dustinedwards/site-runtime/cron";
import { pruneNotFoundJob } from "@dustinedwards/site-runtime/not-found";
import { backup } from "~/lib/backup.server";
import { runCarrelMaintenance } from "~/lib/carrel/handler.server";

const MINUTE_CRON = "* * * * *";
const NIGHTLY_CRON = "37 3 * * *";

const MINUTE = 60_000;

export function cronJobs(env: Env, scheduledTime: Date): Record<string, CronJob[]> {
  return {
    [MINUTE_CRON]: [siteApiMaintenanceJob(() => runCarrelMaintenance(env, scheduledTime))],
    [NIGHTLY_CRON]: [
      backupJob(() => backup.runBackup(env)),
      backupJob(() => backup.runFilesBackup(env), { name: "media-backup", timeoutMs: 4 * MINUTE }),
      pruneNotFoundJob(env.DB),
    ],
  };
}

/** Every job of every cron, for /health's cronCheck, which never calls `run`. */
export function allCronJobs(env: Env): CronJob[] {
  return Object.values(cronJobs(env, new Date())).flat();
}
