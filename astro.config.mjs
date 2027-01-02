import { defineConfig } from "astro/config";
export default defineConfig({
  site: "https://forsakesoul.cc",
  build: { inlineStylesheets: "never" },
  // The policy allows no data: URLs, so small files stay files.
  vite: { build: { assetsInlineLimit: 0 } },
  markdown: { syntaxHighlight: "prism" },
  trailingSlash: "always",
});
