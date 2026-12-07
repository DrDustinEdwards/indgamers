// Capsomer's pre-paint theme script. The policy trusts this exact text by hash (workers/security-headers.ts).
import { themeScript } from "capsomer/theme-server";

export const THEME_KEY = "theme";
export const THEME_SCRIPT = themeScript(THEME_KEY);
