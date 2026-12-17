import { defineConfig } from 'astro/config';

// On GitHub Pages the site lives under /<repo>/. Override with BASE_PATH=/ for a custom domain or local preview.
export default defineConfig({
  site: process.env.SITE_URL ?? 'https://knyrps.github.io',
  base: process.env.BASE_PATH ?? '/hitman-guide',
  trailingSlash: 'always',
});
