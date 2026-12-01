import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: '/ember-trail/',
  build: {
    target: 'es2022',
  },
  preview: {
    host: true,
    allowedHosts: true,
  },
  plugins: [
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'],
      manifest: {
        name: 'Тихий Перевал — Лесной Кемпинг',
        short_name: 'Тихий Перевал',
        description: 'Офлайн-стратегия выживания и развития лагеря в горном лесу.',
        theme_color: '#101920',
        background_color: '#0d141a',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/ember-trail/',
        scope: '/ember-trail/',
        icons: [
          {
            src: 'icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: 'icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg,ico,webmanifest,woff2}'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
      },
    }),
  ],
});

