// [2026-11-30 07:58 PM Johnny Chu - Chu Hoàng Anh] S002-4b phần 2 — khoá hành vi webhook app ngoài (ADR-0011 mức 2) TRƯỚC và SAU khi chuyển sang bộ giao
//   nhận – gửi – chốt (ADR-0003 D-4). Mỗi lượt gọi cả dispatchOnce lẫn dispatchPeersOnce: bộ ca này phải đạt trên mã cũ (subscriber trong giao dịch)
//   và mã mới (bộ giao riêng) — nghĩa là app ngoài không thấy khác: thân, header, chữ ký, Idempotency-Key, lọc theo kết nối, phân hệ tắt.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import pg from 'pg';
import { csdlMoi, themDonVi, skip } from './_csdl.mjs';

const url = await csdlMoi('oc_t_app_webhook');
const { emitEvent, dispatchOnce } = await import('../dist/core/events.js');
const P = await import('../dist/core/peer-delivery.js');
const A = await import('../dist/core/apps.js');
const { forgetTenantModules } = await import('../dist/core/module-registry.js');
const { db } = await import('../dist/db/client.js');

const calls = [];
let reply = () => ({ status: 200 });
const server = http.createServer((req, res) => {
  let raw = '';
  req.on('data', (d) => { raw += d; });
  req.on('end', async () => {
    const call = { raw, headers: req.headers, path: req.url };
    calls.push(call);
    const r = await reply(call);
    if (r.delayMs) await new Promise((ok) => setTimeout(ok, r.delayMs));
    res.writeHead(r.status); res.end();
  });
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const base = `http://127.0.0.1:${server.address().port}`;

const manifest = (key) => ({ contract: 'bizcity_module@1', id: `vn.thu.${key}`, key, kind: 'app', version: '1.0.0', label: key, description: 'app thử',
  app: { webhook: { url: `${base}/${key}` } }, events: { subscribes: [{ type: 'thu.ghi-chu.da-tao', version: 1 }] } });
A.registerAppManifests([manifest('app-mot'), manifest('app-hai')]);

const SALT = 'muoi-thu-0123456789abcdef';
let t1, t2, c;
before(async () => {
  if (!url) return;
  t1 = await themDonVi(url, 'wh-mot'); t2 = await themDonVi(url, 'wh-hai');
  c = new pg.Client({ connectionString: url }); await c.connect();
  // t1 nối app-mot (đang bật) + app-hai (đang bật); t2 không nối app nào.
  for (const app of ['app-mot', 'app-hai']) {
    await c.query(`INSERT INTO app_installations (tenant_id, app_key, app_version, status, events, webhook_salt, installed_by) VALUES ($1, $2, '1.0.0', 'active', ARRAY['thu.ghi-chu.da-tao'], $3, 'thu')`, [t1, app, SALT]);
  }
});
after(async () => { await c?.end(); await db.destroy(); server.close(); });

const phat = (tenantId, subject) => db.transaction().execute((trx) => emitEvent(trx, { tenantId, type: 'thu.ghi-chu.da-tao', subject, source: 'thu', data: { so: 'GC-1' }, actor: { kind: 'user', id: 'u1' } }));
/** Một lượt giao bằng CẢ HAI đường: mã cũ giao bằng dispatchOnce, mã mới bằng dispatchPeersOnce. */
const giao = async () => { await dispatchOnce(); await P.dispatchPeersOnce(); };
const dong = async (consumer, id) => (await c.query('SELECT status, attempts FROM event_deliveries WHERE consumer = $1 AND event_id = $2', [consumer, id])).rows[0];
const verify = (call, tenantId, app) => {
  const m = /^t=(\d+),v1=[0-9a-f]{64}$/.exec(call.headers['bizcity-signature']);
  assert.ok(m, 'khuôn chữ ký t=…,v1=…');
  assert.equal(A.signWebhook(A.webhookSecret(tenantId, app, SALT), call.raw, Number(m[1])), call.headers['bizcity-signature'], 'chữ ký bằng bí mật của (đơn vị, app)');
};

test('webhook: thân là phong bì sự kiện 1.3 (có tenantId), header + chữ ký như cũ; 2xx ⇒ xong, không gửi lại', { skip }, async () => {
  calls.length = 0; reply = () => ({ status: 204 });
  const id = await phat(t1, 'thu.ghi-chu:1');
  await giao();
  const mot = calls.filter((x) => x.path === '/app-mot');
  assert.equal(mot.length, 1);
  const [k] = mot;
  assert.equal(k.headers['idempotency-key'], id);
  assert.equal(k.headers['bizcity-event-id'], id);
  assert.equal(k.headers['bizcity-event-type'], 'thu.ghi-chu.da-tao');
  assert.equal(k.headers['user-agent'], 'bizcity-webhook/1');
  assert.equal(k.headers['content-type'], 'application/json');
  verify(k, t1, 'app-mot');
  const body = JSON.parse(k.raw);
  assert.deepEqual(Object.keys(body).sort(), ['actor', 'causationId', 'correlationId', 'data', 'id', 'occurredAt', 'source', 'subject', 'tenantId', 'type', 'version']);
  assert.equal(body.tenantId, t1);
  assert.deepEqual(body.source, { module: 'thu' });
  assert.deepEqual(body.data, { so: 'GC-1' });
  assert.equal((await dong('app-mot.webhook', id)).status, 'done');
  await giao();
  assert.equal(calls.filter((x) => x.path === '/app-mot').length, 1, 'không gửi lại');
});

test('webhook: đơn vị không nối app ⇒ không có việc giao, không gọi', { skip }, async () => {
  calls.length = 0;
  const id = await phat(t2, 'thu.ghi-chu:2');
  await giao();
  assert.equal(calls.length, 0);
  assert.equal((await c.query('SELECT count(*)::int n FROM event_deliveries WHERE event_id = $1', [id])).rows[0].n, 0);
});

test('webhook: kết nối tắt SAU lúc phát ⇒ không gọi, việc giao xong (bật lại không tự gửi bù)', { skip }, async () => {
  calls.length = 0; reply = () => ({ status: 200 });
  const id = await phat(t1, 'thu.ghi-chu:3');
  await c.query(`UPDATE app_installations SET status = 'disabled' WHERE tenant_id = $1 AND app_key = 'app-hai'`, [t1]);
  try {
    await giao();
    assert.equal(calls.filter((x) => x.path === '/app-hai').length, 0);
    assert.equal((await dong('app-hai.webhook', id)).status, 'done');
    assert.equal(calls.filter((x) => x.path === '/app-mot').length, 1, 'app khác vẫn nhận');
  } finally { await c.query(`UPDATE app_installations SET status = 'active' WHERE tenant_id = $1 AND app_key = 'app-hai'`, [t1]); }
});

test('webhook: phân hệ của app tắt ở đơn vị ⇒ skipped, không gọi', { skip }, async () => {
  calls.length = 0;
  const id = await phat(t1, 'thu.ghi-chu:4');
  await c.query(`INSERT INTO tenant_modules (tenant_id, module_key, enabled, changed_by) VALUES ($1, 'app-hai', false, 'thu')`, [t1]);
  forgetTenantModules();
  try {
    await giao();
    assert.equal(calls.filter((x) => x.path === '/app-hai').length, 0);
    assert.equal((await dong('app-hai.webhook', id)).status, 'skipped');
  } finally { await c.query(`DELETE FROM tenant_modules WHERE tenant_id = $1 AND module_key = 'app-hai'`, [t1]); forgetTenantModules(); }
});

test('webhook: app trả lỗi (4xx hay 5xx) ⇒ thử lại cùng Idempotency-Key, không dead ngay', { skip }, async () => {
  calls.length = 0; reply = (call) => ({ status: call.path === '/app-mot' ? 404 : 200 });
  const id = await phat(t1, 'thu.ghi-chu:5');
  await giao();
  const d = await dong('app-mot.webhook', id);
  assert.deepEqual([d.status, d.attempts], ['pending', 1], 'app ngoài: mọi lỗi là tạm thời, như trước');
  await c.query(`UPDATE event_deliveries SET next_at = now() WHERE consumer = 'app-mot.webhook' AND event_id = $1`, [id]);
  reply = () => ({ status: 200 });
  await giao();
  assert.equal((await dong('app-mot.webhook', id)).status, 'done');
  const k = calls.filter((x) => x.path === '/app-mot');
  assert.equal(k.length, 2);
  assert.equal(k[0].headers['idempotency-key'], k[1].headers['idempotency-key']);
});

// ── Chỉ đúng SAU khi chuyển (ADR-0003 D-4): những gì đổi bên trong, app ngoài không thấy ───────────────────────────────────
test('sau chuyển: webhook không do dispatcher nội bộ giao; lúc app chậm — không giao dịch mở, dòng giao không bị khoá', { skip }, async () => {
  calls.length = 0; reply = () => ({ status: 200, delayMs: 700 });
  const id = await phat(t1, 'thu.ghi-chu:6');
  const noi = await dispatchOnce();
  assert.equal(calls.length, 0, 'dispatchOnce không gọi webhook');
  assert.equal((await dong('app-mot.webhook', id)).status, 'pending');
  const chay = P.dispatchPeersOnce({ channels: ['app-mot.webhook'] });
  await new Promise((ok) => setTimeout(ok, 300));
  await c.query('BEGIN');
  try { await c.query(`SELECT 1 FROM event_deliveries WHERE consumer = 'app-mot.webhook' AND event_id = $1 FOR UPDATE NOWAIT`, [id]); } finally { await c.query('ROLLBACK'); }
  const mo = (await c.query(`SELECT count(*)::int n FROM pg_stat_activity WHERE datname = current_database() AND pid <> pg_backend_pid() AND state LIKE 'idle in transaction%'`)).rows[0].n;
  assert.equal(mo, 0, 'không giao dịch nào mở khi đang gọi app');
  await chay;
  assert.equal((await dong('app-mot.webhook', id)).status, 'done');
  assert.equal(noi.done, 0);
});

test('sau chuyển: webhook hết lượt ⇒ dead nhưng KHÔNG chặn sự kiện sau cùng subject (như trước); mọi lỗi vẫn là tạm thời', { skip }, async () => {
  calls.length = 0; reply = (call) => ({ status: call.path === '/app-mot' ? 500 : 200 });
  const a = await phat(t1, 'thu.ghi-chu:7');
  const b = await phat(t1, 'thu.ghi-chu:7');
  await c.query(`UPDATE event_deliveries SET attempts = 9, started_attempts = 9 WHERE consumer = 'app-mot.webhook' AND event_id = $1`, [a]);
  await P.dispatchPeersOnce({ channels: ['app-mot.webhook'] });
  const da = await dong('app-mot.webhook', a);
  assert.deepEqual([da.status, da.attempts], ['dead', 10], 'lần thứ 10 hết lượt');
  reply = () => ({ status: 200 });
  await P.dispatchPeersOnce({ channels: ['app-mot.webhook'] });
  assert.equal((await dong('app-mot.webhook', b)).status, 'done', 'việc sau vẫn được gửi');
});
