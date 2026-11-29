// [2026-11-29 02:12 PM Johnny Chu - Chu Hoàng Anh] S005-F3-2 — web-shell: model (URL ↔ trạng thái danh sách, chip, kiểm form, lỗi máy chủ ⇒ ô) và vẽ HTML
// (react-dom/server, không trình duyệt) từ metadata THẬT của defineEntity + defineScreen (platform dist) ⇒ khuôn metadata hai bên khớp nhau.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

process.env.DATABASE_URL ??= 'postgres://x@localhost/x';
process.env.NODE_ENV = 'test';
const { defineEntity, field } = await import('../../platform/dist/entity/entity.js');
const { defineScreen, screenMeta } = await import('../../platform/dist/entity/screen.js');
const W = await import('../dist/index.js');

defineEntity({
  key: 'thu.nhom', label: 'Nhóm khách', class: 'config', storage: { table: 'thu_nhom' }, lifecycle: 'archive',
  permissions: { read: 'documents:read', write: 'documents:write' },
  fields: {
    code: field.code('Mã nhóm', { upper: true, unique: true, max: 20 }), name: field.text('Tên nhóm', { max: 120, search: true }),
    discount: field.number('Chiết khấu %', { min: 0, max: 100, default: 0 }), kenh: field.enum('Kênh', ['fanpage', 'zalo']),
  },
});
const screen = defineScreen({ entity: 'thu.nhom', views: ['list', 'form', 'detail'], searchable: ['code', 'name'], filters: ['discount', 'kenh'],
  actions: ['create', 'update', 'archive'], bulk: ['archive'], import: true, export: true, activities: true, menu: { group: 'ban-hang' } });
const full = screenMeta(screen, () => true);
const readOnly = screenMeta(screen, (p) => p === 'documents:read');
const call = async () => ({ data: [] });
const html = (el) => renderToStaticMarkup(el);

test('URL ↔ trạng thái danh sách: chỉ nhận trường / phép / cột sắp có trong metadata; chuỗi chuẩn; chip + bỏ chip', () => {
  const st = W.parseListUrl('?q=vip&f.discount.gte=10&f.kenh.in=fanpage,zalo&f.gia.eq=1&f.discount.like=1&sort=-discount&x=1', full);
  assert.deepEqual(st.filters, [{ field: 'discount', op: 'gte', value: '10' }, { field: 'kenh', op: 'in', value: 'fanpage,zalo' }]);
  assert.deepEqual(st.dropped, ['f.gia.eq', 'f.discount.like', 'x']);
  assert.deepEqual(st.sort, [{ field: 'discount', dir: 'desc' }]);
  assert.equal(W.listUrl(st), '?q=vip&f.discount.gte=10&f.kenh.in=fanpage%2Czalo&sort=-discount');
  assert.deepEqual(W.parseListUrl(W.listUrl(st), full).filters, st.filters, 'đọc lại đúng (F5 về đúng chỗ)');
  const chips = W.filterChips(full, st);
  assert.deepEqual(chips.map((c) => c.text), ['Chiết khấu % ≥ 10', 'Kênh là fanpage, zalo']);
  assert.equal(W.listUrl(chips[0].without), '?q=vip&f.kenh.in=fanpage%2Czalo&sort=-discount');
});

test('kiểm form theo metadata (cùng luật máy chủ, có cách sửa); lỗi máy chủ về đúng ô', () => {
  const e = W.validateForm(full.form.fields, { code: '', name: 'x'.repeat(121), discount: '150', kenh: 'tiktok' });
  assert.deepEqual(Object.keys(e).sort(), ['code', 'discount', 'kenh', 'name']);
  assert.match(e.code, /bắt buộc — Cách sửa/);
  assert.match(e.discount, /lớn nhất là 100/);
  assert.deepEqual(W.validateForm(full.form.fields, { code: 'VIP', name: 'Khách VIP', kenh: 'zalo' }), {}, 'discount có mặc định ⇒ không bắt buộc');
  assert.deepEqual(W.serverErrors({ code: 'CONFLICT', message: 'Mã nhóm VIP đã có', details: { field: 'code' } }), { code: 'Mã nhóm VIP đã có' });
  assert.deepEqual(W.serverErrors({ message: 'lỗi chung' }), { _form: 'lỗi chung' });
});

test('ListScreen vẽ từ metadata thật: cột, tìm, chip, nút theo quyền, xuất, hàng loạt; bốn trạng thái', () => {
  const rows = [{ id: '1', code: 'VIP', name: 'Khách VIP', discount: 12.5, kenh: 'zalo' }];
  const out = html(h(W.ListScreen, { meta: full, call, search: '?f.discount.gte=10', onSearch() {}, initial: { rows } }));
  for (const s of ['Mã nhóm', 'Tên nhóm', 'Chiết khấu %', 'Khách VIP', '12,5', 'Chiết khấu % ≥ 10', 'Xuất CSV', 'Xuất NDJSON', '+ Thêm nhóm khách', 'Chọn 1']) assert.ok(out.includes(s), s);
  assert.match(out, /placeholder="Tìm mã nhóm, tên nhóm…"/);
  const ro = html(h(W.ListScreen, { meta: readOnly, call, search: '', onSearch() {}, initial: { rows } }));
  assert.equal(ro.includes('+ Thêm'), false, 'không quyền ghi ⇒ không có nút thêm');
  assert.equal(ro.includes('Chọn 1'), false, 'không quyền ghi ⇒ không có chọn hàng loạt');
  assert.match(html(h(W.ListScreen, { meta: full, call, search: '', onSearch() {}, initial: { rows: [] } })), /Chưa có nhóm khách/);
  assert.match(html(h(W.ListScreen, { meta: full, call, search: '', onSearch() {}, initial: { error: { code: 'FORBIDDEN' } } })), /chưa có quyền xem/);
  assert.match(html(h(W.ListScreen, { meta: full, call, search: '', onSearch() {}, initial: { error: { code: 'X', message: 'Máy chủ lỗi', details: { remedy: { hint: 'Thử lại sau' } } } } })), /Máy chủ lỗi — Cách sửa: Thử lại sau/);
  assert.match(html(h(W.ListScreen, { meta: full, call, search: '', onSearch() {} })), /Đang tải/);
});

test('FormSheet: ô theo kiểu, bắt buộc *, mặc định, enum; không quyền ⇒ báo, nút khoá', () => {
  const out = html(h(W.FormSheet, { meta: full, call, mode: 'create' }));
  for (const s of ['Thêm nhóm khách', 'Mã nhóm *', 'Tên nhóm *', 'maxLength="120"', 'type="number"', 'value="0"', '<option value="zalo">', 'Esc để đóng']) assert.ok(out.includes(s), s);
  const ro = html(h(W.FormSheet, { meta: readOnly, call, mode: 'create' }));
  assert.match(ro, /chưa có quyền thêm/);
  assert.match(ro, /disabled=""/);
});

test('DetailScreen: thông tin, nút sửa / lưu trữ theo quyền, nhãn lưu trữ, khối hoạt động', () => {
  const row = { id: '1', code: 'VIP', name: 'Khách VIP', discount: 10, kenh: 'zalo', archived: false };
  const out = html(h(W.DetailScreen, { meta: full, call, id: '1', initial: row }));
  for (const s of ['<h1>VIP</h1>', 'Tên nhóm', 'Khách VIP', 'Sửa nhóm khách', 'Lưu trữ / khôi phục nhóm khách', 'aria-label="Hoạt động"']) assert.ok(out.includes(s), s);
  const ro = html(h(W.DetailScreen, { meta: readOnly, call, id: '1', initial: { ...row, archived: true } }));
  assert.equal(ro.includes('Sửa nhóm khách'), false);
  assert.match(ro, /Đã lưu trữ/);
});

test('ScreenRenderer chọn màn theo tuyến (view + id + lọc trên URL)', () => {
  assert.match(html(h(W.ScreenRenderer, { meta: full, call, route: { view: 'form' }, onRoute() {} })), /Thêm nhóm khách/);
  assert.match(html(h(W.ScreenRenderer, { meta: full, call, route: { view: 'list', search: '' }, onRoute() {} })), /Đang tải/);
});

test('module mẫu golden: một defineScreen + appMount vẽ đủ màn Nhóm khách (thay ≈ 108–118 dòng React mỗi thực thể)', async () => {
  const g = await import('../../platform/test/golden/man-hinh.mjs');
  const meta = screenMeta(g.NhomKhachScreen, () => true);
  const list = html(g.appMount(h, W.ScreenRenderer, meta, async () => ({ data: [] }), { view: 'list', search: '' }, () => {}));
  assert.match(list, /Nhóm khách/);
  const form = html(g.appMount(h, W.ScreenRenderer, meta, call, { view: 'form' }, () => {}));
  for (const s of ['Thêm nhóm khách', 'Mã nhóm *', 'Tên nhóm *', 'Chiết khấu %', 'Ghi chú']) assert.ok(form.includes(s), s);
});
