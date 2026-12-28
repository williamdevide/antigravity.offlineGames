import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  build: {
    sourcemap: false,
    reportCompressedSize: false,
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: [
        'icons/*.svg',
        'icons/*.png',
        'brand/*.webp',
        'covers/*.webp',
      ],
      manifest: {
        name: 'Offline Arcade Games',
        short_name: 'Offline Arcade',
        description:
          'Suíte PWA offline 60fps da Milkfed Devs com jogos clássicos de tabuleiro, puzzle, cartas e ação.',
        theme_color: '#F5EFEB',
        background_color: '#F5EFEB',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        icons: [
          {
            src: '/icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
          {
            src: '/icons/icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any',
          },
          {
            src: '/icons/icon-maskable.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        sourcemap: false,
        globPatterns: [
          '**/*.{js,css,html,ico,woff2}',
          'icons/*.{svg,png}',
          'brand/*.webp',
          'covers/*.webp',
        ],
        globIgnores: [
          'backgrounds/**',
          'cards/**',
          'cosmetics/**',
          'house/**',
          'textures/**',
        ],
        runtimeCaching: [
          {
            urlPattern: ({ sameOrigin, url }) =>
              sameOrigin &&
              /^\/(backgrounds|cards|cosmetics|house|textures)\/.*\.(webp|png|svg)$/i.test(
                url.pathname,
              ),
            handler: 'CacheFirst',
            options: {
              cacheName: 'game-assets-cache',
              expiration: {
                maxEntries: 400,
                maxAgeSeconds: 60 * 60 * 24 * 60,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            urlPattern: ({ sameOrigin, url }) =>
              sameOrigin && /^\/fonts\/.*\.(woff2?|ttf|otf)$/i.test(url.pathname),
            handler: 'CacheFirst',
            options: {
              cacheName: 'local-fonts-cache',
              expiration: {
                maxEntries: 30,
                maxAgeSeconds: 60 * 60 * 24 * 365,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
        ],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
});
