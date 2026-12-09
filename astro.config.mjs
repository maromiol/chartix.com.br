import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";

// Site 100% estático: nada de SSR, nada de servidor.
// O deploy (Cloudflare Pages) publica apenas o conteúdo de `dist/`.
export default defineConfig({
  site: "https://chartix.com.br",
  output: "static",
  build: {
    format: "directory",
    inlineStylesheets: "auto",
  },
  compressHTML: true,
  integrations: [sitemap()],
});
