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
  ] },
  define: { 'import.meta.env.VITE_SUPABASE_URL': '"http://localhost"', 'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': '"x"' },
  build: { outDir: 'demo-dist' },
});
