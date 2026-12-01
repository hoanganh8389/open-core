// [2026-12-01 02:05 PM Johnny Chu - Chu Hoàng Anh] S007-T-7 / L-98 — ba bản cài (fixture: ba đơn vị trong một CSDL, mỗi đơn vị một dòng data_authority như một bản cài):
//   A (cake-1) chủ trục, K (ketoan-1) chủ mới, R (kiot-1) bản chiếu của A KHÔNG tham gia chuyển chủ. Sau khi A ⇒ K:
//   R kéo trang của K ⇒ cách ly NOT_OWNER, trang dừng, con trỏ đứng yên (không mất dòng) · follow sai (epoch cũ / chính mình) bị từ chối ·
//   follow đúng ⇒ lượt kéo lại ÁP đủ trang, dòng cách ly đóng là "applied", con trỏ tiến · chủ cũ (A, epoch 1) gửi tiếp ⇒ R cách ly NOT_OWNER.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { csdlMoi, themDonVi, skip } from './_csdl.mjs';

const url = await csdlMoi('oc_t_ban_chieu_3');
const { dataAuthority } = await import('../dist/core/master-data.js');
const { syncReceiver } = await import('../dist/core/sync/receiver.js');
const { db } = await import('../dist/db/client.js');

const AXIS = 'items';
let tA, tK, tR, c;
const tx = (fn) => db.transaction().execute(fn);
before(async () => {
  if (!url) return;
  tA = await themDonVi(url, 'ban-a'); tK = await themDonVi(url, 'ban-k'); tR = await themDonVi(url, 'ban-r');
  c = new pg.Client({ connectionString: url }); await c.connect();
  // R đã là bản chiếu của A từ trước (đã nhận feed của A)
  await c.query("INSERT INTO data_authority (tenant_id, axis, owner_instance, epoch, state) VALUES ($1, $2, 'cake-1', 1, 'replica')", [tR, AXIS]);
});
after(async () => { await c?.end(); await db.destroy(); });

const row = (id, version) => ({ id, version, updated_at: new Date(version).toISOString(), deleted: false, data: { ten: id } });
const page = (rows, cursor, owner) => ({ data: rows, meta: { cursor, as_of: '2026-12-01T07:00:00.000Z', has_more: false, owner } });
const fromK = { peer: 'ketoan-1', axis: AXIS };
const fromA = { peer: 'cake-1', axis: AXIS };
const openQ = async () => (await c.query('SELECT remote_id, reason FROM sync_quarantine WHERE tenant_id = $1 AND resolved_at IS NULL ORDER BY id', [tR])).rows;

test('L-98: bản chiếu thứ ba cách ly chủ mới (không mất dòng) ⇒ theo chủ ⇒ áp lại đủ, đóng cách ly; chủ cũ bị cách ly', { skip }, async () => {
  // chuyển chủ A ⇒ K đúng giao thức (L-96): A đóng băng · K nhận chủ (epoch 2) · A kích hoạt với epoch K công bố
  await tx((trx) => dataAuthority.ensureLocal(trx, tA, AXIS, 'cake-1'));
  await tx((trx) => dataAuthority.freeze(trx, tA, AXIS, { instance: 'cake-1', to: 'ketoan-1', actor: 'user:1' }));
  const k = await tx((trx) => dataAuthority.acceptOwnership(trx, tK, AXIS, { instance: 'ketoan-1', from: 'cake-1', fromEpoch: 1, actor: 'user:2' }));
  await tx((trx) => dataAuthority.activate(trx, tA, AXIS, { instance: 'cake-1', to: 'ketoan-1', actor: 'user:1', ownerEpoch: k.epoch, eventPrefix: null, mapping: { entityType: 'item', pairs: [] } }));

  // R kéo trang đầu của K: dòng đầu bị cách ly NOT_OWNER, trang dừng, con trỏ đứng yên
  const p1 = page([row('i1', 10), row('i2', 20)], 'k1', { instance: 'ketoan-1', epoch: k.epoch });
  const r1 = await tx((trx) => syncReceiver.applyPage(trx, tR, fromK, p1));
  assert.deepEqual([r1.quarantined, r1.applied.insert, r1.blockedAt, r1.cursor], [1, 0, 'i1', null]);
  assert.deepEqual(await openQ(), [{ remote_id: 'i1', reason: 'NOT_OWNER' }]);

  // theo chủ sai: epoch không vượt / theo chính mình ⇒ từ chối, không đổi gì
  for (const [x, reason] of [[{ to: 'ketoan-1', ownerEpoch: 1 }, 'EPOCH_NOT_AHEAD'], [{ to: 'kiot-1', ownerEpoch: 5 }, 'SAME_OWNER']]) {
    const e = await tx((trx) => dataAuthority.follow(trx, tR, AXIS, { instance: 'kiot-1', actor: 'user:3', ...x })).catch((err) => err);
    assert.equal(e.details?.reason, reason);
  }

  // người quản trị R theo chủ mới với epoch K công bố
  const f = await tx((trx) => dataAuthority.follow(trx, tR, AXIS, { instance: 'kiot-1', to: 'ketoan-1', ownerEpoch: k.epoch, actor: 'user:3' }));
  assert.deepEqual([f.ownerInstance, f.state, f.epoch], ['ketoan-1', 'replica', k.epoch]);

  // kéo lại đúng trang đó: áp đủ, dòng cách ly đóng là applied, con trỏ tiến
  const r2 = await tx((trx) => syncReceiver.applyPage(trx, tR, fromK, p1));
  assert.deepEqual([r2.quarantined, r2.applied.insert, r2.blockedAt, r2.cursor], [0, 2, null, 'k1']);
  assert.deepEqual(await openQ(), []);
  assert.deepEqual((await c.query("SELECT resolution, resolved_by FROM sync_quarantine WHERE tenant_id = $1 AND remote_id = 'i1'", [tR])).rows, [{ resolution: 'applied', resolved_by: 'sync' }]);

  // chủ cũ còn phát (epoch 1) ⇒ R cách ly NOT_OWNER, không ghi đè dữ liệu của chủ mới
  const r3 = await tx((trx) => syncReceiver.applyPage(trx, tR, fromA, page([row('i1', 30)], 'a9', { instance: 'cake-1', epoch: 1 })));
  assert.deepEqual([r3.quarantined, r3.applied.update], [1, 0]);
  assert.equal((await c.query("SELECT version FROM sync_inbox WHERE tenant_id = $1 AND peer_instance = 'ketoan-1' AND remote_id = 'i1'", [tR])).rows[0].version, '10');
  const hist = (await c.query('SELECT history FROM data_authority WHERE tenant_id = $1 AND axis = $2', [tR, AXIS])).rows[0].history;
  assert.deepEqual(hist.map((h) => h.op), ['follow']);
});
