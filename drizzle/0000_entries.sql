-- The site's writing: one row per devlog post or game page (app/lib/carrel/source.ts), edited in Carrel. `id` is the
-- entry's address segment (/devlog/<id> or /games/<id>), so it is unique across both kinds. `published` is the source the
-- site shows, NULL while the entry is not live; `draft` is a Carrel save waiting for its publish, or NULL. A source is
-- Markdown with front matter. `published_at` is the date the entry shows and `live_at` is its last publish; both outlive
-- an unpublish, so a republish keeps the date.
CREATE TABLE entries (
  id TEXT PRIMARY KEY NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('devlog', 'game')),
  published TEXT,
  draft TEXT,
  published_at TEXT,
  live_at TEXT,
  updated_at TEXT NOT NULL,
  -- Who made the state the entry holds (Carrel's actor); NULL where the change named no one.
  updated_by TEXT,
  trashed_at TEXT
);

CREATE INDEX entries_live ON entries (kind, published_at) WHERE published IS NOT NULL;

-- Every write keeps the entry as it was before it. Never pruned: the contract's revisions are the whole history, and
-- only a delete of the entry removes them.
CREATE TABLE entry_revisions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  entry_id TEXT NOT NULL,
  published TEXT,
  draft TEXT,
  change_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  -- Who made the state this revision kept.
  author TEXT
);

CREATE INDEX entry_revisions_entry ON entry_revisions (entry_id, id);
