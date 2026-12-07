// Everything the page does in the browser, bundled into /site.js: the header's sheet and the theme button.
import { startPage } from "@dustinedwards/site-runtime/page-client";
import { enhance as enhanceHeader } from "capsomer/behavior/site-header";
import { enhance as enhanceTheme } from "capsomer/behavior/theme-switch";

startPage();
enhanceHeader();
enhanceTheme();
