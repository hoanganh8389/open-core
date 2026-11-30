// [2026-11-30 12:33 PM Johnny Chu - Chu Hoàng Anh] S007-T-8 — bộ test âm cho MỘT đường action (đề bài §5.4): REST / MCP / giao diện / nhập đều đi runAction,
// nên mỗi ca ở đây chặn cho mọi đường vào. Đã có ở nơi khác (không lặp): huỷ giao dịch ⇒ không lọt outbox, cùng khoá khác nội dung (actions-runtime.test.mjs);
// RLS ở tầng CSDL (document-spine.test.mjs). Ở đây: chuyển trạng thái đồng thời · khoá idempotency theo đơn vị / người gọi · thu quyền rồi gửi lại khoá cũ ·
// chèn SQL qua danh sách · vượt đơn vị qua input · gọi qua MCP để lách quyền / khuôn.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import pg from 'pg';
import { z } from 'zod';
import { csdlMoi, themDonVi, nguoi, ma, skip } from './_csdl.mjs';

const url = await csdlMoi('oc_t_action_neg');
if (url) {
  const c0 = new pg.Client({ connectionString: url }); await c0.connect();
  try { await c0.query(readFileSync(new URL('./golden/0001_golden.sql', import.meta.url), 'utf8')); } finally { await c0.end(); }
}
const { runAction, defineAction } = await import('../dist/core/actions.js');
const { registerModulePermissions } = await import('../dist/core/auth.js');
const { documentListAction } = await import('../dist/core/document-search.js');
const py = await import('./golden/phieu-yeu-cau.mjs');
const { db } = await import('../dist/db/client.js');

registerModulePermissions('thu', [{ key: 'thu:xoa-so', label: 'Xoá sổ (thử)', risk: 'high' }]);
const nguy = defineAction({
  id: 'thu.so.xoa', title: 'Thao tác rủi ro cao (thử)', permission: 'thu:xoa-so', effect: 'read', idempotency: 'natural',
  input: z.object({}), output: z.object({ ok: z.boolean() }), expose: { mcp: true }, async handler() { return { ok: true }; },
});

let t1, t2, c;
before(async () => { if (!url) return; t1 = await themDonVi(url, 'neg-1'); t2 = await themDonVi(url, 'neg-2'); c = new pg.Client({ connectionString: url }); await c.connect(); });
after(async () => { await c?.end(); await db.destroy(); });
let k = 0;
const goi = (def, input, auth, extra = {}) => runAction(def, input, { auth, requestId: `r-neg-${++k}`, idempotencyKey: `neg-khoa-${String(k).padStart(4, '0')}`, ...extra });
const ghi = (t, id = 1) => nguoi(t, id, 'documents:read', 'documents:write');
const dem = async (q, p = []) => Number((await c.query(q, p)).rows[0].n);
const phieu = (title = 'Chị Thu') => ({ date: '2026-11-30', title, total: 1, meta: { nhomKhach: 'VIP', kenh: 'zalo' } });

test('chuyển trạng thái đồng thời: hai lệnh "gửi" cùng lúc ⇒ đúng một thắng, một dòng hoạt động', { skip }, async () => {
  const h = (await goi(py.createPhieu, phieu(), ghi(t1))).data;
  const r = await Promise.allSettled([goi(py.transitionPhieu, { docRef: h.docRef, verb: 'submit' }, ghi(t1)), goi(py.transitionPhieu, { docRef: h.docRef, verb: 'submit' }, ghi(t1))]);
  const ok = r.filter((x) => x.status === 'fulfilled');
  assert.equal(ok.length, 1, 'đúng một lệnh thắng');
  assert.equal(r.find((x) => x.status === 'rejected').reason.code, 'CONFLICT', 'lệnh thua báo xung đột, không im lặng ghi đè');
  assert.equal(await dem("SELECT count(*) n FROM document_activities WHERE doc_ref = $1 AND kind = 'transition'", [h.docRef]), 1);
});

test('khoá idempotency theo đơn vị: cùng khoá ở đơn vị khác chạy riêng, không nhận kết quả của đơn vị kia', { skip }, async () => {
  const key = { idempotencyKey: 'neg-dung-chung-01' };
  await goi(py.createPhieu, phieu('Khoá chung'), ghi(t1), key);
  const b = await goi(py.createPhieu, phieu('Khoá chung'), ghi(t2), key);
  assert.notEqual(b.meta.idempotency, 'replayed', 'đơn vị khác ⇒ chạy riêng');
  assert.equal(await dem("SELECT count(*) n FROM business_documents WHERE title = 'Khoá chung' AND tenant_id = $1", [t2]), 1);
});

// [2026-11-30 05:12 PM Johnny Chu - Chu Hoàng Anh] S007-T-8 — chủ chốt: khoá theo (đơn vị, action, khoá) như chuẩn §8; khác người gọi ⇒ IDEMPOTENCY_CONFLICT (không phát lại phản hồi của người kia).
test('khoá idempotency theo người gọi: người khác cùng đơn vị dùng trùng khoá ⇒ không nhận phản hồi của người kia', { skip }, async () => {
  const key = { idempotencyKey: 'neg-nguoi-goi-01' };
  await goi(py.createPhieu, phieu('Khoá người gọi'), ghi(t1, 1), key);
  const r = await ma(goi(py.createPhieu, phieu('Khoá người gọi'), ghi(t1, 2), key));
  assert.equal(r, 'IDEMPOTENCY_CONFLICT', 'người khác dùng trùng khoá ⇒ báo xung đột, không phát lại');
  assert.equal(await dem("SELECT count(*) n FROM business_documents WHERE title = 'Khoá người gọi' AND tenant_id = $1", [t1]), 1, 'không tạo thêm');
  assert.equal((await goi(py.createPhieu, phieu('Khoá người gọi'), ghi(t1, 1), key)).meta.idempotency, 'replayed', 'chính người đó gửi lại vẫn phát lại');
});

test('thu quyền rồi gửi lại khoá cũ ⇒ FORBIDDEN, không trả lại kết quả đã lưu', { skip }, async () => {
  const key = { idempotencyKey: 'neg-thu-quyen-01' };
  await goi(py.createPhieu, phieu('Trước khi thu quyền'), ghi(t1, 3), key);
  assert.equal(await ma(goi(py.createPhieu, phieu('Trước khi thu quyền'), nguoi(t1, 3, 'documents:read'), key)), 'FORBIDDEN');
  assert.equal(await ma(goi(py.createPhieu, phieu('Trước khi thu quyền'), null, key)), 'UNAUTHORIZED');
});

test('chèn SQL qua danh sách: cột sắp / lọc lạ bị chặn bằng khuôn; giá trị lạ chỉ là dữ liệu; bảng còn nguyên', { skip }, async () => {
  await goi(py.createPhieu, phieu('Dữ liệu thật'), ghi(t1));
  const xem = nguoi(t1, 1, 'documents:read');
  const truoc = await dem('SELECT count(*) n FROM business_documents');
  assert.equal(await ma(goi(documentListAction, { sort: 'doc_no; DROP TABLE business_documents --' }, xem)), 'VALIDATION_ERROR');
  assert.equal(await ma(goi(documentListAction, { 'f.tenant_id.eq': t2 }, xem)), 'VALIDATION_ERROR', 'không lọc theo cột không khai — không vượt đơn vị bằng bộ lọc');
  assert.equal(await ma(goi(documentListAction, { 'f.doc_no.eq) OR (1=1': 'x' }, xem)), 'VALIDATION_ERROR');
  for (const v of ["' OR 1=1 --", "x'); DROP TABLE business_documents; --", '%']) {
    const r = (await goi(documentListAction, { q: v }, xem)).data;
    assert.ok(Array.isArray(r.data), `q=${v} chạy như dữ liệu`);
    const f = (await goi(documentListAction, { 'f.doc_no.eq': v }, xem)).data;
    assert.equal(f.data.length, 0, `f.doc_no.eq=${v} không khớp gì`);
  }
  assert.equal(await dem('SELECT count(*) n FROM business_documents'), truoc, 'bảng còn nguyên');
});

test('vượt đơn vị qua input: tenantId trong thân bị bỏ; thao tác trên chứng từ của đơn vị khác ⇒ NOT_FOUND', { skip }, async () => {
  const h = (await goi(py.createPhieu, phieu('Của đơn vị 1'), ghi(t1))).data;
  const lach = (await goi(py.createPhieu, { ...phieu('Lách đơn vị'), tenantId: t1, tenant_id: t1 }, ghi(t2))).data;
  assert.equal((await c.query('SELECT tenant_id::text t FROM business_documents WHERE doc_ref = $1 AND title = $2', [lach.docRef, 'Lách đơn vị'])).rows[0].t, t2, 'ghi vào đơn vị của người gọi');
  assert.equal(await ma(goi(py.transitionPhieu, { docRef: h.docRef, verb: 'submit' }, ghi(t2))), 'NOT_FOUND');
  assert.equal(await ma(goi(py.notePhieu, { docRef: h.docRef, body: 'chen' }, ghi(t2))), 'NOT_FOUND');
  assert.equal(await dem("SELECT count(*) n FROM document_activities WHERE doc_ref = $1 AND kind IN ('transition', 'note')", [h.docRef]), 0);
});

test('gọi qua MCP để lách: cùng quyền, cùng khuôn; quyền rủi ro cao trợ lý không làm thay; bằng chứng ghi là AI thay người', { skip }, async () => {
  const via = { via: 'mcp:thu' };
  assert.equal(await ma(goi(py.createPhieu, phieu('MCP'), nguoi(t1, 1, 'documents:read'), via)), 'FORBIDDEN', 'thiếu quyền ghi ⇒ MCP cũng không ghi');
  assert.equal(await ma(goi(py.createPhieu, { ...phieu('MCP'), total: -5 }, ghi(t1), via)), 'ZOD', 'khuôn input y như REST');
  assert.equal(await ma(goi(nguy, {}, nguoi(t1, 1, 'thu:xoa-so'), via)), 'FORBIDDEN', 'quyền rủi ro cao: trợ lý không làm thay');
  assert.equal(await ma(goi(nguy, {}, nguoi(t1, 1, 'thu:xoa-so'))), 'OK', 'chính người dùng thì làm được');
  const r = await goi(py.createPhieu, phieu('MCP hợp lệ'), ghi(t1), { ...via, idempotencyKey: 'neg-mcp-ok-01' });
  assert.ok(r.data.docRef);
  const ev = (await c.query("SELECT actor, actor_kind, on_behalf_of FROM audit_logs WHERE idempotency_key = 'neg-mcp-ok-01'")).rows[0];
  assert.deepEqual(ev, { actor: 'user:1', actor_kind: 'ai', on_behalf_of: 'user:1' });
});
