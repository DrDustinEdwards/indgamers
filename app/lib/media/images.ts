// Library pictures in an entry's Markdown, through site-runtime's ./image. One `defineImages`, so the page never asks
// /media for a size the route refuses.
import { defineImages } from "@dustinedwards/site-runtime/image";
import { SITE_URL } from "~/lib/site";

/** Every upload's key starts here; a file's earlier bytes are kept under history/, never served. */
export const UPLOAD_PREFIX = "uploads/";

export const mediaUrl = (key: string) => `/media/${key}`;

/** Where an entry names a library file: `/media/<key>` or this site's full address of it. */
export const MEDIA_ADDRESSES = { origins: [SITE_URL], within: UPLOAD_PREFIX };

/** A picture inside an entry fills the text column, which is 680 CSS pixels wide at most (app.css). */
export const images = defineImages({
  uses: { content: { layout: "constrained", width: 680 } },
});
