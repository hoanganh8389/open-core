// [2026-11-30 07:32 PM Johnny Chu - Chu Hoàng Anh] S002-4b — giao tới bản cài khác (nhận – gửi – chốt) trên Postgres thật + máy chủ HTTP cục bộ đóng vai
//   bản cài đích. Ca: hình trên dây (vector chung bizcity_sync@1), T22, T09, T03, biên nhận không khớp, T21 (chặn subject), Retry-After, T07 giữ chỗ,
//   T23 crash, bất biến lúc khai. Bản cài đích ở đây là *fixture*, không phải app thật.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { readFileSync } from 'node:fs';
import pg from 'pg';
import { csdlMoi, themDonVi, skip } from './_csdl.mjs';

// [2026-11-30 08:36 PM Johnny Chu - Chu Hoàng Anh] S002-0 — mã bản cài lấy từ cấu hình cho đích không truyền from
process.env.BIZCITY_INSTANCE = 'oc-tu-cau-hinh';
const url = await csdlMoi('oc_t_peer');
const { emitEvent, dispatchOnce } = await import('../dist/core/events.js');
const P = await import('../dist/core/peer-delivery.js');
const W = await import('../dist/core/sync-wire.js');
const { signWebhook } = await import('../dist/core/apps.js');
const { db } = await import('../dist/db/client.js');
const V = JSON.parse(readFileSync(new URL('./fixtures/sync-delivery.vectors.json', import.meta.url), 'utf8'));

// ── bản cài đích giả: mỗi đường /<peer> một hành vi; ghi lại mọi lần gọi ────────────────────────────────────────────
const KEY = 'thu-khoa-cap-ban-cai-0001';
const calls = [];
const behave = new Map();
const receiptOf = (env, extra = {}) => ({ contract: 'bizcity_sync@1', kind: 'delivery', eventId: env.event.id, source: env.event.source.instance, target: env.target,
  bodyHash: W.bodyHash(env.event), receivedAt: new Date().toISOString(), inbox: 'received', ...extra });
const server = http.createServer((req, res) => {
  let raw = '';
  req.on('data', (d) => { raw += d; });
  req.on('end', async () => {
    const peer = req.url.slice(1);
    const env = JSON.parse(raw);
    const call = { peer, raw, env, headers: req.headers, at: Date.now() };
    calls.push(call);
    const f = behave.get(peer) ?? (() => ({ status: 202, body: receiptOf(env) }));
    const r = await f(call, calls.filter((c) => c.peer === peer && c.env.event.id === env.event.id).length);
    if (r === 'drop') { req.socket.destroy(); return; }
    if (r.delayMs) await new Promise((ok) => setTimeout(ok, r.delayMs));
    res.writeHead(r.status, { 'content-type': 'application/json', ...(r.headers ?? {}) });
    res.end(r.body === undefined ? '' : JSON.stringify(r.body));
  });
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const base = `http://127.0.0.1:${server.address().port}`;

const peer = (instance, on, lane) => P.registerPeer({ instance, from: 'oc-thu', url: `${base}/${instance}`, on, lane, key: async () => ({ keyId: 'k1', secret: KEY }) });
// Mọi peer khai TRƯỚC khi phát (việc giao tạo lúc phát).
peer('p-ok', ['thu.ok.da-tao']);
P.registerPeer({ instance: 'p-mac-dinh', url: `${base}/p-mac-dinh`, on: ['thu.md.da-tao'], key: async () => ({ keyId: 'k1', secret: KEY }) });
peer('p-cham', ['thu.t22.da-tao']);
peer('p-nhanh', ['thu.t22.da-tao']);
peer('p-hong', ['thu.t22.da-tao']);
peer('p-mat', ['thu.t03.da-tao']);
peer('p-khong-bn', ['thu.bn.da-tao']);
peer('p-thu-tu', ['thu.t21.da-tao']);
peer('p-ban', ['thu.ra.da-tao']);
peer('p-giu-cho', ['thu.t07.da-tao']);
peer('p-sap', ['thu.t23.da-tao']);

let t1, c, code;
before(async () => { if (!url) return; code = 'peer-mot'; t1 = await themDonVi(url, code); c = new pg.Client({ connectionString: url }); await c.connect(); });
after(async () => { await c?.end(); await db.destroy(); server.close(); });

const tx = (fn) => db.transaction().execute(fn);
const phat = (type, subject, data = {}) => tx((trx) => emitEvent(trx, { tenantId: t1, type, subject, source: 'thu', data, actor: { kind: 'system', id: 'thu' } }));
const dong = async (consumer, eventId) => (await c.query(
  `SELECT status, attempts, started_attempts, error_class, last_error, receipt, locked_until, lease_token, next_at FROM event_deliveries WHERE consumer = $1 AND event_id = $2`, [consumer, eventId])).rows[0];
const goi = (peerId, eventId) => calls.filter((x) => x.peer === peerId && (!eventId || x.env.event.id === eventId));

test('hình trên dây: băm, phân lớp phản hồi và chữ ký khớp vector chung bizcity_sync@1 (bizcity-platform d559874)', () => {
  for (const h of V.hash) assert.equal(W.bodyHash(h.event), h.expect, h.name);
  for (const k of V.classify.cases) assert.deepEqual(W.classifyResponse(k.response, V.classify.expect), k.expect, k.name);
  const m = /^t=(\d+),v1=/.exec(V.signature.header);
  assert.equal(signWebhook(V.signature.keys.k1, V.signature.rawBody, Number(m[1])), V.signature.header, 'chữ ký của lõi ra đúng khuôn của chuẩn');
});

test('khai peer: hạn gọi phải nhỏ hơn hạn giữ chỗ; điểm nhận phải HTTPS (trừ máy cục bộ)', () => {
  assert.throws(() => P.registerPeer({ instance: 'p-sai-han', from: 'oc-thu', url: `${base}/x`, on: ['thu.x.da-tao'], key: async () => ({ keyId: 'k', secret: 's' }), lane: { timeoutMs: 30_000, leaseMs: 30_000 } }), /nhỏ hơn leaseMs/);
  assert.throws(() => P.registerPeer({ instance: 'p-sai-url', from: 'oc-thu', url: 'http://vi-du.vn/nhan', on: ['thu.x.da-tao'], key: async () => ({ keyId: 'k', secret: 's' }) }), /HTTPS/);
  assert.throws(() => peer('p-ok', ['thu.ok.da-tao']), /hai lần/);
  const lane = { baseDelayMs: 1000, maxDelayMs: 60_000 };
  assert.equal(P.peerRetryDelayMs(lane, 3, () => 0), 2000, 'jitter đáy = nửa giãn nhịp');
  assert.equal(P.peerRetryDelayMs(lane, 3, () => 1), 4000, 'jitter đỉnh = giãn nhịp');
  assert.equal(P.peerRetryDelayMs(lane, 30, () => 1), 60_000, 'có trần');
});

test('giao thường: phong bì bizcity_sync@1 + chữ ký + Idempotency-Key; biên nhận khớp ⇒ done, lưu biên nhận; dispatcher nội bộ không đụng', { skip }, async () => {
  const id = await phat('thu.ok.da-tao', 'thu.doc:ok', { total: '1250000.00' });
  const noi = await dispatchOnce({ tenantId: t1 });
  assert.equal(noi.done + noi.failed + noi.dead, 0, 'dispatchOnce bỏ qua consumer peer.*');
  assert.equal((await dong('peer.p-ok', id)).status, 'pending');
  const r = await P.dispatchPeersOnce({ instances: ['p-ok'] });
  assert.equal(r.done, 1);
  const [k] = goi('p-ok', id);
  assert.equal(k.headers['idempotency-key'], id);
  assert.equal(k.headers['bizcity-key-id'], 'k1');
  assert.equal(k.headers['bizcity-source-instance'], 'oc-thu');
  const t = /^t=(\d+),v1=/.exec(k.headers['bizcity-signature'])[1];
  assert.equal(signWebhook(KEY, k.raw, Number(t)), k.headers['bizcity-signature'], 'chữ ký trên đúng thân thô');
  assert.equal(k.env.contract, 'bizcity_sync@1');
  assert.deepEqual(k.env.target, { instance: 'p-ok', tenant: code });
  assert.equal(k.env.event.tenant, code, 'slug đơn vị, không phải mã số nội bộ');
  assert.equal(k.env.event.tenantId, undefined);
  assert.deepEqual(k.env.event.source, { module: 'thu', instance: 'oc-thu' });
  assert.deepEqual(k.env.event.data, { total: '1250000.00' });
  const d = await dong('peer.p-ok', id);
  assert.equal(d.status, 'done');
  assert.equal(d.receipt.eventId, id);
  assert.equal(d.receipt.bodyHash, W.bodyHash(k.env.event));
  assert.equal(d.lease_token, null);
  assert.equal(d.locked_until, null);
});

test('T22 + T09: đích chậm — không giao dịch mở, không khoá dòng lúc gọi mạng, đích khác không chờ; đích lỗi 500 chỉ ảnh hưởng dòng của nó', { skip }, async () => {
  behave.set('p-cham', (call) => ({ delayMs: 800, status: 202, body: receiptOf(call.env) }));
  behave.set('p-hong', () => ({ status: 500, body: { ok: false } }));
  const id = await phat('thu.t22.da-tao', 'thu.doc:t22');
  const t0 = Date.now();
  const chay = P.dispatchPeersOnce({ instances: ['p-cham', 'p-nhanh', 'p-hong'] });
  await new Promise((ok) => setTimeout(ok, 350));
  // lúc p-cham còn đang chờ phản hồi:
  const nhanh = await dong('peer.p-nhanh', id);
  assert.equal(nhanh.status, 'done', 'đích nhanh đã xong khi đích chậm còn treo');
  await c.query('BEGIN');
  try {
    await c.query(`SELECT 1 FROM event_deliveries WHERE consumer = 'peer.p-cham' AND event_id = $1 FOR UPDATE NOWAIT`, [id]);
  } finally { await c.query('ROLLBACK'); }
  const mo = (await c.query(`SELECT count(*)::int n FROM pg_stat_activity WHERE datname = current_database() AND pid <> pg_backend_pid() AND state LIKE 'idle in transaction%'`)).rows[0].n;
  assert.equal(mo, 0, 'không giao dịch nào mở trong lúc gọi mạng');
  const r = await chay;
  assert.ok(Date.now() - t0 >= 800);
  assert.equal(r.done, 2);
  assert.equal(r.retry, 1);
  assert.equal((await dong('peer.p-cham', id)).status, 'done');
  const h = await dong('peer.p-hong', id);
  assert.deepEqual([h.status, h.attempts, h.started_attempts, h.error_class], ['pending', 1, 1, 'transient']);
  assert.match(h.last_error, /http:500/);
  assert.ok(new Date(h.next_at) > new Date(), 'hẹn lại sau');
});

test('T03 bên nhận ghi xong rồi mất phản hồi ⇒ gửi lại cùng mã, cùng thân từng byte; lần sau nhận biên nhận đã lưu ⇒ done', { skip }, async () => {
  behave.set('p-mat', (call, lan) => (lan === 1 ? 'drop' : { status: 200, body: receiptOf(call.env, { duplicate: true }) }));
  const id = await phat('thu.t03.da-tao', 'thu.doc:t03');
  const r1 = await P.dispatchPeersOnce({ instances: ['p-mat'] });
  assert.equal(r1.retry, 1);
  const d1 = await dong('peer.p-mat', id);
  assert.equal(d1.error_class, 'transient');
  assert.match(d1.last_error, /network:/);
  await c.query(`UPDATE event_deliveries SET next_at = now() WHERE consumer = 'peer.p-mat' AND event_id = $1`, [id]);
  const r2 = await P.dispatchPeersOnce({ instances: ['p-mat'] });
  assert.equal(r2.done, 1);
  const [a, b] = goi('p-mat', id);
  assert.equal(a.headers['idempotency-key'], b.headers['idempotency-key']);
  assert.equal(a.raw, b.raw, 'thân gửi lại giống hệt (cùng băm ở bên nhận)');
  assert.deepEqual([(await dong('peer.p-mat', id)).status, (await dong('peer.p-mat', id)).attempts], ['done', 2]);
});

test('2xx không kèm biên nhận khớp KHÔNG phải xong (R-STD-SYNC-6)', { skip }, async () => {
  behave.set('p-khong-bn', () => ({ status: 200, body: { ok: true } }));
  const id = await phat('thu.bn.da-tao', 'thu.doc:bn');
  const r = await P.dispatchPeersOnce({ instances: ['p-khong-bn'] });
  assert.equal(r.done, 0);
  const d = await dong('peer.p-khong-bn', id);
  assert.equal(d.status, 'pending');
  assert.match(d.last_error, /receipt-mismatch/);
});

test('T21 giao tới bản cài khác: việc đầu của subject chết (409) ⇒ việc sau CÙNG subject không được gửi; subject khác vẫn đi', { skip }, async () => {
  let dau;
  behave.set('p-thu-tu', (call) => (call.env.event.id === dau ? { status: 409, body: { ok: false, error: { code: 'CONFLICT', message: 'x', details: { reason: 'SYNC_CONTENT_MISMATCH' } } } } : { status: 202, body: receiptOf(call.env) }));
  dau = await phat('thu.t21.da-tao', 'thu.doc:t21-a');
  const sau = await phat('thu.t21.da-tao', 'thu.doc:t21-a');
  const khac = await phat('thu.t21.da-tao', 'thu.doc:t21-b');
  const r1 = await P.dispatchPeersOnce({ instances: ['p-thu-tu'] });
  assert.equal(r1.dead, 1, '409 là lỗi vĩnh viễn');
  assert.equal(r1.done, 1, 'subject khác vẫn đi');
  const d = await dong('peer.p-thu-tu', dau);
  assert.deepEqual([d.status, d.error_class], ['dead', 'permanent']);
  await P.dispatchPeersOnce({ instances: ['p-thu-tu'] });
  assert.equal(goi('p-thu-tu', sau).length, 0, 'việc sau cùng subject bị chặn, không gửi');
  assert.deepEqual([(await dong('peer.p-thu-tu', sau)).status, (await dong('peer.p-thu-tu', sau)).started_attempts], ['pending', 0]);
  assert.equal((await dong('peer.p-thu-tu', khac)).status, 'done');
});

test('429 + Retry-After 120 ⇒ hẹn lại sau ~120 giây (không sớm hơn), lỗi tạm thời', { skip }, async () => {
  behave.set('p-ban', () => ({ status: 429, headers: { 'retry-after': '120' }, body: { ok: false } }));
  const id = await phat('thu.ra.da-tao', 'thu.doc:ra');
  await P.dispatchPeersOnce({ instances: ['p-ban'] });
  const d = await dong('peer.p-ban', id);
  const giay = (new Date(d.next_at).getTime() - Date.now()) / 1000;
  assert.equal(d.error_class, 'transient');
  assert.ok(giay > 115 && giay <= 121, `hẹn lại sau ${giay} giây`);
});

test('T07 giữ chỗ: tiến trình khác đang giữ (chưa hết hạn) ⇒ không gửi; giữ chỗ hết hạn (tiến trình đó chết) ⇒ nhận lại, gửi, done', { skip }, async () => {
  const id = await phat('thu.t07.da-tao', 'thu.doc:t07');
  await c.query(`UPDATE event_deliveries SET locked_until = now() + interval '1 hour', lease_token = gen_random_uuid(), started_attempts = 1 WHERE consumer = 'peer.p-giu-cho' AND event_id = $1`, [id]);
  await P.dispatchPeersOnce({ instances: ['p-giu-cho'] });
  assert.equal(goi('p-giu-cho', id).length, 0, 'đang có người giữ chỗ');
  await c.query(`UPDATE event_deliveries SET locked_until = now() - interval '1 second' WHERE consumer = 'peer.p-giu-cho' AND event_id = $1`, [id]);
  const r = await P.dispatchPeersOnce({ instances: ['p-giu-cho'] });
  assert.equal(r.done, 1);
  const d = await dong('peer.p-giu-cho', id);
  assert.deepEqual([d.status, d.started_attempts, d.attempts], ['done', 2, 1], 'nhận hai lần, chốt một lần');
});

test('T23 việc làm tiến trình chết lặp lại (nhận nhiều, chốt ít) ⇒ dead lớp crash, không gửi nữa', { skip }, async () => {
  const id = await phat('thu.t23.da-tao', 'thu.doc:t23');
  await c.query(`UPDATE event_deliveries SET started_attempts = 5, attempts = 0 WHERE consumer = 'peer.p-sap' AND event_id = $1`, [id]);
  const r = await P.dispatchPeersOnce({ instances: ['p-sap'] });
  assert.equal(r.crash, 1);
  assert.equal(goi('p-sap', id).length, 0);
  const d = await dong('peer.p-sap', id);
  assert.deepEqual([d.status, d.error_class], ['dead', 'crash']);
  assert.match(d.last_error, /dừng giữa chừng/);
});

test('S002-0: đích không truyền from ⇒ event.source.instance + Bizcity-Source-Instance = mã bản cài từ BIZCITY_INSTANCE', { skip }, async () => {
  const id = await phat('thu.md.da-tao', 'thu.doc:md');
  const r = await P.dispatchPeersOnce({ instances: ['p-mac-dinh'] });
  assert.equal(r.done, 1);
  const [k] = goi('p-mac-dinh', id);
  assert.equal(k.env.event.source.instance, 'oc-tu-cau-hinh');
  assert.equal(k.headers['bizcity-source-instance'], 'oc-tu-cau-hinh');
});
