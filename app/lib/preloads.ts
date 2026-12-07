import type { Preload } from "@dustinedwards/site-runtime/preload";
import pressStart from "@fontsource/press-start-2p/files/press-start-2p-latin-400-normal.woff2?url";

/** The face the page paints its name and titles in first, the same file app.css loads. */
export const FONT_PRELOADS: Preload[] = [{ href: pressStart, as: "font", type: "font/woff2" }];
