import type { D1Migration } from 'cloudflare:test';

// Extra bindings that only exist in tests (see vitest.config.ts).
declare global {
  namespace Cloudflare {
    interface Env {
      TEST_MIGRATIONS: D1Migration[];
    }
  }
}
