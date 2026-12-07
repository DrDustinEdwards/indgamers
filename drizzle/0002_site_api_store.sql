-- site-api's own tables, SITE_API_STORE_SQL from @dustinedwards/site-api/store as written, read and written only through
-- its d1SiteApiStore, never through Drizzle (app/db/schema.ts): each Carrel write's answer under its change id, failed
-- publish hooks for the cron to run again, preview links, the webmentions the site sent, the uploads' duplicate index,
-- the paths of deleted or trashed entries (answered 410) and each publish hook's run.
CREATE TABLE IF NOT EXISTS site_api_writes (
  change_id TEXT PRIMARY KEY,
  route TEXT NOT NULL,
  request_hash TEXT NOT NULL,
  status INTEGER,
  response TEXT,
  state TEXT NOT NULL,
  at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS site_api_writes_at ON site_api_writes (at);
CREATE TABLE IF NOT EXISTS hook_retries (
  id TEXT PRIMARY KEY,
  hook TEXT NOT NULL,
  event TEXT NOT NULL,
  attempts INTEGER NOT NULL,
  next_at TEXT NOT NULL,
  last_error TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS hook_retries_due ON hook_retries (next_at);
CREATE TABLE IF NOT EXISTS preview_links (
  token_hash TEXT PRIMARY KEY,
  content_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  revoked_at TEXT,
  change_id TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS preview_links_content ON preview_links (content_id, expires_at);
CREATE TABLE IF NOT EXISTS webmention_targets (
  source TEXT PRIMARY KEY,
  targets TEXT NOT NULL,
  sent_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS media_uploads (
  sha256 TEXT PRIMARY KEY,
  media_id TEXT NOT NULL,
  at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS gone_paths (
  path TEXT PRIMARY KEY,
  gone_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS hook_runs (
  change_id TEXT NOT NULL,
  hook TEXT NOT NULL,
  ok INTEGER NOT NULL,
  at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS hook_runs_change ON hook_runs (change_id);
CREATE INDEX IF NOT EXISTS hook_runs_at ON hook_runs (at);
