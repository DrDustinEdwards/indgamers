// The hook's fetch: the site's own pages are drawn in-process, anything else goes to the network.
import { test } from "node:test";
import assert from "node:assert/strict";
import { site } from "./site.ts";

const { ownPagesFetch } = await site("lib/carrel/self-fetch.server.ts");

test("a GET of the site's own origin is rendered in-process; another host goes out", async () => {
  const drawn: string[] = [];
  const sent: string[] = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (input: Request) => {
    sent.push(input.url);
    return new Response("network");
  }) as typeof fetch;
  try {
    const fetchOwn = ownPagesFetch("https://sample.example.com", async (request: Request) => {
      drawn.push(request.url);
      return new Response("drawn");
    });
    const own = await fetchOwn("https://sample.example.com/devlog/a?webmention=c1");
    assert.equal(await own.text(), "drawn");
    const other = await fetchOwn("https://other.example.org/page");
    assert.equal(await other.text(), "network");
    // A write to the site itself is never drawn.
    await fetchOwn("https://sample.example.com/x", { method: "POST", body: "a=1" });
  } finally {
    globalThis.fetch = realFetch;
  }
  assert.deepEqual(drawn, ["https://sample.example.com/devlog/a?webmention=c1"]);
  assert.deepEqual(sent, ["https://other.example.org/page", "https://sample.example.com/x"]);
});
