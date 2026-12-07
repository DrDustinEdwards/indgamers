// Tags and alt text a model suggests for a library picture. A suggestion reaches the file only when a person accepts
// it in Carrel; only a picture an editor uploaded is sent, and only when an editor asks.
import { mediaSuggester } from "@dustinedwards/site-api";

/** What the model suggests for one stored picture. Throws when the site has no ANTHROPIC_API_KEY. */
export const suggestFor = mediaSuggester({
  app: "indgamers",
  describe: "on an independent game studio's website",
});
