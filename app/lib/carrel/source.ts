// The Markdown source Carrel reads and writes for one entry: YAML front matter, then the body. The site stores the source
// as written, so Carrel's text and the history are exact. A save is parsed here and refused, in the writer's words, when
// it would not show.
import { ContentTag } from "@dustinedwards/site-api";
import { matter } from "@drdustinedwards/site-helpers/matter";
import { isSlug } from "@drdustinedwards/site-helpers/slug";
import { parseSprite } from "~/lib/sprite";

const ENTRY_KINDS = ["devlog", "game"] as const;
export type EntryKind = (typeof ENTRY_KINDS)[number];

export interface EntrySource {
  kind: EntryKind;
  title: string;
  /** The front matter's `excerpt`, the contract's name for the summary a list shows. */
  summary: string;
  sprite: string | null;
  tags: string[];
  /** Games only. */
  status: string | null;
  /** Games only: an https address. */
  playUrl: string | null;
  /** Devlog only: the slug of the game the post is about. */
  game: string | null;
  body: string;
}

/** A source the site refuses; the message is for the person writing it. */
export class SourceError extends Error {}

const KEYS = ["kind", "title", "excerpt", "sprite", "tags", "status", "playUrl", "game"];

/** A text field: absent or blank is null; anything but text is refused. */
function text(data: Record<string, unknown>, key: string): string | null {
  const value = data[key];
  if (value === undefined || value === null) return null;
  if (typeof value !== "string") throw new SourceError(`${key} must be text.`);
  return value.trim() || null;
}

export function parseSource(source: string): EntrySource {
  let parsed: ReturnType<typeof matter>;
  try {
    parsed = matter(source);
  } catch (error) {
    throw new SourceError(`The front matter cannot be read: ${(error as Error).message}`);
  }
  const { data, content } = parsed;
  const unknown = Object.keys(data).filter((key) => !KEYS.includes(key));
  if (unknown.length)
    throw new SourceError(
      `The front matter has no ${unknown.join(", ")}; it takes ${KEYS.join(", ")}.`,
    );

  const kind = text(data, "kind");
  if (kind !== "devlog" && kind !== "game")
    throw new SourceError(`kind must be ${ENTRY_KINDS.join(" or ")}.`);
  const title = text(data, "title");
  if (!title) throw new SourceError("An entry needs a title.");

  const rawSprite = data.sprite;
  if (rawSprite !== undefined && rawSprite !== null && typeof rawSprite !== "string")
    throw new SourceError("sprite must be a block of text, one line per row of pixels.");
  const sprite = typeof rawSprite === "string" && rawSprite.trim() ? rawSprite : null;
  try {
    if (sprite) parseSprite(sprite);
  } catch (error) {
    throw new SourceError((error as Error).message);
  }

  const rawTags = data.tags ?? [];
  if (!Array.isArray(rawTags) || !rawTags.every((tag) => ContentTag.safeParse(tag).success))
    throw new SourceError(
      "tags must be a list of short words or phrases, with no commas or quotes.",
    );

  const status = text(data, "status");
  const playUrl = text(data, "playUrl");
  const game = text(data, "game");
  if (kind === "devlog" && (status || playUrl))
    throw new SourceError("status and playUrl belong to a game, not a devlog post.");
  if (kind === "game" && game) throw new SourceError("game belongs to a devlog post.");
  if (playUrl && (!URL.canParse(playUrl) || new URL(playUrl).protocol !== "https:"))
    throw new SourceError("playUrl must be an https address.");
  if (game && !isSlug(game)) throw new SourceError("game must be the slug of a game page.");

  return {
    kind,
    title,
    summary: text(data, "excerpt") ?? "",
    sprite,
    tags: rawTags as string[],
    status,
    playUrl,
    game,
    body: content,
  };
}

/**
 * A preview may be a bare draft with no front matter (the editor's first lines, the conformance probe's): drawn as a
 * devlog post titled by its first heading. A save still needs its front matter.
 */
export function previewSource(source: string): string {
  if (/^---\r?\n/.test(source)) return source;
  const heading = /^#\s+(.+)$/m.exec(source)?.[1]?.trim() ?? "Untitled";
  return `---\nkind: devlog\ntitle: ${JSON.stringify(heading)}\n---\n${source}`;
}
