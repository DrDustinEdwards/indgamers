// One devlog post or one game page, as its route and Carrel's preview draw it, and the list rows that lead to one.
import { markup } from "capsomer/behavior/trusted-html";
import { formatDate } from "capsomer/behavior/time";
import type { Entry, EntrySummary } from "~/lib/content.server";
import { entryPath } from "~/lib/site";
import { CONTROLLER } from "~/lib/art";
import { readSprite } from "~/lib/sprite";
import { Bracketed } from "./PixelArt";

/** The entry's own sprite between the brackets, or the controller where it has none. */
function EntryMark({ entry, className }: { entry: EntrySummary; className?: string }) {
  return <Bracketed sprite={readSprite(entry.sprite) ?? CONTROLLER} className={className} />;
}

function When({ at }: { at: string }) {
  return <time dateTime={at}>{formatDate(at, { style: "long" })}</time>;
}

export function EntryPage({ entry }: { entry: Entry }) {
  const game = entry.kind === "game";
  return (
    <article className="cap-page ig-page ig-entry">
      <header className="ig-entry-head">
        <EntryMark entry={entry} className="ig-entry-mark" />
        <div>
          <h1 className="ig-title">{entry.title}</h1>
          {(!game || entry.status) && (
            <p className="ig-entry-facts">
              {game ? entry.status : <When at={entry.publishedAt} />}
              {!game && entry.updatedAt.slice(0, 10) > entry.publishedAt.slice(0, 10) && (
                <>
                  , updated <When at={entry.updatedAt} />
                </>
              )}
            </p>
          )}
          {game && entry.playUrl && (
            <p>
              <a className="cap-btn" data-variant="primary" href={entry.playUrl}>
                Play {entry.title}
              </a>
            </p>
          )}
        </div>
      </header>
      <div
        className="ig-entry-body"
        data-context="prose"
        dangerouslySetInnerHTML={markup(entry.html)}
      />
    </article>
  );
}

/** Devlog posts as Capsomer's entry list: the day, the title, the summary. */
export function PostList({ posts }: { posts: EntrySummary[] }) {
  return (
    <ol className="cap-entry-list">
      {posts.map((post) => (
        <li className="cap-entry" key={post.slug}>
          <p className="cap-entry-when">
            <When at={post.publishedAt} />
          </p>
          <div className="cap-entry-body">
            <h3 className="cap-entry-title">
              <a href={entryPath(post)}>{post.title}</a>
            </h3>
            <p className="cap-entry-summary">{post.summary}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

/** Games as a grid of cards, each under its own sprite. */
export function GameGrid({ games }: { games: EntrySummary[] }) {
  return (
    <ul className="ig-games">
      {games.map((game) => (
        <li key={game.slug}>
          <a className="cap-card ig-game" href={entryPath(game)}>
            <EntryMark entry={game} className="ig-game-mark" />
            <span className="ig-game-name">{game.title}</span>
            {game.status && <span className="ig-game-status">{game.status}</span>}
            <span className="ig-game-summary">{game.summary}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}
