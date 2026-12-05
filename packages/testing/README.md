# @bizcity/testing — test kit for apps on the Universal App Runner

<!-- [2026-12-05 10:30 PM Johnny Chu - Chu Hoàng Anh] UAR-03 — package README (English: release-facing text, Q-UAR-1) -->

**Status: experimental (UAR-03, S005-ML-4).** Install it as a **devDependency** only. It is never part of the runtime.

```js
// my-app/test/items.test.mjs
import { test, after } from 'node:test';
import { freshDb, testDbSkip, addTenant, testServer } from '@bizcity/testing';

const db = await freshDb('my_app_items', { migrations: [{ name: 'my-app', dir: new URL('../db/migrations', import.meta.url).pathname }] });
const skip = testDbSkip();

test('creates an item', { skip }, async () => {
  const tenantId = await addTenant(db.url, 'shop-1');
  const server = await testServer({ modules, migrations: [{ name: 'my-app', dir: '…' }] });
  after(() => server.close());
  const res = await server.app.inject({ method: 'GET', url: '/api/v1/system/health/ready' });
  // …
});
```

## `freshDb(name, { migrations, appRole })`

For each test file it:

1. Creates a clean database `<name>_<suffix>` on `TEST_DATABASE_URL` (dropping an old one first). The suffix comes from the working folder, so two worktrees sharing one test server never drop each other's databases. Override it with `TEST_DB_SUFFIX`.
2. Creates the app role (default `app_test`, `NOLOGIN NOSUPERUSER NOBYPASSRLS`) and sets `DATABASE_URL` and `DB_SET_ROLE`.
3. Applies core and app migrations through `migrate()` of `@bizcity/server`, then grants DML to the app role, so row-level security really applies in tests.
4. **Stops with a clear message if the core configuration was already loaded.** The core reads `DATABASE_URL` once at import time, so call `freshDb` before importing the core or your app.

Without `TEST_DATABASE_URL` it returns `undefined`. Use `testDbSkip()` as the `skip` option.

## Other helpers

- `addTenant(url, code)` inserts a tenant and returns its id.
- `testServer(opts)` is `createServer` with the `dev` profile, for `app.inject(...)` (no listen). Close it in `after()`.
- `testDbName(name)` returns the real database name, with the folder suffix.
