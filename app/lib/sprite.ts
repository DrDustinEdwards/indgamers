// Pixel art as text: one line per row, one character per pixel. The site's art is drawn from these grids, so a game
// or a post carries its own sprite in its front matter and no image file.

/** What a character paints: `.` nothing, `#` the text color, `m` the brand mint, `o` a quiet shade. */
const SPRITE_INKS = { "#": "ink", m: "mint", o: "shade" } as const;

type SpriteInk = (typeof SPRITE_INKS)[keyof typeof SPRITE_INKS];

/** One horizontal run of same-colored pixels. */
type SpriteRun = { x: number; y: number; length: number; ink: SpriteInk };

export type Sprite = { width: number; height: number; runs: SpriteRun[] };

/** A sprite is at least 3 pixels and at most 32 on a side. */
const SPRITE_MIN = 3;
const SPRITE_MAX = 32;

const isInk = (ch: string): ch is keyof typeof SPRITE_INKS => ch in SPRITE_INKS;

/**
 * The sprite a grid describes. Blank lines around it and trailing spaces are dropped, and a short row is empty to its
 * right. Throws, naming the row, on a character that paints nothing known or a grid outside the size limits.
 */
export function parseSprite(text: string): Sprite {
  const rows = text.replace(/\r/g, "").split("\n");
  while (rows.length && !rows[0].trim()) rows.shift();
  while (rows.length && !rows.at(-1)?.trim()) rows.pop();
  const lines = rows.map((row) => row.trimEnd());
  const width = Math.max(0, ...lines.map((row) => row.length));
  const height = lines.length;
  for (const side of [width, height])
    if (side < SPRITE_MIN || side > SPRITE_MAX)
      throw new Error(
        `A sprite is ${SPRITE_MIN} to ${SPRITE_MAX} pixels on a side; this one is ${width} by ${height}.`,
      );
  const runs: SpriteRun[] = [];
  lines.forEach((row, y) => {
    let run: SpriteRun | null = null;
    row.split("").forEach((ch, x) => {
      if (ch === "." || ch === " ") {
        run = null;
        return;
      }
      if (!isInk(ch))
        throw new Error(`Row ${y + 1} of the sprite has "${ch}"; use . # m or o for each pixel.`);
      const ink = SPRITE_INKS[ch];
      if (run && run.ink === ink) run.length += 1;
      else runs.push((run = { x, y, length: 1, ink }));
    });
  });
  if (!runs.length) throw new Error("The sprite has no pixels.");
  return { width, height, runs };
}

/** The sprite a grid describes, or null when it describes none. For text a person wrote and the page must survive. */
export function readSprite(text: string | null | undefined): Sprite | null {
  if (!text) return null;
  try {
    return parseSprite(text);
  } catch {
    return null;
  }
}
