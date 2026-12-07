// /media/<key>: a library file, the original or one size for `?w=`. Only uploads/ is served, never history/.
import { images, UPLOAD_PREFIX } from "./images";

/** An address with the bytes' hash (`v`) is cached for good; one without, a day, so a replaced file shows through. */
export function serveMedia(request: Request, env: Env, cache?: Cache): Promise<Response> {
  return images.serve(request, {
    read: (key) => env.MEDIA.get(key),
    images: env.IMAGES,
    cache,
    within: UPLOAD_PREFIX,
  });
}
