// [2026-12-02 11:57 PM Johnny Chu - Chu Hoàng Anh] S007-V-3 G5 — màn "Cài đặt chung" (mockup f9): phần thuần, vẽ bốn trạng thái + nhóm + nguồn giá trị,
//   và QUA HTTP thật với SETTINGS_ACTIONS của lõi (ghi ở bậc đơn vị ⇒ "đặt ở đơn vị"; bậc cá nhân ⇒ "kế thừa từ đơn vị").
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { csdlMoi, skip } from '../../platform/test/_csdl.mjs';

const url = await csdlMoi('oc_t_cai_dat_ui');
const M = await import('../dist/settings-model.js');
const V = await import('../dist/settings-screen.js');
const r = (el) => renderToStaticMarkup(el);
const I = (o) => ({ key: 'bizcity.ui.locale', label: 'Ngôn ngữ mặc định của đơn vị', group: 'ui', owner: 'core', class: 'C', scopes: ['tenant'], valueType: 'enum(vi|en)', default: '"vi"',
  permission: 'settings:write', basis: null, usedBy: [], value: 'vi', source: 'default', canWrite: true, ...o });

test('settingValueText / settingSourceLabel / settingNote / groupSettings', () => {
  assert.equal(M.settingValueText('boolean', true), 'Bật'); assert.equal(M.settingValueText('boolean', false), 'Tắt');
  assert.equal(M.settingValueText('string', ''), '(trống)'); assert.equal(M.settingValueText('integer[0..100000]', 12500), '12.500');
  assert.equal(M.settingValueText('string[]', ['a', 'b', 'c', 'd', 'e', 'f']), 'a, b, c, d … (+2)'); assert.equal(M.settingValueText('string[]', []), '(trống)');
  assert.equal(M.settingValueText('saved-views', { 'vidu.tai-san': { views: [{ name: 'x', search: '' }, { name: 'y', search: '' }] } }), '2 bộ lọc ở 1 màn');
  assert.equal(M.settingValueText('saved-views', {}), 'chưa có bộ lọc dùng chung'); assert.equal(M.settingValueText('enum(vi|en)', null), '—');
  const s = { scope: 'tenant', scopeId: '', validFrom: '2026-12-02', version: 3 };
  assert.equal(M.settingSourceLabel(s, 'tenant'), 'đặt ở đơn vị · phiên bản 3 từ 02/12/2026');
  assert.equal(M.settingSourceLabel(s, 'user'), 'kế thừa từ đơn vị · phiên bản 3 từ 02/12/2026');
  assert.equal(M.settingSourceLabel('default'), 'mặc định'); assert.match(M.settingSourceLabel('legacy'), /giá trị cũ/);
  assert.equal(M.settingNote(I()), 'bizcity.ui.locale · lớp C · chỉ bậc đơn vị');
  assert.equal(M.settingNote(I({ class: 'B', scopes: ['tenant', 'branch'], basis: { doc: 'TT 99/2025' } })), 'bizcity.ui.locale · lớp B · chi nhánh ghi đè được · có căn cứ pháp lý');
  const g = M.groupSettings([I(), I({ key: 'bizcity.sync.peers_paused', group: 'sync' }), I({ key: 'bizcity.ui.x', group: 'ui' }), I({ key: 'app.la.x', group: 'la' })]);
  assert.deepEqual(g.map((x) => [x.label, x.items.length]), [['Giao diện', 2], ['Kết nối', 1], ['la', 1]]);
  assert.match(M.settingsError({ code: 'NOT_FOUND' }).hint, /SETTINGS_ACTIONS/);
});

test('vẽ f9: tiêu đề, "Đang xem ở bậc" (Chi nhánh khoá kèm lý do), nhóm, dòng khoá, giá trị + nguồn; bốn trạng thái', () => {
  const doc = r(h(V.SettingsScreen, { call: async () => ({}), initial: { items: [I(), I({ key: 'bizcity.sync.peers_paused', label: 'bizcity.sync.peers_paused', group: 'sync', class: 'B', valueType: 'string[]', value: ['kt-a'], source: { scope: 'tenant', scopeId: '', validFrom: '2026-12-01', version: 2 } })] } }));
  assert.match(doc, /<h3>Cài đặt chung<\/h3>/);
  assert.match(doc, /aria-label="Đang xem ở bậc"><small>Đang xem ở bậc<\/small><button type="button" role="tab" aria-selected="true"[^>]*>Đơn vị<\/button>/);
  assert.match(doc, /aria-selected="false" disabled="" title="Chưa chọn được chi nhánh[^"]*"[^>]*>Chi nhánh<\/button>/);
  assert.match(doc, /<h4>Giao diện<\/h4>/); assert.match(doc, /<h4>Kết nối<\/h4>/);
  assert.match(doc, /data-key="bizcity.ui.locale"><dt><b>Ngôn ngữ mặc định của đơn vị<\/b><small class="bz-mono">bizcity.ui.locale · lớp C · chỉ bậc đơn vị<\/small><\/dt><dd><span class="bz-set-val">vi<\/span><small data-src="default">mặc định<\/small>/);
  assert.match(doc, /<span class="bz-set-val">kt-a<\/span><small data-src="tenant">đặt ở đơn vị · phiên bản 2 từ 01\/12\/2026<\/small>/);
  assert.ok(!/<button[^>]*>(Sửa|Lịch sử)/.test(doc), 'f9 chỉ đọc — chưa vẽ sheet sửa / lịch sử (chưa có mockup duyệt)');
  assert.match(r(h(V.SettingsScreen, { call: async () => ({}), initial: { items: [] } })), /Chưa có khoá cài đặt nào/);
  assert.match(r(h(V.SettingsScreen, { call: () => new Promise(() => {}) })), /Đang đọc cài đặt/);
  assert.ok(!/["']/.test(V.SETTINGS_CSS) && !/#[0-9a-fA-F]{3,8}\b/.test(V.SETTINGS_CSS));
  const caNhan = r(h(V.SettingsScreen, { call: async () => ({}), view: 'user', initial: { items: [I({ value: 'en', source: { scope: 'tenant', scopeId: '', validFrom: '2026-12-02', version: 1 } })] },
    initialPersonal: { 'bizcity.ui.locale': { value: 'en', source: { scope: 'tenant', scopeId: '', validFrom: '2026-12-02', version: 1 } } } }));
  assert.match(caNhan, /kế thừa từ đơn vị · phiên bản 1/);
});

const built = url ? await (async () => {
  await import('../../platform/dist/core/i18n.js'); await import('../../platform/dist/core/shared-views.js'); // khoá lõi có valueType
  const { SETTINGS_ACTIONS } = await import('../../platform/dist/core/settings-actions.js');
  const { buildViDuApp } = await import('../../../examples/app.mjs');
  return buildViDuApp({ extraActions: [...SETTINGS_ACTIONS] });
})() : null;
after(async () => { await built?.app.close(); await built?.db.destroy(); });

test('qua HTTP: core.settings.values ⇒ màn vẽ được; ghi bậc đơn vị ⇒ "đặt ở đơn vị"; bậc cá nhân đọc core.settings.get ⇒ "kế thừa từ đơn vị"', { skip }, async () => {
  const { createHttpCall } = await import('../dist/action-client.js');
  const fetchVia = async (u, init = {}) => { const x = await built.app.inject({ method: init.method ?? 'GET', url: u, headers: init.headers, payload: init.body }); return { status: x.statusCode, ok: x.statusCode < 400, json: async () => x.json() }; };
  const call = createHttpCall(built.routes, { fetch: fetchVia, headers: () => ({ 'x-api-key': built.key }) });
  const truoc = await call('core.settings.values', {});
  const lc = truoc.items.find((i) => i.key === 'bizcity.ui.locale');
  assert.ok(lc, 'khoá lõi có valueType hiện ở màn'); assert.equal(lc.source, 'default');
  assert.ok(!truoc.items.some((i) => /secret|token|password/i.test(i.key)), 'không có khoá kiểu bí mật');
  await call('core.settings.set', { key: 'bizcity.ui.locale', value: 'en', reason: 'thử màn cài đặt' });
  const sau = await call('core.settings.values', {});
  const doc = r(h(V.SettingsScreen, { call, initial: sau }));
  assert.match(doc, /data-key="bizcity.ui.locale">[\s\S]*?<span class="bz-set-val">en<\/span><small data-src="tenant">đặt ở đơn vị · phiên bản 1/);
  const mine = await call('core.settings.get', { key: 'bizcity.ui.locale' });
  assert.equal(M.settingSourceLabel(mine.source, 'user').split(' · ')[0], 'kế thừa từ đơn vị');
  await assert.rejects(call('core.settings.set', { key: 'bizcity.ui.locale', value: 'fr' }), (e) => e.code === 'VALIDATION_ERROR', 'giá trị ngoài enum bị lõi chặn');
});
