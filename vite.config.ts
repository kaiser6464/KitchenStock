/// <reference types="vitest" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

import pkg from './package.json';

export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  base: '/KitchenStock/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      workbox: { globPatterns: ['**/*.{js,css,html,png,woff2}'], importScripts: ['push-sw.js'] },
      manifest: {
        name: 'Kitchen Stock',
        short_name: 'Kitchen',
        start_url: '/KitchenStock/',
        scope: '/KitchenStock/',
        display: 'standalone',
        background_color: '#f5fbf6',
        theme_color: '#f5fbf6',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
    }),
  ],
  test: {
    alias: { 'virtual:pwa-register/react': new URL('./src/test/mocks/pwa-register-react.ts', import.meta.url).pathname },
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    env: { VITE_SUPABASE_URL: 'http://localhost', VITE_SUPABASE_PUBLISHABLE_KEY: 'test', TZ: 'Europe/London' },
  },
});
