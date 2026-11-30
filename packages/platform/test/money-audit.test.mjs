// [2026-11-29 11:33 PM Johnny Chu - Chu Hoàng Anh] R-MONEY-11 §3b luật 3 — đối soát chứng từ ĐÃ ghi: lỗi ra đủ trường lần dấu (số chứng từ, link, lệch),
// ghi việc "Sửa lệch tiền" giao người lập + thông báo + một dòng Hoạt động; chạy lại không tạo trùng; chứng từ khớp không báo; loại chưa khai nguồn dòng ⇒ lỗi rõ.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import pg from 'pg';
import { csdlMoi, themDonVi, nguoi, ma, skip } from './_csdl.mjs';

const url = await csdlMoi('oc_t_money_audit');
if (url) {
  const c0 = new pg.Client({ connectionString: url }); await c0.connect();
  try { await c0.query(readFileSync(new URL('./golden/0001_golden.sql', import.meta.url), 'utf8')); } finally { await c0.end(); }
}
const { runAction } = await import('../dist/core/actions.js');
const { registerDocumentLines } = await import('../dist/core/money-invariants.js');
const A = await import('../dist/entity/money-audit.js');
const py = await import('./golden/phieu-yeu-cau.mjs');
const { db } = await import('../dist/db/client.js');

let t1, c;
const lines = new Map(); // docRef → dòng giả (bảng dòng là của app)
registerDocumentLines('golden.phieu-yeu-cau', async (_tx, _t, refs) => new Map(refs.filter((r) => lines.has(r)).map((r) => [r, lines.get(r)])));
before(async () => { if (!url) return; t1 = await themDonVi(url, 'maudit-1'); c = new pg.Client({ connectionString: url }); await c.connect();
  for (const id of [1, 2]) await c.query("INSERT INTO users (id, tenant_id, email, full_name, password_hash, role, is_active) VALUES ($1, $2, $3, $3, 'x', 'staff', true)", [id, t1, `u${id}@maudit.vn`]);
});
after(async () => { await c?.end(); await db.destroy(); });
let k = 0;
const goi = (def, input, auth) => runAction(def, input, { auth, requestId: `r-ma-${++k}`, idempotencyKey: `ma-khoa-${String(k).padStart(4, '0')}` });
const lan = () => nguoi(t1, 1, 'documents:read', 'documents:write');
const ke = () => nguoi(t1, 2, 'documents:read', 'documents:write');

test('đối soát: chứng từ lệch ⇒ lỗi đủ trường; giao việc + Hoạt động + thông báo; chạy lại không trùng', { skip }, async () => {
  const lech = (await goi(py.createPhieu, { date: '2026-11-29', title: 'Lệch', total: 1250000, meta: { nhomKhach: 'VIP', kenh: 'zalo' } }, lan())).data;
  const khop = (await goi(py.createPhieu, { date: '2026-11-29', title: 'Khớp', total: 300, meta: { nhomKhach: 'VIP', kenh: 'zalo' } }, lan())).data;
  lines.set(lech.docRef, [{ key: 'l1', index: 1, amount: '1000000' }, { key: 'l2', index: 2, amount: '249999' }]);
  lines.set(khop.docRef, [{ key: 'l1', index: 1, amount: '100' }, { key: 'l2', index: 2, amount: '200' }]);

  const r = (await goi(A.moneyAuditAction, { type: 'golden.phieu-yeu-cau' }, ke())).data;
  assert.equal(r.checked, 2);
  assert.equal(r.findings.length, 1, 'chỉ chứng từ lệch: ' + JSON.stringify(r.findings.map((x) => x.message)));
  const f = r.findings[0];
  assert.equal(f.docRef, lech.docRef); assert.equal(f.docNo, lech.docNo);
  assert.equal(f.rule, 'R-MONEY-11.lines-total');
  assert.equal(f.diff, '-1'); assert.equal(f.expected, '1250000'); assert.equal(f.actual, '1249999');
  assert.match(f.link, /^\/app\/golden\/phieu-yeu-cau\//);
  assert.match(f.message, new RegExp(lech.docNo));
  assert.ok(f.details.remedy, 'có cách sửa');
  assert.equal((await c.query('SELECT count(*)::int n FROM entity_tasks WHERE tenant_id = $1', [t1])).rows[0].n, 0, 'đọc không ghi gì');

  const w = (await goi(A.moneyAuditRecordAction, { type: 'golden.phieu-yeu-cau' }, ke())).data;
  assert.deepEqual([w.recorded, w.alreadyOpen, w.unassigned.length], [1, 0, 0]);
  const tasks = (await c.query('SELECT ref, title, assignee_user_id::text a, status FROM entity_tasks WHERE tenant_id = $1', [t1])).rows;
  assert.deepEqual(tasks.map((x) => [x.ref, x.a, x.status]), [[lech.docRef, '1', 'open']], 'giao người lập');
  assert.match(tasks[0].title, /^Sửa lệch tiền: /);
  const acts = (await c.query("SELECT data FROM document_activities WHERE tenant_id = $1 AND doc_ref = $2 AND kind = 'system'", [t1, lech.docRef])).rows.map((x) => x.data);
  assert.equal(acts.filter((d) => d.event === 'money.audit.finding').length, 1);
  assert.equal(acts.find((d) => d.event === 'money.audit.finding').diff, '-1');
  const nb = (await c.query("SELECT title, link FROM notifications WHERE recipient_user_id = 1 AND source = 'core.money'")).rows;
  assert.deepEqual(nb.map((n) => n.link), [f.link]);

  const w2 = (await goi(A.moneyAuditRecordAction, { type: 'golden.phieu-yeu-cau' }, ke())).data;
  assert.deepEqual([w2.recorded, w2.alreadyOpen], [0, 1], 'chạy lại không tạo trùng');
  assert.equal((await c.query('SELECT count(*)::int n FROM entity_tasks WHERE tenant_id = $1', [t1])).rows[0].n, 1);

  const p = (await goi(A.moneyAuditAction, { type: 'golden.phieu-yeu-cau', limit: 1 }, ke())).data;
  assert.equal(p.checked, 1); assert.ok(p.next, 'có lượt sau');
});

test('loại chứng từ không có ⇒ NOT_FOUND; chỉ xem thì không ghi việc', { skip }, async () => {
  assert.equal(await ma(goi(A.moneyAuditAction, { type: 'golden.khong-co' }, ke())), 'NOT_FOUND');
  assert.equal(await ma(goi(A.moneyAuditRecordAction, { type: 'golden.phieu-yeu-cau' }, nguoi(t1, 2, 'documents:read'))), 'FORBIDDEN');
});
