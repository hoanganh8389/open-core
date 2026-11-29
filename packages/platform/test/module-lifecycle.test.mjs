// [2026-11-29 03:28 PM Johnny Chu - Chu Hoàng Anh] S005-ML-2 (PHASE-005 · 50 §2, §4, §6) — chạy vòng đời module trên Postgres thật:
//   cài theo thứ tự phụ thuộc (migration riêng mod_<khoá>, module_registry, onInstall một lần); cài lại cùng bản không gọi lại; nâng bản ⇒ onUpgrade { from, to } + history;
//   thiếu băm ⇒ không ghi băm giả; bật / tắt theo đơn vị có chặn phụ thuộc (nêu tên) + onEnable / onDisable; health có giới hạn thời gian; action màn Phân hệ.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { sql } from 'kysely';
import { csdlMoi, themDonVi, nguoi, skip } from './_csdl.mjs';

const url = await csdlMoi('oc_t_module_life');
const L = await import('../dist/core/module-lifecycle.js');
const { runAction } = await import('../dist/core/actions.js');
const { db } = await import('../dist/db/client.js');

const goi = [];
const dir = (files) => { const d = mkdtempSync(path.join(tmpdir(), 'mod-')); for (const [n, s] of Object.entries(files)) writeFileSync(path.join(d, n), s); return d; };
const hook = (key) => ({
  onInstall: async () => { goi.push(`${key}:install`); },
  onUpgrade: async (_c, v) => { goi.push(`${key}:upgrade:${v.from}>${v.to}`); },
  onEnable: async (_c, t) => { goi.push(`${key}:enable:${t}`); },
  onDisable: async (_c, t) => { goi.push(`${key}:disable:${t}`); },
});
// [2026-11-29 04:22 PM Johnny Chu - Chu Hoàng Anh] S005-ML-2 (G-3) — migration module chạy trong schema mod_<khoá> (module-db.ts): bảng phải có tenant_id + RLS + FORCE + chính sách
const RLS = (t) => `CREATE TABLE ${t} (tenant_id bigint NOT NULL, id int); ALTER TABLE ${t} ENABLE ROW LEVEL SECURITY; ALTER TABLE ${t} FORCE ROW LEVEL SECURITY; CREATE POLICY ${t}_dv ON ${t} USING (bizcity_tenant_visible(tenant_id));`;
const uom = (version = '1.0.0') => ({ manifest: { key: 'catalog-uom', version, label: 'ĐVT' }, migrations: dir({ '0001_uom.sql': RLS('uom_thu') }), lifecycle: { ...hook('uom'), health: () => ({ ok: true }) } });
const item = { manifest: { key: 'catalog-item', version: '1.0.0' }, requires: { modules: { 'catalog-uom': '^1' } }, lifecycle: { ...hook('item'), health: () => { throw new Error('hỏng'); } } };
const mo = { manifest: { key: 'mo-coi', version: '1.0.0' }, requires: { modules: { 'khong-co': '^1' } } };
let t;
before(async () => { if (url) t = await themDonVi(url, 'mod-1'); });
after(async () => { L.resetModules(); await db.destroy(); });

test('cài theo thứ tự phụ thuộc: migration mod_<khoá>, module_registry, onInstall một lần; module thiếu phụ thuộc không cài', { skip }, async () => {
  const r = await L.installModules([item, uom(), mo], { by: 'test', hashOf: L.hashOfIdentity, connectionString: url });
  assert.deepEqual(r.order, ['catalog-uom', 'catalog-item']);
  assert.deepEqual(r.installed, ['catalog-uom', 'catalog-item']);
  assert.ok(r.errors.some((e) => /mo-coi cần module "khong-co"/.test(e)));
  assert.deepEqual(goi.splice(0), ['uom:install', 'item:install']);
  assert.equal((await sql`SELECT to_regclass('mod_catalog_uom.uom_thu')::text AS t`.execute(db)).rows[0].t, 'mod_catalog_uom.uom_thu', 'bảng ở schema riêng của module');
  assert.equal((await sql`SELECT to_regclass('public.uom_thu') AS t`.execute(db)).rows[0].t, null, 'không vào public');
  assert.deepEqual((await sql`SELECT name, module, source FROM schema_migrations WHERE module = 'catalog-uom'`.execute(db)).rows, [{ name: 'catalog-uom/0001_uom.sql', module: 'catalog-uom', source: 'mod_catalog-uom' }]);
  const again = await L.installModules([item, uom()], { by: 'test', hashOf: L.hashOfIdentity, connectionString: url });
  assert.deepEqual(again.unchanged, ['catalog-uom', 'catalog-item']); assert.deepEqual(goi.splice(0), [], 'cài lại cùng bản không gọi onInstall');
});

test('nâng bản ⇒ onUpgrade { from, to }, history chỉ thêm; thiếu băm thư mục ⇒ không ghi băm giả', { skip }, async () => {
  const r = await L.installModules([uom('1.1.0'), item], { by: 'test', hashOf: L.hashOfIdentity, connectionString: url });
  assert.deepEqual(r.upgraded, [{ key: 'catalog-uom', from: '1.0.0', to: '1.1.0' }]);
  assert.deepEqual(goi.splice(0), ['uom:upgrade:1.0.0>1.1.0']);
  const h = (await sql`SELECT version, history FROM module_registry WHERE key = 'catalog-uom'`.execute(db)).rows[0];
  assert.equal(h.version, '1.1.0'); assert.deepEqual(h.history.map((x) => x.action), ['install', 'upgrade']);
  const khong = await L.installModules([{ manifest: { key: 'khong-bam', version: '1.0.0' } }], { by: 'test', connectionString: url });
  assert.match(khong.errors[0], /khong-bam: thiếu băm/);
  assert.equal((await sql`SELECT count(*)::int AS n FROM module_registry WHERE key = 'khong-bam'`.execute(db)).rows[0].n, 0);
});

test('bảng module thiếu RLS ⇒ quay lui, không cài, không gọi onInstall; cùng tên tệp ở module khác vẫn chạy (sổ theo <khoá>/<tệp>)', { skip }, async () => {
  const hoRls = { manifest: { key: 'catalog-ho', version: '1.0.0' }, migrations: dir({ '0001_uom.sql': 'CREATE TABLE ho (tenant_id bigint, id int);' }), lifecycle: hook('ho') };
  const r = await L.installModules([hoRls], { by: 'test', hashOf: L.hashOfIdentity, connectionString: url });
  assert.match(r.errors[0], /catalog-ho: .*chưa ENABLE ROW LEVEL SECURITY/);
  assert.deepEqual(r.installed, []); assert.deepEqual(goi.splice(0), []);
  assert.equal((await sql`SELECT to_regclass('mod_catalog_ho.ho') AS t`.execute(db)).rows[0].t, null, 'quay lui cả tệp');
  assert.equal((await sql`SELECT count(*)::int AS n FROM module_registry WHERE key = 'catalog-ho'`.execute(db)).rows[0].n, 0);
  const cungTen = { manifest: { key: 'catalog-cung', version: '1.0.0' }, migrations: dir({ '0001_uom.sql': RLS('cung') }), lifecycle: hook('cung') };
  assert.deepEqual((await L.installModules([cungTen], { by: 'test', hashOf: L.hashOfIdentity, connectionString: url })).installed, ['catalog-cung']);
  goi.splice(0);
});

test('bật / tắt theo đơn vị: tắt module đang được cần ⇒ chặn nêu tên; bật khi phụ thuộc đang tắt ⇒ chặn; hook nhận đơn vị', { skip }, async () => {
  const mods = [uom('1.1.0'), item];
  const tx = (fn) => db.transaction().execute(fn);
  await assert.rejects(tx((x) => L.setModuleEnabled(x, { tenantId: t, key: 'catalog-uom', enabled: false, by: 'user:1' }, mods)), /catalog-item đang bật và cần nó/);
  await tx((x) => L.setModuleEnabled(x, { tenantId: t, key: 'catalog-item', enabled: false, by: 'user:1', reason: 'thử' }, mods));
  await tx((x) => L.setModuleEnabled(x, { tenantId: t, key: 'catalog-uom', enabled: false, by: 'user:1' }, mods));
  await assert.rejects(tx((x) => L.setModuleEnabled(x, { tenantId: t, key: 'catalog-item', enabled: true, by: 'user:1' }, mods)), /cần bật trước catalog-uom/);
  await tx((x) => L.setModuleEnabled(x, { tenantId: t, key: 'catalog-uom', enabled: true, by: 'user:1' }, mods));
  await tx((x) => L.setModuleEnabled(x, { tenantId: t, key: 'catalog-item', enabled: true, by: 'user:1' }, mods));
  assert.deepEqual(goi.splice(0), [`item:disable:${t}`, `uom:disable:${t}`, `uom:enable:${t}`, `item:enable:${t}`]);
  const rows = (await sql`SELECT module_key, enabled FROM tenant_modules WHERE tenant_id = ${t} ORDER BY module_key`.execute(db)).rows;
  assert.deepEqual(rows, [{ module_key: 'catalog-item', enabled: true }, { module_key: 'catalog-uom', enabled: true }]);
});

test('health: lỗi / quá giờ ⇒ ok false kèm lý do; không khai ⇒ không có dòng', async () => {
  const cham = { manifest: { key: 'cham', version: '1.0.0' }, lifecycle: { health: () => new Promise((r) => setTimeout(() => r({ ok: true }), 500)) } };
  const h = await L.moduleHealth([uom(), item, cham, mo], 50);
  assert.deepEqual(h['catalog-uom'], { ok: true });
  assert.deepEqual(h['catalog-item'], { ok: false, detail: 'hỏng' });
  assert.match(h.cham.detail, /quá 50 ms/);
  assert.equal(h['mo-coi'], undefined);
});

test('màn Phân hệ: core.module.list (bản cài, bật, phụ thuộc, ai cần, health) + core.module.disable chặn đúng; quyền settings:write', { skip }, async () => {
  L.resetModules(); L.registerModules([uom('1.1.0'), item]);
  const xem = nguoi(t, 1, 'conformance:read');
  const r = await runAction(L.moduleListAction, {}, { auth: xem, requestId: 'r1' });
  const u = r.data.modules.find((m) => m.key === 'catalog-uom');
  assert.deepEqual({ installed: u.installed, enabled: u.enabled, requiredBy: u.requiredBy, health: u.health }, { installed: '1.1.0', enabled: true, requiredBy: ['catalog-item'], health: { ok: true } });
  await assert.rejects(runAction(L.moduleDisableAction, { key: 'catalog-uom', reason: 'thử tắt' }, { auth: xem, requestId: 'r2' }), (e) => e.code === 'FORBIDDEN');
  const qt = nguoi(t, 1, 'settings:write');
  await assert.rejects(runAction(L.moduleDisableAction, { key: 'catalog-uom', reason: 'thử tắt' }, { auth: qt, requestId: 'r3' }), /catalog-item đang bật và cần nó/);
});
