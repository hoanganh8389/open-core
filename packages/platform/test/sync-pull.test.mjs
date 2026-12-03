// [2026-12-03 12:07 AM Johnny Chu - Chu Hoàng Anh] SYNC-PULL — kéo digest / feed từ chủ (bizcity_sync@1 0.2.0-draft §5b) trên Postgres thật.
//   Một tiến trình đóng hai vai: đơn vị "chu" làm chủ trục thu_hang (sổ chủ: local), đơn vị "chieu" là bản chiếu (replica, chủ = bản cài này);
//   kênh gửi ánh xạ chieu ⇒ chu. Điểm phục vụ THẬT (servePull) sau một máy chủ HTTP cục bộ: chữ ký trên GET <đường dẫn + query>, quyền đọc trục,
//   chỉ chủ phục vụ (409 SYNC_NOT_OWNER), feed theo con trỏ nhiều trang, áp bằng syncReceiver, đối chiếu digest ra "khớp".
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import pg from 'pg';
import { csdlMoi, themDonVi, skip } from './_csdl.mjs';

process.env.BIZCITY_INSTANCE = 'oc-thu-pull';
const url = await csdlMoi('oc_t_sync_pull');
const P = await import('../dist/core/peer-delivery.js');
const S = await import('../dist/core/sync-inbound.js');
const W = await import('../dist/core/sync-wire.js');
const A = await import('../dist/core/axes.js');
const L = await import('../dist/core/sync/pull.js');
const R = await import('../dist/core/sync/reconcile.js');
const { db } = await import('../dist/db/client.js');

const KHOA = 'khoa-cap-keo-0001';
const server = http.createServer(async (req, res) => {
  const tra = (st, body) => { res.writeHead(st, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)); };
  try { tra(200, await L.servePull({ headers: req.headers, url: req.url })); }
  catch (err) { tra(err.httpStatus ?? 500, { ok: false, error: { code: err.code, message: err.message, details: err.details } }); }
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const base = `http://127.0.0.1:${server.address().port}`;

A.defineAxis({ axis: 'thu_hang', label: 'Hàng thử', module: 'thu', entityType: 'thu_hang', eventPrefix: null,
  serve: L.tableAxisServe({ axis: 'thu_hang', table: 'thu_hang', deleted: 'archived_at', columns: ['code', 'name', 'gia'] }) });
A.defineAxis({ axis: 'thu_khong_phuc_vu', label: 'Không phục vụ', module: 'thu', entityType: 'thu_kpv', eventPrefix: null });
// bản chiếu "chieu" kéo từ chủ là chính bản cài này, đơn vị đích "chu"
P.registerPeer({ instance: 'oc-thu-pull', url: `${base}/api/v1/sync/inbound`, on: [], key: async () => ({ keyId: 'kk1', secret: KHOA }), targetTenant: (t) => (t === 'chieu' ? 'chu' : t) });
S.registerPeerSource({ instance: 'oc-thu-pull', on: [], reads: ['thu_hang', 'thu_khong_phuc_vu'], keys: async () => ({ active: { kk1: KHOA } }) });
// nguồn đã ghép cặp nhưng không được đọc trục
P.registerPeer({ instance: 'qua-khong-doc', from: 'khong-doc', url: `${base}/x`, on: [], key: async () => ({ keyId: 'kd', secret: 'khoa-d-0001' }), targetTenant: () => 'chu' });
S.registerPeerSource({ instance: 'khong-doc', on: [], keys: async () => ({ active: { kd: 'khoa-d-0001' } }) });
// hỏi trục ở đơn vị bản chiếu (không phải chủ)
P.registerPeer({ instance: 'hoi-ban-chieu', from: 'oc-thu-pull', url: `${base}/x`, on: [], key: async () => ({ keyId: 'kk1', secret: KHOA }) });
// khoá lệch
P.registerPeer({ instance: 'lech-khoa', from: 'oc-thu-pull', url: `${base}/x`, on: [], key: async () => ({ keyId: 'kk1', secret: 'khoa-sai-0009' }), targetTenant: () => 'chu' });
L.peerDigestSource('oc-thu-pull', 'thu_hang');

let c, chu, chieu;
before(async () => {
  if (!url) return;
  chu = await themDonVi(url, 'chu'); chieu = await themDonVi(url, 'chieu');
  c = new pg.Client({ connectionString: url }); await c.connect();
  await c.query(`CREATE TABLE thu_hang (id bigserial PRIMARY KEY, tenant_id bigint NOT NULL, code text NOT NULL, name text NOT NULL, gia numeric, archived_at timestamptz,
                 updated_at timestamptz NOT NULL DEFAULT clock_timestamp())`);
  await c.query(L.changelogTriggerDdl({ table: 'thu_hang', axis: 'thu_hang' }));
  await c.query(L.changelogTriggerDdl({ table: 'thu_hang', axis: 'thu_hang' })); // chạy lại vô hại
  await c.query("INSERT INTO data_authority (tenant_id, axis, owner_instance, epoch, state) VALUES ($1, 'thu_hang', 'oc-thu-pull', 1, 'local')", [chu]);
  await c.query("INSERT INTO data_authority (tenant_id, axis, owner_instance, epoch, state) VALUES ($1, 'thu_hang', 'oc-thu-pull', 1, 'replica'), ($1, 'thu_khong_phuc_vu', 'oc-thu-pull', 1, 'replica')", [chieu]);
  for (let i = 1; i <= 5; i++) await c.query('INSERT INTO thu_hang (tenant_id, code, name, gia) VALUES ($1, $2, $3, $4)', [chu, `H${i}`, `Hàng ${i}`, `${i}0000.50`]);
  await c.query("INSERT INTO thu_hang (tenant_id, code, name) VALUES ($1, 'KHAC', 'dòng của đơn vị khác')", [chieu]);
});
after(async () => { await c?.end(); await db.destroy(); await new Promise((ok) => server.close(ok)); });

const keo = (extra = {}) => L.pullAxis({ tenantId: chieu, tenantCode: 'chieu', peer: 'oc-thu-pull', axis: 'thu_hang', ...extra });
const goi = async (path, { secret = KHOA, keyId = 'kk1', from = 'oc-thu-pull', ky = path } = {}) => {
  const r = await fetch(base + path, { headers: { 'bizcity-signature': W.signHmac(secret, `GET ${ky}`), 'bizcity-key-id': keyId, 'bizcity-source-instance': from } });
  return [r.status, await r.json()];
};
const inbox = async () => (await c.query(`SELECT remote_id, version, deleted, data FROM sync_inbox WHERE tenant_id = $1 AND axis = 'thu_hang' ORDER BY remote_id::bigint`, [chieu])).rows;

test('khai báo: reads sai khuôn bị từ chối; hai đường kéo gắn vào app', async () => {
  assert.throws(() => S.registerPeerSource({ instance: 'sai-truc', on: [], reads: ['Thu-Hang'], keys: async () => ({ active: {} }) }), /trục đọc "Thu-Hang" sai khuôn/);
  const routes = [];
  const fake = { get: (p, o) => routes.push([p, o.config.public]) };
  await L.mountSyncPull(fake);
  assert.deepEqual(routes, [['/api/v1/sync/:axis/digest', true], ['/api/v1/sync/:axis', true]]);
  assert.deepEqual(L.parsePullUrl('/api/v1/sync/thu_hang/digest?tenant=chu').kind, 'digest');
  assert.equal(L.parsePullUrl('/api/v1/sync/a/b/c'), null);
});

test('digest của chủ: mọi dòng của đúng đơn vị, version = epoch ms updated_at, ngừng ⇒ deleted, meta.owner', { skip }, async () => {
  const [st, b] = await goi('/api/v1/sync/thu_hang/digest?tenant=chu');
  assert.equal(st, 200, JSON.stringify(b));
  assert.equal(b.meta.count, 5);
  assert.deepEqual(b.meta.owner, { instance: 'oc-thu-pull', epoch: 1 });
  const db5 = (await c.query(`SELECT id::text, (floor(extract(epoch FROM updated_at) * 1000))::bigint::text v FROM thu_hang WHERE tenant_id = $1 ORDER BY id`, [chu])).rows;
  assert.deepEqual(b.data.map((r) => [r.id, String(r.version), r.deleted]), db5.map((r) => [r.id, r.v, false]));
  assert.ok(!b.data.some((r) => r.id === undefined) && Object.keys(b).sort().join() === 'data,meta');
});

test('feed: chụp toàn trục nhiều trang rồi theo nhật ký; lượt sau không áp lại; sửa + ngừng ở chủ ⇒ update + tombstone; đối chiếu ra khớp', { skip }, async () => {
  const r1 = await keo({ limit: 2 });
  // 3 trang chụp (2 + 2 + 1) + 1 trang nhật ký rỗng (hết)
  assert.deepEqual([r1.stage, r1.pages, r1.applied, r1.done, r1.quarantined], ['done', 4, { insert: 5, update: 0, tombstone: 0 }, true, 0], JSON.stringify(r1));
  assert.match(r1.cursor, /^c1\.\d+$/, 'chụp xong ⇒ con trỏ nhật ký (không mốc thời gian)');
  const rows = await inbox();
  assert.equal(rows.length, 5);
  assert.deepEqual(rows[0].data, { code: 'H1', name: 'Hàng 1', gia: '10000.50' }, 'tiền đi dạng chuỗi, không Number');
  assert.ok(!rows.some((r) => r.data.code === 'KHAC'), 'không lẫn dòng của đơn vị khác');
  const r2 = await keo();
  assert.deepEqual([r2.stage, r2.pages, r2.applied, r2.cursor], ['done', 1, { insert: 0, update: 0, tombstone: 0 }, r1.cursor], 'con trỏ ở cuối: trang rỗng, con trỏ giữ nguyên');
  await c.query("UPDATE thu_hang SET name = 'Hàng 2 mới', updated_at = clock_timestamp() + interval '1 second' WHERE tenant_id = $1 AND code = 'H2'", [chu]);
  await c.query("UPDATE thu_hang SET archived_at = now(), updated_at = clock_timestamp() + interval '2 second' WHERE tenant_id = $1 AND code = 'H4'", [chu]);
  const r3 = await keo();
  assert.deepEqual([r3.stage, r3.applied], ['done', { insert: 0, update: 1, tombstone: 1 }], JSON.stringify(r3));
  const after3 = await inbox();
  assert.equal(after3[1].data.name, 'Hàng 2 mới');
  assert.equal(after3[3].deleted, true);
  const rc = await db.transaction().execute((tx) => R.reconcileAxis(tx, { tenantId: chieu, tenantCode: 'chieu', peer: 'oc-thu-pull', axis: 'thu_hang' }));
  assert.deepEqual([rc.status, rc.counts.remote, rc.counts.local], ['match', 5, 5], JSON.stringify(rc));
});

test('không sót: dòng có updated_at lùi vẫn vào feed; giao dịch đang chạy giữ feed lại tới khi xong (không vượt qua id của nó)', { skip }, async () => {
  await c.query("INSERT INTO thu_hang (tenant_id, code, name, updated_at) VALUES ($1, 'LUI', 'updated_at lùi một ngày', now() - interval '1 day')", [chu]);
  assert.equal((await keo()).applied.insert, 1, 'feed theo nhật ký, không theo mốc thời gian');
  // T1 ghi trước (id nhật ký nhỏ hơn) nhưng chưa commit; T2 ghi sau và commit ngay
  const t1 = new pg.Client({ connectionString: url }); await t1.connect();
  try {
    await t1.query('BEGIN');
    await t1.query("INSERT INTO thu_hang (tenant_id, code, name) VALUES ($1, 'T1', 'giao dịch dài')", [chu]);
    await c.query("INSERT INTO thu_hang (tenant_id, code, name) VALUES ($1, 'T2', 'giao dịch ngắn')", [chu]);
    const giua = await keo();
    assert.deepEqual([giua.stage, giua.applied.insert], ['done', 0], 'chưa phát T2 khi T1 (id nhỏ hơn) còn chạy');
    await t1.query('COMMIT');
  } finally { await t1.end(); }
  const sau = await keo();
  assert.equal(sau.applied.insert, 2, 'T1 xong ⇒ cả hai vào, không mất dòng nào');
  // xoá hẳn ở chủ ⇒ bia mộ
  await c.query("DELETE FROM thu_hang WHERE tenant_id = $1 AND code = 'T2'", [chu]);
  const xoa = await keo();
  assert.deepEqual(xoa.applied, { insert: 0, update: 0, tombstone: 1 });
  const rc = await db.transaction().execute((tx) => R.reconcileAxis(tx, { tenantId: chieu, tenantCode: 'chieu', peer: 'oc-thu-pull', axis: 'thu_hang' }));
  assert.deepEqual([rc.counts.missing, rc.counts.stale, rc.counts.ahead], [0, 0, 0], JSON.stringify(rc.counts));
});

test('con trỏ vượt nhật ký (CSDL khác / khôi phục) ⇒ 409 SYNC_CURSOR_EXPIRED; con trỏ lạ ⇒ 400', { skip }, async () => {
  const [st, b] = await goi('/api/v1/sync/thu_hang?tenant=chu&since=c1.999999999');
  assert.deepEqual([st, b.error.details.reason], [409, 'SYNC_CURSOR_EXPIRED']);
  const [st2] = await goi('/api/v1/sync/thu_hang?tenant=chu&since=x1.5');
  assert.equal(st2, 400);
});

test('từ chối đúng lý do: chữ ký · khoá lệch · sửa query sau khi ký · chưa được đọc trục · trục / đơn vị không có · không phải chủ · con trỏ / limit sai', { skip }, async () => {
  const xem = async (...a) => { const [st, b] = await goi(...a); return [st, b.error?.details?.reason ?? b.error?.code]; };
  assert.deepEqual(await xem('/api/v1/sync/thu_hang?tenant=chu', { secret: 'khoa-sai-0009' }), [401, 'SYNC_SIGNATURE_INVALID']);
  assert.deepEqual(await xem('/api/v1/sync/thu_hang?tenant=chu', { from: 'la-hoac' }), [401, 'SYNC_SIGNATURE_INVALID'], 'nguồn lạ không lộ có hay không');
  assert.deepEqual(await xem('/api/v1/sync/thu_hang?tenant=chieu', { ky: '/api/v1/sync/thu_hang?tenant=chu' }), [401, 'SYNC_SIGNATURE_INVALID'], 'đổi đơn vị sau khi ký');
  assert.deepEqual(await xem('/api/v1/sync/thu_hang?tenant=chu', { from: 'khong-doc', keyId: 'kd', secret: 'khoa-d-0001' }), [403, 'SYNC_PEER_NOT_ALLOWED']);
  assert.deepEqual(await xem('/api/v1/sync/thu_khong_phuc_vu?tenant=chu'), [404, 'SYNC_TARGET_UNKNOWN']);
  assert.deepEqual(await xem('/api/v1/sync/thu_hang?tenant=khong-co'), [404, 'SYNC_TARGET_UNKNOWN']);
  assert.deepEqual(await xem('/api/v1/sync/thu_hang?tenant=chieu'), [409, 'SYNC_NOT_OWNER'], 'bản chiếu không phát lại bản sao');
  assert.deepEqual(await xem('/api/v1/sync/thu_hang?tenant=chu&since=abc'), [400, 'VALIDATION_ERROR']);
  assert.deepEqual(await xem('/api/v1/sync/thu_hang?tenant=chu&limit=0'), [400, 'VALIDATION_ERROR']);
  assert.deepEqual(await xem('/api/v1/sync/thu_hang?tenant=chu&limit=1001'), [400, 'VALIDATION_ERROR']);
  // chủ đổi ⇒ 409 kèm chủ mới (ca cuối của tệp đọc trục này: epoch không giảm lại được — trigger 0007)
  await c.query("UPDATE data_authority SET owner_instance = 'ban-cai-khac', epoch = 2 WHERE tenant_id = $1 AND axis = 'thu_hang'", [chu]);
  const [st, b] = await goi('/api/v1/sync/thu_hang/digest?tenant=chu');
  assert.deepEqual([st, b.error.details.reason, b.error.details.owner], [409, 'SYNC_NOT_OWNER', 'ban-cai-khac']);
});

test('pullAxis không ném khi chủ từ chối / mạng hỏng: trả stage fetch + lý do + câu hướng dẫn; con trỏ đứng yên', { skip }, async () => {
  const truoc = (await c.query(`SELECT cursor FROM sync_cursors WHERE tenant_id = $1 AND axis = 'thu_hang'`, [chieu])).rows[0].cursor;
  const r1 = await L.pullAxis({ tenantId: chieu, tenantCode: 'chieu', peer: 'lech-khoa', axis: 'thu_hang' });
  assert.deepEqual([r1.stage, r1.reason, r1.pages], ['fetch', 'SYNC_SIGNATURE_INVALID', 0]);
  assert.match(r1.message, /khoá đã dán/);
  const r2 = await L.pullAxis({ tenantId: chieu, tenantCode: 'chieu', peer: 'qua-khong-doc', axis: 'thu_hang' });
  assert.deepEqual([r2.stage, r2.reason], ['fetch', 'SYNC_PEER_NOT_ALLOWED']);
  const r3 = await L.pullAxis({ tenantId: chieu, tenantCode: 'chieu', peer: 'chua-ghep', axis: 'thu_hang' });
  assert.deepEqual([r3.stage, r3.reason], ['fetch', 'SYNC_PEER_UNKNOWN']);
  assert.equal((await c.query(`SELECT cursor FROM sync_cursors WHERE tenant_id = $1 AND axis = 'thu_hang'`, [chieu])).rows[0].cursor, truoc);
});

test('trang lỗi khuôn ⇒ stage shape, không áp gì, con trỏ đứng yên', { skip }, async () => {
  // chủ trả dòng có version âm (khuôn sai) qua một trục serve tự viết
  const hong = { digest: async () => [], changes: async () => ({ rows: [{ id: '1', version: -1, updated_at: new Date().toISOString(), deleted: false, data: {} }], cursor: 'x|1', hasMore: false }) };
  A.defineAxis({ axis: 'thu_hong', label: 'Hỏng', module: 'thu', entityType: 'thu_hong', eventPrefix: null, serve: hong });
  await c.query("INSERT INTO data_authority (tenant_id, axis, owner_instance, epoch, state) VALUES ($1, 'thu_hong', 'oc-thu-pull', 1, 'local'), ($2, 'thu_hong', 'oc-thu-pull', 1, 'replica')", [chu, chieu]);
  S.listPeerSources().find((s) => s.instance === 'oc-thu-pull').reads.push('thu_hong');
  const r = await L.pullAxis({ tenantId: chieu, tenantCode: 'chieu', peer: 'oc-thu-pull', axis: 'thu_hong' });
  assert.deepEqual([r.stage, r.reason, r.pages, r.cursor], ['shape', 'SYNC_PAGE_INVALID', 0, null]);
  assert.equal((await c.query(`SELECT count(*)::int n FROM sync_inbox WHERE axis = 'thu_hong'`)).rows[0].n, 0);
});
