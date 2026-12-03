// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-03 12:04 AM Johnny Chu - Chu Hoàng Anh] KHUNG-I18N-2 — i18n của khung web-shell: bộ chuỗi vi / en khớp khoá + tham số, makeT lùi đúng bậc,
//   thành phần không provider ra đúng tiếng Việt cũ, provider tiếng Anh ra tiếng Anh, máy chủ lỗi ⇒ vẫn tiếng Việt.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const W = await import('../dist/index.js');
const ui = await import('../dist/ui-kit.js');
const dash = await import('../dist/dashboard.js');
const foot = await import('../dist/footer.js');
const html = (el) => renderToStaticMarkup(el);
const text = (s) => s.replace(/<!-- -->/g, '');

const KEY_RE = /^[a-z][a-z0-9_]*(\.[a-z0-9_]+)*$/;
const params = (s) => [...new Set([...s.matchAll(/\{([a-zA-Z_][a-zA-Z0-9_]*)\}/g)].map((m) => m[1]))].sort().join(',');

const meta = {
  key: 'thu.nhom', entity: 'thu.nhom', class: 'config', label: 'Nhóm khách', views: ['list', 'form', 'detail'],
  list: { action: 'thu.nhom.list', columns: [{ name: 'code', label: 'Mã nhóm', type: 'code', sort: true }, { name: 'vip', label: 'VIP', type: 'bool' }],
    search: ['code'], filters: [{ name: 'vip', label: 'VIP', type: 'bool', ops: ['eq'] }], defaultSort: [], archived: false },
  form: { fields: [{ name: 'code', kind: 'code', label: 'Mã nhóm', required: true, max: 20 }] },
  detail: null, actions: [{ verb: 'create', id: 'thu.nhom.create', label: 'Thêm nhóm', effect: 'write', permission: 'w' }],
  bulk: [], import: null, export: { action: 'thu.nhom.export', formats: ['csv'] },
};
const call = async () => ({ data: [] });
const rows = [{ id: '1', code: 'VIP', vip: true }];
const list = (extra = {}) => h(W.ListScreen, { meta, call, search: '?f.vip.eq=true', onSearch() {}, initial: { rows }, ...extra });

test('bộ chuỗi shell: vi và en có đúng một bộ khoá, khoá đúng khuôn, cùng bộ tham số {tên} cho mỗi khoá', () => {
  const vi = W.SHELL_MESSAGES.vi, en = W.SHELL_MESSAGES.en;
  assert.deepEqual(Object.keys(en).sort(), Object.keys(vi).sort());
  assert.ok(Object.keys(vi).length >= 150, `chỉ có ${Object.keys(vi).length} khoá`);
  for (const k of Object.keys(vi)) {
    assert.match(k, KEY_RE, `khoá ${k} sai khuôn`);
    assert.ok(vi[k].trim() && en[k].trim(), `khoá ${k} rỗng`);
    assert.equal(params(en[k]), params(vi[k]), `khoá ${k}: tham số en {${params(en[k])}} khác vi {${params(vi[k])}}`);
  }
});

test('makeT: ngôn ngữ ⇒ tiếng Việt ⇒ chính khoá; tham số thiếu giữ {tên}; vùng tên máy chủ qua "ns:khoá"', () => {
  const cat = { vi: { shell: { a: 'Á {x}', b: 'Bê' }, core: { 'action.save': 'Lưu' } }, en: { shell: { a: 'A {x}' }, core: { 'action.save': 'Save' } } };
  const en = W.makeT('en', cat), vi = W.makeT('vi', cat);
  assert.equal(en('a', { x: 1 }), 'A 1');
  assert.equal(en('b'), 'Bê', 'thiếu bản en ⇒ tiếng Việt');
  assert.equal(en('khong.co'), 'khong.co', 'thiếu cả hai ⇒ chính khoá');
  assert.equal(en('a'), 'A {x}', 'tham số thiếu giữ nguyên');
  assert.equal(en('core:action.save'), 'Save');
  assert.equal(vi('core:action.save'), 'Lưu');
  assert.equal(W.makeT('fr', cat)('a', { x: 2 }), 'Á 2', 'ngôn ngữ lạ ⇒ tiếng Việt');
  assert.equal(W.shellT('list.export', { format: 'CSV' }), 'Xuất CSV');
  assert.equal(W.makeT('en')('list.export', { format: 'CSV' }), 'Export CSV');
});

test('không provider ⇒ tiếng Việt như trước (chữ trên màn giữ nguyên từng ký tự); provider "vi" ra đúng cùng HTML', () => {
  const out = html(list());
  for (const s of ['placeholder="Tìm mã nhóm…"', '>Xuất CSV</button>', '>+ Thêm nhóm</button>', 'aria-label="Bỏ lọc VIP = true"', '＋ Thêm lọc', '<td class="bz-col-bool" data-l="VIP">Có</td>'])
    assert.ok(text(out).includes(s), `thiếu ${s}`);
  assert.equal(html(h(W.I18nProvider, { locale: 'vi' }, list())), out);
  assert.match(html(h(W.ListScreen, { meta, call, search: '', onSearch() {}, initial: { rows: [] } })), /Chưa có nhóm khách/);
  assert.match(html(h(W.ListScreen, { meta, call, search: '', onSearch() {}, initial: { error: { code: 'FORBIDDEN' } } })), /Bạn chưa có quyền xem mục này — nhờ quản trị cấp quyền\./);
  assert.match(text(html(h(W.FormSheet, { meta, call, mode: 'create' }))), /Thêm nhóm khách.*Esc để đóng.*Huỷ/);
  assert.match(html(h(ui.State, { kind: 'denied' })), /Bạn chưa có quyền/);
  assert.match(html(h(ui.Pager, { page: 2, total: 5, onPage() {} })), /aria-label="Trang 2 \/ 5".*aria-label="Trang trước"/);
  assert.match(html(h(foot.OpenSilkFooter, { call, initial: { openSilk: { version: '0.7.8' } } })), /Open Silk phiên bản 0\.7\.8/);
  assert.equal(foot.openSilkLabel({ openSilk: { version: '1' } }), 'Open Silk phiên bản 1');
  // module thuần: lời gọi cũ (không `t`) ra câu cũ
  assert.equal(W.validateForm(meta.form.fields, {}).code, 'Mã nhóm bắt buộc — Cách sửa: nhập mã nhóm');
  assert.equal(W.bulkSummary([{ id: '1', ok: true }, { id: '2', ok: false, code: 'CONFLICT', message: 'x' }]).text, '1 xong · 1 lỗi (CONFLICT: x) — các dòng lỗi vẫn được chọn để làm lại');
  assert.equal(W.OP_LABEL.between, 'trong khoảng');
});

test('provider tiếng Anh (bộ chuỗi máy chủ trả locale "en") ⇒ chữ khung bằng tiếng Anh, cả ui-kit, Tổng quan, chân trang', async () => {
  let asked;
  const enCall = async (id, input) => { asked = { id, input }; return { locale: 'en', source: 'requested', messages: { core: { 'action.save': 'Save' } } }; };
  const st = await W.loadShellCatalog(enCall, 'en');
  assert.deepEqual(asked, { id: 'core.i18n.catalog', input: { locale: 'en' } });
  assert.equal(st.locale, 'en');
  const wrap = (el) => html(h(W.I18nProvider, { call: enCall, initial: st }, el));
  const out = text(wrap(list()));
  for (const s of ['placeholder="Search mã nhóm…"', '>Export CSV</button>', 'aria-label="Remove filter VIP = true"', '＋ Add filter', 'data-l="VIP">Yes</td>'])
    assert.ok(out.includes(s), `thiếu ${s}`);
  assert.ok(!/Xuất|Thêm lọc|Bỏ lọc/.test(out), 'còn chữ tiếng Việt của khung');
  assert.match(text(wrap(h(W.FormSheet, { meta, call, mode: 'create' }))), /Add nhóm khách.*Press Esc to close.*Cancel/);
  assert.match(wrap(h(ui.State, { kind: 'denied' })), /You do not have permission/);
  assert.match(wrap(h(dash.DashboardScreen, { title: 'Hi', call, cards: [], initial: {} })), /⟳ Reload/);
  assert.match(text(wrap(h(foot.OpenSilkFooter, { call, initial: { openSilk: { version: '0.7.8' } } }))), /Open Silk version 0\.7\.8/);
  // vùng tên của máy chủ dùng được qua "ns:khoá"
  const T = () => { const { t } = W.useT(); return h('b', null, t('core:action.save')); };
  assert.equal(wrap(h(T)), '<b>Save</b>');
  // locale chọn sẵn không cần máy chủ
  assert.match(text(html(h(W.I18nProvider, { locale: 'en' }, list()))), /Export CSV/);
});

test('máy chủ lỗi / phong bì lạ ⇒ giữ tiếng Việt, không ném', async () => {
  const bad = async () => { throw Object.assign(new Error('x'), { code: 'NOT_FOUND' }); };
  assert.equal(await W.loadShellCatalog(bad, 'en'), null);
  assert.equal(await W.loadShellCatalog(async () => ({ locale: 'fr', messages: {} }), 'en'), null);
  assert.equal(await W.loadShellCatalog(async () => null), null);
  // provider có call lỗi: render đầu là tiếng Việt (giống hệt không provider)
  assert.equal(html(h(W.I18nProvider, { call: bad, locale: undefined }, list())), html(list()));
  // phong bì { data } của action-client cũng nhận
  const env = await W.loadShellCatalog(async () => ({ data: { locale: 'en', source: 'user', messages: {} } }));
  assert.equal(env.locale, 'en');
});
