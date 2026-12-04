#!/usr/bin/env node
// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-04 06:40 PM Johnny Chu - Chu Hoàng Anh] TPL-0.1 — minimal-app runner (dev only).
/**
 *   node run.mjs dev [--port 8150] [--create-db]     running app on a DEVELOPMENT PostgreSQL database (name contains _dev, _demo or _test)
 * Settings: .env in this folder (copy of .env.example); a variable already set in the shell wins. APP_NO_ENV_FILE=1 ignores the file.
 * Exit codes: 2 setup (database / core), 4 port busy, 5 start failed, 6 not ready.
 */
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { fromCore } from './core.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const ENV_FILE = path.join(here, '.env');
if (existsSync(ENV_FILE) && process.env.APP_NO_ENV_FILE !== '1') {
  const keep = Object.fromEntries(Object.entries(process.env).filter(([, v]) => v !== '')); // an empty variable does not hide the value in .env
  process.loadEnvFile(ENV_FILE);
  Object.assign(process.env, keep);
}
const { positionals, values: opt } = parseArgs({ allowPositionals: true, options: { port: { type: 'string' }, 'create-db': { type: 'boolean' } } });
const die = (code, msg, remedy) => { console.error(`✗ ${msg}${remedy ? `\n  → ${remedy}` : ''}`); process.exitCode = code; throw Object.assign(new Error(msg), { quiet: true }); };
const t0 = performance.now(); const ms = () => Math.round(performance.now() - t0);

async function dev() {
  const url = process.env.DATABASE_URL;
  if (!url) die(2, 'DATABASE_URL is not set', 'copy .env.example to .env and set DATABASE_URL (a database whose name contains _dev)');
  const dbName = new URL(url).pathname.slice(1);
  if (!/(^|_)(dev|demo|test)(_|$)/.test(dbName)) die(2, `database "${dbName}" does not look like a development database`, 'use a database whose name contains _dev, _demo or _test (never a production database)');
  if (process.env.NODE_ENV === 'production') die(2, 'NODE_ENV=production: this runner is for development only', 'unset NODE_ENV');
  process.env.DB_SET_ROLE ??= 'mn_app';
  process.env.OTEL_SDK_DISABLED ??= 'true';
  if (opt['create-db']) {
    const pg = (await fromCore('pg')).default;
    const admin = new pg.Client({ connectionString: Object.assign(new URL(url), { pathname: '/postgres' }).toString() });
    await admin.connect().catch((e) => die(2, `cannot reach PostgreSQL: ${e.code ?? e.message}`, 'start PostgreSQL and check host / port / user / password in DATABASE_URL'));
    const exists = (await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbName])).rowCount > 0;
    if (!exists) await admin.query(`CREATE DATABASE "${dbName.replace(/"/g, '')}"`);
    await admin.end();
    console.log(`${exists ? '·' : '✓'} database ${dbName} ${exists ? 'already exists' : 'created'} (${ms()} ms)`);
  }
  const { buildApp, readiness } = await import('./app.mjs');
  const built = await buildApp({ web: true }).catch((e) => die(5, `start failed — ${e.code ?? ''} ${e.message}`, e.code === '3D000' ? 'database missing: run again with --create-db' : 'check DATABASE_URL and that the core is built (pnpm run build in the open-silk folder)'));
  const port = Number(opt.port ?? 8150);
  await built.app.listen({ host: '127.0.0.1', port }).catch((e) => die(4, `port ${port}: ${e.code ?? e.message}`, 'free the port or pass --port <n>'));
  const ready = await readiness();
  if (!ready.ok) { console.error('✗ not ready:', ready.checks); await built.app.close(); process.exitCode = 6; return; }
  console.log(`✓ migrations + workspace "demo" · ready: ${Object.entries(ready.checks).map(([k, v]) => `${k} ${v}`).join(' · ')}`);
  console.log(`\nRUNNING APP (dev) in ${ms()} ms: http://127.0.0.1:${port}/   ·   Ctrl+C to stop`);
  const stop = async () => { await built.app.close(); await built.db.destroy(); };
  process.once('SIGINT', stop); process.once('SIGTERM', stop);
}

const cmd = positionals[0] ?? 'help';
try {
  if (cmd === 'dev') await dev();
  else { console.log('usage: node run.mjs dev [--port 8150] [--create-db]'); if (cmd !== 'help') process.exitCode = 2; }
} catch (e) { if (!e.quiet) throw e; }
