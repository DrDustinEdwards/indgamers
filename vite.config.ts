import { reactRouter } from "@react-router/dev/vite";
import { cloudflare } from "@cloudflare/vite-plugin";
import { nativeBuiltins } from "@dustinedwards/devkit/vite/native-builtins";
import { siteScript } from "@dustinedwards/devkit/vite/site-script";
import { defineConfig } from "vite";

// nativeBuiltins first: Prelum's render imports @ungap/structured-clone, and Workers have structuredClone.
// siteScript: app/site.ts and the Capsomer behavior it imports, bundled into /site.js, the page's only script.
// remoteBindings: false, so `npm run dev` needs no Cloudflare sign-in.
export default defineConfig({
  plugins: [
    nativeBuiltins(),
    siteScript(),
    cloudflare({ viteEnvironment: { name: "ssr" }, remoteBindings: false }),
    reactRouter(),
  ],
  // The Worker bundle; Vite leaves SSR output unminified by default. Its source maps go up with each deploy, so stack
  // traces in Workers Logs stay readable.
  environments: { ssr: { build: { minify: true, sourcemap: true } } },
  resolve: { tsconfigPaths: true },
});
