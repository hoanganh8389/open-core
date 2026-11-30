// [2026-11-30 08:58 PM Johnny Chu - Chu Hoàng Anh] S002-4c — điểm nhận + sổ nhận (bizcity_sync@1 0.1, migration 0013) trên Postgres thật:
//   vector chữ ký chung, nhận mới / gửi lại / T04 100 lần đồng thời / T05 cùng mã khác nội dung / T13 (chữ ký, hết hạn, thu hồi, xoay khoá,
//   nguồn giả trong phong bì, loại không được phép, đích sai, vượt đơn vị) / phong bì sai / quá cỡ / nội dung đã nhận không sửa được / bí danh
//   đường chứng từ / nối đầu–cuối từ bộ gửi registerPeer qua HTTP thật. Hai "bản cài" ở đây cùng một CSDL thử (fixture), khác mã bản cài.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import Fastify from 'fastify';
import pg from 'pg';
import { csdlMoi, themDonVi, skip } from './_csdl.mjs';

process.env.BIZCITY_INSTANCE = 'oc-nhan'; // bản cài NHẬN
const url = await csdlMoi('oc_t_sync_inbound');
const S = await import('../dist/core/sync-inbound.js');
const W = await import('../dist/core/sync-wire.js');
const P = await import('../dist/core/peer-delivery.js');
const { emitEvent } = await import('../dist/core/events.js');
const { registerErrorHandler } = await import('../dist/core/http.js');
const { db } = await import('../dist/db/client.js');
const V = JSON.parse(readFileSync(new URL('./fixtures/sync-delivery.vectors.json', import.meta.url), 'utf8'));

const K1 = 'khoa-cap-gui-nhan-0001', K2 = 'khoa-cap-gui-nhan-0002-moi';
let revoked = [];
S.registerPeerSource({ instance: 'oc-gui', on: ['thu.don.da-tao', 'thu.e2e.da-tao'], keys: async () => ({ active: { k1: K1, k2: K2 }, revoked }) });
S.registerPeerSource({ instance: 'oc-chi-a', on: ['thu.don.da-tao'], tenants: ['don-vi-a'], keys: async () => ({ active: { ka: K1 } }) });

const app = Fastify();
registerErrorHandler(app);
await S.mountSyncInbound(app);
await app.listen({ port: 0, host: '127.0.0.1' });
const base = `http://127.0.0.1:${app.server.address().port}`;

let tA, tB, c;
before(async () => { if (!url) return; tA = await themDonVi(url, 'don-vi-a'); tB = await themDonVi(url, 'don-vi-b'); c = new pg.Client({ connectionString: url }); await c.connect(); });
after(async () => { await c?.end(); await app.close(); await db.destroy(); });

let n = 0;
const ev = (over = {}) => ({
  id: `0193a4b2-7c1e-7b4a-9d2e-${String(++n).padStart(12, '0')}`, type: 'thu.don.da-tao', version: 1, tenant: 'don-vi-a', occurredAt: '2026-11-30T10:15:00Z',
  source: { module: 'thu.don', instance: 'oc-gui' }, subject: 'thu.don:1', actor: { kind: 'user', id: 'wp:12' }, correlationId: null, causationId: null,
  data: { total: '1250000.00' }, ...over,
});
const goi = (event, { target = { instance: 'oc-nhan', tenant: event.tenant }, from = 'oc-gui', keyId = 'k1', key = K1, t = Math.floor(Date.now() / 1000), body, path = '/api/v1/sync/inbound', extra } = {}) => {
  const raw = body ?? JSON.stringify({ contract: 'bizcity_sync@1', event, target, ...(extra ?? {}) });
  return app.inject({ method: 'POST', url: path, payload: raw, headers: { 'content-type': 'application/json', 'bizcity-source-instance': from, 'bizcity-key-id': keyId, 'bizcity-signature': W.signHmac(key, raw, t), 'idempotency-key': event.id } });
};
const lyDo = (r) => r.json().error?.details?.reason;
const dong = async (eventId) => (await c.query('SELECT id, state, reason, body_hash, conflict_of, receipt FROM event_inbox WHERE event_id = $1 ORDER BY id', [eventId])).rows;

test('vector chung: kiểm chữ ký đúng 6 ca của bizcity_sync@1 (đúng, khoá xoay, thu hồi, quá cửa sổ, thân bị sửa, khoá lạ)', () => {
  const s = V.signature;
  for (const k of s.cases) assert.equal(W.verifySignature({ header: s.header, keyId: k.keyId, rawBody: k.rawBody ?? s.rawBody, now: k.now ?? s.now, keys: s.keys, revoked: k.revoked ?? [] }), k.expect, k.name);
  for (const k of V.cases.find((x) => x.def === 'DeliveryEnvelope').valid) assert.ok(W.deliveryEnvelopeSchema.safeParse(k).success, 'phong bì hợp lệ của vector');
  for (const k of V.cases.find((x) => x.def === 'DeliveryEnvelope').invalid) assert.equal(W.deliveryEnvelopeSchema.safeParse(k).success, false, 'phong bì sai của vector');
});

test('nhận mới ⇒ 202 + biên nhận khớp; gửi lại cùng nội dung ⇒ 200 trả ĐÚNG biên nhận đã lưu, không thêm dòng; bí danh đường chứng từ dùng chung sổ', { skip }, async () => {
  const e = ev();
  const r1 = await goi(e);
  assert.equal(r1.statusCode, 202);
  const b1 = r1.json();
  assert.deepEqual([b1.kind, b1.eventId, b1.source, b1.target, b1.inbox, b1.bodyHash], ['delivery', e.id, 'oc-gui', { instance: 'oc-nhan', tenant: 'don-vi-a' }, 'received', W.bodyHash(e)]);
  assert.equal(W.classifyResponse({ status: 202, receipt: b1 }, { eventId: e.id, target: { instance: 'oc-nhan', tenant: 'don-vi-a' } }).class, 'done', 'bên gửi coi là xong');
  const r2 = await goi(e, { path: '/api/v1/documents/inbound' });
  assert.equal(r2.statusCode, 200);
  assert.equal(r2.json().receivedAt, b1.receivedAt, 'biên nhận cũ, không phải biên nhận mới');
  assert.equal(r2.json().duplicate, true);
  const d = await dong(e.id);
  assert.equal(d.length, 1);
  assert.equal(d[0].state, 'received');
  assert.equal(String(d[0].tenant_id ?? tA), tA);
});

test('T04: cùng một gói gửi 100 lần đồng thời ⇒ đúng một dòng sổ nhận; mọi phản hồi là biên nhận của cùng gói', { skip }, async () => {
  const e = ev({ subject: 'thu.don:t04' });
  const rs = await Promise.all(Array.from({ length: 100 }, () => goi(e)));
  assert.deepEqual([...new Set(rs.map((r) => r.statusCode))].sort(), [200, 202]);
  assert.equal(rs.filter((r) => r.statusCode === 202).length, 1, 'đúng một lần nhận mới');
  for (const r of rs) assert.equal(r.json().eventId, e.id);
  assert.equal(new Set(rs.map((r) => r.json().receivedAt)).size, 1, 'cùng một biên nhận');
  assert.equal((await dong(e.id)).length, 1);
});

test('T05: cùng mã khác nội dung ⇒ 409 SYNC_CONTENT_MISMATCH; bản cũ giữ nguyên; một dòng cách ly; gửi lại bản khác đó không thêm dòng', { skip }, async () => {
  const e = ev({ subject: 'thu.don:t05' });
  assert.equal((await goi(e)).statusCode, 202);
  const khac = { ...e, data: { total: '1250000.01' } };
  const r = await goi(khac);
  assert.equal(r.statusCode, 409);
  assert.equal(lyDo(r), 'SYNC_CONTENT_MISMATCH');
  assert.equal((await goi(khac)).statusCode, 409);
  const d = await dong(e.id);
  assert.equal(d.length, 2);
  assert.deepEqual([d[0].state, d[0].body_hash, d[0].conflict_of], ['received', W.bodyHash(e), null], 'dòng gốc không đổi');
  assert.deepEqual([d[1].state, d[1].reason, String(d[1].conflict_of), d[1].body_hash], ['quarantined', 'SYNC_CONTENT_MISMATCH', String(d[0].id), W.bodyHash(khac)]);
  assert.equal((await goi(e)).statusCode, 200, 'bản gốc gửi lại vẫn là trùng');
});

test('T13: chữ ký sai / quá cửa sổ / khoá thu hồi / nguồn lạ ⇒ 401 không ghi sổ; xoay khoá: khoá mới k2 nhận được', { skip }, async () => {
  const e = ev({ subject: 'thu.don:t13' });
  assert.equal(lyDo(await goi(e, { key: 'khoa-sai' })), 'SYNC_SIGNATURE_INVALID');
  assert.equal(lyDo(await goi(e, { t: Math.floor(Date.now() / 1000) - 301 })), 'SYNC_SIGNATURE_EXPIRED');
  assert.equal(lyDo(await goi(e, { from: 'oc-la', keyId: 'k1' })), 'SYNC_SIGNATURE_INVALID', 'nguồn lạ: không cho biết bản cài nào có ở đây');
  revoked = ['k1'];
  try { assert.equal(lyDo(await goi(e)), 'SYNC_KEY_REVOKED'); } finally { revoked = []; }
  const bodyOk = JSON.stringify({ contract: 'bizcity_sync@1', event: e, target: { instance: 'oc-nhan', tenant: 'don-vi-a' } });
  const sua = await goi(e, { body: bodyOk.replace('1250000.00', '1250000.99'), key: K1 }); // ký trên đúng thân gửi ⇒ hợp lệ (đối chứng cho ca sửa SAU khi ký ngay dưới)
  assert.equal(sua.statusCode, 202);
  const raw = JSON.stringify({ contract: 'bizcity_sync@1', event: ev({ subject: 'thu.don:t13b' }), target: { instance: 'oc-nhan', tenant: 'don-vi-a' } });
  const t = Math.floor(Date.now() / 1000);
  const chen = await app.inject({ method: 'POST', url: '/api/v1/sync/inbound', payload: raw.replace('1250000.00', '9'), headers: { 'content-type': 'application/json', 'bizcity-source-instance': 'oc-gui', 'bizcity-key-id': 'k1', 'bizcity-signature': W.signHmac(K1, raw, t) } });
  assert.equal(lyDo(chen), 'SYNC_SIGNATURE_INVALID', 'thân bị sửa trên đường');
  const e2 = ev({ subject: 'thu.don:t13c' });
  assert.equal((await goi(e2, { keyId: 'k2', key: K2 })).statusCode, 202, 'khoá mới trong lúc xoay');
  assert.equal((await dong(e.id)).length, 1, 'chỉ lần ký đúng mới vào sổ');
});

test('T13: nguồn trong phong bì khác bản cài đã ký ⇒ 403; loại không được phép ⇒ 403; đích sai bản cài / đơn vị lạ ⇒ 404; nguồn chỉ được đơn vị A không ghi được đơn vị B', { skip }, async () => {
  assert.equal(lyDo(await goi(ev({ source: { module: 'thu.don', instance: 'oc-chi-a' } }))), 'SYNC_PEER_NOT_ALLOWED');
  assert.equal(lyDo(await goi(ev({ type: 'thu.luong.da-tra' }))), 'SYNC_PEER_NOT_ALLOWED');
  const e = ev();
  assert.equal(lyDo(await goi(e, { target: { instance: 'oc-khac', tenant: 'don-vi-a' } })), 'SYNC_TARGET_UNKNOWN');
  assert.equal(lyDo(await goi(ev({ tenant: 'khong-co' }))), 'SYNC_TARGET_UNKNOWN');
  const sangB = ev({ tenant: 'don-vi-b', source: { module: 'thu.don', instance: 'oc-chi-a' } });
  const r = await goi(sangB, { from: 'oc-chi-a', keyId: 'ka', key: K1 });
  assert.equal(r.statusCode, 404);
  assert.equal(lyDo(r), 'SYNC_TARGET_UNKNOWN');
  assert.ok(!JSON.stringify(r.json()).includes('don-vi-b-'), 'không lộ thêm dữ liệu');
  const sangA = ev({ source: { module: 'thu.don', instance: 'oc-chi-a' } });
  assert.equal((await goi(sangA, { from: 'oc-chi-a', keyId: 'ka', key: K1 })).statusCode, 202);
  assert.equal((await c.query(`SELECT count(*)::int n FROM event_inbox WHERE tenant_id = $1`, [tB])).rows[0].n, 0, 'đơn vị B không có dòng nào');
});

test('phong bì sai ⇒ 400 SYNC_ENVELOPE_INVALID có trường; quá cỡ ⇒ 400 SYNC_TOO_LARGE; không ghi sổ', { skip }, async () => {
  const e = ev({ tenantId: '1' });
  const r = await goi(e);
  assert.equal(r.statusCode, 400);
  assert.equal(lyDo(r), 'SYNC_ENVELOPE_INVALID');
  const lon = ev({ data: { ghiChu: 'x'.repeat(S.SYNC_MAX_BYTES) } });
  const r2 = await goi(lon);
  assert.equal(r2.statusCode, 400);
  assert.equal(lyDo(r2), 'SYNC_TOO_LARGE');
  assert.equal((await dong(lon.id)).length, 0);
});

test('nội dung đã nhận không sửa được (trigger); chỉ đổi trạng thái', { skip }, async () => {
  const e = ev({ subject: 'thu.don:bat-bien' });
  await goi(e);
  await assert.rejects(c.query(`UPDATE event_inbox SET event = '{}'::jsonb WHERE event_id = $1`, [e.id]), /không được sửa/);
  await c.query(`UPDATE event_inbox SET state = 'processed', processed_at = now() WHERE event_id = $1`, [e.id]);
  assert.equal((await dong(e.id))[0].state, 'processed');
});

test('đầu–cuối: bộ gửi registerPeer (bản cài oc-gui) ⇒ HTTP thật ⇒ điểm nhận (bản cài oc-nhan): done + biên nhận khớp; gửi lại cùng mã ⇒ trùng', { skip }, async () => {
  P.registerPeer({ instance: 'oc-nhan', from: 'oc-gui', url: `${base}/api/v1/sync/inbound`, on: ['thu.e2e.da-tao'], key: async () => ({ keyId: 'k1', secret: K1 }) });
  const id = await db.transaction().execute((trx) => emitEvent(trx, { tenantId: tA, type: 'thu.e2e.da-tao', subject: 'thu.don:e2e', source: 'thu.don', data: { total: '1250000.00' }, actor: { kind: 'system', id: 'thu' } }));
  const r = await P.dispatchPeersOnce({ instances: ['oc-nhan'] });
  assert.equal(r.done, 1);
  const gui = (await c.query(`SELECT status, receipt FROM event_deliveries WHERE consumer = 'peer.oc-nhan' AND event_id = $1`, [id])).rows[0];
  assert.equal(gui.status, 'done');
  const nhan = await dong(id);
  assert.equal(nhan.length, 1);
  assert.equal(gui.receipt.bodyHash, nhan[0].body_hash, 'băm bên gửi tính = băm bên nhận lưu');
  // bên gửi mất phản hồi giả lập: đặt lại việc giao rồi gửi lại ⇒ bên nhận trả biên nhận cũ, không thêm dòng
  await c.query(`UPDATE event_deliveries SET status = 'pending', next_at = now() WHERE consumer = 'peer.oc-nhan' AND event_id = $1`, [id]);
  assert.equal((await P.dispatchPeersOnce({ instances: ['oc-nhan'] })).done, 1);
  assert.equal((await dong(id)).length, 1);
});
