// [2026-11-30 08:35 PM Johnny Chu - Chu Hoàng Anh] LOI-DA-GAP L-62 — app mẫu QUA HTTP thật: action-client của web-shell ⇒ Fastify (inject) ⇒ authPlugin ⇒ mountActions ⇒ Postgres.
//   Bắt được loại lỗi mà test gọi thẳng runAction bỏ sót (L-01 route công khai, L-06 thứ tự migration, L-10 quyền không có trong lõi).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { csdlMoi, skip } from '../../platform/test/_csdl.mjs';

const url = await csdlMoi('oc_t_app_mau_http');
const { buildViDuApp } = await import('../../../examples/app.mjs');
const { createHttpCall } = await import('../dist/action-client.js');
const built = url ? await buildViDuApp() : null;
after(async () => { await built?.app.close(); await built?.db.destroy(); });

/** fetch ⇒ app.inject: action-client đi đúng đường HTTP của app, không mở cổng. */
const fetchVia = (app) => async (u, init = {}) => {
  const r = await app.inject({ method: init.method ?? 'GET', url: u, headers: init.headers, payload: init.body });
  return { status: r.statusCode, ok: r.statusCode < 400, json: async () => r.json() };
};
const callWith = (headers) => createHttpCall(built.routes, { fetch: fetchVia(built.app), headers: () => headers });
const ma = async (p) => { try { await p; return 'OK'; } catch (e) { return e.code; } };

test('qua HTTP: menu + màn từ máy chủ (vai owner thật thấy nút Duyệt); không khoá ⇒ UNAUTHORIZED', { skip }, async () => {
  const call = callWith({ 'x-api-key': built.key });
  const menu = await call('core.meta.menu', {});
  assert.deepEqual(menu.groups.flatMap((g) => g.items.map((i) => i.screen)), ['vidu.tai-san', 'vidu.don-nghi']);
  const man = (await call('core.meta.screens', { key: 'vidu.don-nghi' })).screens[0];
  assert.ok(man.actions.some((a) => a.id === 'vidu.don-nghi.duyet'), 'quyền module vidu:duyet-nghi có trong vai owner');
  assert.ok(man.bulk.some((a) => a.id === 'vidu.don-nghi.duyet'));
  assert.equal(await ma(callWith({})('vidu.tai-san.list', {})), 'UNAUTHORIZED');
});

test('qua HTTP: thêm / danh sách / sửa / Duyệt bằng action-client; lỗi về đúng phong bì lõi (mã, trường)', { skip }, async () => {
  const call = callWith({ 'x-api-key': built.key });
  const ts = await call('vidu.tai-san.create', { code: 'ts-0100', name: 'Máy chiếu', loai: 'may-tinh', ngay_mua: '2026-05-01', nguyen_gia: '15000000' });
  assert.equal(ts.code, 'TS-0100');
  const ds = await call('vidu.tai-san.list', { 'f.loai.eq': 'may-tinh' });
  assert.deepEqual(ds.data.map((r) => r.code), ['TS-0100']);
  assert.ok('nextCursor' in ds.meta || ds.meta, 'list trả { data, meta } — quy ước Call');
  await call('vidu.tai-san.update', { id: ts.id, trang_thai: 'sua-chua' });
  assert.equal((await call('vidu.tai-san.get', { id: ts.id })).trang_thai, 'sua-chua');
  await assert.rejects(call('vidu.tai-san.create', { code: 'TS-0100', name: 'Trùng', loai: 'xe', ngay_mua: '2026-05-01', nguyen_gia: '1' }), (e) => e.code === 'CONFLICT' && e.status === 409);
  await assert.rejects(call('vidu.tai-san.create', { code: 'TS-0101', name: 'Lẻ', loai: 'xe', ngay_mua: '2026-05-01', nguyen_gia: '1.5' }), (e) => e.code === 'VALIDATION_ERROR');

  const dn = await call('vidu.don-nghi.create', { code: 'DN-0100', nhan_vien: 'Lan', loai: 'phep-nam', tu_ngay: '2026-12-01', den_ngay: '2026-12-01', so_ngay: '1' });
  assert.deepEqual(await call('vidu.don-nghi.duyet', { id: dn.id }), { id: dn.id, trang_thai: 'da-duyet' });
  // L-34: đầu ra Duyệt KHÔNG phải bản ghi — chi tiết phải đọc lại (web-shell làm vậy); bản ghi đọc lại có đủ trường
  const sau = await call('vidu.don-nghi.get', { id: dn.id });
  assert.deepEqual([sau.trang_thai, sau.nguoi_duyet, sau.nhan_vien], ['da-duyet', 'Chủ thử', 'Lan']);
  await assert.rejects(call('vidu.don-nghi.duyet', { id: dn.id }), (e) => e.code === 'CONFLICT');
});

// L-01 — lỗi lõi (lane R): route lõi tự gắn cho action 'public' không đọc phiên ⇒ menu rỗng qua HTTP. Ca này mô tả hành vi ĐÚNG; bỏ skip khi lõi sửa.
test('L-01 (lane R): route lõi tự gắn cho core.meta.menu đọc phiên khi có khoá', { skip: skip || 'chờ lane R — LOI-DA-GAP L-01 (authPlugin bỏ qua phiên trên route công khai)' }, async () => {
  const thuan = await buildViDuApp({ workaround: false, tenantCode: 'vi-du-l01' });
  try {
    const r = await thuan.app.inject({ method: 'GET', url: '/api/v1/meta/menu', headers: { 'x-api-key': thuan.key } });
    assert.ok(r.json().data.groups.length > 0);
  } finally { await thuan.app.close(); }
});
