// [2026-11-29 03:25 PM Johnny Chu - Chu Hoàng Anh] S005-CC-1 — Common Catalog chạy thật: chọn module con (phụ thuộc, chưa có mã), nguồn migration riêng,
// module con Phân loại — mã theo loại, cha cùng loại, cây không vòng, lưu trữ khi còn con, khôi phục cần cha; cổng: tắt theo đơn vị, bản chiếu / chủ khác,
// chưa chọn module con; chủ local tự ghi lần đầu; sự kiện + hoạt động + phiên bản; quyền; RLS.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { csdlMoi, themDonVi, nguoi, ma, skip } from '../../platform/test/_csdl.mjs';

const url = await csdlMoi('oc_t_catalog');
const C = await import('../dist/index.js');
if (url) {
  const { runMigrations } = await import('../../platform/dist/db/migrate.js');
  const { PLATFORM_MIGRATIONS_DIR } = await import('../../platform/dist/db/paths.js');
  await runMigrations(() => {}, { connectionString: url, sources: [{ name: 'core', dir: PLATFORM_MIGRATIONS_DIR }, ...C.catalogMigrationSources(['category'])] });
  const g = new pg.Client({ connectionString: url }); await g.connect();
  try { await g.query('GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO oc_app; GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO oc_app'); } finally { await g.end(); }
}
const { runAction } = await import('../../platform/dist/core/actions.js');
const { forgetTenantModules } = await import('../../platform/dist/core/module-registry.js');
const { db } = await import('../../platform/dist/db/client.js');

let t1, t2, t3, c;
before(async () => { if (!url) return; t1 = await themDonVi(url, 'cat-1'); t2 = await themDonVi(url, 'cat-2'); t3 = await themDonVi(url, 'cat-3'); c = new pg.Client({ connectionString: url }); await c.connect(); });
after(async () => { await c?.end(); await db.destroy(); });
let k = 0;
const goi = (def, input, auth) => runAction(def, input, { auth, requestId: `r-cat-${++k}`, idempotencyKey: `cat-khoa-${String(k).padStart(4, '0')}` });
const chu = (t = t1) => nguoi(t, 1, 'catalog:read', 'catalog:write');
const xem = (t = t1) => nguoi(t, 2, 'catalog:read');
const loi = async (p) => { try { await p; return null; } catch (e) { return e; } };

test('chọn module con: phụ thuộc, chưa có mã, tên lạ; ModuleDef + nguồn migration', async () => {
  assert.throws(() => C.resolveCatalogParts(['uom']), /"uom" cần module con "item"/);
  assert.throws(() => C.resolveCatalogParts(['uom', 'item']), /"item" cần module con "category"/);
  assert.throws(() => C.resolveCatalogParts(['location', 'warehouse', 'organization']), /"location" chưa có mã/);
  assert.deepEqual(C.resolveCatalogParts(['uom', 'item', 'category']).map((x) => x.part), ['category', 'item', 'uom'], 'phụ thuộc trước');
  assert.throws(() => C.resolveCatalogParts(['kho']), /không phải module con/);
  assert.throws(() => C.resolveCatalogParts([]), /ít nhất một/);
  assert.deepEqual(C.builtCatalogParts(), ['category', 'item', 'organization', 'partner', 'uom', 'warehouse']);
  const m = C.catalogModule({ instance: 'cake-thu', parts: ['category'] });
  assert.equal(m.module.manifest.key, 'catalog');
  assert.ok(m.module.manifest.actions.includes('catalog.category.create'));
  assert.ok(m.module.manifest.actions.includes('catalog.category.list'));
  assert.deepEqual(m.sources.map((s) => s.name), ['catalog-core', 'catalog-category']);
  assert.deepEqual(m.module.entities.map((e) => e.key), ['catalog.category']);
  assert.throws(() => C.catalogModule({ instance: ' ', parts: ['category'] }), /cần mã bản cài/);
  // [2026-11-30 08:36 PM Johnny Chu - Chu Hoàng Anh] S002-0 — bỏ trống instance ⇒ dùng mã bản cài của lõi (configureInstance / BIZCITY_INSTANCE)
  const I = await import('../../platform/dist/core/instance.js');
  I.configureInstance('cake-thu');
  try { assert.equal(C.catalogModule({ parts: ['category'] }).module.manifest.key, 'catalog'); } finally { I.resetInstanceForTest(); }
});

test('Phân loại: mã theo loại, cha cùng loại, cây không vòng, lưu trữ / khôi phục; sự kiện, hoạt động, phiên bản, chủ local', { skip }, async () => {
  C.catalogModule({ instance: 'cake-thu', parts: ['category'] });
  assert.equal(await ma(goi(C.createCategory, { kind: 'group', code: 'DO-UONG', name: 'Đồ uống' }, xem())), 'FORBIDDEN');
  const a = (await goi(C.createCategory, { kind: 'group', code: 'do-uong', name: 'Đồ uống' }, chu())).data;
  assert.equal(a.code, 'do-uong', 'mã giữ nguyên chữ người dùng nhập (ADR-0008 Q-ID-1)');
  const b = (await goi(C.createCategory, { kind: 'group', code: 'TRA', name: 'Trà', parent_id: a.id }, chu())).data;
  assert.equal(b.parent_id, a.id);
  assert.equal(await ma(goi(C.createCategory, { kind: 'group', code: 'TRA', name: 'Trà 2' }, chu())), 'CONFLICT', 'trùng mã cùng loại');
  assert.equal(await ma(goi(C.createCategory, { kind: 'brand', code: 'TRA', name: 'Trà (thương hiệu)' }, chu())), 'OK', 'cùng mã khác loại được');
  const tw = (await goi(C.createCategory, { kind: 'group', code: 'tra', name: 'trà thường' }, chu())).data;
  assert.deepEqual(tw.case_twins, ['TRA'], 'khác hoa thường ⇒ báo, không chặn');
  await goi(C.archiveCategory, { id: tw.id }, chu());
  assert.equal(await ma(goi(C.createCategory, { kind: 'label', code: 'NHAN', name: 'x', parent_id: a.id }, chu())), 'VALIDATION_ERROR', 'cha khác loại');
  assert.equal(await ma(goi(C.updateCategory, { id: a.id, parent_id: b.id }, chu())), 'VALIDATION_ERROR', 'vòng');
  assert.equal(await ma(goi(C.updateCategory, { id: a.id, parent_id: a.id }, chu())), 'VALIDATION_ERROR', 'tự làm cha');
  const a2 = (await goi(C.updateCategory, { id: a.id, name: 'Đồ uống & giải khát' }, chu())).data;
  assert.equal(a2.version, 2);
  assert.equal((await goi(C.updateCategory, { id: a.id, name: 'Đồ uống & giải khát' }, chu())).data.version, 2, 'không đổi ⇒ không tăng phiên bản');
  const e = await loi(goi(C.archiveCategory, { id: a.id }, chu()));
  assert.equal(e?.code, 'CONFLICT'); assert.equal(e?.details?.reason, 'HAS_CHILDREN');
  await goi(C.archiveCategory, { id: b.id }, chu());
  await goi(C.archiveCategory, { id: a.id }, chu());
  assert.equal(await ma(goi(C.archiveCategory, { id: b.id, restore: true }, chu())), 'VALIDATION_ERROR', 'khôi phục khi cha đã lưu trữ');
  await goi(C.archiveCategory, { id: a.id, restore: true }, chu());
  assert.equal((await goi(C.archiveCategory, { id: b.id, restore: true }, chu())).data.archived, false);
  const list = (await goi(C.Category.actions.list, { 'f.kind.eq': 'group' }, xem())).data;
  assert.deepEqual(list.data.map((r) => r.code).sort(), ['TRA', 'do-uong']);
  const acts = (await goi(C.Category.actions.activities, { id: a.id }, xem())).data.activities.map((x) => x.kind);
  assert.deepEqual(acts, ['create', 'update', 'archive', 'restore']);
  const ev = (await c.query("SELECT count(*)::int n FROM event_outbox WHERE tenant_id = $1 AND type = 'catalog.category.changed'", [t1])).rows[0].n;
  assert.equal(ev, 10, '8 ghi của hai phân loại + tạo / lưu trữ bản "tra"');
  const au = (await c.query("SELECT owner_instance, state FROM data_authority WHERE tenant_id = $1 AND axis = 'category'", [t1])).rows;
  assert.deepEqual(au, [{ owner_instance: 'cake-thu', state: 'local' }]);
});

test('cổng: module con tắt ở đơn vị, bản chiếu / chủ khác, chưa chọn module con', { skip }, async () => {
  C.catalogModule({ instance: 'cake-thu', parts: ['category'] });
  await c.query("INSERT INTO tenant_modules (tenant_id, module_key, enabled, changed_by) VALUES ($1, 'catalog-category', false, 'user:1')", [t2]);
  forgetTenantModules();
  assert.equal(await ma(goi(C.createCategory, { kind: 'group', code: 'A', name: 'A' }, chu(t2))), 'MODULE_DISABLED');
  await c.query("INSERT INTO data_authority (tenant_id, axis, owner_instance, state) VALUES ($1, 'category', 'open-ketoan', 'replica')", [t3]);
  const e = await loi(goi(C.createCategory, { kind: 'group', code: 'A', name: 'A' }, chu(t3)));
  assert.equal(e?.code, 'CONFLICT'); assert.equal(e?.details?.reason, 'AXIS_READ_ONLY');
  C.resetCatalog();
  assert.equal(await ma(goi(C.createCategory, { kind: 'group', code: 'B', name: 'B' }, chu())), 'MODULE_DISABLED', 'instance chưa chọn module con');
  C.catalogModule({ instance: 'cake-thu', parts: ['category'] });
});

test('đơn vị khác không thấy phân loại (RLS)', { skip }, async () => {
  const app = new pg.Client({ connectionString: url }); await app.connect();
  try {
    await app.query('SET ROLE oc_app'); await app.query("SELECT set_config('bizcity.tenant_id', $1, false)", [t2]);
    assert.equal((await app.query('SELECT count(*)::int n FROM cc_categories')).rows[0].n, 0);
    await app.query("SELECT set_config('bizcity.tenant_id', $1, false)", [t1]);
    assert.ok((await app.query('SELECT count(*)::int n FROM cc_categories')).rows[0].n >= 2);
  } finally { await app.end(); }
});
