// Holiday Planner Worker: JSON API under API_BASE_PATH (/api/*); every other path is the React app served by
// Workers Static Assets (see wrangler.jsonc).
import { Hono } from 'hono';
import { API_BASE_PATH } from '../shared/constants';
import { secureHeaders } from 'hono/secure-headers';
import { getDb } from './db/client';
import type { AppEnv, Bindings } from './env';
import { requireCsrfHeader, requireManager, requireUser } from './auth/middleware';
import { attendee } from './routes/attendee';
import { auth } from './routes/auth';
import { manager } from './routes/manager';
import { backupToR2 } from './services/backup';

const app = new Hono<AppEnv>().basePath(API_BASE_PATH);

app.use('*', secureHeaders());
app.use('*', async (c, next) => {
  c.set('db', getDb(c.env.DB));
  await next();
  c.header('cache-control', 'no-store');
});
app.onError((err, c) => {
  console.error(err);
  return c.json({ error: 'internal error' }, 500);
});

app.get('/health', (c) => c.json({ ok: true }));
app.route('/auth', auth);

const api = new Hono<AppEnv>();
api.use('*', requireUser, requireCsrfHeader);
api.route('/', attendee);
api.use('/manager/*', requireManager);
api.route('/manager', manager);
app.route('/', api);

app.notFound((c) => c.json({ error: 'not found' }, 404));

export default {
  fetch: app.fetch,
  async scheduled(_event, env, ctx) {
    ctx.waitUntil(backupToR2(env).then((key) => console.log('backup written', key)));
  },
} satisfies ExportedHandler<Bindings>;

export { app };
