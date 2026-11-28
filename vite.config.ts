import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { cloudflare } from '@cloudflare/vite-plugin';
import { APP_ROOT } from './shared/constants.ts';

// The app's URL path comes from APP_BASE_PATH in shared/constants.ts (wrangler.jsonc assets must match).
export default defineConfig({
  base: APP_ROOT,
  plugins: [react(), cloudflare()],
  optimizeDeps: { exclude: ['@maptiler/sdk/vite-worker'] },
  css: { preprocessorOptions: { scss: { quietDeps: true, silenceDeprecations: ['import', 'global-builtin', 'color-functions', 'if-function'] } } },
});
