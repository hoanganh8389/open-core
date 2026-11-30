// [2026-11-30 09:30 PM Johnny Chu - Chu Hoàng Anh] S007-T-11 — chuyển chủ dữ liệu chạy thật (S004-DB-4, NC-008 ADR-P3 §3): đóng băng chặn ghi, huỷ trả lại ghi,
// kích hoạt bị chặn khi outbox của trục còn dòng chờ giao (không đổi gì), kích hoạt ghi entity_links canonical + replica + epoch + 1 trong một giao dịch,
// chủ cũ bị chặn sau đó, không kích hoạt sang chủ khác chủ đã đóng băng, replica không quay lại; lịch sử ghi đủ từng bước.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { csdlMoi, themDonVi, ma, skip } from './_csdl.mjs';

const url = await csdlMoi('oc_t_handover');
const { dataAuthority, entityLinks } = await import('../dist/core/master-data.js');
const { decideIncomingChange } = await import('@bizcity/contracts');
const { db } = await import('../dist/db/client.js');

let t1, t2, c;
const tx = (fn) => db.transaction().execute(fn);
before(async () => { if (!url) return; t1 = await themDonVi(url, 'ho-1'); t2 = await themDonVi(url, 'ho-2'); c = new pg.Client({ connectionString: url }); await c.connect(); });
after(async () => { await c?.end(); await db.destroy(); });
const state = async (t = t1, axis = 'item') => (await c.query('SELECT owner_instance o, state s, epoch e, jsonb_array_length(history) h FROM data_authority WHERE tenant_id = $1 AND axis = $2', [t, axis])).rows[0];
const ghi = (t = t1) => tx((trx) => dataAuthority.assertWritable(trx, t, 'item', 'cake-1'));

test('đóng băng chặn ghi; huỷ trả lại ghi; bản cài khác / đóng băng lần hai bị từ chối', { skip }, async () => {
  await tx((trx) => dataAuthority.ensureLocal(trx, t1, 'item', 'cake-1'));
  assert.equal(await ma(tx((trx) => dataAuthority.freeze(trx, t1, 'item', { instance: 'kiot-1', to: 'ketoan-1', actor: 'user:1' }))), 'CONFLICT', 'không phải chủ');
  const a = await tx((trx) => dataAuthority.freeze(trx, t1, 'item', { instance: 'cake-1', to: 'ketoan-1', actor: 'user:1', reason: 'nối kế toán' }));
  assert.deepEqual([a.state, a.epoch, a.ownerInstance], ['transferring', 1, 'cake-1']);
  const e = await ghi().catch((x) => x);
  assert.equal(e.details.reason, 'AXIS_TRANSFERRING', 'đang chuyển ⇒ chặn ghi');
  const twice = await tx((trx) => dataAuthority.freeze(trx, t1, 'item', { instance: 'cake-1', to: 'ketoan-1', actor: 'user:1' })).catch((x) => x);
  assert.equal(twice.details.reason, 'NOT_LOCAL');
  await tx((trx) => dataAuthority.cancel(trx, t1, 'item', { instance: 'cake-1', actor: 'user:1', reason: 'chưa đối chiếu xong' }));
  assert.deepEqual(await state(), { o: 'cake-1', s: 'local', e: 1, h: 2 });
  assert.equal(await ma(ghi()), 'OK', 'huỷ ⇒ ghi lại được');
});

test('kích hoạt: outbox còn dòng chờ ⇒ chặn, không đổi gì; xả xong ⇒ ánh xạ + replica + epoch + 1; chủ cũ bị chặn', { skip }, async () => {
  await tx((trx) => dataAuthority.freeze(trx, t1, 'item', { instance: 'cake-1', to: 'ketoan-1', actor: 'user:1' }));
  const ev = (await c.query(`INSERT INTO event_outbox (id, seq, tenant_id, type, subject, source_module, actor_kind, actor_id)
    VALUES (gen_random_uuid(), nextval('event_outbox_seq_seq'), $1, 'catalog.item.changed', 'catalog.item:L1', 'catalog', 'user', 'user:1') RETURNING id`, [t1])).rows[0].id;
  await c.query("INSERT INTO event_deliveries (tenant_id, consumer, event_id, status) VALUES ($1, 'ketoan-1', $2, 'pending')", [t1, ev]);
  const pairs = [{ localId: 'L1', remoteId: '01ARYZ6S41000G40R40M30E209' }, { localId: 'L2', remoteCode: 'SP-02' }];
  const act = (to = 'ketoan-1') => tx((trx) => dataAuthority.activate(trx, t1, 'item', { instance: 'cake-1', to, actor: 'user:2', ownerEpoch: 2, eventPrefix: 'catalog.item.', mapping: { entityType: 'item', pairs } }));
  const e = await act().catch((x) => x);
  assert.deepEqual([e.details.reason, e.details.pending], ['OUTBOX_NOT_DRAINED', 1]);
  assert.deepEqual(await state(), { o: 'cake-1', s: 'transferring', e: 1, h: 3 }, 'không đổi gì');
  assert.equal((await c.query('SELECT count(*)::int n FROM entity_links WHERE tenant_id = $1', [t1])).rows[0].n, 0, 'chưa ghi ánh xạ');
  await c.query("UPDATE event_deliveries SET status = 'done', done_at = now() WHERE event_id = $1", [ev]);
  assert.equal((await act('kiot-1').catch((x) => x)).details.reason, 'TARGET_MISMATCH', 'chỉ kích hoạt sang chủ đã ghi lúc đóng băng');
  const r = await act();
  assert.deepEqual([r.ownerInstance, r.state, r.epoch], ['ketoan-1', 'replica', 2]);
  const links = await tx((trx) => entityLinks.resolveLocal(trx, t1, { entityType: 'item', peerInstance: 'ketoan-1', localId: 'L1' }));
  assert.equal(links.remoteId, '01ARYZ6S41000G40R40M30E209'); assert.equal(links.kind, 'canonical');
  assert.equal((await ghi().catch((x) => x)).details.reason, 'AXIS_READ_ONLY', 'chủ cũ bị chặn ghi');
  const a = await tx((trx) => dataAuthority.get(trx, t1, 'item'));
  assert.deepEqual(decideIncomingChange(a, { fromInstance: 'ketoan-1', epoch: 1 }), { accept: false, reason: 'STALE_EPOCH' }, 'thay đổi mang epoch cũ bị bỏ');
  const h = (await c.query('SELECT history FROM data_authority WHERE tenant_id = $1 AND axis = $2', [t1, 'item'])).rows[0].history;
  assert.deepEqual(h.map((x) => x.op), ['freeze', 'cancel', 'freeze', 'activate']);
  assert.deepEqual([h[3].actor, h[3].to, h[3].links, h[3].from.epoch], ['user:2', 'ketoan-1', 2, 1]);
  assert.equal((await tx((trx) => dataAuthority.cancel(trx, t1, 'item', { instance: 'ketoan-1', actor: 'user:1' })).catch((x) => x)).details.reason, 'REPLICA_FINAL');
});

test('trục không phát sự kiện phải nói rõ (eventPrefix null); khuôn tiền tố sai bị chặn; đơn vị khác không bị ảnh hưởng', { skip }, async () => {
  await tx((trx) => dataAuthority.ensureLocal(trx, t2, 'partner', 'cake-1'));
  await tx((trx) => dataAuthority.freeze(trx, t2, 'partner', { instance: 'cake-1', to: 'ketoan-1', actor: 'user:1' }));
  const bad = await tx((trx) => dataAuthority.activate(trx, t2, 'partner', { instance: 'cake-1', to: 'ketoan-1', actor: 'user:1', ownerEpoch: 2, eventPrefix: 'catalog.partner', mapping: { entityType: 'partner', pairs: [] } })).catch((x) => x);
  assert.equal(bad.code, 'VALIDATION_ERROR');
  const r = await tx((trx) => dataAuthority.activate(trx, t2, 'partner', { instance: 'cake-1', to: 'ketoan-1', actor: 'user:1', ownerEpoch: 2, eventPrefix: null, mapping: { entityType: 'partner', pairs: [] } }));
  assert.deepEqual([r.state, r.epoch], ['replica', 2]);
  assert.deepEqual((await state(t1)).s, 'replica', 'đơn vị 1 giữ nguyên');
});

// [2026-11-30 11:25 PM Johnny Chu - Chu Hoàng Anh] L-96 — chủ mới phải nhận chủ (accept, epoch vượt bên giao) trước; bên giao kích hoạt với ĐÚNG epoch chủ mới công bố,
// nếu không thay đổi của chủ mới bị bản chiếu coi là epoch cũ (mô hình chu-du-lieu tìm ra).
test('L-96: chủ mới nhận chủ ⇒ epoch vượt bên giao; kích hoạt với epoch không lớn hơn ⇒ EPOCH_NOT_AHEAD; sau đó bản chiếu NHẬN thay đổi của chủ mới', { skip }, async () => {
  const t3 = await themDonVi(url, 'ho-3'), tK = await themDonVi(url, 'ho-k');
  await tx((trx) => dataAuthority.ensureLocal(trx, t3, 'warehouse', 'cake-1'));
  await tx((trx) => dataAuthority.freeze(trx, t3, 'warehouse', { instance: 'cake-1', to: 'ketoan-1', actor: 'user:1' }));
  const early = await tx((trx) => dataAuthority.activate(trx, t3, 'warehouse', { instance: 'cake-1', to: 'ketoan-1', actor: 'user:1', ownerEpoch: 1, eventPrefix: null, mapping: { entityType: 'warehouse', pairs: [] } })).catch((x) => x);
  assert.equal(early.details.reason, 'EPOCH_NOT_AHEAD', 'chủ mới chưa nhận (epoch 1) ⇒ chưa kích hoạt được');
  // bản cài kế toán (đơn vị tK đóng vai bản cài K) nhận chủ từ cake-1 epoch 1
  const k = await tx((trx) => dataAuthority.acceptOwnership(trx, tK, 'warehouse', { instance: 'ketoan-1', from: 'cake-1', fromEpoch: 1, actor: 'user:9' }));
  assert.deepEqual([k.ownerInstance, k.state, k.epoch], ['ketoan-1', 'local', 2]);
  const a = await tx((trx) => dataAuthority.activate(trx, t3, 'warehouse', { instance: 'cake-1', to: 'ketoan-1', actor: 'user:1', ownerEpoch: k.epoch, eventPrefix: null, mapping: { entityType: 'warehouse', pairs: [] } }));
  assert.equal(a.epoch, 2);
  assert.deepEqual(decideIncomingChange(a, { fromInstance: 'ketoan-1', epoch: k.epoch }), { accept: true }, 'bản chiếu nhận thay đổi mới của chủ mới');
});
