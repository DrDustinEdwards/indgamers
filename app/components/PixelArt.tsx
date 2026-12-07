// The brand's art, drawn from pixel grids as inline SVG: a sprite, and a sprite between the brand's two brackets.
// Colors come from the page (app.css paints .ig-px-ink, -mint and -shade), so the art follows the theme.
import type { Sprite } from "~/lib/sprite";

/** A bracket as the logo's face draws it: four pixels wide, a two-pixel bar and a one-pixel foot at each end. */
const BRACKET_WIDTH = 4;
const BRACKET_BAR = 2;
/** The empty pixels between a bracket and its sprite, and above and below the sprite inside the brackets. */
const BRACKET_GAP = 2;
const BRACKET_PAD = 1;

function Runs({ sprite, dx = 0, dy = 0 }: { sprite: Sprite; dx?: number; dy?: number }) {
  return sprite.runs.map((run) => (
    <rect
      key={`${run.x},${run.y}`}
      className={`ig-px-${run.ink}`}
      x={run.x + dx}
      y={run.y + dy}
      width={run.length}
      height={1}
    />
  ));
}

type ArtProps = {
  sprite: Sprite;
  /** What the art shows, for a screen reader. Left out, the art is decoration and hidden from one. */
  label?: string;
  className?: string;
};

const svgProps = (width: number, height: number, label: string | undefined, className: string) => ({
  className,
  viewBox: `0 0 ${width} ${height}`,
  // The grid's own size: CSS scales it up by whole steps of the page's choosing, and the edges stay sharp.
  width,
  height,
  shapeRendering: "crispEdges" as const,
  ...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true }),
});

export function PixelArt({ sprite, label, className }: ArtProps) {
  return (
    <svg
      {...svgProps(sprite.width, sprite.height, label, `ig-px${className ? ` ${className}` : ""}`)}
    >
      <Runs sprite={sprite} />
    </svg>
  );
}

/** The brand's mark: a sprite between two mint brackets as tall as the sprite plus a pixel above and below. */
export function Bracketed({ sprite, label, className }: ArtProps) {
  const height = sprite.height + 2 * BRACKET_PAD;
  const inner = BRACKET_WIDTH + BRACKET_GAP;
  const width = sprite.width + 2 * inner;
  const right = width - BRACKET_WIDTH;
  const foot = BRACKET_WIDTH - BRACKET_BAR;
  return (
    <svg {...svgProps(width, height, label, `ig-px${className ? ` ${className}` : ""}`)}>
      <path
        className="ig-px-mint"
        d={
          `M0 0h${BRACKET_WIDTH}v1h-${foot}v${height - 2}h${foot}v1h-${BRACKET_WIDTH}z` +
          `M${right} 0h${BRACKET_WIDTH}v${height}h-${BRACKET_WIDTH}v-1h${foot}v-${height - 2}h-${foot}z`
        }
      />
      <Runs sprite={sprite} dx={inner} dy={BRACKET_PAD} />
    </svg>
  );
}

/**
 * The name as the logo sets it: the brackets mint, every letter the text color. `stacked` breaks it over two lines of
 * equal width (app.css sizes the second line to the first), as the logo does.
 */
export function Wordmark({ stacked = false }: { stacked?: boolean }) {
  return (
    <span className="ig-wordmark" data-stacked={stacked ? "" : undefined}>
      <span className="ig-wordmark-line">
        Ind<span className="ig-wordmark-bracket">[</span>ie
        <span className="ig-wordmark-bracket">]</span>
      </span>{" "}
      <span className="ig-wordmark-line">Gamers</span>
    </span>
  );
}
