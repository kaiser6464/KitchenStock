import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
const d = (p: string) => fileURLToPath(new URL(p, import.meta.url));
export default defineConfig({
  base: '/',
  plugins: [react()],
  resolve: { alias: [
    { find: /^.*\/lib\/stock$/, replacement: d('./demo/stock.ts') },
    { find: /^.*\/auth\/AuthGate$/, replacement: d('./demo/AuthGate.tsx') },
    { find: /^.*\/lib\/identify$/, replacement: d('./demo/identify.ts') },
    { find: /^(\.\.?\/)+(lib\/)?meals$/, replacement: d('./demo/meals.ts') },
    { find: /^.*\/lib\/shopping$/, replacement: d('./demo/shopping.ts') },
    { find: 'virtual:pwa-register/react', replacement: d('./src/test/mocks/pwa-register-react.ts') },
  ] },
  define: { __APP_VERSION__: '"1.6.0"', 'import.meta.env.VITE_SUPABASE_URL': '"http://localhost"', 'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': '"x"' },
  build: { outDir: 'demo-dist' },
});
