import { scriptHash } from "@dustinedwards/site-runtime/csp";
import { pageSecurity } from "@dustinedwards/site-runtime/page-headers";
import { TRUSTED_TYPES_NAMES } from "@dustinedwards/site-runtime/trusted-types";
import { THEME_SCRIPT } from "../app/lib/theme";
import { SECURITY_HEADERS } from "./header-set";

// The page's one inline script, trusted by hash.
const themeHash = await scriptHash(THEME_SCRIPT);

/** The page's pictures are its own (/media) and Capsomer Picture's data: placeholders, which also set style attributes. */
export const { withSecurityHeaders } = pageSecurity({
  set: SECURITY_HEADERS,
  policy: ({ nonce }) => ({
    nonce,
    sources: { img: ["data:"] },
    scriptHashes: [themeHash],
    styleAttributesInline: true,
    cloudflareWebAnalytics: true,
    denyUnlisted: true,
    extraDirectives: ["manifest-src 'self'"],
    trustedTypes: TRUSTED_TYPES_NAMES,
  }),
  staged: false,
  // CORP follows the content type, so library pictures may be embedded.
  corp: true,
});
