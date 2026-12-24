import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

// The 3D cities' files come in pairs, a list of the meshes (.json) and the meshes (.bin), and can change without a new
// app version. Each one's own mark goes into its address (src/data/store.ts), so that a browser never puts an older
// copy of one with the other: the town then stayed at "Loading the town…".
const data = new URL('./public/data/', import.meta.url);
const marks = Object.fromEntries(readdirSync(new URL('city3d/', data), { recursive: true, encoding: 'utf8' })
  .filter((f) => /\.(json|bin|jpg)$/.test(f)).sort().map((f) => {
    const path = `city3d/${f.replaceAll('\\', '/')}`;
    return [path, createHash('sha256').update(readFileSync(new URL(path, data))).digest('hex').slice(0, 10)];
  }));

export default defineConfig({
  // Relative base so the same build works on GitHub Pages (/globe/) and any static host.
  base: './',
  define: { __APP_VERSION__: JSON.stringify(pkg.version), __DATA_MARKS__: JSON.stringify(marks) },
  build: { target: 'es2022', chunkSizeWarningLimit: 1200, assetsInlineLimit: 0 },
  server: { host: true },
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: null,
      includeAssets: ['icons/*.png', 'icons/*.svg'],
      manifest: {
        id: './',
        name: 'Mundora',
        short_name: 'Mundora',
        description: 'The world on one globe: maps of everything, its history in stories, a travel guide, and daily games to learn every country, capital and flag.',
        lang: 'en',
        start_url: './',
        scope: './',
        display: 'standalone',
        display_override: ['fullscreen', 'standalone'],
        orientation: 'any',
        background_color: '#050b18',
        theme_color: '#07101f',
        categories: ['education', 'navigation', 'travel'],
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: 'icons/icon.svg', sizes: 'any', type: 'image/svg+xml' },
        ],
        shortcuts: [
          { name: 'Ambient mode', short_name: 'Ambient', url: './#ambient=1', icons: [{ src: 'icons/icon-192.png', sizes: '192x192' }] },
        ],
      },
      workbox: {
        // Reminders (v0.37.1): the daily notification and its tap, in the generated worker.
        importScripts: ['reminders-sw.js'],
        // App shell + the data needed for the first view are precached; everything else is cached on first use.
        globPatterns: ['**/*.{js,css,html,svg,webmanifest}', 'icons/*.png', 'data/base/countries-110m.json', 'data/base/countries-50m.json',
          'data/base/countries-meta.json', 'data/base/cities.json', 'data/search/places.json', 'data/search/stories.json', 'data/search/past.json', 'data/base/land-110m.json', 'data/layers/marine.json', 'data/layers/physical-50m.json',
          // Master the world (v0.34.0) works offline: its deck is kept with the app (its flags once the panel has opened).
          'data/master/deck.json',
          // Fill the map (v0.35.0) too: its clues.
          'data/fill/clues.json', 'data/onmap/places.json', 'data/onmap/shapes.json'],
        globIgnores: ['flags/**'],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        navigateFallback: 'index.html',
        // Data files carry the app's version (?v=…); the precached ones belong to this build, so the version
        // need not match.
        ignoreURLParametersMatching: [/^utm_/, /^fbclid$/, /^v$/],
        runtimeCaching: [
          { urlPattern: ({ url }) => url.pathname.includes('/data/') && /\.(jpg|png|webp)$/.test(url.pathname), handler: 'CacheFirst', options: { cacheName: 'atlas-images', expiration: { maxEntries: 60 } } },
          { urlPattern: ({ url }) => url.pathname.includes('/data/'), handler: 'StaleWhileRevalidate', options: { cacheName: 'atlas-data', expiration: { maxEntries: 400 } } },
          { urlPattern: ({ url }) => url.pathname.includes('/flags/'), handler: 'CacheFirst', options: { cacheName: 'atlas-flags', expiration: { maxEntries: 300 } } },
          // Pictures on the stories' cards: Wikipedia summaries and their thumbnails, kept once seen.
          { urlPattern: ({ url }) => /\.wikipedia\.org$/.test(url.hostname) && url.pathname.startsWith('/api/rest_v1/page/summary/'), handler: 'StaleWhileRevalidate', options: { cacheName: 'atlas-wiki', expiration: { maxEntries: 600, maxAgeSeconds: 60 * 60 * 24 * 60 }, cacheableResponse: { statuses: [0, 200] } } },
          // A story item's own picture: Commons answers with a redirect to the thumbnail.
          { urlPattern: ({ url }) => url.hostname === 'commons.wikimedia.org' && url.pathname.startsWith('/wiki/Special:FilePath/'), handler: 'CacheFirst', options: { cacheName: 'atlas-wiki-img', expiration: { maxEntries: 600, maxAgeSeconds: 60 * 60 * 24 * 90 }, cacheableResponse: { statuses: [0, 200] } } },
          // Wikimedia serves pictures from thumb.wikimedia.org now, and from upload.wikimedia.org before. Not the music
          // clips: an audio player asks for pieces of a file, which a cache would mix up, so they go straight to Commons.
          { urlPattern: ({ url, request }) => (url.hostname === 'upload.wikimedia.org' || url.hostname === 'thumb.wikimedia.org') && request.destination !== 'audio' && !/\/transcoded\/|\.(mp3|ogg|oga|opus|flac|wav|webm|mid)$/i.test(url.pathname), handler: 'CacheFirst', options: { cacheName: 'atlas-wiki-img', expiration: { maxEntries: 600, maxAgeSeconds: 60 * 60 * 24 * 90 }, cacheableResponse: { statuses: [0, 200] } } },
        ],
      },
    }),
  ],
});
