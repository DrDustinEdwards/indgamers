// The media library through Carrel's real route (site-api's handler, through localClient and the conformance
// suite), over the site's own migrations in SQLite and an R2 bucket and an Images binding held in memory. What
// must hold: the contract as Carrel's health check reads it, a file an entry names, in its draft or its published
// text, is drawn at its sizes and cannot be deleted, and a stale write is refused while a replaced file's old bytes
// can be put back.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fakeD1, migratedDb, site } from "./site.ts";

const { SiteApiError, createSiteClient, localClient } =
  await import("@dustinedwards/site-api/client");
const { runConformance } = await import("@dustinedwards/site-api/conformance");
const { createSiteApi } = await import("@dustinedwards/site-api");
const { d1SiteApiStore } = await import("@dustinedwards/site-api/store");
const { memoryAdapter, memoryLimiter } = await import("@dustinedwards/site-api/testing");
const { carrelMediaAdapter } = await site("lib/carrel/media-adapter.server.ts");
const { carrelEntries } = await site("lib/carrel/entries.server.ts");
const { getEntry } = await site("lib/content.server.ts");
const { serveMedia } = await site("lib/media/serve.server.ts");

type Stored = {
  bytes: Uint8Array;
  etag: string;
  httpMetadata?: { contentType?: string };
  customMetadata?: Record<string, string>;
};

/** An R2 bucket in memory: get, head, conditional put, delete and a prefix list. */
function fakeR2() {
  const objects = new Map<string, Stored>();
  let etags = 0;
  const view = (key: string, o: Stored) => ({
    key,
    size: o.bytes.byteLength,
    etag: o.etag,
    httpEtag: `"${o.etag}"`,
    httpMetadata: o.httpMetadata,
    customMetadata: o.customMetadata ?? {},
    get body() {
      return new Response(o.bytes.slice()).body!;
    },
    arrayBuffer: async () => o.bytes.slice().buffer,
    writeHttpMetadata(headers: Headers) {
      if (o.httpMetadata?.contentType) headers.set("content-type", o.httpMetadata.contentType);
    },
  });
  return {
    objects,
    head: async (key: string) => (objects.has(key) ? view(key, objects.get(key)!) : null),
    get: async (key: string) => (objects.has(key) ? view(key, objects.get(key)!) : null),
    async put(
      key: string,
      value: ConstructorParameters<typeof Response>[0],
      options: {
        httpMetadata?: Stored["httpMetadata"];
        customMetadata?: Record<string, string>;
        onlyIf?: { etagMatches?: string };
      } = {},
    ) {
      if (options.onlyIf?.etagMatches && objects.get(key)?.etag !== options.onlyIf.etagMatches)
        return null;
      const stored = {
        bytes: new Uint8Array(await new Response(value).arrayBuffer()),
        etag: `e${++etags}`,
        httpMetadata: options.httpMetadata,
        customMetadata: options.customMetadata,
      };
      objects.set(key, stored);
      return view(key, stored);
    },
    async delete(keys: string | string[]) {
      for (const key of [keys].flat()) objects.delete(key);
    },
    list: async ({ prefix = "" }: { prefix?: string }) => ({
      objects: [...objects.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key })),
      truncated: false,
    }),
  };
}

/** A PNG of a given size: the signature and an IHDR chunk are all the package and the fake binding read. */
function png(width: number, height: number, salt = 0): Uint8Array {
  const bytes = new Uint8Array(45);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
  const view = new DataView(bytes.buffer);
  view.setUint32(16, width);
  view.setUint32(20, height);
  bytes.set([8, 6, 0, 0, 0, salt], 24);
  bytes.set([0, 0, 0, 0, 0x49, 0x45, 0x4e, 0x44], 33);
  return bytes;
}

/** The Images binding: measures a PNG from its header, and hands back the bytes it was given for any edit. */
const fakeImages = {
  async info(stream: ReadableStream) {
    const b = new Uint8Array(await new Response(stream).arrayBuffer());
    if (b[1] !== 0x50) throw new Error("not an image");
    const view = new DataView(b.buffer);
    return {
      format: "image/png",
      fileSize: b.byteLength,
      width: view.getUint32(16),
      height: view.getUint32(20),
    };
  },
  input: (stream: ReadableStream) => ({
    transform: () => ({
      output: async ({ format }: { format: string }) => ({
        response: () => new Response(stream, { headers: { "content-type": format } }),
      }),
    }),
  }),
};

function sample() {
  const db = migratedDb();
  const MEDIA = fakeR2();
  const env = { DB: fakeD1(db), MEDIA, IMAGES: fakeImages };
  // The site's own entries and media group; the preview is the reference adapter's, since the site's draws the page
  // with its components, which this test does not load.
  const memory = memoryAdapter();
  const adapter = {
    site: { id: "sample", name: "Sample", origin: "https://sample.example.com" },
    preview: memory.preview,
    content: carrelEntries(env, () => {}),
    media: carrelMediaAdapter(env),
  };
  const client = localClient(adapter);
  let changes = 0;
  /** Saves a test post whose text is this body, as a draft, and returns its version. */
  const saveDraft = async (id: string, body: string, version: string | null = null) =>
    (
      await client.saveDraft(id, {
        source: `---\nkind: devlog\ntitle: Test post\nexcerpt: A test post.\n---\n${body}\n`,
        expectedVersion: version,
        changeId: `entry-${++changes}`,
      })
    ).version;
  const publish = async (id: string, version: string) =>
    client.publish(id, { expectedVersion: version, changeId: `entry-${++changes}` });
  return { env, adapter, client, saveDraft, publish, bucket: MEDIA };
}

/** The status a refused call answered, and the places it named as using the file. */
const refusal = async (promise: Promise<unknown>) => {
  try {
    await promise;
    return { status: 200, usedBy: [] as string[] };
  } catch (error) {
    if (error instanceof SiteApiError)
      return { status: error.status, usedBy: (error.body?.usedBy ?? []).map((u) => u.id) };
    throw error;
  }
};

test("the entries and the media group pass Carrel's conformance suite, a real upload included", async () => {
  const { adapter, env } = sample();
  const key = "sample-conformance-key-at-least-32-characters";
  const api = createSiteApi({
    adapter,
    key,
    limiter: memoryLimiter(),
    store: d1SiteApiStore(env.DB),
  });
  const handle = (async (input: Parameters<typeof fetch>[0], init?: RequestInit) =>
    api.handle(new Request(input, init))) as typeof fetch;
  const report = await runConformance({
    baseUrl: adapter.site.origin,
    key,
    fetch: handle,
    probeMediaUpload: true,
  });
  assert.deepEqual(
    report.checks.filter((c) => !c.ok),
    [],
  );
  const meta = await createSiteClient({ baseUrl: adapter.site.origin, key, fetch: handle }).meta();
  const capabilities = meta.capabilities as Record<string, unknown>;
  // The probe post Carrel's scoreboard publishes fills each listed post field, so the excerpt must be listed for it to
  // have the one thing a publish needs.
  assert.deepEqual(capabilities.postFields, ["excerpt"]);
  assert.deepEqual(capabilities.contentFilters, ["kind", "tag", "published", "trashed"]);
  for (const capability of [
    "contentDelete",
    "contentTrash",
    "contentTags",
    "contentHasDraft",
    "replay",
    "previewLinks",
    "contentPublishedAt",
    "mediaAlt",
    "mediaTags",
    "mediaTrash",
    "mediaFocus",
    "mediaCaption",
    "mediaReplace",
    "mediaDuplicates",
    "mediaUsage",
    "mediaFilters",
    "mediaImport",
    "mediaCredit",
    "mediaTransform",
    "mediaHistory",
    "mediaChanges",
    "mediaResizePass",
    "mediaEmbedded",
    "mediaSuggestions",
  ]) {
    assert.equal(capabilities[capability], true, capability);
  }
  // Carrel holds a scheduled update and publishes it at its time, so the site offers none; nor does it rename an entry.
  for (const capability of ["contentRename", "scheduledUpdates"])
    assert.equal(capabilities[capability], undefined, capability);
});

test("a file an entry names is drawn at its sizes, counted as used, and refused a delete", async () => {
  const { env, client, saveDraft, publish, bucket } = sample();
  const uploaded = await client.media.upload({
    bytes: png(3000, 2000),
    contentType: "image/png",
    filename: "Test picture.png",
    changeId: "c1",
    decorative: true,
  });
  assert.match(uploaded.id, /^uploads\/\d{4}\/\d{2}\/test-picture-[0-9a-f]{8}\.png$/);
  assert.equal(uploaded.width, 3000);
  // Bytes it already holds are that file, not a second one.
  assert.equal(
    (
      await client.media.upload({
        bytes: png(3000, 2000),
        contentType: "image/png",
        filename: "again.png",
        changeId: "c2",
        decorative: true,
      })
    ).id,
    uploaded.id,
  );

  // A draft naming the file counts as a use, though nothing is published.
  const version = await saveDraft("test-post", `![A test picture](${uploaded.url})`);
  const detail = await client.media.get(uploaded.id);
  assert.equal(detail.usedCount, 1);
  assert.deepEqual(
    detail.usedBy.map((u) => [u.type, u.id, u.title, u.detail]),
    [["devlog", "test-post", "Test post", "draft waiting to publish"]],
  );
  assert.equal((await client.media.list({ lens: "unattached" })).total, 0);
  assert.deepEqual(await refusal(client.media.delete(uploaded.id, "c3")), {
    status: 422,
    usedBy: ["test-post"],
  });
  assert.equal(await getEntry(env, "devlog", "test-post"), null);

  // Published, the picture is drawn at the text column's sizes and links to its original.
  await publish("test-post", version);
  const html = (await getEntry(env, "devlog", "test-post"))?.html ?? "";
  assert.match(html, /<picture>/);
  assert.match(html, /\?v=[0-9a-f]{12}&#x26;w=680 680w/);
  assert.match(html, /alt="A test picture"/);
  assert.deepEqual(
    (await client.media.get(uploaded.id)).usedBy.map((u) => u.detail),
    ["published text"],
  );

  // A picture the library does not hold, or from elsewhere, keeps the entry from going live.
  for (const [id, address] of [
    ["missing-post", "/media/uploads/2026/01/missing-0123abcd.png"],
    ["elsewhere-post", "https://example.com/a.png"],
  ]) {
    const draft = await saveDraft(id, `![Elsewhere](${address})`);
    assert.equal((await refusal(publish(id, draft))).status, 422, address);
  }

  const served = await serveMedia(new Request(`https://sample.example.com${uploaded.url}`), env);
  assert.equal(served.status, 200);
  assert.deepEqual(new Uint8Array(await served.arrayBuffer()), png(3000, 2000));
  // The history's copies are never served.
  await bucket.put(`history/${uploaded.id}/x`, png(1, 1));
  assert.equal(
    (
      await serveMedia(
        new Request(`https://sample.example.com/media/history/${uploaded.id}/x`),
        env,
      )
    ).status,
    404,
  );
});
