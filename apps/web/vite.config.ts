import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

const icon = (size: number, maskable = false) => ({
  src: `/icons/icon${maskable ? '-maskable' : ''}-${size}.png`,
  sizes: `${size}x${size}`,
  type: 'image/png',
  ...(maskable ? { purpose: 'maskable' } : { purpose: 'any' }),
});

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/*.png'],
      manifest: {
        name: 'ASHOSSEND — أشوسيند',
        short_name: 'ASHOSSEND',
        description: 'همسٌ هادئ بين الأصدقاء',
        lang: 'ar',
        dir: 'rtl',
        theme_color: '#D1495B',
        background_color: '#15181D',
        display: 'standalone',
        orientation: 'any',
        start_url: '/',
        scope: '/',
        icons: [icon(192), icon(512), icon(1024), icon(512, true)],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg,woff2}'],
        navigateFallback: '/index.html',
      },
    }),
  ],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:4000',
      '/socket.io': { target: 'http://localhost:4000', ws: true },
    },
  },
});
