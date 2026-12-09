// The nightly dump over the site's migrations in SQLite and an in-memory bucket. What must hold: a new site with no
// entries and one subscriber still gets a complete dump (d1-dump refuses a dump whose every counted table is empty, so
// `entries` is not counted), and an entries table emptied while its history remains is refused.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fakeD1, migratedDb, site } from "./site.ts";

const { backup } = await site("lib/backup.server.ts");

function bucket() {
  const objects = new Map<string, string>();
  return {
    objects,
    put: async (key: string, value: string | Uint8Array) => {
      objects.set(key, typeof value === "string" ? value : new TextDecoder().decode(value));
    },
    createMultipartUpload: async (key: string) => {
      const parts: Uint8Array[] = [];
      return {
        uploadPart: async (partNumber: number, value: Uint8Array) => {
          parts[partNumber - 1] = value;
          return { partNumber, etag: `part-${partNumber}` };
        },
        complete: async () => {
          const decoder = new TextDecoder();
          objects.set(key, parts.map((part) => decoder.decode(part, { stream: true })).join(""));
        },
        abort: async () => {},
      };
    },
    get: async (key: string) => {
      const text = objects.get(key);
      return text === undefined ? null : { text: async () => text };
    },
    list: async ({ prefix = "" }: { prefix?: string }) => ({
      objects: [...objects.keys()].filter((key) => key.startsWith(prefix)).map((key) => ({ key })),
      truncated: false,
    }),
    delete: async (keys: string | string[]) => {
      for (const key of [keys].flat()) objects.delete(key);
    },
  };
}

const run = (db: ReturnType<typeof migratedDb>) => {
  const BACKUPS = bucket();
  return { BACKUPS, result: backup.runBackup({ DB: fakeD1(db), BACKUPS } as never) };
};

test("a site with no entries and one subscriber is dumped and marked complete", async () => {
  const db = migratedDb();
  db.exec("INSERT INTO subscribers (email, unsubscribe_token) VALUES ('a@example.com', 't')");
  const { BACKUPS, result } = run(db);
  const { dump } = await result;
  assert.equal(dump.tables.find((t: { name: string }) => t.name === "subscribers")?.rows, 1);
  assert.ok([...BACKUPS.objects.keys()].some((key) => key.endsWith("_complete.json")));
});

test("entries emptied while their history remains is refused, and nothing is marked complete", async () => {
  const db = migratedDb();
  db.exec(
    "INSERT INTO entry_revisions (entry_id, draft, change_id, created_at) VALUES ('a', 'x', 'c', '2026-12-07T00:00:00Z')",
  );
  const { BACKUPS, result } = run(db);
  await assert.rejects(result, /entries dumped empty while entry_revisions holds history/);
  assert.ok(![...BACKUPS.objects.keys()].some((key) => key.endsWith("_complete.json")));
});
