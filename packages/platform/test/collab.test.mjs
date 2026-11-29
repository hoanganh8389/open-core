// [2026-11-29 03:06 PM Johnny Chu - Chu Hoàng Anh] S005-F7-2 — cộng tác chạy thật: giao việc trên thực thể + chứng từ (quyền theo bản ghi, báo người được giao,
// ghi vào hoạt động), "Việc của tôi" (quá hạn lên đầu), xong / huỷ chỉ người được giao hoặc người giao; @nhắc trong ghi chú ⇒ thông báo (bỏ chính mình,
// không gửi lại); bản ghi phải có thật; đơn vị khác không thấy việc.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import pg from 'pg';
import { csdlMoi, themDonVi, nguoi, ma, skip } from './_csdl.mjs';

const url = await csdlMoi('oc_t_collab');
if (url) {
  const c0 = new pg.Client({ connectionString: url }); await c0.connect();
  try { await c0.query(readFileSync(new URL('./golden/0001_golden.sql', import.meta.url), 'utf8')); } finally { await c0.end(); }
}
const { runAction } = await import('../dist/core/actions.js');
const C = await import('../dist/entity/collab.js');
const { documentNoteAction } = await import('../dist/entity/document-screen.js');
const nk = await import('./golden/nhom-khach.mjs');
const py = await import('./golden/phieu-yeu-cau.mjs');
const { db } = await import('../dist/db/client.js');

let t1, t2, c;
before(async () => { if (!url) return; t1 = await themDonVi(url, 'collab-1'); t2 = await themDonVi(url, 'collab-2'); c = new pg.Client({ connectionString: url }); await c.connect();
  // người dùng thật của đơn vị 1 (users.id 1..5); id 6 đã nghỉ
  for (const [id, on] of [[1, true], [2, true], [3, true], [4, true], [5, true], [6, false]]) {
    await c.query("INSERT INTO users (id, tenant_id, email, full_name, password_hash, role, is_active) VALUES ($1, $2, $3, $3, 'x', 'staff', $4)", [id, t1, `u${id}@collab.vn`, on]);
  }
});
after(async () => { await c?.end(); await db.destroy(); });
let k = 0;
const goi = (def, input, auth) => runAction(def, input, { auth, requestId: `r-co-${++k}`, idempotencyKey: `co-khoa-${String(k).padStart(4, '0')}` });
const lan = (t = t1) => nguoi(t, 1, 'documents:read', 'documents:write');
const hung = () => nguoi(t1, 2, 'documents:read', 'documents:write');
const xem = () => nguoi(t1, 3, 'documents:read');
const thongBao = async (userId) => (await c.query('SELECT source, title, link FROM notifications WHERE recipient_user_id = $1 ORDER BY id', [userId])).rows;

test('@nhắc: tách người được nhắc (bỏ chính mình, không trùng); đường dẫn bản ghi', () => {
  assert.deepEqual(C.mentionsIn('Nhờ @user:2 và @user:3, cc @user:2, mình là @user:1', 'user:1'), ['2', '3']);
  assert.equal(C.refLink('golden.nhom-khach:5'), '/app/golden/nhom-khach/5');
  assert.equal(C.refLink('golden.phieu-yeu-cau:YC-2026-0001'), '/app/golden/phieu-yeu-cau/YC-2026-0001');
});

test('giao việc trên thực thể: quyền theo bản ghi, báo người được giao, ghi hoạt động; Việc của tôi quá hạn lên đầu; xong chỉ người liên quan', { skip }, async () => {
  const a = (await goi(nk.createNhomKhach, { code: 'VIP', name: 'Khách VIP' }, lan())).data;
  const ref = `golden.nhom-khach:${a.id}`;
  assert.equal(await ma(goi(C.taskCreateAction, { ref, title: 'x', assignee: '2' }, xem())), 'FORBIDDEN', 'chỉ xem ⇒ không giao việc');
  assert.equal(await ma(goi(C.taskCreateAction, { ref: 'golden.nhom-khach:999999', title: 'x', assignee: '2' }, lan())), 'NOT_FOUND');
  assert.equal(await ma(goi(C.taskCreateAction, { ref, title: 'x', assignee: '99' }, lan())), 'VALIDATION_ERROR', 'người lạ');
  assert.equal(await ma(goi(C.taskCreateAction, { ref, title: 'x', assignee: '6' }, lan())), 'VALIDATION_ERROR', 'người đã nghỉ');
  const t = (await goi(C.taskCreateAction, { ref, title: 'Gọi xác nhận địa chỉ giao', assignee: '2', due: '2026-11-29' }, lan())).data;
  await goi(C.taskCreateAction, { ref, title: 'Việc quá hạn', assignee: '2', due: '2020-01-01' }, lan());
  await goi(C.taskCreateAction, { ref, title: 'Việc không hạn', assignee: '2' }, lan());
  assert.deepEqual((await thongBao(2)).map((n) => [n.source, n.title, n.link]).slice(0, 1), [['core.task', 'Việc mới: Gọi xác nhận địa chỉ giao', `/app/golden/nhom-khach/${a.id}`]]);
  const mine = (await goi(C.myTasksAction, {}, hung())).data.tasks;
  assert.deepEqual(mine.map((x) => [x.title, x.overdue]), [['Việc quá hạn', true], ['Gọi xác nhận địa chỉ giao', mine[1].overdue], ['Việc không hạn', false]]);
  assert.equal((await goi(C.myTasksAction, {}, lan())).data.tasks.length, 0, 'người giao không thấy ở Việc của tôi');
  assert.equal(await ma(goi(C.taskCompleteAction, { id: t.id }, xem())), 'FORBIDDEN', 'người ngoài không đóng được');
  assert.equal((await goi(C.taskCompleteAction, { id: t.id }, hung())).data.status, 'done');
  assert.equal(await ma(goi(C.taskCompleteAction, { id: t.id }, hung())), 'CONFLICT', 'đã đóng');
  const acts = (await goi(nk.NhomKhach.actions.activities, { id: a.id }, xem())).data.activities.filter((x) => x.kind === 'system').map((x) => x.data.event);
  assert.deepEqual(acts, ['task.created', 'task.created', 'task.created', 'task.done']);
  assert.deepEqual((await goi(C.refTasksAction, { ref }, xem())).data.tasks.map((x) => x.status), ['done', 'open', 'open']);
});

test('chứng từ: giao việc (documents:write), hoạt động chứng từ ghi system; @nhắc trong ghi chú chứng từ + thực thể ⇒ thông báo, gửi lại không trùng', { skip }, async () => {
  const h = (await goi(py.createPhieu, { date: '2026-11-29', title: 'Chị Thu', total: 1, meta: { nhomKhach: 'VIP', kenh: 'zalo' } }, lan())).data;
  await goi(C.taskCreateAction, { ref: h.docRef, title: 'Xuất kho trước 12h', assignee: '3' }, lan());
  const sys = (await c.query("SELECT data FROM document_activities WHERE doc_ref = $1 AND kind = 'system'", [h.docRef])).rows.map((r) => r.data.event);
  assert.deepEqual(sys, ['task.created']);
  await goi(documentNoteAction, { docRef: h.docRef, body: 'Nhờ @user:4 gọi khách, @user:1 theo dõi, @user:99 @user:6' }, lan());
  await goi(documentNoteAction, { docRef: h.docRef, body: 'Nhờ @user:4 gọi khách, @user:1 theo dõi, @user:99 @user:6' }, lan());
  assert.deepEqual((await thongBao(4)).map((n) => [n.source, n.link]), [['core.mention', `/app/golden/phieu-yeu-cau/${h.docRef.split(':')[1]}`]], 'một thông báo, không trùng');
  assert.equal((await thongBao(1)).length, 0, 'không tự báo mình');
  assert.equal((await thongBao(6)).length, 0, 'người đã nghỉ không nhận');
  const a = (await goi(nk.createNhomKhach, { code: 'SI', name: 'Khách sỉ' }, lan())).data;
  await goi(nk.NhomKhach.actions.note, { id: a.id, body: '@user:5 xem giúp chiết khấu' }, lan());
  assert.equal((await thongBao(5))[0].title, 'user:1 nhắc bạn ở Nhóm khách ' + a.id);
});

test('đơn vị khác không thấy việc (RLS)', { skip }, async () => {
  const app = new pg.Client({ connectionString: url }); await app.connect();
  try {
    await app.query('SET ROLE oc_app'); await app.query("SELECT set_config('bizcity.tenant_id', $1, false)", [t2]);
    assert.equal((await app.query('SELECT count(*)::int n FROM entity_tasks')).rows[0].n, 0);
  } finally { await app.end(); }
  assert.equal((await goi(C.myTasksAction, {}, nguoi(t2, 2, 'documents:read'))).data.tasks.length, 0);
});
