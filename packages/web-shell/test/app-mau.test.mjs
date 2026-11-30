// [2026-11-30 07:42 PM Johnny Chu - Chu Hoàng Anh] S007-V-2 — hai app mẫu (examples/so-tai-san, examples/don-xin-nghi) chạy THẬT trên Postgres qua action của lõi,
//   web-shell vẽ màn từ metadata máy chủ + dữ liệu thật: đường vàng "khai thực thể + màn ⇒ có app", quyền lọc ở máy chủ, tiền giữ chuỗi thập phân.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import pg from '../../platform/node_modules/pg/lib/index.js';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { csdlMoi, themDonVi, nguoi, ma, skip } from '../../platform/test/_csdl.mjs';

const url = await csdlMoi('oc_t_app_mau');
if (url) {
  const c = new pg.Client({ connectionString: url }); await c.connect();
  try {
    for (const f of ['so-tai-san/migrations/9001_vidu_tai_san.sql', 'don-xin-nghi/migrations/9002_vidu_don_nghi.sql', 'nhan-vien/migrations/9003_vidu_nhan_vien.sql', 'so-tai-san/migrations/9004_vidu_tai_san_nguoi_giu.sql']) await c.query(readFileSync(new URL(`../../../examples/${f}`, import.meta.url), 'utf8'));
    await c.query('GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO oc_app; GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO oc_app');
  } finally { await c.end(); }
}
// [2026-11-30 10:23 PM Johnny Chu - Chu Hoàng Anh] LOI-DA-GAP L-33 — tài sản tham chiếu nhân viên ⇒ nạp đích trước
const { NhanVien } = await import('../../../examples/nhan-vien/module.mjs');
const { TaiSan } = await import('../../../examples/so-tai-san/module.mjs');
const { DonNghi, duyetDonNghi } = await import('../../../examples/don-xin-nghi/module.mjs');
const { runAction } = await import('../../platform/dist/core/actions.js');
const { screensMetaAction } = await import('../../platform/dist/entity/screen.js');
const { db } = await import('../../platform/dist/db/client.js');
// action app gắn lên máy chủ (như mountActions của app): hai thực thể + Duyệt + metadata màn của lõi
const ACTIONS = new Map([...Object.values(NhanVien.actions), ...Object.values(TaiSan.actions), ...Object.values(DonNghi.actions), duyetDonNghi, screensMetaAction].map((a) => [a.id, a]));
const W = await import('../dist/index.js');
after(async () => { await db.destroy(); });

let t1, t2;
before(async () => { if (url) { t1 = await themDonVi(url, 'app-mau-a'); t2 = await themDonVi(url, 'app-mau-b'); } });
const QL = () => nguoi(t1, 1, 'documents:read', 'documents:write', 'vidu:duyet-nghi');
const NV = () => nguoi(t1, 2, 'documents:read', 'documents:write');
let n = 0;
/** "action-client" trong tiến trình theo quy ước Call của web-shell: id ⇒ runAction của lõi, trả ĐẦU RA của action (list ⇒ { data, meta }). Lệnh ghi tự có khoá chống gửi lặp. */
const callAs = (auth) => async (id, input) => {
  const def = ACTIONS.get(id);
  if (!def) throw new Error(`không có action ${id}`);
  try {
    const r = await runAction(def, input, { auth, requestId: `r-app-mau-${++n}`, ...(def.effect === 'write' ? { idempotencyKey: `k-app-mau-${String(n).padStart(4, '0')}` } : {}) });
    return r.data;
  } catch (e) {
    // như tầng HTTP của lõi (core/http.ts): ZodError ⇒ VALIDATION_ERROR
    if (e?.issues) throw Object.assign(new Error(e.issues[0]?.message ?? 'Dữ liệu không hợp lệ'), { code: 'VALIDATION_ERROR' });
    throw e;
  }
};
const manHinh = async (auth, key) => (await callAs(auth)('core.meta.screens', { key })).screens[0];

test('Sổ tài sản: thêm / sửa / danh sách lọc / chi tiết / lưu trữ đều qua action lõi; tiền giữ chuỗi thập phân', { skip }, async () => {
  const call = callAs(QL());
  const a = (await call('vidu.tai-san.create', { code: 'ts-0001', name: 'Máy tính Lan', loai: 'may-tinh', ngay_mua: '2026-01-15', nguyen_gia: '25000000' }));
  assert.equal(a.code, 'TS-0001', 'mã chuẩn hoá chữ hoa');
  await call('vidu.tai-san.create', { code: 'TS-0002', name: 'Bàn họp', loai: 'noi-that', ngay_mua: '2026-02-01', nguyen_gia: '123456789012345' });
  assert.equal(await ma(call('vidu.tai-san.create', { code: 'TS-0001', name: 'Trùng', loai: 'xe', ngay_mua: '2026-03-01', nguyen_gia: '1' })), 'CONFLICT', 'mã trùng ⇒ CONFLICT');
  assert.equal(await ma(call('vidu.tai-san.create', { code: 'TS-0004', name: 'Quá 15 số', loai: 'xe', ngay_mua: '2026-03-01', nguyen_gia: '1234567890123456' })), 'VALIDATION_ERROR', 'quá 15 chữ số có nghĩa ⇒ từ chối (cùng luật web-shell)');
  assert.equal(await ma(call('vidu.tai-san.create', { code: 'TS-0003', name: 'Lẻ', loai: 'xe', ngay_mua: '2026-03-01', nguyen_gia: '1.5' })), 'VALIDATION_ERROR', 'tiền scale 0 ⇒ không có lẻ');
  const big = (await call('vidu.tai-san.list', { 'f.loai.eq': 'noi-that' })).data;
  assert.deepEqual(big.map((r) => [r.code, String(r.nguyen_gia)]), [['TS-0002', '123456789012345']], 'lọc + tiền giữ đúng chuỗi');
  await call('vidu.tai-san.update', { id: a.id, trang_thai: 'sua-chua' });
  assert.equal((await call('vidu.tai-san.get', { id: a.id })).trang_thai, 'sua-chua');
  await call('vidu.tai-san.archive', { id: a.id });
  assert.deepEqual((await call('vidu.tai-san.list', {})).data.map((r) => r.code), ['TS-0002'], 'đã lưu trữ ⇒ không trong danh sách mặc định');
  // đơn vị khác không thấy (RLS + lọc đơn vị)
  assert.equal((await callAs(nguoi(t2, 9, 'documents:read'))('vidu.tai-san.list', {})).data.length, 0);
});

test('Sổ tài sản: web-shell vẽ danh sách / chi tiết từ metadata MÁY CHỦ + dữ liệu thật', { skip }, async () => {
  const meta = await manHinh(QL(), 'vidu.tai-san');
  assert.deepEqual(meta.actions.map((x) => x.verb), ['create', 'update', 'archive']);
  const call = callAs(QL());
  const moi = await call('vidu.tai-san.create', { code: 'TS-0010', name: 'Xe giao hàng', loai: 'xe', ngay_mua: '2026-04-01', nguyen_gia: '450000000' });
  const rows = (await call('vidu.tai-san.list', {})).data;
  const list = renderToStaticMarkup(h(W.ListScreen, { meta, call, search: '', onSearch() {}, initial: { rows } }));
  for (const s of ['Tài sản', '+ Thêm', 'TS-0002', 'Bàn họp', '123.456.789.012.345', 'Xuất CSV']) assert.ok(list.includes(s), s);
  // dòng danh sách của lõi chưa có id (yêu cầu lane T, LANES §9.4) ⇒ lấy id từ đầu ra của create
  const row = await call('vidu.tai-san.get', { id: moi.id });
  const det = renderToStaticMarkup(h(W.DetailScreen, { meta, call, id: row.id, initial: row }));
  // [2026-11-30 09:12 PM Johnny Chu - Chu Hoàng Anh] LOI-DA-GAP L-13 — nhãn enum lấy từ metadata MÁY CHỦ (valueLabels, lõi #133), không còn mã thô
  assert.ok(det.includes('<dd>450.000.000</dd>') && det.includes('<dd>Xe cộ</dd>') && det.includes('<dd>Đang dùng</dd>'));
  const form = renderToStaticMarkup(h(W.FormSheet, { meta, call, mode: 'create' }));
  assert.match(form, /id="bz-f-nguyen_gia" type="text" inputMode="decimal"/);
  assert.ok(form.includes('<option value="may-tinh">Máy tính</option>'), 'ô chọn: mã là value, chữ là nhãn');
});

test('Đơn xin nghỉ: tạo ⇒ chờ duyệt; Duyệt cần quyền riêng; duyệt lần hai ⇒ CONFLICT; nút Duyệt chỉ hiện cho người có quyền', { skip }, async () => {
  const nv = callAs(NV()), ql = callAs(QL());
  const d = (await nv('vidu.don-nghi.create', { code: 'dn-0001', nhan_vien: 'Lan', loai: 'phep-nam', tu_ngay: '2026-12-01', den_ngay: '2026-12-02', so_ngay: '1.5' }));
  assert.equal(d.trang_thai, 'cho-duyet');
  assert.equal(String(d.so_ngay), '1.5');
  assert.equal(await ma(nv('vidu.don-nghi.duyet', { id: d.id })), 'FORBIDDEN', 'nhân viên không tự duyệt');
  assert.deepEqual((await ql('vidu.don-nghi.duyet', { id: d.id })), { id: d.id, trang_thai: 'da-duyet' });
  assert.equal(await ma(ql('vidu.don-nghi.duyet', { id: d.id })), 'CONFLICT', 'chỉ duyệt đơn chờ duyệt');
  const sau = (await ql('vidu.don-nghi.get', { id: d.id }));
  assert.deepEqual([sau.trang_thai, sau.nguoi_duyet], ['da-duyet', 'Người 1']);
  assert.equal(await ma(nv('vidu.don-nghi.create', { code: 'DN-0002', nhan_vien: 'Minh', loai: 'om', tu_ngay: '2026-12-01', den_ngay: '2026-12-01', so_ngay: '0.25' })), 'VALIDATION_ERROR', 'số ngày tối đa 1 chữ số lẻ');

  const mNV = await manHinh(NV(), 'vidu.don-nghi'), mQL = await manHinh(QL(), 'vidu.don-nghi');
  assert.ok(!mNV.actions.some((x) => x.id === 'vidu.don-nghi.duyet') && !mNV.bulk.some((x) => x.id === 'vidu.don-nghi.duyet'), 'không quyền ⇒ không có nút');
  assert.ok(mQL.actions.some((x) => x.id === 'vidu.don-nghi.duyet') && mQL.bulk.some((x) => x.id === 'vidu.don-nghi.duyet'));
  const det = renderToStaticMarkup(h(W.DetailScreen, { meta: mQL, call: ql, id: d.id, initial: sau }));
  assert.ok(det.includes('>Duyệt</button>'));
  assert.ok(!renderToStaticMarkup(h(W.DetailScreen, { meta: mNV, call: nv, id: d.id, initial: sau })).includes('>Duyệt</button>'));
});

// [2026-11-30 08:00 PM Johnny Chu - Chu Hoàng Anh] S007-V-2 — dùng QUYỀN THẬT của vai (không tự đặt tập quyền): bản đầu dùng 'payments:approve' không có trong lõi,
//   test tự đặt quyền nên vẫn qua, chạy qua HTTP thì nút Duyệt không bao giờ hiện
test('quyền Duyệt là quyền module đã khai; vai owner thật thấy nút Duyệt', { skip }, async () => {
  const A = await import('../../platform/dist/core/auth.js');
  assert.ok(A.isKnownPermission('vidu:duyet-nghi'), 'app khai quyền qua registerModulePermissions');
  const owner = { ...nguoi(t1, 5), role: 'owner', permissions: A.rolePermissions('owner') };
  assert.ok((await manHinh(owner, 'vidu.don-nghi')).actions.some((x) => x.id === 'vidu.don-nghi.duyet'));
});

// [2026-11-30 07:42 PM Johnny Chu - Chu Hoàng Anh] S007-V-2 — lỗ hổng đo được: dòng danh sách của lõi không có id ⇒ ListScreen không mở được chi tiết khi bấm dòng. Việc của lane T (list engine).
// [2026-11-30 09:10 PM Johnny Chu - Chu Hoàng Anh] LOI-DA-GAP L-04 — lane T sửa ở #131 ⇒ bỏ skip; thêm: id của dòng mở được .get (bấm dòng mở đúng chi tiết)
test('L-04: dòng danh sách của defineEntity có id để mở chi tiết', { skip }, async () => {
  const call = callAs(QL());
  const rows = (await call('vidu.tai-san.list', {})).data;
  assert.ok(rows.length && rows.every((r) => typeof r.id === 'string' && r.id), 'mỗi dòng có id (chuỗi)');
  assert.equal((await call('vidu.tai-san.get', { id: rows[0].id })).code, rows[0].code, 'id của dòng mở được đúng bản ghi');
});

test('Đường vàng ngắn: phần máy chủ của mỗi app mẫu là một tệp khai báo + một migration', () => {
  const dong = (f) => readFileSync(new URL(`../../../examples/${f}`, import.meta.url), 'utf8').split('\n').filter((l) => l.trim() && !/^\s*(\/\/|\*|\/\*\*|--)/.test(l)).length;
  const ts = dong('so-tai-san/module.mjs'), dn = dong('don-xin-nghi/module.mjs');
  assert.ok(ts <= 30, `sổ tài sản ${ts} dòng mã`);
  assert.ok(dn <= 60, `đơn xin nghỉ ${dn} dòng mã`);
  assert.equal(TaiSan.key, 'vidu.tai-san');
  assert.equal(duyetDonNghi.id, 'vidu.don-nghi.duyet');
});
