import { themedPageSecurity } from "@dustinedwards/site-runtime/site-kit";
import { THEME_SCRIPT } from "../app/lib/theme";
import { SECURITY_HEADERS } from "./header-set";

/** The page's one inline script is the theme script, trusted by hash; its pictures are its own (/media) and Capsomer Picture's data: placeholders. */
export const { withSecurityHeaders } = await themedPageSecurity({
  set: SECURITY_HEADERS,
  themeScript: THEME_SCRIPT,
});
