// [2026-12-01 05:29 PM Johnny Chu - Chu Hoàng Anh] S007-I-6 — màn Chủ dữ liệu lát 1 (mockup c1 · c2 · c7): loại dòng, nút theo quyền, lịch sử,
//   câu lỗi theo lý do CONFLICT, xác nhận bằng mã trục, bốn trạng thái, một trục lỗi không làm trắng trục khác.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const m = await import('../dist/authority-model.js');
const { DataAuthorityScreen, AuthorityStyles, AUTHORITY_CSS } = await import('../dist/authority-screen.js');

const SELF = 'cake-tiem-banh-a';
const g = (state, owner, epoch, history = []) => ({ self: SELF, authority: { axis: 'x', ownerInstance: owner, epoch, state, since: '2026-11-12T09:40:00.000Z' }, history });
const axes = [{ axis: 'item', label: 'Mặt hàng', count: 418 }, { axis: 'uom', label: 'Đơn vị tính' }, { axis: 'partner', label: 'Khách' }, { axis: 'supplier', label: 'Nhà cung cấp' }];
const peers = [{ instance: 'kt-tiem-banh-a', label: 'Open Kế Toán' }];
const ve = (initial, canWrite = true) => renderToStaticMarkup(h(DataAuthorityScreen, { axes, peers, canWrite, call: async () => ({}), initial }));
const row = (html, axis) => { const r = new RegExp(`<tr[^>]*data-axis="${axis}"[^>]*>([^]*?)</tr>`).exec(html); assert.ok(r, `có dòng ${axis}`); return r[0]; };

test('rowKind: chủ · đang chuyển · bản chiếu · chủ khác · chưa khai', () => {
  assert.equal(m.rowKind(g('local', SELF, 3)), 'own');
  assert.equal(m.rowKind(g('transferring', SELF, 2)), 'transferring');
  assert.equal(m.rowKind(g('replica', 'kt-tiem-banh-a', 6)), 'replica');
  assert.equal(m.rowKind(g('local', 'kiot-q1', 4)), 'other-owner');
  assert.equal(m.rowKind({ self: SELF, authority: null, history: [] }), 'none');
  assert.equal(m.rowKind(undefined), 'none');
});

test('rowActions: chủ ⇒ Chuyển chủ; đang chuyển ⇒ Huỷ chuyển; thiếu settings:write ⇒ nút khoá nói vì sao; bản chiếu ⇒ không nút ghi', () => {
  assert.deepEqual(m.rowActions('own', true), { freeze: true, cancel: false });
  assert.deepEqual(m.rowActions('transferring', true), { freeze: false, cancel: true });
  assert.match(m.rowActions('own', false).locked, /settings:write/);
  assert.deepEqual(m.rowActions('replica', true), { freeze: false, cancel: false });
});

test('transferTarget + historyLines: đích lấy từ bước đóng băng gần nhất; huỷ ⇒ không còn đích; mới nhất trước', () => {
  const h1 = [{ op: 'freeze', to: 'kt-tiem-banh-a', at: '2026-11-08T14:05:00Z', actor: 'user:1' }, { op: 'cancel', at: '2026-11-08T16:30:00Z', actor: 'user:1', reason: 'chưa đối soát xong', from: { owner: SELF, state: 'transferring', epoch: 2 } }];
  assert.equal(m.transferTarget(h1), null);
  assert.equal(m.transferTarget([...h1, { op: 'freeze', to: 'kt-b' }]), 'kt-b');
  const l = m.historyLines(h1);
  assert.equal(l[0].title, 'Huỷ chuyển');
  assert.match(l[0].detail, /2026-11-08 16:30 · user:1 · "chưa đối soát xong"/);
  assert.equal(l[0].from, 'từ: đang chuyển · epoch 2');
  assert.equal(l[1].title, 'Đóng băng → kt-tiem-banh-a');
});

test('authorityError: lý do CONFLICT ⇒ câu + cách sửa + mã; lý do lạ ⇒ câu của máy chủ', () => {
  const e = m.authorityError({ code: 'CONFLICT', message: 'Không kích hoạt trục item được: OUTBOX_NOT_DRAINED', requestId: 'r-8c21', details: { reason: 'OUTBOX_NOT_DRAINED' } });
  assert.deepEqual(e, { message: 'Còn sự kiện của trục chưa giao xong.', hint: 'Mở Hộp thư kết nối, chờ gửi hết hoặc xử lý gói lỗi, rồi thử lại.', code: 'CONFLICT · OUTBOX_NOT_DRAINED', requestId: 'r-8c21' });
  assert.equal(m.authorityError({ code: 'CONFLICT', message: 'lạ', details: { reason: 'MOI_LA' } }).message, 'lạ');
  assert.equal(m.authorityError({}).code, 'INTERNAL_ERROR');
});

test('confirmMatches: chủ chốt xác nhận bằng MÃ TRỤC (xuyên suốt) — tên trục không thay được mã', () => {
  assert.equal(m.confirmMatches(' item ', 'item'), true);
  assert.equal(m.confirmMatches('Mặt hàng', 'item'), false);
  assert.equal(m.confirmMatches('ITEM', 'item'), false);
});

test('c1: mỗi dòng đúng loại, chủ, epoch, nút; trục đang chuyển hiện đích; lịch sử trục đầu tiên', () => {
  const html = ve({
    item: { data: g('local', SELF, 3, [{ op: 'freeze', to: 'kt-tiem-banh-a', at: '2026-11-08T14:05:00Z', actor: 'Lan' }, { op: 'cancel', at: '2026-11-08T16:30:00Z', actor: 'Lan' }]) },
    uom: { data: g('transferring', SELF, 2, [{ op: 'freeze', to: 'kt-tiem-banh-a', at: '2026-12-01T10:02:00Z', actor: 'Lan' }]) },
    partner: { data: g('replica', 'kt-tiem-banh-a', 6) },
    supplier: { data: g('replica', 'kiot-q1', 4) },
  });
  const it = row(html, 'item');
  assert.match(it, /data-kind="own"/); assert.match(it, /Chủ/); assert.match(it, /Chuyển chủ…/); assert.match(it, /\(bản cài này\)/); assert.match(it, /418 bản ghi/);
  const u = row(html, 'uom');
  assert.match(u, /data-kind="transferring"/); assert.match(u, /cake-tiem-banh-a → kt-tiem-banh-a/); assert.match(u, /Huỷ chuyển…/);
  const p = row(html, 'partner');
  assert.match(p, /Bản chiếu/); assert.ok(!/Chuyển chủ…|Huỷ chuyển…/.test(p), 'bản chiếu không có nút ghi');
  assert.match(html, /Lịch sử · Mặt hàng/); assert.match(html, /Huỷ chuyển<\/b><small>2026-11-08 16:30 · Lan/);
});

test('không có settings:write ⇒ nút khoá nói vì sao + cách mở (R-UX-8)', () => {
  const html = ve({ item: { data: g('local', SELF, 3) }, uom: { data: g('transferring', SELF, 2) }, partner: { data: g('replica', 'k', 1) }, supplier: { data: g('replica', 'k', 1) } }, false);
  const it = row(html, 'item');
  assert.match(it, /bz-locked/); assert.match(it, /disabled/); assert.match(it, /Cần quyền settings:write/);
});

test('bốn trạng thái + một trục lỗi không làm trắng trục khác (c7)', () => {
  assert.match(renderToStaticMarkup(h(DataAuthorityScreen, { axes: [], peers, canWrite: true, call: async () => ({}), initial: {} })), /Chưa có trục danh mục nào/);
  assert.match(ve({}), /Đang tải chủ dữ liệu…/);
  const deny = { error: { code: 'FORBIDDEN', message: 'x' } };
  assert.match(ve({ item: deny, uom: deny, partner: deny, supplier: deny }), /Bạn chưa có quyền xem chủ dữ liệu/);
  const down = { error: { code: 'INTERNAL_ERROR', message: 'hỏng', requestId: 'r-41f0' } };
  const err = ve({ item: down, uom: down, partner: down, supplier: down });
  assert.match(err, /Không đọc được chủ dữ liệu/); assert.match(err, /r-41f0/); assert.match(err, /Thử lại/);
  const mix = ve({ item: { data: g('local', SELF, 3) }, uom: { error: { code: 'CONFLICT', message: 'x', details: { reason: 'NO_AUTHORITY' } } }, partner: { data: g('replica', 'k', 1) }, supplier: { data: g('replica', 'k', 1) } });
  assert.match(row(mix, 'item'), /data-kind="own"/, 'trục khác vẫn hiện');
  assert.match(row(mix, 'uom'), /Trục chưa có chủ ở bản cài này\. Cách sửa: Khai trục trong ứng dụng trước\./);
});

test('CSS của màn: chỉ token, có bản điện thoại, chèn không cần HTML thô', () => {
  assert.ok(!/#[0-9a-fA-F]{3,8}\b/.test(AUTHORITY_CSS) && !/\brgba?\(/.test(AUTHORITY_CSS));
  assert.match(AUTHORITY_CSS, /@media \(max-width:640px\)/);
  assert.ok(!AUTHORITY_CSS.includes('"'), 'không có dấu nháy ⇒ render máy chủ không thoát ký tự');
  assert.match(renderToStaticMarkup(h(AuthorityStyles)), /^<style data-bz="authority">\s*\.bz-auth\{/);
});

// [2026-12-01 05:51 PM Johnny Chu - Chu Hoàng Anh] S007-I-6 lát 1b — Theo chủ mới (c6, L-98) từ core.sync.quarantine; trục lõi biết mà app chưa khai vẫn hiện
const q = (owner, epoch, at = '2026-12-01T10:12:00Z', reason = 'NOT_OWNER') => ({ id: at + owner + epoch, peer: 'kiot-q1', remoteId: '7781', version: 1, reason, pageOwner: owner ? { instance: owner, epoch } : null, at });

test('followSuggestion: chỉ NOT_OWNER mang chủ khác với epoch lớn hơn; nhiều chủ ⇒ epoch cao nhất; trang không có chủ ⇒ không đoán', () => {
  const rep = g('replica', 'kiot-q1', 4);
  assert.deepEqual(m.followSuggestion(rep, [q('kt-tiem-banh-a', 5, '2026-12-01T10:31:00Z'), q('kt-tiem-banh-a', 5, '2026-12-01T10:12:00Z')]), { to: 'kt-tiem-banh-a', ownerEpoch: 5, count: 2, since: '2026-12-01T10:12:00Z' });
  assert.equal(m.followSuggestion(rep, [q('kt-tiem-banh-a', 4)]), null, 'epoch không vượt ⇒ lõi sẽ trả EPOCH_NOT_AHEAD, không đề xuất');
  assert.equal(m.followSuggestion(rep, [q('kiot-q1', 9)]), null, 'cùng chủ đang tin');
  assert.equal(m.followSuggestion(rep, [q(null, 0)]), null, 'trang không mang meta.owner');
  assert.equal(m.followSuggestion(rep, [q('kt-tiem-banh-a', 5, undefined, 'STALE_EPOCH')]), null);
  assert.equal(m.followSuggestion(g('local', SELF, 3), [q('kt-tiem-banh-a', 5)]), null, 'chỉ bản chiếu theo chủ mới');
  assert.equal(m.followSuggestion(rep, [q('a', 5), q('b', 7)]).to, 'b');
});

test('mergeAxes: trục app khai giữ tên; trục lõi biết mà app chưa khai ⇒ thêm dòng, tên = mã', () => {
  assert.deepEqual(m.mergeAxes([{ axis: 'item', label: 'Mặt hàng' }], [{ axis: 'item' }, { axis: 'warehouse' }]), [{ axis: 'item', label: 'Mặt hàng' }, { axis: 'warehouse', label: 'warehouse' }]);
  assert.deepEqual(m.mergeAxes([{ axis: 'item', label: 'Mặt hàng' }], undefined), [{ axis: 'item', label: 'Mặt hàng' }]);
});

test('c1 + c6: bản chiếu bị cách ly ⇒ băng cảnh báo + nhãn "đã đổi chủ?" + nút Theo chủ mới; thiếu quyền ⇒ nút khoá; trục chỉ lõi biết vẫn hiện', () => {
  const init = { item: { data: g('local', SELF, 3) }, uom: { data: g('local', SELF, 2) }, partner: { data: g('replica', 'kt-tiem-banh-a', 6) }, supplier: { data: g('replica', 'kiot-q1', 4) }, warehouse: { data: g('replica', 'kiot-q1', 1) } };
  const iq = { supplier: [q('kt-tiem-banh-a', 5), q('kt-tiem-banh-a', 5, '2026-12-01T10:31:00Z')] };
  const vh = (canWrite) => renderToStaticMarkup(h(DataAuthorityScreen, { axes, peers, canWrite, call: async () => ({}), initial: init, initialQuarantine: iq, initialListed: [{ axis: 'warehouse' }] }));
  const html = vh(true);
  assert.match(html, /data-banner="supplier"[^>]*>[^]*?Nhà cung cấp đã đổi chủ\?[^]*?kt-tiem-banh-a[^]*?epoch 5[^]*?2 thay đổi đang bị cách ly/);
  assert.ok(!/data-banner="partner"/.test(html), 'bản chiếu không bị cách ly ⇒ không băng');
  const sup = row(html, 'supplier');
  assert.match(sup, /đã đổi chủ\?/); assert.match(sup, /Theo chủ mới…/);
  assert.match(row(html, 'warehouse'), /<b>warehouse<\/b>/);
  const ro = row(vh(false), 'supplier');
  assert.match(ro, /bz-locked/); assert.match(ro, /settings:write/);
});
