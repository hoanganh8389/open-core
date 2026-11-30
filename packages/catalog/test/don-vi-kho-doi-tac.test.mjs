// [2026-11-29 03:49 PM Johnny Chu - Chu Hoàng Anh] S005-CC-3 — cây đơn vị, kho, đối tác chạy thật: khoá uid (ADR-P2 §1), mã có phiên bản + không cấp lại,
// cây đơn vị không vòng + thứ bậc (MD-4), kho thuộc chi nhánh có thật + kho con một tầng cùng chi nhánh + một mặc định (MD-4), chi nhánh có kho không lưu trữ (MD-5),
// đối tác mã duy nhất, không gộp theo mã số thuế (ADR-P2 §8); cổng trục; RLS.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { csdlMoi, themDonVi, nguoi, ma, skip } from '../../platform/test/_csdl.mjs';

const url = await csdlMoi('oc_t_catalog_dvkdt');
const C = await import('../dist/index.js');
const PARTS = ['organization', 'warehouse', 'partner'];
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
before(async () => { if (!url) return; t1 = await themDonVi(url, 'dv-1'); t2 = await themDonVi(url, 'dv-2'); c = new pg.Client({ connectionString: url }); await c.connect(); C.catalogModule({ instance: 'hrm-thu', parts: PARTS }); });
after(async () => { await c?.end(); await db.destroy(); });
let k = 0;
const goi = (def, input, auth) => runAction(def, input, { auth, requestId: `r-dv-${++k}`, idempotencyKey: `dv-khoa-${String(k).padStart(4, '0')}` });
const chu = (t = t1) => nguoi(t, 1, 'catalog:read', 'catalog:write');
const xem = (t = t1) => nguoi(t, 2, 'catalog:read');
const loi = async (p) => { try { await p; return null; } catch (e) { return e; } };
const data = async (def, input, auth = chu()) => (await goi(def, input, auth)).data;

test('nguồn: catalog-core đứng đầu; warehouse cần organization', () => {
  assert.deepEqual(C.catalogMigrationSources(['warehouse', 'organization']).map((s) => s.name), ['catalog-core', 'catalog-organization', 'catalog-warehouse']);
  assert.throws(() => C.resolveCatalogParts(['warehouse']), /"warehouse" cần module con "organization"/);
  assert.match(C.newUid(), /^[0-9A-HJKMNP-TV-Z]{26}$/);
});

test('cây đơn vị: pháp nhân là gốc, thứ bậc, không vòng, mã có phiên bản, lưu trữ khi còn con', { skip }, async () => {
  assert.equal(await ma(goi(C.createOrgUnit, { kind: 'branch', code: 'CN-X', name: 'x' }, chu())), 'VALIDATION_ERROR', 'chi nhánh cần cha');
  const pn = await data(C.createOrgUnit, { kind: 'legal_entity', code: 'cty-a', name: 'Công ty A' });
  assert.match(pn.id, /^[0-9A-HJKMNP-TV-Z]{26}$/, 'khoá là uid, không phải số tự tăng');
  assert.equal(await ma(goi(C.createOrgUnit, { kind: 'legal_entity', code: 'CTY-B', name: 'B', parent_id: pn.id }, chu())), 'VALIDATION_ERROR', 'pháp nhân không có cha');
  assert.equal(await ma(goi(C.createOrgUnit, { kind: 'branch', code: 'cn-hn', name: 'x', parent_id: pn.id }, chu())), 'VALIDATION_ERROR', 'mã chi nhánh theo branch_code (chữ HOA)');
  assert.equal(pn.code, 'cty-a', 'pháp nhân giữ nguyên chữ');
  const cn = await data(C.createOrgUnit, { kind: 'branch', code: 'CN-HN', name: 'Chi nhánh Hà Nội', parent_id: pn.id });
  const pb = await data(C.createOrgUnit, { kind: 'department', code: 'PB-KD', name: 'Phòng kinh doanh', parent_id: cn.id });
  const pb2 = await data(C.createOrgUnit, { kind: 'department', code: 'PB-KD-1', name: 'Nhóm 1', parent_id: pb.id });
  assert.equal(await ma(goi(C.createOrgUnit, { kind: 'branch', code: 'CN-Y', name: 'y', parent_id: pb.id }, chu())), 'VALIDATION_ERROR', 'chi nhánh không dưới phòng ban');
  assert.equal(await ma(goi(C.updateOrgUnit, { id: pb.id, parent_id: pb2.id }, chu())), 'VALIDATION_ERROR', 'vòng');
  const r = await data(C.recodeOrgUnit, { id: cn.id, code: 'CN-HANOI' });
  assert.equal(r.code, 'CN-HANOI'); assert.equal(r.version, 2);
  assert.deepEqual((await data(C.orgUnitCodes, { id: cn.id }, xem())).codes.map((x) => [x.code, x.validTo === null]), [['CN-HN', false], ['CN-HANOI', true]]);
  assert.equal((await loi(goi(C.createOrgUnit, { kind: 'branch', code: 'CN-HN', name: 'khác', parent_id: pn.id }, chu())))?.details?.reason, 'CODE_TAKEN', 'mã cũ không cấp lại');
  assert.equal((await loi(goi(C.archiveOrgUnit, { id: pb.id }, chu())))?.details?.reason, 'HAS_CHILDREN');
  await goi(C.archiveOrgUnit, { id: pb2.id }, chu());
  await goi(C.archiveOrgUnit, { id: pb.id }, chu());
  assert.equal(await ma(goi(C.archiveOrgUnit, { id: pb2.id, restore: true }, chu())), 'VALIDATION_ERROR', 'khôi phục khi cha đã lưu trữ');
  assert.equal(await ma(goi(C.createOrgUnit, { kind: 'legal_entity', code: 'Z', name: 'z' }, xem())), 'FORBIDDEN');
});

test('kho: thuộc chi nhánh có thật (MD-4), kho con một tầng cùng chi nhánh, một mặc định, chi nhánh có kho không lưu trữ', { skip }, async () => {
  const pn = await data(C.createOrgUnit, { kind: 'legal_entity', code: 'CTY-K', name: 'Công ty K' });
  const cn = await data(C.createOrgUnit, { kind: 'branch', code: 'CN-K1', name: 'Chi nhánh K1', parent_id: pn.id });
  const cn2 = await data(C.createOrgUnit, { kind: 'branch', code: 'CN-K2', name: 'Chi nhánh K2', parent_id: pn.id });
  assert.equal(await ma(goi(C.createWarehouse, { code: 'K-X', name: 'x', org_unit_id: pn.id }, chu())), 'VALIDATION_ERROR', 'kho không thuộc pháp nhân');
  assert.equal(await ma(goi(C.createWarehouse, { code: 'kho-thuong', name: 'x', org_unit_id: cn.id }, chu())), 'ZOD', 'mã kho theo branch_code');
  assert.equal((await data(C.resolveWarehouse, { code: 'KHO-KHONG-CO' }, xem())).status, 'not_found');
  const k1 = await data(C.createWarehouse, { code: 'KHO-1', name: 'Kho chính', org_unit_id: cn.id, is_default: true });
  const k1a = await data(C.createWarehouse, { code: 'KHO-1A', name: 'Kho lạnh', org_unit_id: cn.id, parent_id: k1.id });
  assert.equal(await ma(goi(C.createWarehouse, { code: 'KHO-1AA', name: 'x', org_unit_id: cn.id, parent_id: k1a.id }, chu())), 'VALIDATION_ERROR', 'kho con một tầng');
  assert.equal(await ma(goi(C.createWarehouse, { code: 'KHO-2A', name: 'x', org_unit_id: cn2.id, parent_id: k1.id }, chu())), 'VALIDATION_ERROR', 'kho con khác chi nhánh');
  const k2 = await data(C.createWarehouse, { code: 'KHO-2', name: 'Kho phụ', org_unit_id: cn.id, is_default: true });
  assert.equal(k2.is_default, true);
  const list = (await data(C.Warehouse.actions.list, { 'f.org_unit_id.eq': cn.id, sort: 'code' }, xem())).data;
  assert.deepEqual(list.map((w) => [w.code, w.is_default]), [['KHO-1', false], ['KHO-1A', false], ['KHO-2', true]], 'một mặc định mỗi chi nhánh');
  assert.equal((await loi(goi(C.updateWarehouse, { id: k1.id, org_unit_id: cn2.id }, chu())))?.details?.reason, 'HAS_CHILDREN', 'kho có kho con không đổi chi nhánh');
  const e = await loi(goi(C.archiveOrgUnit, { id: cn.id }, chu()));
  assert.equal(e?.details?.reason, 'IN_USE'); assert.match(e.message, /kho KHO-/);
  assert.equal((await loi(goi(C.archiveWarehouse, { id: k1.id }, chu())))?.details?.reason, 'HAS_CHILDREN');
  for (const w of [k1a, k1, k2]) await goi(C.archiveWarehouse, { id: w.id }, chu());
  assert.equal(await ma(goi(C.archiveOrgUnit, { id: cn.id }, chu())), 'OK', 'hết kho đang dùng ⇒ lưu trữ được');
  assert.equal(await ma(goi(C.archiveWarehouse, { id: k1.id, restore: true }, chu())), 'VALIDATION_ERROR', 'khôi phục kho khi chi nhánh đã lưu trữ');
});

test('đối tác: mã duy nhất + có phiên bản, mã số thuế trùng được (chỉ báo, không gộp — ADR-P2 §8)', { skip }, async () => {
  const a = await data(C.createPartner, { code: 'kh-001', name: 'Cửa hàng Hoa Mai', kind: 'customer', tax_code: '0101234567' });
  assert.equal(a.code, 'kh-001', 'giữ nguyên chữ (ADR-0008 Q-ID-1)');
  assert.equal(await ma(goi(C.createPartner, { code: 'kh-001', name: 'Trùng mã', kind: 'customer' }, chu())), 'CONFLICT');
  const tw = await data(C.createPartner, { code: 'KH-001', name: 'Khác chữ hoa', kind: 'customer' });
  assert.deepEqual(tw.case_twins, ['kh-001'], 'khác hoa thường ⇒ báo, không chặn');
  const b = await data(C.createPartner, { code: 'NCC-001', name: 'Công ty Hoa Mai', kind: 'supplier', tax_code: '0101234567' });
  assert.notEqual(a.id, b.id, 'không gộp theo mã số thuế');
  assert.deepEqual((await data(C.sameTaxPartners, { tax_code: '0101234567', except: a.id }, xem())).partners.map((p) => p.code), ['NCC-001']);
  assert.equal(await ma(goi(C.createPartner, { code: 'KH-002', name: 'x', kind: 'customer', tax_code: '12345' }, chu())), 'ZOD', 'mã số thuế sai khuôn');
  const u = await data(C.updatePartner, { id: a.id, kind: 'both', phone: '0901234567' });
  assert.equal(u.version, 2);
  await goi(C.recodePartner, { id: a.id, code: 'KH-HOAMAI' }, chu());
  assert.equal((await loi(goi(C.createPartner, { code: 'kh-001', name: 'Lấy lại mã cũ', kind: 'customer' }, chu())))?.details?.reason, 'CODE_TAKEN');
  // [2026-11-29 04:19 PM Johnny Chu - Chu Hoàng Anh] ADR-0008 D5 — tra theo {code, as_of}: mã cũ vẫn ra đúng đối tác; ref không mang uid
  const old = (await data(C.resolvePartner, { code: 'kh-001' }, xem()));
  assert.equal(old.status, 'superseded'); assert.equal(old.record.id, a.id);
  assert.deepEqual(Object.keys(old.ref).sort(), ['as_of', 'code'], 'ref chỉ {code, as_of} — không uid (D2/D3)');
  assert.equal(old.ref.code, 'KH-HOAMAI');
  assert.equal(old.owner.instance, 'hrm-thu');
  assert.equal((await data(C.resolvePartner, { code: 'KH-HOAMAI' }, xem())).status, 'current');
  assert.equal((await data(C.resolvePartner, { code: 'kh-hoamai' }, xem())).status, 'not_found', 'khớp chính xác');
  assert.match((await data(C.partnerCodes, { id: a.id }, xem())).codes[0].validFrom, /^\d{4}-\d{2}-\d{2}$/, 'hiệu lực theo ngày');
  const acts = (await data(C.Partner.actions.activities, { id: a.id }, xem())).activities.map((x) => x.kind);
  assert.deepEqual(acts, ['create', 'update', 'update']);
});

test('cổng trục org_unit: bản chiếu từ kế toán chặn ghi; RLS', { skip }, async () => {
  const pn = await data(C.createOrgUnit, { kind: 'legal_entity', code: 'CTY-T2', name: 'Công ty T2' }, chu(t2));
  await c.query("UPDATE data_authority SET state = 'transferring' WHERE tenant_id = $1 AND axis = 'org_unit'", [t2]);
  await c.query("UPDATE data_authority SET state = 'replica', owner_instance = 'open-ketoan', epoch = epoch + 1 WHERE tenant_id = $1 AND axis = 'org_unit'", [t2]);
  assert.equal((await loi(goi(C.updateOrgUnit, { id: pn.id, name: 'Đổi' }, chu(t2))))?.details?.reason, 'AXIS_READ_ONLY');
  assert.equal(await ma(goi(C.createPartner, { code: 'KH-T2', name: 'Khách T2', kind: 'customer' }, chu(t2))), 'OK', 'trục khác (partner) vẫn ghi được');
  const app = new pg.Client({ connectionString: url }); await app.connect();
  try {
    await app.query('SET ROLE oc_app'); await app.query("SELECT set_config('bizcity.tenant_id', $1, false)", [t2]);
    for (const [t, n] of [['cc_org_units', 1], ['cc_partners', 1], ['cc_warehouses', 0]]) assert.equal((await app.query(`SELECT count(*)::int n FROM ${t}`)).rows[0].n, n, t);
  } finally { await app.end(); }
});

// [2026-11-30 05:56 PM Johnny Chu - Chu Hoàng Anh] S007-T-6 — tra mã theo ngày dùng resolveCodeAt (vector chung): ngày rơi vào khoảng mã tạm ngừng ⇒ khoảng ĐÃ QUA gần nhất
// (trước đây lấy dòng cuối = khoảng tương lai); mã trỏ tới hai bản ghi cùng ngày (trái D4) ⇒ CONFLICT, không chọn bừa.
test('tra mã theo ngày: khoảng trống chọn khoảng đã qua; mã trỏ hai bản ghi ⇒ CONFLICT', { skip }, async () => {
  const p = await data(C.createPartner, { code: 'GAP-01', name: 'Tạm ngừng mã', kind: 'customer' });
  await c.query("UPDATE cc_code_history SET valid_from = '2026-06-01' WHERE tenant_id = $1 AND axis = 'partner' AND uid = $2", [t1, p.id]);
  await c.query("INSERT INTO cc_code_history (tenant_id, axis, uid, code, valid_from, valid_to, created_by) VALUES ($1, 'partner', $2, 'GAP-01', '2026-01-01', '2026-03-01', 'user:1')", [t1, p.id]);
  const r = await data(C.resolvePartner, { code: 'GAP-01', as_of: '2026-04-15' }, xem());
  assert.equal(r.status, 'superseded');
  assert.deepEqual([r.asked.validFrom, r.asked.validTo], ['2026-01-01', '2026-03-01'], 'khoảng đã qua, không phải khoảng từ 2026-06-01');
  assert.equal((await data(C.resolvePartner, { code: 'GAP-01', as_of: '2026-02-01' }, xem())).status, 'current');
  const q = await data(C.createPartner, { code: 'GAP-02', name: 'Bản ghi thứ hai', kind: 'customer' });
  await c.query("INSERT INTO cc_code_history (tenant_id, axis, uid, code, valid_from, valid_to, created_by) VALUES ($1, 'partner', $2, 'GAP-01', '2026-01-01', '2027-01-01', 'user:1')", [t1, q.id]);
  const e = await loi(goi(C.resolvePartner, { code: 'GAP-01', as_of: '2026-07-01' }, xem()));
  assert.equal(e?.code, 'CONFLICT', 'mã cấp lại cho bản ghi khác ⇒ báo, không chọn bừa');
  assert.match(e.message, /GAP-01.*hơn một/);
});
