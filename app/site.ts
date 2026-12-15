// Everything the page does in the browser, bundled into /site.js: the header's sheet, the theme button and the mailing list form's bot check.
import { startPage } from "@dustinedwards/site-runtime/page-client";
import { mountTurnstile } from "@dustinedwards/site-runtime/turnstile";
import { enhance as enhanceHeader } from "capsomer/behavior/site-header";
import { enhance as enhanceTheme } from "capsomer/behavior/theme-switch";

startPage();
enhanceHeader();
enhanceTheme();

// The signup form's bot check: a page with the form marks a box with the site key (SubscribeForm).
for (const box of document.querySelectorAll<HTMLElement>("[data-turnstile]")) {
  if (box.dataset.turnstile) mountTurnstile(box, box.dataset.turnstile);
}
