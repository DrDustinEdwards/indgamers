// Kept in step with the hand-written migrations in drizzle/. The packages' own tables are theirs.
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const entries = sqliteTable("entries", {
  id: text("id").primaryKey(),
  kind: text("kind", { enum: ["devlog", "game"] }).notNull(),
  // NULL while the entry is not live.
  published: text("published"),
  draft: text("draft"),
  publishedAt: text("published_at"),
  liveAt: text("live_at"),
  updatedAt: text("updated_at").notNull(),
  // Who made the state the entry holds (Carrel's actor); NULL where the change named no one.
  updatedBy: text("updated_by"),
  trashedAt: text("trashed_at"),
});

export const entryRevisions = sqliteTable("entry_revisions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  entryId: text("entry_id").notNull(),
  published: text("published"),
  draft: text("draft"),
  changeId: text("change_id").notNull(),
  createdAt: text("created_at").notNull(),
  // Who made the state this revision kept.
  author: text("author"),
});

export type EntryRow = typeof entries.$inferSelect;
