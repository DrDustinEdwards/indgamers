import { sql } from "drizzle-orm";
import { sqliteTable, integer, text, uniqueIndex } from "drizzle-orm/sqlite-core";

// The mailing list (drizzle/0004_newsletter.sql, site-runtime's ./newsletter SUBSCRIBERS_SQL). Times are ISO strings.
export const subscribers = sqliteTable(
  "subscribers",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    email: text("email").notNull(),
    // When the person confirmed from the mailed link.
    consentedAt: text("consented_at"),
    // The one-click unsubscribe token: it can only unsubscribe its own address.
    unsubscribeToken: text("unsubscribe_token"),
    // Set on unsubscribe; the row is kept, so a later signup does not silently resubscribe it.
    unsubscribedAt: text("unsubscribed_at"),
    confirmedAt: text("confirmed_at"),
    // When the one outstanding confirmation link was sent (part of its signed payload, cleared once used).
    confirmSentAt: text("confirm_sent_at"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (t) => [
    uniqueIndex("subscribers_email_idx").on(t.email),
    uniqueIndex("subscribers_token_idx").on(t.unsubscribeToken),
  ],
);
