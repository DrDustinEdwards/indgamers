// Carrel's content group over the `entries` table: devlog posts and game pages, each a Markdown source with front matter
// (./source.ts). A content id is the entry's slug, its address segment, so it is unique across both kinds. Every write
// first copies the row into entry_revisions, and none is ever pruned: a delete of the entry alone removes its history.
import { and, desc, eq, sql } from "drizzle-orm";
import {
  contentVersion,
  NotFoundError,
  orderAndPage,
  RefusedError,
  utc,
  VersionConflictError,
  type ContentAdapter,
  type ContentSummary,
  type WriteResult,
} from "@dustinedwards/site-api";
import { setTags } from "@dustinedwards/site-api/frontmatter";
import { joinSource, splitSource } from "@drdustinedwards/site-helpers/frontmatter";
import { ContentError } from "@drdustinedwards/site-helpers/render/nomath";
import { isSlug } from "@drdustinedwards/site-helpers/slug";
import { getDb } from "~/db/index.server";
import { entries, entryRevisions, type EntryRow } from "~/db/schema";
import { renderEntry } from "~/lib/content.server";
import { entryPath } from "~/lib/site";
import { parseSource, SourceError, type EntrySource } from "./source";

type Snapshot = Pick<EntryRow, "published" | "draft">;
type Fields = Partial<
  Pick<EntryRow, "published" | "draft" | "publishedAt" | "liveAt" | "trashedAt">
>;

/** The author of a change that named no one: the site itself. */
const OWNER = "indgamers";

const versionOf = (s: Snapshot): Promise<string> => contentVersion([s.published, s.draft]);

/** What Carrel edits: the waiting draft, else the live text. An entry always holds one of them. */
function sourceOf(s: Snapshot): string {
  const source = s.draft ?? s.published;
  if (source === null) throw new Error("An entry holds neither a published text nor a draft.");
  return source;
}

/** Parses a source as a refusal in the writer's words when it will not do. */
function parsed(source: string): EntrySource {
  try {
    return parseSource(source);
  } catch (error) {
    if (error instanceof SourceError) throw new RefusedError(error.message);
    throw error;
  }
}

/** A source for an entry of this kind; the kind is set when the entry is made and never moves. */
function parsedFor(kind: EntryRow["kind"], source: string): EntrySource {
  const entry = parsed(source);
  if (entry.kind !== kind)
    throw new RefusedError(
      `This is a ${kind}; its kind cannot change. Make a new entry for a ${entry.kind}.`,
    );
  return entry;
}

const notTrashed = (row: EntryRow) => {
  if (row.trashedAt) throw new RefusedError("This entry is in the trash. Restore it first.");
};

const statusOf = (row: Snapshot) => (row.published === null ? "draft" : "published");

export function carrelEntries(
  env: Env,
  log: (entry: Record<string, unknown>) => void = console.log,
): ContentAdapter {
  const db = getDb(env);

  async function find(id: string): Promise<EntryRow | null> {
    const rows = await db.select().from(entries).where(eq(entries.id, id)).limit(1);
    return rows[0] ?? null;
  }

  /**
   * The entry at the version the writer saw. A stale version is a conflict; an unknown id is a not found, or a conflict
   * with no current version where the write could have made it (a save, a publish or an unpublish).
   */
  async function held(
    id: string,
    expectedVersion: string,
    absent: Error = new NotFoundError(),
  ): Promise<EntryRow> {
    const row = await find(id);
    if (!row) throw absent;
    const version = await versionOf(row);
    if (version !== expectedVersion) throw new VersionConflictError(version);
    return row;
  }

  async function summaryOf(row: EntryRow): Promise<ContentSummary> {
    const entry = parseSource(sourceOf(row));
    return {
      id: row.id,
      kind: row.kind,
      title: entry.title,
      status: statusOf(row),
      path: row.published === null ? null : entryPath({ kind: row.kind, slug: row.id }),
      publishedAt: row.publishedAt,
      hasDraft: row.published !== null && row.draft !== null,
      updatedAt: row.updatedAt,
      version: await versionOf(row),
      tags: entry.tags,
      excerpt: entry.summary.slice(0, 5000),
      trashedAt: row.trashedAt,
    };
  }

  /** The row's next state, written in one batch with a copy of the row as it was; a write in between is a conflict. */
  async function write(
    event: string,
    row: EntryRow,
    changeId: string,
    fields: Fields,
    actor?: { name: string },
  ): Promise<WriteResult> {
    const now = new Date().toISOString();
    const unchanged = and(eq(entries.id, row.id), eq(entries.updatedAt, row.updatedAt));
    const [, updated] = await db.batch([
      db.insert(entryRevisions)
        .select(sql`SELECT NULL, id, published, draft, ${changeId}, ${now}, updated_by
        FROM entries WHERE id = ${row.id} AND updated_at = ${row.updatedAt}`),
      db
        .update(entries)
        .set({ ...fields, updatedAt: now, updatedBy: actor?.name ?? null })
        .where(unchanged)
        .returning({ id: entries.id }),
    ]);
    if (updated.length === 0)
      throw new VersionConflictError(await versionOf((await find(row.id)) ?? row));
    const after = { ...row, ...fields };
    const version = await versionOf(after);
    log({ event: `carrel.${event}`, id: row.id, version, changeId });
    return { id: row.id, version, status: statusOf(after), changeId };
  }

  async function create(id: string, source: string, changeId: string, actor?: { name: string }) {
    // The version check comes before the parse, so a clash is a conflict whatever the body holds.
    const existing = await find(id);
    if (existing) throw new VersionConflictError(await versionOf(existing));
    if (!isSlug(id))
      throw new RefusedError(
        "An entry's id is its address: lower case letters and digits, joined by single hyphens.",
      );
    const { kind } = parsed(source);
    const created = await db
      .insert(entries)
      .values({
        id,
        kind,
        draft: source,
        updatedAt: new Date().toISOString(),
        updatedBy: actor?.name ?? null,
      })
      .onConflictDoNothing()
      .returning({ id: entries.id });
    if (created.length === 0) throw new VersionConflictError(null);
    const version = await versionOf({ published: null, draft: source });
    log({ event: "carrel.create", id, version, changeId });
    return { id, version, status: "draft" as const, changeId };
  }

  /** The source with its tags replaced, or the source as it was when it has none to change. */
  function tagged(source: string | null, tags: string[]): string | null {
    if (source === null) return null;
    const parts = splitSource(source);
    return joinSource({ ...parts, front: setTags(parts.front ?? "", tags) });
  }

  return {
    // The excerpt is front matter's summary a list shows (source.ts).
    postFields: ["excerpt"],
    filters: ["kind", "tag", "published"],
    publishedAtSettable: true,
    hasDraft: true,

    async list(query) {
      const needle = query.q?.toLowerCase();
      const after = query.publishedAfter ? utc(query.publishedAfter) : null;
      const before = query.publishedBefore ? utc(query.publishedBefore) : null;
      const rows = (await db.select().from(entries))
        .map((row) => ({ row, entry: parseSource(sourceOf(row)) }))
        .filter(
          ({ row, entry }) =>
            Boolean(row.trashedAt) === Boolean(query.trashed) &&
            (!query.status ||
              query.status === statusOf(row) ||
              (query.status === "draft" && row.draft !== null)) &&
            (!query.kind || query.kind === row.kind) &&
            (!query.tag || entry.tags.some((t) => t.toLowerCase() === query.tag?.toLowerCase())) &&
            (!after || (row.publishedAt !== null && row.publishedAt >= after)) &&
            (!before || (row.publishedAt !== null && row.publishedAt <= before)) &&
            (!needle || [row.id, sourceOf(row)].some((t) => t.toLowerCase().includes(needle))),
        );
      const { page, ...rest } = orderAndPage(rows, query, {
        updated: ({ row }) => row.updatedAt,
        published: ({ row }) => row.publishedAt ?? "",
        title: ({ entry }) => entry.title.toLowerCase(),
      });
      return { ...rest, items: await Promise.all(page.map(({ row }) => summaryOf(row))) };
    },

    async get(id) {
      const row = await find(id);
      if (!row) return null;
      return {
        ...(await summaryOf(row)),
        format: "markdown" as const,
        source: sourceOf(row),
        version: await versionOf(row),
      };
    },

    async saveDraft(id, input) {
      if (input.expectedVersion === null)
        return create(id, input.source, input.changeId, input.actor);
      const row = await held(id, input.expectedVersion, new VersionConflictError(null));
      notTrashed(row);
      parsedFor(row.kind, input.source);
      // A draft equal to the live text is no draft.
      return write(
        "save",
        row,
        input.changeId,
        { draft: input.source === row.published ? null : input.source },
        input.actor,
      );
    },

    async publish(id, input) {
      const row = await held(id, input.expectedVersion, new VersionConflictError(null));
      notTrashed(row);
      const source = input.source ?? sourceOf(row);
      const entry = parsedFor(row.kind, source);
      if (!entry.summary)
        throw new RefusedError(
          "Write an excerpt before publishing: lists and search results show it.",
        );
      const now = new Date().toISOString();
      const publishedAt = input.publishedAt ? utc(input.publishedAt) : (row.publishedAt ?? now);
      // A page that would not render never goes live.
      try {
        await renderEntry(env, id, source, { publishedAt, updatedAt: now });
      } catch (error) {
        if (error instanceof ContentError) throw new RefusedError(error.message);
        throw error;
      }
      return write(
        "publish",
        row,
        input.changeId,
        { published: source, draft: null, publishedAt, liveAt: now },
        input.actor,
      );
    },

    async unpublish(id, input) {
      const row = await held(id, input.expectedVersion, new VersionConflictError(null));
      if (row.published === null) throw new RefusedError("This entry is not live.");
      // Back to a draft: the waiting draft if there is one, else the text that was live.
      return write(
        "unpublish",
        row,
        input.changeId,
        { published: null, draft: row.draft ?? row.published },
        input.actor,
      );
    },

    // The tags of the source, live text and waiting draft alike, so a live page changes with them.
    async setTags(id, input) {
      const row = await held(id, input.expectedVersion);
      notTrashed(row);
      return write(
        "tags",
        row,
        input.changeId,
        {
          published: tagged(row.published, input.tags),
          draft: tagged(row.draft, input.tags),
          ...(row.published === null ? {} : { liveAt: new Date().toISOString() }),
        },
        input.actor,
      );
    },

    // A live entry leaves the site as it goes in, and comes back as a draft.
    async trash(id, input) {
      const row = await held(id, input.expectedVersion);
      notTrashed(row);
      return write(
        "trash",
        row,
        input.changeId,
        { published: null, draft: sourceOf(row), trashedAt: new Date().toISOString() },
        input.actor,
      );
    },

    async restore(id, input) {
      const row = await held(id, input.expectedVersion);
      if (!row.trashedAt) throw new RefusedError("This entry is not in the trash.");
      return write("restore", row, input.changeId, { trashedAt: null }, input.actor);
    },

    // For good, and only from the trash, so a live entry never loses its address in one step.
    async delete(id, input) {
      const row = await held(id, input.expectedVersion);
      if (!row.trashedAt)
        throw new RefusedError("Move the entry to the trash first: a delete cannot be undone.");
      const [deleted] = await db.batch([
        db
          .delete(entries)
          .where(and(eq(entries.id, id), eq(entries.updatedAt, row.updatedAt)))
          .returning({ id: entries.id }),
        // The history goes only with the entry.
        db
          .delete(entryRevisions)
          .where(
            and(
              eq(entryRevisions.entryId, id),
              sql`NOT EXISTS (SELECT 1 FROM entries WHERE id = ${id})`,
            ),
          ),
      ]);
      if (deleted.length === 0)
        throw new VersionConflictError(await versionOf((await find(id)) ?? row));
    },

    async revisions(id) {
      const row = await find(id);
      if (!row) return null;
      const kept = await db
        .select()
        .from(entryRevisions)
        .where(eq(entryRevisions.entryId, id))
        .orderBy(desc(entryRevisions.id));
      // The kept rows are the states before each change, so the entry as it stands leads the history.
      const history = [
        {
          version: await versionOf(row),
          at: row.updatedAt,
          author: row.updatedBy ?? OWNER,
          message: "The entry as it stands now",
        },
        ...(await Promise.all(
          kept.map(async (r) => ({
            version: await versionOf(r),
            at: r.createdAt,
            author: r.author ?? OWNER,
            message: `Kept before change ${r.changeId}`,
          })),
        )),
      ];
      const seen = new Set<string>();
      return history.filter((r) => !seen.has(r.version) && seen.add(r.version));
    },

    async revisionSource(id, version) {
      const row = await find(id);
      if (!row) return null;
      const candidates: Snapshot[] = [
        row,
        ...(await db.select().from(entryRevisions).where(eq(entryRevisions.entryId, id))),
      ];
      for (const c of candidates) if ((await versionOf(c)) === version) return sourceOf(c);
      return null;
    },
  };
}
