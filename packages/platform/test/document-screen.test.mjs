// [2026-11-29 02:28 PM Johnny Chu - Chu Hoàng Anh] S005-F3-3 — màn chứng từ chạy thật: defineDocumentScreen (khai sai bị chặn), metadata qua core.meta.screens
// (lọc sẵn loại, nút lập theo quyền), core.document.detail trả nút workflow ĐÚNG người gọi (tách nhiệm: người lập không thấy "Duyệt"), lý do bắt buộc,
// chuyển qua core.document.transition, ghi chú qua core.document.note, chuỗi chứng từ từ document_links, menu gộp màn thực thể + chứng từ.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import pg from 'pg';
import { csdlMoi, themDonVi, nguoi, ma, skip } from './_csdl.mjs';

const url = await csdlMoi('oc_t_doc_screen');
if (url) {
  const c0 = new pg.Client({ connectionString: url }); await c0.connect();
  try { await c0.query(readFileSync(new URL('./golden/0001_golden.sql', import.meta.url), 'utf8')); } finally { await c0.end(); }
}
const { runAction } = await import('../dist/core/actions.js');
const { documents } = await import('../dist/core/documents.js');
const { defineDocumentType } = await import('../dist/core/document-spine.js');
const DS = await import('../dist/entity/document-screen.js');
const { screensMetaAction, menuMetaAction } = await import('../dist/entity/screen.js');
const g = await import('./golden/man-hinh.mjs');
const py = await import('./golden/phieu-yeu-cau.mjs');
const { db } = await import('../dist/db/client.js');

let t1;
before(async () => { if (url) t1 = await themDonVi(url, 'docscr-1'); });
after(async () => { await db.destroy(); });
let k = 0;
const goi = (def, input, auth) => runAction(def, input, { auth, requestId: `r-ds-${++k}`, idempotencyKey: `ds-khoa-${String(k).padStart(4, '0')}` });
const lap = () => nguoi(t1, 1, 'documents:read', 'documents:write', 'payments:approve');
const duyet = () => nguoi(t1, 2, 'documents:read', 'documents:write', 'payments:approve');
const loi = (fn) => { try { fn(); return 'OK'; } catch (e) { return e.message; } };

test('defineDocumentScreen: loại phản chiếu / cột lạ / create không phải ghi bị chặn', () => {
  defineDocumentType({ type: 'thu.phan-chieu', label: 'Phản chiếu', mirror: { statuses: { moi: 'draft' } } });
  assert.match(loi(() => DS.defineDocumentScreen({ type: 'thu.phan-chieu' })), /loại phản chiếu/);
  assert.match(loi(() => DS.defineDocumentScreen({ type: py.PhieuYeuCau.type, columns: ['gia'] })), /SC-ENT-4/);
  assert.match(loi(() => DS.defineDocumentScreen({ type: py.PhieuYeuCau.type, create: { ...py.createPhieu, effect: 'read' } })), /action ghi/);
});

test('metadata màn chứng từ: lọc sẵn loại, cột chứng từ, trạng thái từ workflow, nút lập theo quyền; menu gộp hai loại màn', { skip }, async () => {
  const m = (await goi(screensMetaAction, { key: py.PhieuYeuCau.type }, lap())).data.screens[0];
  assert.deepEqual([m.kind, m.list.action, m.list.fixed], ['document', 'core.document.list', { 'f.doc_type.eq': 'golden.phieu-yeu-cau' }]);
  assert.deepEqual(m.list.columns.map((c) => c.name), ['doc_no', 'doc_date', 'title', 'partner_ref', 'status_raw', 'total']);
  assert.deepEqual(Object.keys(m.detail.document.states), ['draft', 'pending', 'approved', 'void']);
  assert.equal(m.actions[0].id, 'golden.phieu-yeu-cau.create');
  const chiXem = (await goi(screensMetaAction, { key: py.PhieuYeuCau.type }, nguoi(t1, 3, 'documents:read'))).data.screens[0];
  assert.deepEqual(chiXem.actions, []);
  const menu = (await goi(menuMetaAction, {}, lap())).data.groups.find((x) => x.group === 'ban-hang');
  assert.deepEqual(menu.items.map((i) => i.screen), ['golden.nhom-khach', 'golden.phieu-yeu-cau']);
});

test('chi tiết: nút workflow đúng người gọi + tách nhiệm; lý do bắt buộc; chuyển + ghi chú; chuỗi chứng từ', { skip }, async () => {
  const h = (await goi(py.createPhieu, { date: '2026-11-29', title: 'Chị Thu đặt hàng', total: 1250000, meta: { nhomKhach: 'VIP', kenh: 'fanpage' } }, lap())).data;
  const d0 = (await goi(DS.documentDetailAction, { docRef: h.docRef }, lap())).data;
  assert.deepEqual(d0.transitions.map((t) => [t.verb, t.requiresReason]), [['submit', false], ['cancel', true]]);
  assert.equal(d0.statusLabel, 'Nháp');
  assert.equal(await ma(goi(DS.documentTransitionAction, { docRef: h.docRef, verb: 'cancel' }, lap())), 'VALIDATION_ERROR', 'huỷ thiếu lý do');
  await goi(DS.documentTransitionAction, { docRef: h.docRef, verb: 'submit' }, lap());
  const nguoiLap = (await goi(DS.documentDetailAction, { docRef: h.docRef }, lap())).data;
  assert.equal(nguoiLap.transitions.some((t) => t.verb === 'approve'), false, 'người lập không thấy nút duyệt phiếu của mình (tách nhiệm)');
  const nguoiDuyet = (await goi(DS.documentDetailAction, { docRef: h.docRef }, duyet())).data;
  assert.deepEqual(nguoiDuyet.transitions.map((t) => t.verb), ['approve', 'reject']);
  assert.equal(await ma(goi(DS.documentTransitionAction, { docRef: h.docRef, verb: 'approve' }, lap())), 'FORBIDDEN');
  await goi(DS.documentTransitionAction, { docRef: h.docRef, verb: 'approve' }, duyet());
  await goi(DS.documentNoteAction, { docRef: h.docRef, body: 'Khách hẹn nhận chiều mai' }, lap());
  await db.transaction().execute((trx) => documents.link(trx, t1, 'cake.order_request:01JD0000000000000000000000', h.docRef, 'source'));
  const d = (await goi(DS.documentDetailAction, { docRef: h.docRef }, duyet())).data;
  assert.deepEqual([d.header.status, d.statusLabel, d.transitions.length], ['approved', 'Đã duyệt', 0]);
  assert.deepEqual(d.activities.map((a) => a.kind), ['create', 'transition', 'transition', 'note']);
  assert.deepEqual(d.chain.map((l) => [l.from, l.role, l.to]), [['cake.order_request:01JD0000000000000000000000', 'source', h.docRef]]);
  assert.equal(d.canNote, true);
  assert.equal((await goi(DS.documentDetailAction, { docRef: h.docRef }, nguoi(t1, 4, 'documents:read'))).data.canNote, false);
});
