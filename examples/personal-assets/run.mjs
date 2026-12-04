#!/usr/bin/env node
// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-03 07:38 PM Johnny Chu - Chu Hoàng Anh] DX-P0 — one request → mockup → approval → running app, for this sample. Commands:
/**
 *   node examples/personal-assets/run.mjs preview  [--port 8140]                 clickable mockup, fixtures in memory, NO database
 *   node examples/personal-assets/run.mjs status                                 what the mockup shows + whether it is approved
 *   node examples/personal-assets/run.mjs approve  --by "<name>" [--note "…"]    record YOUR approval of what the mockup shows (hash below)
 *   node examples/personal-assets/run.mjs dev      [--port 8141] [--create-db]   running app on PostgreSQL (needs an approval of the current mockup)
 *
 * This is the sample's own runner, not a second CLI: the generic commands belong to `@bizcity/cli` (PHASE-005 S005-ML-3, lane R), which should absorb
 * preview / approve / dev when it lands. Approval is never written by this tool on its own: `approve` needs --by, and `dev` refuses when what the mockup
 * shows changed after the last approval (it prints what changed).
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const here = path.dirname(fileURLToPath(import.meta.url));
// PA_APPROVALS: tests point the gate at a temporary file; the committed record stays untouched
const APPROVALS = process.env.PA_APPROVALS ?? path.join(here, 'approval.json');
const { positionals, values: opt } = parseArgs({ allowPositionals: true, options: {
  port: { type: 'string' }, by: { type: 'string' }, note: { type: 'string' }, 'create-db': { type: 'boolean' }, json: { type: 'boolean' }, evidence: { type: 'string' },
} });
const cmd = positionals[0] ?? 'help';
const t0 = performance.now();
const ms = () => Math.round(performance.now() - t0);
const die = (code, msg, remedy) => { console.error(`✗ ${msg}${remedy ? `\n  → ${remedy}` : ''}`); process.exit(code); };

/** What the user sees in the mockup, computed WITHOUT a database: scope + screen metadata + menu. The approval hash covers exactly this. */
async function mockupSpec() {
  process.env.DATABASE_URL ??= 'postgres://no-database@preview.invalid/none'; // anything that tried to connect would fail loudly
  process.env.OTEL_SDK_DISABLED = 'true';
  const { Asset } = await import('./module.mjs');
  const { createPreviewCall } = await import('./preview.mjs');
  const fx = JSON.parse(readFileSync(path.join(here, 'fixtures.json'), 'utf8'));
  const call = await createPreviewCall({ entity: Asset, fixtures: fx.assets });
  const scope = JSON.parse(readFileSync(path.join(here, 'scope.json'), 'utf8'));
  delete scope.$comment;
  const screens = (await call('core.meta.screens', {})).screens;
  const menu = (await call('core.meta.menu', {})).groups;
  const spec = { scope, screens, menu };
  return { spec, call, hash: createHash('sha256').update(JSON.stringify(spec)).digest('hex') };
}
const readApprovals = () => (existsSync(APPROVALS) ? JSON.parse(readFileSync(APPROVALS, 'utf8')) : { approvals: [] });
const fieldsOf = (spec) => spec.screens.flatMap((s) => (s.form?.fields ?? []).map((f) => `${s.key}.${f.name}`));
const filtersOf = (spec) => spec.screens.flatMap((s) => (s.list?.filters ?? []).map((f) => `${s.key}.filter:${f.name}`));
function describeChange(prev, cur) {
  if (!prev) return ['no earlier approval'];
  const a = new Set([...fieldsOf(prev), ...filtersOf(prev)]); const b = new Set([...fieldsOf(cur), ...filtersOf(cur)]);
  const out = [...[...b].filter((x) => !a.has(x)).map((x) => `+ ${x}`), ...[...a].filter((x) => !b.has(x)).map((x) => `- ${x}`)];
  if (prev.scope.revision !== cur.scope.revision) out.unshift(`scope revision ${prev.scope.revision} → ${cur.scope.revision}`);
  return out.length ? out : ['labels / options / assumptions changed (no field added or removed)'];
}
function printSpec(spec, hash) {
  console.log(`App: ${spec.scope.app} · scope revision ${spec.scope.revision} · mockup hash ${hash.slice(0, 12)}`);
  console.log(`Screens: Tổng quan (dashboard) + ${spec.screens.map((s) => `${s.label} [${s.views.join(' · ')}]`).join(', ')}`);
  console.log(`Fields: ${spec.screens.flatMap((s) => s.form?.fields ?? []).map((f) => `${f.label}${f.required ? '*' : ''}`).join(', ')}`);
  console.log('Assumptions:'); for (const a of spec.scope.assumptions) console.log(`  - ${a}`);
  console.log('Open questions:'); for (const q of spec.scope.openQuestions) console.log(`  ? ${q}`);
}

if (cmd === 'preview') {
  const { call, hash, spec } = await mockupSpec();
  const { Fastify } = await import('../_deps.mjs');
  const { mountWeb } = await import('./serve.mjs');
  const app = Fastify({ logger: false });
  app.post('/preview/call', async (req) => {
    try { return { ok: true, data: await call(req.body?.id, req.body?.input) }; }
    catch (e) { return { ok: false, error: { code: e.code ?? 'INTERNAL_ERROR', message: e.message, ...(e.details ? { details: e.details } : {}) } }; }
  });
  mountWeb(app, { mode: 'preview' });
  const port = Number(opt.port ?? 8140);
  await app.listen({ host: '127.0.0.1', port }).catch((e) => die(4, `port ${port}: ${e.code ?? e.message}`, `free the port or pass --port <n>`));
  printSpec(spec, hash);
  console.log(`\nMOCKUP ready in ${ms()} ms (no database): http://127.0.0.1:${port}/`);
  console.log(`Approve what you see: node examples/personal-assets/run.mjs approve --by "<your name>"`);
} else if (cmd === 'status') {
  const { spec, hash } = await mockupSpec();
  const last = readApprovals().approvals.at(-1);
  if (opt.json) { console.log(JSON.stringify({ hash, revision: spec.scope.revision, approved: last?.specHash === hash, lastApproval: last ?? null })); process.exit(0); }
  printSpec(spec, hash);
  console.log(last?.specHash === hash ? `\n✓ approved by ${last.approvedBy} at ${last.approvedAt}` : `\n✗ not approved${last ? ` (changed since ${last.approvedAt}):\n  ${describeChange(last.spec, spec).join('\n  ')}` : ''}`);
} else if (cmd === 'approve') {
  if (!opt.by?.trim()) die(2, 'approve needs --by "<your name>": an approval is a person\'s decision, this tool never records one on its own');
  const { spec, hash } = await mockupSpec();
  const book = readApprovals();
  const last = book.approvals.at(-1);
  if (last?.specHash === hash) { console.log(`✓ already approved by ${last.approvedBy} at ${last.approvedAt} (hash ${hash.slice(0, 12)})`); process.exit(0); }
  const change = describeChange(last?.spec, spec);
  book.approvals.push({ revision: spec.scope.revision, specHash: hash, approvedBy: opt.by.trim(), approvedAt: new Date().toISOString(), ...(opt.note ? { note: opt.note } : {}), changes: change, spec });
  writeFileSync(APPROVALS, `${JSON.stringify(book, null, 2)}\n`);
  printSpec(spec, hash);
  console.log(`\n✓ approval recorded in approval.json (revision ${spec.scope.revision}):\n  ${change.join('\n  ')}`);
} else if (cmd === 'dev') {
  if (process.env.NODE_ENV === 'production') die(2, 'dev refuses NODE_ENV=production: this is a development server');
  // BEFORE any core module loads (the core reads env at load): the app session runs as a non-superuser role so RLS applies
  process.env.DB_SET_ROLE ??= 'pa_app';
  process.env.OTEL_SDK_DISABLED = 'true';
  const { spec, hash } = await mockupSpec().finally(() => { if (process.env.DATABASE_URL?.includes('preview.invalid')) delete process.env.DATABASE_URL; });
  const last = readApprovals().approvals.at(-1);
  if (!last) die(3, 'the mockup has not been approved yet', 'run `run.mjs preview`, look at it, then `run.mjs approve --by "<your name>"`');
  if (last.specHash !== hash) die(3, `the mockup changed after the last approval (${last.approvedAt}):\n  ${describeChange(last.spec, spec).join('\n  ')}`, 'review it with `run.mjs preview`, then approve again');
  const url = process.env.DATABASE_URL;
  if (!url) die(2, 'DATABASE_URL is not set', 'start PostgreSQL, e.g. docker run -d --name pa-pg -e POSTGRES_PASSWORD=dev -p 127.0.0.1:55600:5432 postgres:16-alpine, then DATABASE_URL=postgres://postgres:dev@127.0.0.1:55600/personal_assets_dev');
  const dbName = new URL(url).pathname.slice(1);
  if (!/(^|_)(dev|demo|test)(_|$)/.test(dbName)) die(2, `database "${dbName}" does not look like a development database`, 'use a database whose name contains _dev, _demo or _test (never a production database)');
  if (opt['create-db']) {
    const { createRequire } = await import('node:module');
    const { pathToFileURL } = await import('node:url');
    const pg = (await import(pathToFileURL(createRequire(new URL('../../packages/platform/package.json', import.meta.url)).resolve('pg')).href)).default;
    const admin = new pg.Client({ connectionString: Object.assign(new URL(url), { pathname: '/postgres' }).toString() });
    await admin.connect().catch((e) => die(2, `cannot reach PostgreSQL: ${e.code ?? e.message}`, 'is the database server running? check host / port / password in DATABASE_URL'));
    const exists = (await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbName])).rowCount > 0;
    if (!exists) await admin.query(`CREATE DATABASE "${dbName.replace(/"/g, '')}"`);
    await admin.end();
    console.log(`${exists ? '·' : '✓'} database ${dbName} ${exists ? 'already exists' : 'created'} (${ms()} ms)`);
  }
  const marks = { approvalCheckedMs: ms() };
  const { buildPersonalAssetsApp, readiness } = await import('./app.mjs').catch((e) => die(2, `cannot load the app: ${e.code ?? e.message}`, 'run `pnpm install && pnpm run build` at the repo root first'));
  let migrated = 0;
  const built = await buildPersonalAssetsApp({ web: true, log: () => { migrated += 1; } })
    .catch((e) => die(5, `start failed: ${e.code ?? ''} ${e.message}`, e.code === 'ECONNREFUSED' ? 'PostgreSQL is not reachable at DATABASE_URL' : e.code === '3D000' ? 'the database does not exist — add --create-db' : 'see the message above; nothing was changed after the failing step'));
  marks.migratedSeededMs = ms();
  const port = Number(opt.port ?? 8141);
  await built.app.listen({ host: '127.0.0.1', port }).catch((e) => die(4, `port ${port}: ${e.code ?? e.message}`, 'free the port or pass --port <n>'));
  const ready = await readiness();
  marks.listeningMs = ms();
  if (!ready.ok) { console.error('✗ not ready:', ready.checks); await built.app.close(); process.exit(6); }
  const ev = { at: new Date().toISOString(), app: 'personal-assets', mockupHash: hash, approvedBy: last.approvedBy, approvedAt: last.approvedAt, url: `http://127.0.0.1:${port}/`, database: dbName, role: process.env.DB_SET_ROLE, seeded: built.seeded, migrationsLogLines: migrated, ready, ...marks, node: process.version, platform: process.platform };
  if (opt.evidence) writeFileSync(opt.evidence, `${JSON.stringify(ev, null, 2)}\n`);
  console.log(`✓ approved mockup ${hash.slice(0, 12)} (by ${last.approvedBy})`);
  console.log(`✓ migrations + workspace "demo"${built.seeded ? ` + ${built.seeded} demo assets` : ' (data kept, nothing re-seeded)'} (${marks.migratedSeededMs} ms)`);
  console.log(`✓ ready: ${Object.entries(ready.checks).map(([k, v]) => `${k} ${v}`).join(' · ')}`);
  console.log(`\nRUNNING APP (dev) in ${marks.listeningMs} ms: http://127.0.0.1:${port}/   ·   Ctrl+C to stop`);
  const stop = async () => { await built.app.close(); await built.db.destroy(); process.exit(0); };
  process.on('SIGINT', stop); process.on('SIGTERM', stop);
} else {
  console.log('usage: node examples/personal-assets/run.mjs <preview | status | approve --by "<name>" | dev [--create-db]>');
  process.exit(cmd === 'help' ? 0 : 2);
}
