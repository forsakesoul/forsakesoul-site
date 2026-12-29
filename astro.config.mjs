import { defineConfig } from "astro/config";
export default defineConfig({
  site: "https://forsakesoul.cc",
  build: { inlineStylesheets: "never" },
  markdown: { syntaxHighlight: "prism" },
  trailingSlash: "always",
});
