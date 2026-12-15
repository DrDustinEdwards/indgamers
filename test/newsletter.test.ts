// The mailing list through its server module over the site's migrations in SQLite and a send_email binding that keeps
// the mail. What must hold: nothing is subscribed until the mailed link is confirmed (once), a bad or expired link is
// refused, a repeat signup answers the same as a first one, an invalid address is refused, and one click unsubscribes.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fakeD1, migratedDb, site } from "./site.ts";

const { listPages, signup } = await site("lib/newsletter.server.ts");

type Env = Record<string, unknown>;

/** A mailed link opened (GET), and its button pressed (POST with the token in the form). */
const link = (path: string, token: string | null) =>
  new Request(
    `https://indgamers.com${path}${token === null ? "" : `?token=${encodeURIComponent(token)}`}`,
  );
const button = (path: string, token: string | null) =>
  new Request(`https://indgamers.com${path}`, {
    method: "POST",
    body: new URLSearchParams(token === null ? {} : { token }),
  });

const checkConfirmation = (env: Env, token: string | null, now?: Date) =>
  listPages.confirmLoader(env, link("/subscribe/confirm", token), now);
const confirmSubscription = (env: Env, token: string | null, now?: Date) =>
  listPages.confirmAction(env, button("/subscribe/confirm", token), now);
const checkUnsubscribe = (env: Env, token: string | null) =>
  listPages.unsubscribeLoader(env, link("/unsubscribe", token));
const unsubscribe = (env: Env, token: string | null, now?: Date) =>
  listPages.unsubscribeAction(env, button("/unsubscribe", token), now);

type Sent = { to: string; from: { email: string; name: string }; subject: string; text: string };

function setup() {
  const db = migratedDb();
  const sent: Sent[] = [];
  const env = {
    DB: fakeD1(db),
    SUBSCRIBE_LINK_KEY: "00".repeat(32),
    SEND_EMAIL: { send: async (mail: Sent) => (sent.push(mail), { messageId: "m" }) },
  } as Record<string, unknown>;
  const rows = () =>
    db
      .prepare(
        "SELECT email, confirmed_at, unsubscribed_at, confirm_sent_at, unsubscribe_token FROM subscribers ORDER BY id",
      )
      .all() as Record<string, string | null>[];
  return { env, sent, rows };
}

const post = (fields: Record<string, string>) =>
  new Request("https://indgamers.com/subscribe", {
    method: "POST",
    body: new URLSearchParams(fields),
  });

/** The confirmation link's token, from the last mail. */
const tokenOf = (sent: Sent[]) =>
  decodeURIComponent(
    /\/subscribe\/confirm\?token=([^\s"&]+)/.exec(sent.at(-1)?.text ?? "")?.[1] ?? "",
  );

const MINUTES = 60_000;

test("a signup subscribes no one until the mailed link is confirmed, which works once", async () => {
  const { env, sent, rows } = setup();
  const now = new Date("2026-12-07T12:00:00Z");

  const answer = await signup(env, post({ email: "  Ada@Example.COM ", consent: "on" }), now);
  assert.deepEqual(answer, { state: { ok: true }, status: 200 });
  assert.equal(sent.length, 1);
  assert.equal(sent[0].to, "ada@example.com");
  assert.deepEqual(sent[0].from, { email: "news@indgamers.com", name: "Ind[ie] Gamers" });
  assert.match(sent[0].text, /Foxing LLC/);
  assert.match(sent[0].text, /5900 Balcones Drive/);
  assert.equal(rows()[0].confirmed_at, null);

  const token = tokenOf(sent);
  assert.deepEqual(await checkConfirmation(env, `${token}x`, now), { status: "invalid" });
  // Opening the link (a mail scanner does) changes nothing; the button's POST confirms.
  assert.deepEqual(await checkConfirmation(env, token, now), {
    status: "confirm",
    email: "ada@example.com",
    token,
  });
  assert.equal(rows()[0].confirmed_at, null);
  assert.deepEqual(await confirmSubscription(env, token, now), {
    status: "done",
    email: "ada@example.com",
  });
  assert.match(rows()[0].confirmed_at ?? "", /^2026-12-07T/);
  assert.equal(rows()[0].confirm_sent_at, null);
  // Opened again, the used link only says it is done.
  assert.deepEqual(await confirmSubscription(env, token, now), {
    status: "done",
    email: "ada@example.com",
  });
});

test("a link past seven days, and one a newer link replaced, are refused", async () => {
  const { env, sent, rows } = setup();
  const first = new Date("2026-12-07T12:00:00Z");
  await signup(env, post({ email: "ada@example.com", consent: "on" }), first);
  const old = tokenOf(sent);

  const later = new Date(first.getTime() + 11 * MINUTES);
  await signup(env, post({ email: "ada@example.com", consent: "on" }), later);
  assert.equal(sent.length, 2);
  assert.deepEqual(await confirmSubscription(env, old, later), { status: "invalid" });

  const late = new Date(first.getTime() + 8 * 86_400_000);
  assert.deepEqual(await confirmSubscription(env, tokenOf(sent), late), {
    status: "expired",
    email: "ada@example.com",
  });
  assert.equal(rows()[0].confirmed_at, null);
  assert.deepEqual(await confirmSubscription(env, null, later), { status: "invalid" });
});

test("a repeat signup answers like the first and mails nothing more to a confirmed address", async () => {
  const { env, sent } = setup();
  const now = new Date("2026-12-07T12:00:00Z");
  const first = await signup(env, post({ email: "ada@example.com", consent: "on" }), now);
  await confirmSubscription(env, tokenOf(sent), now);
  const again = await signup(env, post({ email: "ADA@example.com", consent: "on" }), now);
  assert.deepEqual(again, first);
  assert.equal(sent.length, 1);
});

test("an invalid address, or no consent, is refused and stores nothing", async () => {
  const { env, sent, rows } = setup();
  for (const email of ["", "no-at-sign", "a@b", "a b@c.d", `${"a".repeat(250)}@b.co`]) {
    const answer = await signup(env, post({ email, consent: "on" }));
    assert.deepEqual(answer, {
      state: { ok: false, error: "Enter a valid email address." },
      status: 422,
    });
  }
  const unticked = await signup(env, post({ email: "ada@example.com" }));
  assert.equal(unticked.status, 422);
  assert.deepEqual(rows(), []);
  assert.equal(sent.length, 0);
});

test("signup is unavailable, and stores nothing, while the site cannot send mail", async () => {
  const { env, rows } = setup();
  const answer = await signup(
    { ...env, SEND_EMAIL: undefined } as Record<string, unknown>,
    post({ email: "ada@example.com", consent: "on" }),
  );
  assert.equal(answer.status, 503);
  assert.deepEqual(rows(), []);
});

test("a mail that does not go leaves no pending link behind", async () => {
  const { env, rows } = setup();
  const failing = {
    ...env,
    SEND_EMAIL: {
      send: async () => {
        throw new Error("refused");
      },
    },
  } as Record<string, unknown>;
  const answer = await signup(failing, post({ email: "ada@example.com", consent: "on" }));
  assert.equal(answer.status, 503);
  assert.equal(rows()[0].confirm_sent_at, null);
});

test("the sixth post from one address in a minute is turned away", async () => {
  const { env, rows } = setup();
  const counts = new Map<string, number>();
  const limited = {
    ...env,
    RATE_LIMITER: {
      idFromName: (name: string) => name,
      get: (key: string) => ({
        hit: async ([rule]: { limit: number }[]) => {
          const used = (counts.get(key) ?? 0) + 1;
          counts.set(key, used);
          return {
            ok: used <= rule.limit,
            used,
            limit: rule.limit,
            retryAfterSeconds: 30,
            window: 0,
          };
        },
      }),
    },
  } as Record<string, unknown>;
  for (let i = 0; i < 5; i++)
    assert.equal(
      (await signup(limited, post({ email: `a${i}@example.com`, consent: "on" }))).status,
      200,
    );
  const sixth = await signup(limited, post({ email: "a5@example.com", consent: "on" }));
  assert.equal(sixth.status, 429);
  assert.equal(rows().length, 5);
});

test("an unsubscribe link needs one confirmed click, is repeatable, and a signup does not undo it", async () => {
  const { env, sent, rows } = setup();
  const now = new Date("2026-12-07T12:00:00Z");
  await signup(env, post({ email: "ada@example.com", consent: "on" }), now);
  await confirmSubscription(env, tokenOf(sent), now);
  const unsubscribeToken = rows()[0].unsubscribe_token as string;

  assert.deepEqual(await checkUnsubscribe(env, "not-a-token"), { status: "invalid" });
  assert.deepEqual(await checkUnsubscribe(env, null), { status: "invalid" });
  // Opening the link only reads.
  assert.deepEqual(await checkUnsubscribe(env, unsubscribeToken), {
    status: "confirm",
    email: "ada@example.com",
    token: unsubscribeToken,
  });
  assert.equal(rows()[0].unsubscribed_at, null);

  assert.deepEqual(await unsubscribe(env, unsubscribeToken, now), {
    status: "done",
    email: "ada@example.com",
  });
  assert.deepEqual(await unsubscribe(env, unsubscribeToken, now), {
    status: "already",
    email: "ada@example.com",
  });
  // RFC 8058 one-click: a mail client posts to the link itself, the token in the query string and nothing in the form.
  assert.deepEqual(
    await listPages.unsubscribeAction(
      env,
      new Request(`https://indgamers.com/unsubscribe?token=${unsubscribeToken}`, {
        method: "POST",
      }),
      now,
    ),
    { status: "already", email: "ada@example.com" },
  );

  // A new signup mails a link but stays unsubscribed until that link is confirmed.
  const later = new Date(now.getTime() + 11 * MINUTES);
  assert.equal(
    (await signup(env, post({ email: "ada@example.com", consent: "on" }), later)).status,
    200,
  );
  assert.ok(rows()[0].unsubscribed_at);
  await confirmSubscription(env, tokenOf(sent), later);
  assert.equal(rows()[0].unsubscribed_at, null);
  assert.equal(rows()[0].unsubscribe_token, unsubscribeToken);
});

test("a signup whose bot check fails mails no one", async () => {
  const { env, sent, rows } = setup();
  const keyed = { ...env, TURNSTILE_SITE_KEY: "site", TURNSTILE_SECRET_KEY: "secret" } as Env;
  const answer = await signup(keyed, post({ email: "ada@example.com", consent: "on" }));
  assert.equal(answer.status, 422);
  assert.deepEqual(sent, []);
  assert.deepEqual(rows(), []);
});
