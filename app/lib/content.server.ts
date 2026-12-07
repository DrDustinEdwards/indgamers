// The site's writing as the pages read it from D1: the published devlog posts and game pages, newest first. A source is
// parsed on read and its Markdown rendered by Prelum (the no-math build, as foxhound's posts are), so nothing derived is
// stored and an edit shows as soon as the edge copy expires. Carrel's saves are parsed before they land
// (app/lib/carrel/source.ts), so a stored source that will not parse is a server error, never a page with a hole in it.
import { ContentError, render } from "@drdustinedwards/site-helpers/render/nomath";
import { keyOfAddress, keysAtAddresses } from "@dustinedwards/site-runtime/image";
import { and, desc, eq, isNotNull, max } from "drizzle-orm";
import { getDb } from "~/db/index.server";
import { entries, type EntryRow } from "~/db/schema";
import { parseSource, type EntryKind, type EntrySource } from "./carrel/source";
import { images, MEDIA_ADDRESSES, mediaUrl } from "./media/images";
import { libraryFiles } from "./media/store.server";

export type { EntryKind };

export interface EntrySummary {
  kind: EntryKind;
  slug: string;
  title: string;
  /** One or two sentences for lists, cards, the meta description and feeds. */
  summary: string;
  /** The raw pixel grid from front matter (app/lib/sprite.ts format), or null. */
  sprite: string | null;
  tags: string[];
  publishedAt: string; // ISO
  updatedAt: string; // ISO, the last publish
  /** Games only; null on a devlog post. Free text such as "In development". */
  status: string | null;
  /** Games only: where to play it (an https URL), or null. */
  playUrl: string | null;
  /** Devlog only: the slug of the game the post is about, or null. */
  game: string | null;
}

export interface Entry extends EntrySummary {
  /** Rendered, sanitized by Prelum. */
  html: string;
}

/** A row the site shows: live (a trashed entry is never), with the dates a publish writes. */
type Live = EntryRow & { published: string; publishedAt: string; liveAt: string };

const isLive = (row: EntryRow): row is Live =>
  row.published !== null && row.publishedAt !== null && row.liveAt !== null;

const liveRows = (kind: EntryKind) => and(eq(entries.kind, kind), isNotNull(entries.published));

function summarize(
  id: string,
  source: EntrySource,
  dates: { publishedAt: string; updatedAt: string },
): EntrySummary {
  const { kind, title, summary, sprite, tags, status, playUrl, game } = source;
  return { kind, slug: id, title, summary, sprite, tags, ...dates, status, playUrl, game };
}

/**
 * The page's Markdown as HTML. A picture is the media library's (`/media/<key>`), written with site-runtime's srcset and
 * AVIF and WebP sources at the text column's width and linked to its original; any other picture is refused, since this
 * site serves no other. `origin` puts the pictures at their full address, for Carrel's preview, which is shown on Carrel's
 * own origin.
 */
async function renderBody(env: Env, body: string, origin: string): Promise<string> {
  const keys = [...keysAtAddresses(body, MEDIA_ADDRESSES)];
  const files = new Map((await libraryFiles(env, keys)).map((file) => [file.key, file]));
  const fileAt = (src: string) => {
    const key = keyOfAddress(src, MEDIA_ADDRESSES);
    return key ? files.get(key) : undefined;
  };
  const { html } = await render({
    file: "entry",
    body,
    async resolveImage(src) {
      const file = fileAt(src);
      if (file?.width && file.height)
        return {
          width: file.width,
          height: file.height,
          placeholder: file.placeholder ?? undefined,
          credit: file.credit || undefined,
          license: file.license || undefined,
        };
      throw new ContentError(
        "entry",
        keyOfAddress(src, MEDIA_ADDRESSES)
          ? `${src} is not in the media library; upload it there first`
          : `${src} is not a picture this site serves; use a media library picture (/media/...)`,
      );
    },
    options: {
      media: {
        keyOf: (src) => keyOfAddress(src, MEDIA_ADDRESSES),
        imageProps(src) {
          const file = fileAt(src);
          if (!file) return null;
          const address = `${origin}${mediaUrl(file.key)}`;
          const attributes = images.attributes(
            {
              src: address,
              width: file.width,
              height: file.height,
              focus: file.focus,
              version: file.sha256,
            },
            "content",
          );
          return {
            srcSet: attributes.srcset,
            sizes: attributes.sizes,
            href: images.url(address, { version: file.sha256 }),
            sources: attributes.sources.map(({ type, srcset, media }) => ({
              type,
              srcSet: srcset,
              media,
            })),
          };
        },
      },
    },
  });
  return html;
}

/** The entry a source shows, as the page draws it. A render Prelum refuses throws its ContentError. */
export async function renderEntry(
  env: Env,
  id: string,
  source: string,
  dates: { publishedAt: string; updatedAt: string },
  origin = "",
): Promise<Entry> {
  const parsed = parseSource(source);
  return { ...summarize(id, parsed, dates), html: await renderBody(env, parsed.body, origin) };
}

const summaryOf = (row: Live): EntrySummary =>
  summarize(row.id, parseSource(row.published), {
    publishedAt: row.publishedAt,
    updatedAt: row.liveAt,
  });

/** Published entries of one kind, newest first; `game` keeps the devlog posts about that game. */
export async function listEntries(
  env: Env,
  kind: EntryKind,
  options: { limit?: number; game?: string } = {},
): Promise<EntrySummary[]> {
  const rows = await getDb(env)
    .select()
    .from(entries)
    .where(liveRows(kind))
    .orderBy(desc(entries.publishedAt), desc(entries.id));
  const listed = rows
    .filter(isLive)
    .map(summaryOf)
    .filter((entry) => options.game === undefined || entry.game === options.game);
  return options.limit === undefined ? listed : listed.slice(0, options.limit);
}

export async function getEntry(env: Env, kind: EntryKind, slug: string): Promise<Entry | null> {
  const [row] = await getDb(env)
    .select()
    .from(entries)
    .where(and(liveRows(kind), eq(entries.id, slug)))
    .limit(1);
  if (!row || !isLive(row)) return null;
  return renderEntry(env, row.id, row.published, {
    publishedAt: row.publishedAt,
    updatedAt: row.liveAt,
  });
}

/** The newest publish of anything the site shows, for the sitemap; null before the first. */
export async function latestChange(env: Env): Promise<string | null> {
  const [row] = await getDb(env)
    .select({ at: max(entries.liveAt) })
    .from(entries)
    .where(isNotNull(entries.published));
  return row?.at ?? null;
}
