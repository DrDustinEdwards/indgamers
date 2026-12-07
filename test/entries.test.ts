// The site's writing through Carrel's real route (site-api's handler, through localClient; test/media.test.ts runs the conformance suite),
// over the site's own migrations in SQLite: what Carrel writes is what the pages read, kinds stay apart, and a
// revision is never lost. Names and text are neutral fixtures; nothing about a real game is written here.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fakeD1, migratedDb, site } from "./site.ts";

const { SiteApiError, localClient } = await import("@dustinedwards/site-api/client");
const { MEDIA_LIBRARY_SQL } = await import("@dustinedwards/site-api");
const { SITE_API_STORE_SQL } = await import("@dustinedwards/site-api/store");
const { memoryAdapter } = await import("@dustinedwards/site-api/testing");
const { carrelEntries } = await site("lib/carrel/entries.server.ts");
const { getEntry, latestChange, listEntries } = await site("lib/content.server.ts");
const { entryPath } = await site("lib/site.ts");

const SPRITE = ["sprite: |", "  .m.", "  m#m", "  .m."];

/** A source: the front matter's lines (kind and title are the minimum), then the body. */
const source = (lines: string[], body = "Hello **world**.\n") =>
  `---\n${lines.join("\n")}\n---\n${body}`;
const devlog = (...extra: string[]) =>
  source(["kind: devlog", "title: Test post", "excerpt: A test post.", ...extra]);
const game = (...extra: string[]) =>
  source(["kind: game", "title: Test game", "excerpt: A test game.", ...extra]);

function sample() {
  const db = migratedDb();
  const env = { DB: fakeD1(db) };
  // The site's own content group; the preview is the reference adapter's, since the site's draws the page with its
  // components, which this test does not load.
  const adapter = {
    site: { id: "sample", name: "Sample", origin: "https://sample.example.com" },
    preview: memoryAdapter().preview,
    content: carrelEntries(env, () => {}),
  };
  const client = localClient(adapter);
  let changes = 0;
  const change = () => `change-${++changes}`;
  /** Saves a new entry as a draft, then publishes it. Returns the version after each. */
  const create = async (id: string, text: string, publishedAt?: string) => {
    const draft = await client.saveDraft(id, {
      source: text,
      expectedVersion: null,
      changeId: change(),
    });
    const live = await client.publish(id, {
      expectedVersion: draft.version,
      changeId: change(),
      ...(publishedAt ? { publishedAt } : {}),
    });
    return { draft, live };
  };
  return { db, env, adapter, client, change, create };
}

/** The status and message a refused call answered. */
const refusal = async (promise: Promise<unknown>) => {
  try {
    await promise;
    return { status: 200, message: "" };
  } catch (error) {
    if (error instanceof SiteApiError)
      return { status: error.status, message: error.body?.message ?? "" };
    throw error;
  }
};

test("a devlog post is a draft until it is published, then the pages read it, and an unpublish takes it down", async () => {
  const { env, client, change } = sample();
  const draft = await client.saveDraft("test-post", {
    source: devlog("tags: [one, two words]", "game: test-game", ...SPRITE),
    expectedVersion: null,
    changeId: change(),
  });
  assert.equal(draft.status, "draft");
  assert.deepEqual(await listEntries(env, "devlog"), []);
  assert.equal(await getEntry(env, "devlog", "test-post"), null);
  assert.equal(await latestChange(env), null);

  const live = await client.publish("test-post", {
    expectedVersion: draft.version,
    changeId: change(),
    publishedAt: "2026-01-02T03:04:05Z",
  });
  assert.equal(live.status, "published");
  const [listed] = await listEntries(env, "devlog");
  assert.deepEqual(
    { ...listed, updatedAt: typeof listed.updatedAt },
    {
      kind: "devlog",
      slug: "test-post",
      title: "Test post",
      summary: "A test post.",
      sprite: ".m.\nm#m\n.m.\n",
      tags: ["one", "two words"],
      publishedAt: "2026-01-02T03:04:05.000Z",
      updatedAt: "string",
      status: null,
      playUrl: null,
      game: "test-game",
    },
  );
  const entry = await getEntry(env, "devlog", "test-post");
  assert.match(entry?.html ?? "", /<strong>world<\/strong>/);
  assert.equal(await latestChange(env), entry?.updatedAt);
  assert.equal(entryPath(listed), "/devlog/test-post");
  assert.equal((await client.get("test-post")).path, "/devlog/test-post");

  await client.unpublish("test-post", { expectedVersion: live.version, changeId: change() });
  assert.equal(await getEntry(env, "devlog", "test-post"), null);
  assert.equal(await latestChange(env), null);
  // The entry stays in Carrel as a draft, its text intact.
  const doc = await client.get("test-post");
  assert.equal(doc.status, "draft");
  assert.equal(doc.source, devlog("tags: [one, two words]", "game: test-game", ...SPRITE));
});

test("the kinds stay apart, newest first, and a game's posts are found by its slug", async () => {
  const { env, create } = sample();
  await create("test-game", game("status: In development", "playUrl: https://example.com/play"));
  await create("older-post", devlog("game: test-game"), "2026-01-01T00:00:00Z");
  await create("newer-post", devlog("game: test-game"), "2026-02-01T00:00:00Z");
  await create("other-post", devlog("game: other-game"), "2026-03-01T00:00:00Z");

  assert.deepEqual(
    (await listEntries(env, "devlog")).map((e: { slug: string }) => e.slug),
    ["other-post", "newer-post", "older-post"],
  );
  assert.deepEqual(
    (await listEntries(env, "devlog", { game: "test-game" })).map((e: { slug: string }) => e.slug),
    ["newer-post", "older-post"],
  );
  assert.deepEqual(
    (await listEntries(env, "devlog", { limit: 1 })).map((e: { slug: string }) => e.slug),
    ["other-post"],
  );
  const [page] = await listEntries(env, "game");
  assert.equal(page.slug, "test-game");
  assert.equal(page.status, "In development");
  assert.equal(page.playUrl, "https://example.com/play");
  assert.equal(page.game, null);
  assert.equal(await getEntry(env, "devlog", "test-game"), null);
  assert.equal(await getEntry(env, "game", "newer-post"), null);
  assert.equal(entryPath(page), "/games/test-game");
});

test("a stale write is refused with the current version, and a taken id cannot be made again", async () => {
  const { client, change, create } = sample();
  const { draft, live } = await create("test-post", devlog());
  const stale = await client
    .saveDraft("test-post", {
      source: devlog(),
      expectedVersion: draft.version,
      changeId: change(),
    })
    .catch((error) => error);
  assert.ok(stale instanceof SiteApiError);
  assert.equal(stale.status, 409);
  assert.equal(stale.body?.currentVersion, live.version);
  assert.equal(
    (
      await refusal(
        client.saveDraft("test-post", {
          source: devlog(),
          expectedVersion: null,
          changeId: change(),
        }),
      )
    ).status,
    409,
  );
});

test("a source that would not show is refused in plain words, and nothing is saved", async () => {
  const { client, change, create } = sample();
  const save = (text: string, id = "test-post") =>
    refusal(client.saveDraft(id, { source: text, expectedVersion: null, changeId: change() }));
  const refused = async (text: string, message: RegExp, id?: string) => {
    const result = await save(text, id);
    assert.equal(result.status, 422, text);
    assert.match(result.message, message);
  };
  await refused(devlog("sprite: |", "  .m.", "  m#x", "  .m."), /Row 2 of the sprite has "x"/);
  await refused(devlog("sprite: |", "  m#", "  #m"), /3 to 32 pixels on a side/);
  await refused(game("playUrl: http://example.com/play"), /playUrl must be an https address/);
  await refused(game("game: test-game"), /game belongs to a devlog post/);
  await refused(devlog("status: Done"), /belong to a game/);
  await refused(devlog("tags: [a, b"), /front matter cannot be read/);
  await refused(devlog('tags: ["no, commas"]'), /tags must be a list/);
  await refused(devlog("author: someone"), /no author/);
  await refused(source(["title: No kind"]), /kind must be devlog or game/);
  await refused(source(["kind: devlog"]), /needs a title/);
  await refused(devlog(), /address: lower case letters/, "Not_A_Slug");
  assert.equal((await client.list()).total, 0);

  // A kind is set when the entry is made and never moves.
  await create("test-post", devlog());
  const doc = await client.get("test-post");
  const changed = await refusal(
    client.saveDraft("test-post", {
      source: game(),
      expectedVersion: doc.version,
      changeId: change(),
    }),
  );
  assert.equal(changed.status, 422);
  assert.match(changed.message, /its kind cannot change/);
  // A summary is the one field a draft may lack and a publish may not.
  const bare = await client.saveDraft("bare-post", {
    source: source(["kind: devlog", "title: Bare"]),
    expectedVersion: null,
    changeId: change(),
  });
  const published = await refusal(
    client.publish("bare-post", { expectedVersion: bare.version, changeId: change() }),
  );
  assert.equal(published.status, 422);
  assert.match(published.message, /Write an excerpt/);
});

test("every revision is kept, with its author and the change that replaced it, and a delete alone removes them", async () => {
  const { db, client, change, create } = sample();
  const { live } = await create("test-post", devlog());
  let version = live.version;
  // More than a site that kept the last 50 would hold.
  for (let i = 0; i < 55; i++) {
    version = (
      await client.saveDraft("test-post", {
        source: devlog(`tags: [round-${i}]`),
        expectedVersion: version,
        changeId: change(),
        actor: { name: "A Writer" },
      })
    ).version;
  }
  const { items } = await client.revisions("test-post");
  // The entry as it stands, and the state before each of the publish and the 55 saves.
  assert.equal(items.length, 57);
  assert.equal(items[0].version, version);
  assert.equal(items[0].author, "A Writer");
  assert.equal(items.at(-1)?.author, "indgamers");
  const first = await client.revision("test-post", items.at(-1)!.version);
  assert.equal(first.source, devlog());
  const diff = await client.diff("test-post", items.at(-1)!.version);
  assert.match(diff.patch, /\+tags: \[round-54\]/);
  assert.equal(
    (db.prepare("SELECT count(*) AS n FROM entry_revisions").get() as { n: number }).n,
    56,
  );

  // A delete is from the trash only, and takes the history with it.
  assert.equal(
    (await refusal(client.delete("test-post", { expectedVersion: version, changeId: change() })))
      .status,
    422,
  );
  const trashed = await client.trash("test-post", {
    expectedVersion: version,
    changeId: change(),
  });
  await client.delete("test-post", { expectedVersion: trashed.version, changeId: change() });
  assert.equal(
    (db.prepare("SELECT count(*) AS n FROM entry_revisions").get() as { n: number }).n,
    0,
  );
  assert.equal((await refusal(client.revisions("test-post"))).status, 404);
});

test("tags reach the live page, and the trash takes a live entry off the site until it is restored as a draft", async () => {
  const { env, client, change, create } = sample();
  const { live } = await create("test-post", devlog("tags: [one]"));
  const tagged = await client.setTags("test-post", {
    tags: ["two", "three words"],
    expectedVersion: live.version,
    changeId: change(),
  });
  assert.deepEqual((await listEntries(env, "devlog"))[0].tags, ["two", "three words"]);
  assert.equal((await client.get("test-post")).source.includes("excerpt: A test post."), true);

  const trashed = await client.trash("test-post", {
    expectedVersion: tagged.version,
    changeId: change(),
  });
  assert.equal(trashed.status, "draft");
  assert.deepEqual(await listEntries(env, "devlog"), []);
  assert.deepEqual(
    (await client.list()).items.map((i) => i.id),
    [],
  );
  assert.deepEqual(
    (await client.list({ trashed: true })).items.map((i) => i.id),
    ["test-post"],
  );
  assert.equal(
    (
      await refusal(
        client.publish("test-post", {
          expectedVersion: trashed.version,
          changeId: change(),
        }),
      )
    ).status,
    422,
  );
  const restored = await client.restore("test-post", {
    expectedVersion: trashed.version,
    changeId: change(),
  });
  assert.equal(restored.status, "draft");
  assert.deepEqual(await listEntries(env, "devlog"), []);
  assert.equal((await client.list({ kind: "game" })).total, 0);
  assert.deepEqual(
    (await client.list({ kind: "devlog", tag: "THREE WORDS" })).items.map((i) => i.id),
    ["test-post"],
  );
});

test("the migrations carry site-api's SQL as it ships", () => {
  const migration = (name: string) =>
    readFileSync(new URL(`../drizzle/${name}`, import.meta.url), "utf8");
  assert.ok(migration("0001_media.sql").includes(MEDIA_LIBRARY_SQL));
  assert.ok(migration("0002_site_api_store.sql").includes(SITE_API_STORE_SQL));
});

const { previewSource, parseSource } = await site("lib/carrel/source.ts");

test("a bare draft with no front matter previews as a devlog post titled by its first heading", () => {
  const shown = parseSource(previewSource("# Conformance probe\n"));
  assert.equal(shown.kind, "devlog");
  assert.equal(shown.title, "Conformance probe");
  assert.equal(parseSource(previewSource("Just words.\n")).title, "Untitled");
  const own = devlog();
  assert.equal(previewSource(own), own);
});

test("a save still needs its front matter, and the front matter's summary key is the contract's excerpt", () => {
  assert.throws(() => parseSource("# Conformance probe\n"), /kind must be/);
  assert.throws(() => parseSource(devlog("summary: Old name.")), /no summary/);
});
