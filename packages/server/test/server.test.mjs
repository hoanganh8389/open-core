// [2026-12-05 05:20 PM Johnny Chu - Chu Hoàng Anh] UAR-01 (S004-W3-1) — @bizcity/server trên Postgres thật: config kiểm trước khi nạp lõi (UAR-AT-06),
//   kế hoạch module lỗi ⇒ UAR_MODULE_PLAN (AT-03), module chưa cài ở production ⇒ từ chối, start không migrate (AT-18), liveness ≠ readiness (AT-24),
//   start / close giải phóng tài nguyên, trạng thái theo decideInstance (AT-02, AT-07).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { csdlMoi, skip } from '../../platform/test/_csdl.mjs';

const S = await import('../dist/index.js');

test('preflightConfig: thiếu DATABASE_URL ⇒ UAR_CONFIG_MISSING, không rơi về CSDL mặc định của lõi', () => {
  assert.throws(() => S.preflightConfig({}), (e) => e.code === 'UAR_CONFIG_MISSING' && e.details.includes('DATABASE_URL') && /never falls back/.test(e.remedy));
  assert.throws(() => S.preflightConfig({ DATABASE_URL: '  ' }), { code: 'UAR_CONFIG_MISSING' });
  assert.doesNotThrow(() => S.preflightConfig({ DATABASE_URL: 'postgres://u@h/db' }));
});

test('decideInstance — vector (hàm thuần)', () => {
  const V = [
    ['CREATED', 'start', 'STARTING'], ['STARTING', 'started', 'READY'], ['STARTING', 'start_failed', 'START_FAILED'],
    ['READY', 'degrade', 'DEGRADED'], ['DEGRADED', 'recover', 'READY'], ['READY', 'drain', 'DRAINING'], ['DEGRADED', 'drain', 'DRAINING'],
    ['DRAINING', 'stopped', 'STOPPED'], ['START_FAILED', 'stopped', 'STOPPED'],
    ['CREATED', 'started', null], ['READY', 'start', null], ['STOPPED', 'start', null], ['DRAINING', 'recover', null],
  ];
  for (const [a, ev, b] of V) assert.equal(S.decideInstance(a, ev), b, `${a} --${ev}-->`);
  assert.equal(S.acceptsTraffic('READY'), true); assert.equal(S.acceptsTraffic('DEGRADED'), true);
  for (const s of ['CREATED', 'STARTING', 'DRAINING', 'STOPPED', 'START_FAILED']) assert.equal(S.acceptsTraffic(s), false, s);
});

const url = await csdlMoi('oc_t_server');
const handles = [];
after(async () => { for (const h of handles) await h.close().catch(() => {}); });

test('kế hoạch module lỗi ⇒ UAR_MODULE_PLAN, không lắp app', { skip }, async () => {
  const mo = { manifest: { key: 'srv-mo', version: '1.0.0' }, requires: { modules: { 'khong-co': '^1' } } };
  await assert.rejects(S.createServer({ modules: [mo], profile: 'dev' }), (e) => e.code === 'UAR_MODULE_PLAN' && e.details.some((d) => /khong-co/.test(d)));
});

test('liveness không chạm CSDL; readiness báo migration app chưa áp (không tự áp); vai đặc quyền chỉ cảnh báo ở dev', { skip }, async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'srv-mig-'));
  writeFileSync(path.join(dir, '0001_srv.sql'), 'CREATE TABLE srv_thu (id int);');
  const s = await S.createServer({ profile: 'dev', migrations: [{ name: 'srv-app', dir }] });
  handles.push(s);
  const live = await s.app.inject({ method: 'GET', url: '/api/v1/system/health' });
  assert.equal(live.statusCode, 200);
  assert.equal(live.json().ok, true);
  assert.equal(live.json().state, 'CREATED');
  const notYet = await s.app.inject({ method: 'GET', url: '/api/v1/system/health/ready' });
  assert.equal(notYet.statusCode, 503, 'chưa start ⇒ chưa nhận traffic');
  const r = await s.readiness();
  assert.equal(r.ok, false);
  assert.match(r.checks.schema, /^fail: UAR_SCHEMA_PENDING 1 migration/);
  assert.match(r.checks.role, /^(pass|warn: UAR_ROLE_PRIVILEGED)/);
  const pg = createRequire(new URL('../../platform/package.json', import.meta.url))('pg'); // pg là phụ thuộc của lõi, không của server
  const c = new pg.Client({ connectionString: url }); await c.connect();
  try { assert.equal((await c.query("SELECT to_regclass('public.srv_thu') AS t")).rows[0].t, null, 'start / readiness không áp migration'); } finally { await c.end(); }
});

test('migrate(): thao tác riêng áp nguồn của app một lần (lần hai không áp lại); readiness hết UAR_SCHEMA_PENDING', { skip }, async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'srv-mig2-'));
  writeFileSync(path.join(dir, '0001_srv2.sql'), 'CREATE TABLE srv_thu2 (id int);');
  const first = await S.migrate({ migrations: [{ name: 'srv-app2', dir }] });
  assert.ok(first.some((f) => /0001_srv2\.sql/.test(f)), JSON.stringify(first));
  assert.deepEqual(await S.migrate({ migrations: [{ name: 'srv-app2', dir }] }), [], 'lần hai không áp lại');
});

test('start → READY / DEGRADED → close → STOPPED; readiness công khai chỉ trả mã; close lần hai vô hại', { skip }, async () => {
  const s = await S.createServer({ profile: 'dev', extend: (app) => { app.get('/app/ping', { config: { public: true } }, async () => ({ pong: true })); } });
  handles.push(s);
  await s.start({ port: 0, host: '127.0.0.1' });
  assert.ok(['READY', 'DEGRADED'].includes(s.status().state), s.status().state);
  assert.ok(s.status().startedAt);
  const ready = await s.app.inject({ method: 'GET', url: '/api/v1/system/health/ready' });
  assert.equal(ready.statusCode, 200, ready.body);
  for (const v of Object.values(ready.json().checks)) assert.ok(['pass', 'warn', 'fail'].includes(v), `chỉ mã, không chi tiết: ${v}`);
  assert.equal((await s.app.inject({ method: 'GET', url: '/app/ping' })).json().pong, true, 'route qua extend');
  const about = await s.app.inject({ method: 'GET', url: '/api/v1/meta/about' });
  assert.notEqual(about.statusCode, 404, 'core.meta.about do server tự gắn');
  await s.close();
  assert.equal(s.status().state, 'STOPPED');
  await s.close();
  assert.equal(s.status().state, 'STOPPED');
});

// [2026-12-05 06:30 PM Johnny Chu - Chu Hoàng Anh] USERS-CORE-DRIFT — R-USER-30: createServer có logger ⇒ dòng log yêu cầu che `token` trong query (đường dẫn thật qua Runner, không chỉ hàm thuần của lõi).
test('logger của Runner che token trong URL yêu cầu (R-USER-30)', { skip }, async () => {
  const { Writable } = await import('node:stream');
  const lines = [];
  const stream = new Writable({ write(chunk, _e, cb) { lines.push(String(chunk)); cb(); } });
  const s = await S.createServer({ profile: 'dev', logger: { level: 'info', stream }, extend: (app) => { app.get('/app/invite', { config: { public: true } }, async () => ({ ok: true })); } });
  handles.push(s);
  const tok = 'ZyXwVuTsRqPoNmLkJiHgFeDcBa9876543210_-zyxwv';
  assert.equal((await s.app.inject({ method: 'GET', url: `/app/invite?token=${tok}&page=3` })).statusCode, 200);
  await s.close();
  const all = lines.join('');
  assert.ok(all.includes('/app/invite'), 'có log yêu cầu');
  assert.ok(!all.includes(tok), 'giá trị token không vào log');
  assert.ok(all.includes('token=[REDACTED]') && all.includes('page=3'));
});
