import { themedPageSecurity } from "@dustinedwards/site-runtime/site-kit";
import { TURNSTILE_ORIGIN } from "@dustinedwards/site-runtime/turnstile";
import { THEME_SCRIPT } from "../app/lib/theme";
import { SECURITY_HEADERS } from "./header-set";

/** The page's one inline script is the theme script, trusted by hash; its pictures are its own (/media) and Capsomer Picture's data: placeholders. */
export const { withSecurityHeaders } = await themedPageSecurity({
  set: SECURITY_HEADERS,
  themeScript: THEME_SCRIPT,
  // The mailing list form's bot check (Cloudflare Turnstile): its script and its challenge frame.
  sources: { script: [TURNSTILE_ORIGIN], frame: [TURNSTILE_ORIGIN] },
});
