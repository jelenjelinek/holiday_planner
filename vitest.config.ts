import path from 'node:path';
import { defineConfig } from 'vitest/config';
import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin';

export default defineConfig(async () => {
  const migrations = await readD1Migrations(path.join(import.meta.dirname, 'migrations'));
  return {
    plugins: [
      cloudflareTest({
        wrangler: { configPath: './wrangler.jsonc' },
        miniflare: {
          bindings: {
            TEST_MIGRATIONS: migrations,
            AUTH_MODE: 'dev',
            DEV_USER_EMAIL: '',
            MANAGER_EMAILS: 'manager@maptiler.com',
            SESSION_SECRET: 'test-secret-test-secret-test-secret',
            ANTHROPIC_API_KEY: 'test-key', // calls to Claude are mocked in test/suggest.test.ts
          },
        },
      }),
    ],
    test: { include: ['test/**/*.test.ts'], setupFiles: ['./test/apply-migrations.ts'] },
  };
});
