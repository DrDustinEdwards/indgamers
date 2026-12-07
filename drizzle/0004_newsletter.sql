-- The mailing list: site-runtime's ./newsletter table (SUBSCRIBERS_SQL), double opt-in. A row with no confirmed_at is
-- pending and is never mailed. ADDITIVE: one new table and its two unique indexes.
CREATE TABLE IF NOT EXISTS subscribers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL,
  consented_at TEXT,
  unsubscribe_token TEXT,
  unsubscribed_at TEXT,
  confirmed_at TEXT,
  confirm_sent_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE UNIQUE INDEX IF NOT EXISTS subscribers_email_idx ON subscribers (email);
CREATE UNIQUE INDEX IF NOT EXISTS subscribers_token_idx ON subscribers (unsubscribe_token);
