import { defineConfig } from 'astro/config';
import dataMedia from './src/integrations/data-media.mjs';

// On GitHub Pages the site lives under /<repo>/. Override with BASE_PATH=/ for a custom domain or local preview.
// Pictures, icons and floor plans live in data/media/ and are served from the site root by the data-media integration.
export default defineConfig({
  site: process.env.SITE_URL ?? 'https://knyrps.github.io',
  base: process.env.BASE_PATH ?? '/hitman-guide',
  trailingSlash: 'always',
  integrations: [dataMedia()],
});
