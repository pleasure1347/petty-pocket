import { readFileSync } from 'node:fs';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import { css, tokens } from './src/domain/colors.ts';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };
const page = tokens('purple', 'light')['--page'];

export default defineConfig({
  // Relative addresses, so the same build runs on GitHub Pages, on localhost and later inside the desktop app.
  base: './',
  plugins: [
    react(),
    // The default colours stand in the page itself, so the first paint already has them.
    { name: 'colors', transformIndexHtml: (html) => html.replace('<!-- colors -->', `<meta name="theme-color" content="${page}" />\n    <style id="colors">${css('purple')}</style>`) },
    tailwindcss(),
    VitePWA({
      // Ask before switching to a new version, so a half-typed entry is never lost to a reload.
      registerType: 'prompt',
      injectRegister: false,
      includeManifestIcons: false,
      manifest: {
        // Its own identity: other apps can live on the same github.io address.
        id: 'petty-pocket',
        name: 'Petty Pocket',
        short_name: 'Petty Pocket',
        description: 'Log an expense in seconds and see what is left this month.',
        lang: 'en',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'portrait',
        background_color: page,
        theme_color: page,
        categories: ['finance', 'productivity'],
        launch_handler: { client_mode: ['navigate-existing', 'auto'] },
        shortcuts: [{ name: 'Add expense', short_name: 'Add', url: './#/add', icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }] }],
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        cacheId: 'petty-pocket',
        clientsClaim: true,
        cleanupOutdatedCaches: true,
        navigateFallback: 'index.html',
        // The whole app works offline after the first visit. The Chinese font comes in about 100 pieces,
        // so those are kept as they are used instead of downloading all of them for everyone.
        globPatterns: ['**/*.{html,js,css,svg,png,woff2}'],
        // The phone fetches the big icons itself when the app is installed.
        globIgnores: ['**/icon-*512.png', '**/noto-sans-sc-*.woff2', '**/ibm-plex-sans-{cyrillic,cyrillic-ext,greek,vietnamese}-*.woff2'],
        runtimeCaching: [
          {
            urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname.endsWith('.woff2'),
            handler: 'CacheFirst',
            // Some servers mark fonts as different per origin, and then a stored one is never found again.
            // The file names already change with their content, so that mark can be ignored.
            options: { matchOptions: { ignoreVary: true }, cacheName: 'petty-pocket-fonts', expiration: { maxEntries: 250 }, cacheableResponse: { statuses: [200] } },
          },
        ],
      },
    }),
  ],
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  server: { port: 4756, strictPort: true },
  preview: { port: 4757, strictPort: true },
  test: {
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['src/test/setup.ts'],
    testTimeout: 15_000,
    maxWorkers: '50%',
  },
});
