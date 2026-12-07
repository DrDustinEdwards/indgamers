// The media library's rows in D1 as the page reads them, and the one rule for where a file is used. site-api's media
// library (app/lib/carrel/media-adapter.server.ts) writes the rows and the MEDIA objects together.
import type { MediaUse } from "@dustinedwards/site-api";
import { media } from "@dustinedwards/site-api/drizzle";
import { inList } from "@dustinedwards/site-runtime/d1";
import { keysAtAddresses } from "@dustinedwards/site-runtime/image";
import { getDb } from "~/db/index.server";
import { entries } from "~/db/schema";
import { parseSource } from "~/lib/carrel/source";
import { MEDIA_ADDRESSES } from "~/lib/media/images";

/** The library files these keys name; a key the library does not hold is left out. */
export async function libraryFiles(
  env: Env,
  keys: readonly string[],
): Promise<Array<typeof media.$inferSelect>> {
  return getDb(env).select().from(media).where(inList(media.key, keys));
}

/**
 * Every place a file is used: each entry whose published text or waiting draft names its address. A draft counts, so a
 * file is never deleted out from under a save that has yet to publish.
 */
export async function usesByKey(env: Env): Promise<Map<string, MediaUse[]>> {
  const rows = await getDb(env).select().from(entries);
  const uses = new Map<string, MediaUse[]>();
  for (const row of rows) {
    const sources: Array<[string | null, string]> = [
      [row.published, "published text"],
      [row.draft, "draft waiting to publish"],
    ];
    for (const [source, detail] of sources) {
      if (!source) continue;
      const title = parseSource(source).title;
      for (const key of keysAtAddresses(source, MEDIA_ADDRESSES))
        uses.set(key, [...(uses.get(key) ?? []), { type: row.kind, id: row.id, title, detail }]);
    }
  }
  return uses;
}
