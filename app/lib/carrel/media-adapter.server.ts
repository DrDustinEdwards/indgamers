// Carrel's media group: site-api's media library over the `media` tables and the MEDIA bucket. An entry uses a file
// by naming its address (/media/<key>) in its published text or waiting draft.
import {
  pictureLimits,
  PICTURE_RESIZE,
  d1MediaStore,
  datedKey,
  mediaLibrary,
  type MediaAdapter,
} from "@dustinedwards/site-api";
import { mediaUrl, UPLOAD_PREFIX } from "~/lib/media/images";
import { usesByKey } from "~/lib/media/store.server";
import { suggestFor } from "~/lib/media/suggest.server";

/** usesByKey's rule in SQL, so a delete removes the row only while no entry names it (each `?` is its key). */
const IN_USE =
  "EXISTS (SELECT 1 FROM entries WHERE instr(coalesce(published, ''), '/media/' || ?) > 0 OR instr(coalesce(draft, ''), '/media/' || ?) > 0)";

export function carrelMediaAdapter(env: Env): MediaAdapter {
  return mediaLibrary({
    store: d1MediaStore(env.DB, { inUse: IN_USE }),
    bucket: env.MEDIA,
    images: env.IMAGES,
    limits: pictureLimits(),
    url: mediaUrl,
    key: datedKey(UPLOAD_PREFIX),
    resize: PICTURE_RESIZE,
    usage: () => usesByKey(env),
    suggest: (picture) => suggestFor(env, picture),
  });
}
