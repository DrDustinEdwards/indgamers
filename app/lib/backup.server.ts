// Nightly D1 dump and MEDIA files into BACKUPS. `entries` is not `counted`: d1-dump refuses a dump whose every counted
// table is empty, and this site starts with no entries, so the mailing list's dump would never be marked complete.
// `entriesProblems` guards the same loss, an entries table emptied while its history is not.
import { createSiteBackup, type DumpResult } from "@dustinedwards/d1-dump";

const rowsOf = (dump: DumpResult, table: string) =>
  dump.tables.find((t) => t.name === table)?.rows ?? 0;

/** A delete removes an entry with its history, so history without any entry means the entries went some other way. */
function entriesProblems(dump: DumpResult): string[] {
  return rowsOf(dump, "entries") === 0 && rowsOf(dump, "entry_revisions") > 0
    ? ["entries dumped empty while entry_revisions holds history"]
    : [];
}

export const backup = createSiteBackup<Env>({
  dump: {
    // Gzipped, and 14 days here: the Amazon copy (capsid-backups) holds the weekly and monthly history.
    compress: true,
    retention: { policy: { daily: 14, weekly: 0, monthly: 0 } },

    required: ["entries", "entry_revisions", "subscribers"],
    check: entriesProblems,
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
