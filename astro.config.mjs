// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// Troque pelo domínio final antes de publicar (usado no sitemap, canonical e Open Graph).
export default defineConfig({
  site: 'https://murilosmoraes.github.io',
  base: '/lavyn',
  integrations: [sitemap()],
  build: { inlineStylesheets: 'auto' },
  prefetch: true,
});
