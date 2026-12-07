// The pixel grid format entries and the brand's art are written in: runs of one ink, blank edge lines dropped, a short
// row empty to its right, and a grid outside 3 to 32 pixels on a side refused in the writer's words.
import { test } from "node:test";
import assert from "node:assert/strict";
import { site } from "./site.ts";

const { parseSprite, readSprite } = await site("lib/sprite.ts");

test("a grid becomes runs of one ink, each at its own row and column", () => {
  const sprite = parseSprite("\n.m.\nm#m\n.o.\n\n");
  assert.deepEqual({ width: sprite.width, height: sprite.height }, { width: 3, height: 3 });
  assert.deepEqual(sprite.runs, [
    { x: 1, y: 0, length: 1, ink: "mint" },
    { x: 0, y: 1, length: 1, ink: "mint" },
    { x: 1, y: 1, length: 1, ink: "ink" },
    { x: 2, y: 1, length: 1, ink: "mint" },
    { x: 1, y: 2, length: 1, ink: "shade" },
  ]);
});

test("neighbors of one ink join, and a short row is empty to its right", () => {
  const sprite = parseSprite("###\n#\n###");
  assert.equal(sprite.width, 3);
  assert.deepEqual(sprite.runs, [
    { x: 0, y: 0, length: 3, ink: "ink" },
    { x: 0, y: 1, length: 1, ink: "ink" },
    { x: 0, y: 2, length: 3, ink: "ink" },
  ]);
});

test("a grid that cannot be drawn is refused in plain words, and readSprite leaves it out", () => {
  assert.throws(() => parseSprite("..\n.."), /3 to 32 pixels on a side; this one is 2 by 2/);
  assert.throws(() => parseSprite("#".repeat(33) + "\n#\n#"), /this one is 33 by 3/);
  assert.throws(() => parseSprite("...\n...\n..."), /no pixels/);
  assert.throws(() => parseSprite("#x#\n###\n###"), /Row 1 of the sprite has "x"/);
  assert.equal(readSprite("#x#\n###\n###"), null);
  assert.equal(readSprite(null), null);
  assert.ok(readSprite("###\n###\n###"));
});
