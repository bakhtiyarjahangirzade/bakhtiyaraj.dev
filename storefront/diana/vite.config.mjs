// Standalone build of the Diana site: the page at "/", for its own Vercel project (Root Directory: storefront/diana).
// The BAKHY storefront build (storefront/vite.config.mjs) still serves the same page at /diana/.
import { defineConfig } from 'vite';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  root,
  build: { outDir: resolve(root, 'dist'), emptyOutDir: true },
  plugins: [{ name: 'favicon-at-root', transformIndexHtml: html => html.replace('/diana/favicon.svg', '/favicon.svg') }]
});
