// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// Troque pelo domínio final antes de publicar (usado no sitemap, canonical e Open Graph).
export default defineConfig({
  // Domínio final: troque aqui quando o domínio próprio estiver ligado na Cloudflare.
  site: 'https://lavyn.gstudiosbr.workers.dev',
  integrations: [sitemap()],
  build: { inlineStylesheets: 'auto' },
  prefetch: true,
});
