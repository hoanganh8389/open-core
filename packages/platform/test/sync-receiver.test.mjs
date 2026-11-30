// [2026-11-30 07:30 PM Johnny Chu - Chu Hoàng Anh] S007-T-10 phần 2 — sổ nhận đồng bộ chạy thật trên Postgres (0014): trang áp đúng (thêm / sửa / bia mộ),
// gửi lặp và sai thứ tự không áp hai lần, dòng cũ không hồi sinh bản ghi đã xoá, sai chủ / epoch ⇒ cách ly một lần, trang sai khuôn bị chặn,
// lỗi ở onApply ⇒ cả trang huỷ và con trỏ đứng yên, trang rỗng giữ con trỏ, đơn vị khác không thấy.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { csdlMoi, themDonVi, ma, skip } from './_csdl.mjs';

const url = await csdlMoi('oc_t_sync_recv');
const { syncReceiver } = await import('../dist/core/sync/receiver.js');
const { db } = await import('../dist/db/client.js');

let t1, t2, c;
const tx = (fn) => db.transaction().execute(fn);
const SRC = { peer: 'ketoan-1', axis: 'items' };
const OWNER = { instance: 'ketoan-1', epoch: 2 };
before(async () => {
  if (!url) return;
  t1 = await themDonVi(url, 'sync-1'); t2 = await themDonVi(url, 'sync-2');
  c = new pg.Client({ connectionString: url }); await c.connect();
  // trục items của t1 là bản chiếu, chủ ketoan-1 epoch 2 (chuyển chủ là việc S007-T-11 — ở đây đặt thẳng)
  for (const t of [t1, t2]) await c.query("INSERT INTO data_authority (tenant_id, axis, owner_instance, epoch, state) VALUES ($1, 'items', 'ketoan-1', 2, 'replica')", [t]);
});
after(async () => { await c?.end(); await db.destroy(); });

const row = (id, version, deleted = false, data = {}) => ({ id, version, updated_at: new Date(version).toISOString(), deleted, data });
const page = (rows, cursor, has_more = false, owner = OWNER) => ({ data: rows, meta: { cursor, as_of: '2026-11-30T12:00:00.000Z', has_more, ...(owner ? { owner } : {}) } });
const inbox = async (t = t1) => (await c.query('SELECT remote_id, version::int v, deleted, owner_unverified u FROM sync_inbox WHERE tenant_id = $1 ORDER BY remote_id', [t])).rows;
const cur = async (t = t1) => (await c.query("SELECT cursor, pages::int FROM sync_cursors WHERE tenant_id = $1 AND peer_instance = 'ketoan-1' AND axis = 'items'", [t])).rows[0];

test('áp trang: thêm / sửa / bia mộ; lặp và sai thứ tự không áp hai lần; dòng cũ không hồi sinh; con trỏ tiến cùng giao dịch', { skip }, async () => {
  const seen = [];
  const onApply = async (_tx, _t, r, a) => { seen.push(`${a}:${r.id}@${r.version}`); };
  const a = await tx((trx) => syncReceiver.applyPage(trx, t1, SRC, page([row('A', 10), row('B', 10)], 'c1', true), { onApply }));
  assert.deepEqual([a.applied, a.cursor, a.done], [{ insert: 2, update: 0, tombstone: 0 }, 'c1', false]);
  // trang 2: A sửa, B xoá, A gửi lặp trong cùng trang (bản cũ) ⇒ bỏ
  const b = await tx((trx) => syncReceiver.applyPage(trx, t1, SRC, page([row('A', 11), row('B', 12, true), row('A', 10)], 'c2'), { onApply }));
  assert.deepEqual([b.applied, b.skipped], [{ insert: 0, update: 1, tombstone: 1 }, { STALE: 1, DUPLICATE: 0 }]);
  // gửi lại nguyên trang 2 (mạng chập chờn) ⇒ không áp gì thêm
  const again = await tx((trx) => syncReceiver.applyPage(trx, t1, SRC, page([row('A', 11), row('B', 12, true)], 'c2'), { onApply }));
  assert.deepEqual([again.applied, again.skipped], [{ insert: 0, update: 0, tombstone: 0 }, { STALE: 0, DUPLICATE: 2 }]);
  // B bản cũ đến muộn sau bia mộ ⇒ không hồi sinh
  const late = await tx((trx) => syncReceiver.applyPage(trx, t1, SRC, page([row('B', 11)], 'c3'), { onApply }));
  assert.equal(late.skipped.STALE, 1);
  assert.deepEqual(await inbox(), [{ remote_id: 'A', v: 11, deleted: false, u: false }, { remote_id: 'B', v: 12, deleted: true, u: false }]);
  assert.deepEqual(seen, ['insert:A@10', 'insert:B@10', 'update:A@11', 'tombstone:B@12'], 'onApply chỉ chạy cho dòng thật sự áp');
  assert.deepEqual(await cur(), { cursor: 'c3', pages: 4 });
  // trang rỗng ⇒ giữ con trỏ
  const empty = await tx((trx) => syncReceiver.applyPage(trx, t1, SRC, page([], 'z9')));
  assert.deepEqual([empty.cursor, empty.done], ['c3', true]);
  assert.equal((await cur()).cursor, 'c3');
  assert.equal((await inbox(t2)).length, 0, 'đơn vị khác không thấy');
});

test('sai chủ / sai epoch ⇒ cách ly một lần, không ghi bản chiếu; feed chưa có owner ⇒ áp nhưng đánh dấu', { skip }, async () => {
  const s = { peer: 'ketoan-1', axis: 'items' };
  // [2026-11-30 09:15 PM Johnny Chu - Chu Hoàng Anh] S007-T-10 phần 2 — ADR-0003 §2.6: dừng tại dòng cách ly đầu tiên, dòng sau không xử lý, con trỏ không tiến
  const r1 = await tx((trx) => syncReceiver.applyPage(trx, t2, s, page([row('X', 5), row('X2', 5)], 'q1', false, { instance: 'ketoan-1', epoch: 1 })));
  assert.deepEqual([r1.blockedAt, r1.quarantined, r1.cursor, r1.done], ['X', 1, null, false], 'dừng ở X, không chạm X2, con trỏ không tiến');
  assert.equal(await cur(t2), undefined, 'chưa có con trỏ');
  const r2 = await tx((trx) => syncReceiver.applyPage(trx, t2, s, page([row('X', 5)], 'q1', false, { instance: 'ketoan-1', epoch: 1 })));
  const r3 = await tx((trx) => syncReceiver.applyPage(trx, t2, s, page([row('Y', 5)], 'q2', false, { instance: 'kiot-1', epoch: 2 })));
  assert.deepEqual([r1.quarantined, r2.quarantined, r3.quarantined], [1, 1, 1]);
  const q = await tx((trx) => syncReceiver.quarantine(trx, t2, s));
  assert.deepEqual(q.map((x) => [x.remoteId, x.reason]), [['X', 'STALE_EPOCH'], ['Y', 'NOT_OWNER']], 'gửi lại không tạo dòng cách ly thứ hai; X2 chưa bị xét');
  assert.equal((await inbox(t2)).length, 0, 'dòng cách ly không vào bản chiếu');
  const u = await tx((trx) => syncReceiver.applyPage(trx, t2, s, page([row('Z', 7)], 'q3', false, null)));
  assert.equal(u.ownerUnverified, true);
  assert.deepEqual(await inbox(t2), [{ remote_id: 'Z', v: 7, deleted: false, u: true }]);
});

test('lỗi ở onApply ⇒ cả trang huỷ, con trỏ đứng yên; trang sai khuôn / nguồn sai ⇒ VALIDATION_ERROR', { skip }, async () => {
  const s = { peer: 'ketoan-1', axis: 'items' };
  const before = await cur();
  const boom = async (_tx, _t, r) => { if (r.id === 'Q2') throw new Error('bảng của app hỏng'); };
  await assert.rejects(tx((trx) => syncReceiver.applyPage(trx, t1, s, page([row('Q1', 20), row('Q2', 20)], 'c-loi'), { onApply: boom })), /bảng của app hỏng/);
  assert.deepEqual(await cur(), before, 'con trỏ không tiến');
  assert.equal((await inbox()).some((r) => r.remote_id === 'Q1'), false, 'dòng trước lỗi cũng không còn');
  assert.equal(await ma(tx((trx) => syncReceiver.applyPage(trx, t1, s, { data: [], meta: { cursor: '', as_of: '2026-11-30T12:00:00Z', has_more: false } }))), 'VALIDATION_ERROR');
  const e = await tx((trx) => syncReceiver.applyPage(trx, t1, s, page([{ ...row('W', 1), version: -1 }], 'c'))).catch((x) => x);
  assert.equal(e.code, 'VALIDATION_ERROR'); assert.match(e.message, /data\.0\.version/);
  assert.equal(await ma(tx((trx) => syncReceiver.applyPage(trx, t1, { peer: 'Ke Toan', axis: 'items' }, page([], 'c')))), 'VALIDATION_ERROR');
});
