import { defineConfig } from "astro/config";
export default defineConfig({
  site: "https://fammyfams.github.io",
  base: process.env.SITE_BASE || "/dallas-toll",
});
