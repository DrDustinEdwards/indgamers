// Nightly D1 dump and MEDIA files into BACKUPS. `entries` must dump exactly its live row count, or the dump stays
// unmarked and /health's backup age warns.
import { createSiteBackup } from "@dustinedwards/d1-dump";

export const backup = createSiteBackup<Env>({
  dump: {
    required: ["entry_revisions"],
    counted: ["entries"],
    exclude: ["preview_links"],
    credentials: {
      allow: {
        "subscribers.unsubscribe_token":
          "a one-click unsubscribe link's token: it can only unsubscribe its own address, and a restore must keep it so the links in sent mail still work",
      },
    },
  },
  // Inside its job's four-minute timeout (cron.server.ts); the next night goes on from where it stopped.
  files: [{ name: "media", source: (env) => env.MEDIA, timeBudgetMs: 180_000 }],
});
