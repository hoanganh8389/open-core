// [2026-11-29 03:39 PM Johnny Chu - Chu Hoàng Anh] S005-CC-2 — mặt hàng + ĐVT quy đổi chạy thật: MD-1 (ULID, không xoá, ngừng là cuối, biến thể một tầng),
// MD-2 (đổi mã đóng khoảng cũ, mã không cấp lại cho mặt hàng khác), MD-3 (ĐVT gốc tỷ lệ 1, quy đổi ≠ 1, đổi tỷ lệ là phiên bản, không đổi ĐVT gốc khi đã có quy đổi),
// MD-5 (phân loại đang được dùng không lưu trữ); khuôn feed kế toán của catalog.uom.of; cổng trục item; RLS.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { csdlMoi, themDonVi, nguoi, ma, skip } from '../../platform/test/_csdl.mjs';

const url = await csdlMoi('oc_t_catalog_item');
const C = await import('../dist/index.js');
const PARTS = ['category', 'item', 'uom'];
if (url) {
  const { runMigrations } = await import('../../platform/dist/db/migrate.js');
  const { PLATFORM_MIGRATIONS_DIR } = await import('../../platform/dist/db/paths.js');
  await runMigrations(() => {}, { connectionString: url, sources: [{ name: 'core', dir: PLATFORM_MIGRATIONS_DIR }, ...C.catalogMigrationSources(PARTS)] });
  const g = new pg.Client({ connectionString: url }); await g.connect();
  try { await g.query('GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO oc_app; GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO oc_app'); } finally { await g.end(); }
}
const { runAction } = await import('../../platform/dist/core/actions.js');
const { db } = await import('../../platform/dist/db/client.js');

let t1, t2, c;
before(async () => { if (!url) return; t1 = await themDonVi(url, 'mh-1'); t2 = await themDonVi(url, 'mh-2'); c = new pg.Client({ connectionString: url }); await c.connect(); C.catalogModule({ instance: 'kiot-thu', parts: PARTS }); });
after(async () => { await c?.end(); await db.destroy(); });
let k = 0;
const goi = (def, input, auth) => runAction(def, input, { auth, requestId: `r-mh-${++k}`, idempotencyKey: `mh-khoa-${String(k).padStart(4, '0')}` });
const chu = (t = t1) => nguoi(t, 1, 'catalog:read', 'catalog:write');
const xem = (t = t1) => nguoi(t, 2, 'catalog:read');
const loi = async (p) => { try { await p; return null; } catch (e) { return e; } };
const data = async (def, input, auth = chu()) => (await goi(def, input, auth)).data;

test('nguồn migration theo phụ thuộc: category → item → uom', () => {
  assert.deepEqual(C.catalogMigrationSources(['uom', 'item', 'category']).map((s) => s.name), ['catalog-core', 'catalog-category', 'catalog-item', 'catalog-uom']);
});

test('mặt hàng: ULID, phân loại / thương hiệu đúng loại, biến thể một tầng, trạng thái một chiều; MD-5 chặn lưu trữ phân loại đang dùng', { skip }, async () => {
  const nhom = await data(C.createCategory, { kind: 'group', code: 'BANH', name: 'Bánh' });
  const hieu = await data(C.createCategory, { kind: 'brand', code: 'KINH-DO', name: 'Kinh Đô' });
  assert.equal(await ma(goi(C.createItem, { code: 'X', name: 'x', uom: 'cái', category_id: hieu.id }, chu())), 'VALIDATION_ERROR', 'thương hiệu không làm phân loại');
  assert.equal(await ma(goi(C.createItem, { code: 'X', name: 'x', uom: 'cái', brand_id: nhom.id }, chu())), 'VALIDATION_ERROR', 'nhóm không làm thương hiệu');
  const a = await data(C.createItem, { code: 'bkd-01', name: 'Bánh quy bơ', uom: 'gói', category_id: nhom.id, brand_id: hieu.id, status: 'active' });
  assert.match(a.id, /^[0-7][0-9A-HJKMNP-TV-Z]{25}$/); assert.equal(a.code, 'bkd-01', 'mã giữ nguyên chữ (ADR-0008 Q-ID-1)');
  const v1 = await data(C.createItem, { code: 'BKD-01-L', name: 'Bánh quy bơ (lớn)', uom: 'gói', parent_item_id: a.id });
  assert.equal(await ma(goi(C.createItem, { code: 'BKD-01-LL', name: 'x', uom: 'gói', parent_item_id: v1.id }, chu())), 'VALIDATION_ERROR', 'biến thể một tầng');
  let e = await loi(goi(C.archiveCategory, { id: hieu.id }, chu()));
  assert.equal(e?.code, 'CONFLICT'); assert.equal(e?.details?.reason, 'IN_USE'); assert.match(e.message, /bkd-01/);
  e = await loi(goi(C.setItemStatus, { id: a.id, status: 'retired' }, chu()));
  assert.equal(e?.details?.reason, 'IN_USE', 'còn biến thể đang dùng');
  await goi(C.setItemStatus, { id: v1.id, status: 'retired' }, chu());
  await goi(C.setItemStatus, { id: a.id, status: 'retired' }, chu());
  e = await loi(goi(C.setItemStatus, { id: a.id, status: 'active' }, chu()));
  assert.equal(e?.details?.reason, 'BAD_TRANSITION', 'ngừng là cuối');
  assert.equal(await ma(goi(C.updateItem, { id: a.id, name: 'x' }, chu())), 'CONFLICT', 'đã ngừng không sửa');
  assert.equal(await ma(goi(C.archiveCategory, { id: hieu.id }, chu())), 'OK', 'mặt hàng đã ngừng không giữ phân loại');
  assert.equal(await ma(goi(C.createItem, { code: 'Y', name: 'y', uom: 'cái' }, xem())), 'FORBIDDEN');
  const acts = (await data(C.Item.actions.activities, { id: a.id }, xem())).activities.map((x) => x.kind);
  assert.deepEqual(acts, ['create', 'update']);
});

test('MD-2: đổi mã đóng khoảng cũ, giữ lịch sử; mã đã cấp không cấp lại cho mặt hàng khác', { skip }, async () => {
  const a = await data(C.createItem, { code: 'TRA-01', name: 'Trà xanh', uom: 'chai' });
  const r = await data(C.recodeItem, { id: a.id, code: 'TRA-XANH' });
  assert.equal(r.code, 'TRA-XANH'); assert.equal(r.version, 2);
  const codes = (await data(C.itemCodes, { id: a.id }, xem())).codes;
  assert.deepEqual(codes.map((x) => [x.code, x.validTo === null]), [['TRA-01', false], ['TRA-XANH', true]]);
  const e = await loi(goi(C.createItem, { code: 'TRA-01', name: 'Trà khác', uom: 'chai' }, chu()));
  assert.equal(e?.details?.reason, 'CODE_TAKEN', 'mã cũ không cấp cho mặt hàng khác');
  assert.equal((await data(C.recodeItem, { id: a.id, code: 'TRA-01' })).code, 'TRA-01', 'chính mặt hàng đó lấy lại mã cũ được');
});

// [2026-11-29 04:19 PM Johnny Chu - Chu Hoàng Anh] ADR-0008 — khuôn spine 1.2, mã phụ theo kind, truy nguồn gốc (D4, D5)
test('ADR-0008: khuôn mã / ĐVT theo spine, mã phụ theo kind (barcode không cấp lại), tra (kind, mã, ngày) ⇒ đúng một mặt hàng + chủ', { skip }, async () => {
  assert.equal(await ma(goi(C.createItem, { code: 'SP 01', name: 'x', uom: 'cái' }, chu())), 'ZOD', 'mã có khoảng trắng');
  assert.equal(await ma(goi(C.createItem, { code: 'SP-02', name: 'x', uom: 'cái hộp' }, chu())), 'ZOD', 'ĐVT có khoảng trắng');
  const a = await data(C.createItem, { code: 'Sua/900g', name: 'Sữa bột 900g', uom: 'Lon', status: 'active' });
  assert.equal(a.code, 'Sua/900g', 'có "/" và giữ chữ thường');
  await goi(C.addItemCode, { id: a.id, kind: 'barcode', code: '8934567000017' }, chu());
  await goi(C.addItemCode, { id: a.id, kind: 'external:kiot', code: 'pos-8812' }, chu());
  const b = await data(C.createItem, { code: 'SUA-B', name: 'Sữa khác', uom: 'Lon' });
  assert.equal((await loi(goi(C.addItemCode, { id: b.id, kind: 'barcode', code: '8934567000017' }, chu())))?.details?.reason, 'CODE_TAKEN', 'barcode đang thuộc mặt hàng khác');
  await goi(C.closeItemCode, { id: a.id, kind: 'barcode', code: '8934567000017' }, chu());
  assert.equal((await loi(goi(C.addItemCode, { id: b.id, kind: 'barcode', code: '8934567000017' }, chu())))?.details?.reason, 'CODE_TAKEN', 'đã thôi dùng vẫn không cấp lại (D4)');
  assert.equal(await ma(goi(C.addItemCode, { id: a.id, kind: 'sku', code: 'X' }, chu())), 'ZOD', 'sku đổi bằng recode');
  // tra nguồn gốc
  let r = (await goi(C.resolveItem, { kind: 'external:kiot', code: 'pos-8812' }, xem())).data;
  assert.equal(r.status, 'current'); assert.equal(r.item.id, a.id); assert.deepEqual(r.ref, { id: a.id, code: 'Sua/900g' });
  assert.equal(r.owner.instance, 'kiot-thu'); assert.equal(r.owner.state, 'local');
  r = (await goi(C.resolveItem, { kind: 'barcode', code: '8934567000017' }, xem())).data;
  assert.equal(r.status, 'superseded', 'mã đã thôi dùng vẫn tra ra đúng mặt hàng'); assert.equal(r.item.id, a.id);
  r = (await goi(C.resolveItem, { code: 'Sua/900g', as_of: '2020-01-01' }, xem())).data;
  assert.equal(r.status, 'not_yet'); assert.equal(r.item.id, a.id);
  assert.equal((await goi(C.resolveItem, { code: 'sua/900g' }, xem())).data.status, 'not_found', 'khớp chính xác chữ hoa / thường');
  const codes = (await data(C.itemCodes, { id: a.id }, xem())).codes;
  assert.deepEqual(codes.map((x) => x.kind), ['sku', 'barcode', 'external:kiot']);
  assert.match(codes[0].validFrom, /^\d{4}-\d{2}-\d{2}$/, 'hiệu lực theo ngày');
});

test('MD-3: ĐVT quy đổi — khác ĐVT gốc, tỷ lệ ≠ 1, đổi tỷ lệ là phiên bản, một mặc định, ngừng không xoá; khuôn feed kế toán; khoá ĐVT gốc', { skip }, async () => {
  const a = await data(C.createItem, { code: 'NUOC-01', name: 'Nước suối', uom: 'chai', status: 'active' });
  assert.equal(await ma(goi(C.setUnit, { item_id: a.id, unit: 'Chai', ratio: 24 }, chu())), 'VALIDATION_ERROR', 'trùng ĐVT gốc (không phân biệt hoa thường)');
  assert.equal(await ma(goi(C.setUnit, { item_id: a.id, unit: 'lốc', ratio: 1 }, chu())), 'ZOD', 'tỷ lệ 1 là ĐVT gốc (kiểm đầu vào)');
  await goi(C.setUnit, { item_id: a.id, unit: 'thùng', ratio: 24, isDefault: true }, chu());
  await goi(C.setUnit, { item_id: a.id, unit: 'lốc', ratio: 6 }, chu());
  const t = await data(C.setUnit, { item_id: a.id, unit: 'thùng', ratio: 20 });
  assert.equal(t.version, 2, 'đổi tỷ lệ ⇒ phiên bản mới');
  await goi(C.setUnit, { item_id: a.id, unit: 'lốc', ratio: 6, isDefault: true }, chu());
  let u = (await data(C.unitsOf, { item_id: a.id }, xem())).units;
  assert.deepEqual(u.map((x) => [x.unit, x.ratio, x.isDefault, x.base]), [['chai', 1, false, true], ['lốc', 6, true, false], ['thùng', 20, false, false]]);
  await goi(C.retireUnit, { item_id: a.id, unit: 'lốc' }, chu());
  u = (await data(C.unitsOf, { item_id: a.id }, xem())).units;
  assert.deepEqual(u.map((x) => [x.unit, x.isDefault]), [['chai', true], ['thùng', false]], 'ngừng ⇒ ĐVT gốc thành mặc định');
  assert.equal((await data(C.unitsOf, { item_id: a.id, all: true }, xem())).units.length, 3, 'không xoá');
  const e = await loi(goi(C.updateItem, { id: a.id, uom: 'lon' }, chu()));
  assert.equal(e?.details?.reason, 'HAS_UNITS', 'không đổi ĐVT gốc khi đã có quy đổi');
  const ev = (await c.query("SELECT data->>'op' op FROM event_outbox WHERE tenant_id = $1 AND type = 'catalog.uom.changed' ORDER BY seq", [t1])).rows.map((r) => r.op);
  assert.deepEqual(ev, ['add', 'add', 'ratio', 'default', 'retire']);
});

test('cổng trục item: bản chiếu từ kế toán chặn ghi mặt hàng và ĐVT; RLS', { skip }, async () => {
  const a = await data(C.createItem, { code: 'G-01', name: 'Gạo', uom: 'kg' }, chu(t2));
  // giao thức chuyển chủ một chiều: local → transferring → replica (trigger 0007)
  await c.query("UPDATE data_authority SET state = 'transferring' WHERE tenant_id = $1 AND axis = 'item'", [t2]);
  await c.query("UPDATE data_authority SET state = 'replica', owner_instance = 'open-ketoan', epoch = epoch + 1 WHERE tenant_id = $1 AND axis = 'item'", [t2]);
  for (const p of [goi(C.updateItem, { id: a.id, name: 'Gạo thơm' }, chu(t2)), goi(C.setUnit, { item_id: a.id, unit: 'bao', ratio: 25 }, chu(t2))]) {
    const e = await loi(p); assert.equal(e?.details?.reason, 'AXIS_READ_ONLY');
  }
  const app = new pg.Client({ connectionString: url }); await app.connect();
  try {
    await app.query('SET ROLE oc_app'); await app.query("SELECT set_config('bizcity.tenant_id', $1, false)", [t2]);
    assert.equal((await app.query('SELECT count(*)::int n FROM cc_items')).rows[0].n, 1, 'chỉ thấy mặt hàng của mình');
  } finally { await app.end(); }
});
