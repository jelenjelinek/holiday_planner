import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { cloudflare } from '@cloudflare/vite-plugin';

// The whole app lives under labs.maptiler.com/holiday/ (see wrangler.jsonc assets.base_path).
export default defineConfig({
  base: '/holiday/',
  plugins: [react(), cloudflare()],
  optimizeDeps: { exclude: ['@maptiler/sdk/vite-worker'] },
  css: { preprocessorOptions: { scss: { quietDeps: true, silenceDeprecations: ['import', 'global-builtin', 'color-functions', 'if-function'] } } },
});
