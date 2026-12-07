// The site's side of Carrel's contract (@dustinedwards/site-api): the entries and the media library, and the preview,
// which draws an entry through the page's own components. `renderVersion` is Prelum's, so Carrel can tell a page drawn
// by an older pipeline.
import { renderToReadableStream } from "react-dom/server";
import { previewDocument, RefusedError, type SiteAdapter } from "@dustinedwards/site-api";
import { notFoundReport } from "@dustinedwards/site-runtime/not-found";
import { ContentError, RENDER_VERSION } from "@drdustinedwards/site-helpers/render/nomath";
import { SiteChrome } from "~/components/Chrome";
import { EntryPage } from "~/components/EntryPage";
import { getDb } from "~/db/index.server";
import { entries } from "~/db/schema";
import { renderEntry } from "~/lib/content.server";
import { eq } from "drizzle-orm";
import { carrelEntries } from "./entries.server";
import { carrelMediaAdapter } from "./media-adapter.server";
import { parseSource, previewSource, SourceError } from "./source";

/** The page's own document attributes, so the stylesheet draws the preview as it draws the page (root.tsx). */
const ATTRIBUTES = {
  "data-theme": "dark",
  "data-family": "mint",
  "data-cap-site": "indgamers",
};

export function createCarrelAdapter(
  env: Env,
  options: { origin: string; stylesheets: string[] },
  log: (entry: Record<string, unknown>) => void = console.log,
): SiteAdapter {
  return {
    site: { id: "indgamers", name: "Ind[ie] Gamers", origin: options.origin },

    content: carrelEntries(env, log),

    renderVersion: RENDER_VERSION,

    media: carrelMediaAdapter(env),

    insight: { notFound: (query) => notFoundReport(env.DB, query) },

    // The entry as its page will show it: a saved entry keeps its date, a new one is dated now.
    preview: {
      async render({ id, source: sent }) {
        const source = previewSource(sent);
        try {
          const { title } = parseSource(source);
          const [row] = id
            ? await getDb(env).select().from(entries).where(eq(entries.id, id)).limit(1)
            : [];
          const now = new Date().toISOString();
          const entry = await renderEntry(
            env,
            id ?? "preview",
            source,
            { publishedAt: row?.publishedAt ?? now, updatedAt: now },
            options.origin,
          );
          const stream = await renderToReadableStream(
            <SiteChrome>
              <EntryPage entry={entry} />
            </SiteChrome>,
          );
          await stream.allReady;
          return previewDocument({
            title,
            body: await new Response(stream).text(),
            stylesheets: options.stylesheets,
            origin: options.origin,
            attributes: ATTRIBUTES,
          });
        } catch (error) {
          if (error instanceof SourceError || error instanceof ContentError)
            throw new RefusedError(error.message);
          throw error;
        }
      },
    },
  };
}
