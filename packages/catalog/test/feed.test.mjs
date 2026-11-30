// [2026-11-30 07:47 PM Johnny Chu - Chu Hoàng Anh] S007-T-10 phần 3 — Common Catalog làm bên phát feed bizcity_sync@1, chạy thật:
// trang đúng khuôn changePageSchema (có owner, ref theo mã), phân trang theo con trỏ không sót / không lặp, version tăng nghiêm ngặt kể cả hai lần sửa liền
// (trigger cc_feed_touch), đổi mã phụ / ĐVT chạm mặt hàng, khoảng trễ chừa dòng mới, digest đủ id, bản chiếu không phát lại; và vòng kín
// feed ⇒ sổ nhận (syncReceiver) ở một đơn vị khác — fixture trong cùng CSDL, KHÔNG phải hai bản cài thật.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { csdlMoi, themDonVi, nguoi, ma, skip } from '../../platform/test/_csdl.mjs';

const url = await csdlMoi('oc_t_catalog_feed');
const C = await import('../dist/index.js');
const PARTS = ['category', 'item', 'uom', 'organization', 'warehouse', 'partner'];
if (url) {
  const { runMigrations } = await import('../../platform/dist/db/migrate.js');
  const { PLATFORM_MIGRATIONS_DIR } = await import('../../platform/dist/db/paths.js');
  await runMigrations(() => {}, { connectionString: url, sources: [{ name: 'core', dir: PLATFORM_MIGRATIONS_DIR }, ...C.catalogMigrationSources(PARTS)] });
  const g = new pg.Client({ connectionString: url }); await g.connect();
  try { await g.query('GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO oc_app; GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO oc_app'); } finally { await g.end(); }
}
const { changePageSchema } = await import('@bizcity/contracts');
const { runAction } = await import('../../platform/dist/core/actions.js');
const { syncReceiver } = await import('../../platform/dist/core/sync/receiver.js');
const { db } = await import('../../platform/dist/db/client.js');

let t1, t2, c;
before(async () => {
  if (!url) return;
  t1 = await themDonVi(url, 'feed-1'); t2 = await themDonVi(url, 'feed-2');
  c = new pg.Client({ connectionString: url }); await c.connect();
  C.catalogModule({ instance: 'kiot-thu', parts: PARTS });
  C.setFeedLag(0);
});
after(async () => { C.setFeedLag(C.FEED_LAG_SECONDS); await c?.end(); await db.destroy(); });
let k = 0;
const goi = (def, input, auth) => runAction(def, input, { auth, requestId: `r-fd-${++k}`, idempotencyKey: `fd-khoa-${String(k).padStart(4, '0')}` });
const chu = (t = t1) => nguoi(t, 1, 'catalog:read', 'catalog:write');
const data = async (def, input, auth = chu()) => (await goi(def, input, auth)).data;
const feed = (input, t = t1) => data(C.syncPageAction, input, chu(t));
/** kéo hết các trang từ đầu với limit nhỏ ⇒ mọi dòng (theo thứ tự) */
async function pullAll(axis, limit = 1) {
  const out = []; let since;
  for (let i = 0; i < 50; i++) { const p = await feed({ axis, since, limit }); assert.ok(changePageSchema.safeParse(p).success, 'đúng khuôn trang'); out.push(...p.data); since = p.meta.cursor; if (!p.meta.has_more) break; }
  return out;
}

test('feed mặt hàng + đối tác: khuôn trang, owner, ref theo mã, phân trang không sót / không lặp', { skip }, async () => {
  const a = await data(C.createItem, { code: 'SP-01', name: 'Bánh mì', uom: 'cái', status: 'active' });
  const b = await data(C.createItem, { code: 'SP-02', name: 'Sữa', uom: 'hộp', status: 'active' });
  const p = await data(C.createPartner, { code: 'Kh-01', name: 'Cửa hàng Hoa', kind: 'customer' });
  const items = await pullAll('items');
  assert.deepEqual(items.map((r) => r.id).sort(), [a.id, b.id].sort(), 'đủ, không lặp');
  assert.equal(items[0].ref, undefined, 'mặt hàng không cần ref (id là item_id ULID)');
  assert.ok(Array.isArray(items[0].data.codes) && Array.isArray(items[0].data.units), 'mặt hàng mang codes + units');
  assert.equal(items[0].data.tenant_id, undefined, 'không lộ tenant_id');
  const first = await feed({ axis: 'items', limit: 200 });
  assert.deepEqual(first.meta.owner, { instance: 'kiot-thu', epoch: 1 });
  const partners = await pullAll('partners');
  assert.equal(partners.length, 1);
  assert.equal(partners[0].ref.code, 'Kh-01'); assert.match(partners[0].ref.as_of, /^\d{4}-\d{2}-\d{2}$/);
  const empty = await feed({ axis: 'partners', since: first.meta.cursor.replace(/^[^|]+/, '2999-01-01T00:00:00.000000Z') });
  assert.equal(empty.data.length, 0);
  assert.equal(await ma(goi(C.syncPageAction, { axis: 'items', since: 'khong-hop-le' }, chu())), 'VALIDATION_ERROR');
});

test('version tăng nghiêm ngặt; đổi mã phụ / ĐVT chạm mặt hàng; khoảng trễ chừa dòng mới', { skip }, async () => {
  const it = await data(C.createItem, { code: 'SP-10', name: 'Trà', uom: 'gói', status: 'active' });
  const v = async () => (await c.query("SELECT floor(extract(epoch FROM updated_at) * 1000)::bigint v FROM cc_items WHERE id = $1", [it.id])).rows[0].v;
  const v0 = Number(await v());
  await c.query("BEGIN; UPDATE cc_items SET name = 'Trà 1' WHERE id = $1; UPDATE cc_items SET name = 'Trà 2' WHERE id = $1; COMMIT;".replaceAll('$1', `'${it.id}'`));
  const v1 = Number(await v());
  assert.ok(v1 >= v0 + 2, `hai lần sửa trong một giao dịch vẫn tăng ≥ 2 ms (${v0} → ${v1})`);
  await goi(C.addItemCode, { id: it.id, kind: 'barcode', code: '8934567890123' }, chu());
  const v2 = Number(await v());
  assert.ok(v2 > v1, 'thêm mã phụ chạm mặt hàng');
  await goi(C.setUnit, { item_id: it.id, unit: 'thùng', ratio: 24 }, chu());
  assert.ok(Number(await v()) > v2, 'thêm ĐVT quy đổi chạm mặt hàng');
  const row = (await pullAll('items', 200)).find((r) => r.id === it.id);
  assert.deepEqual(row.data.codes.map((x) => x.kind).sort(), ['barcode', 'sku']);
  assert.deepEqual(row.data.units.map((x) => x.unit), ['thùng']);
  C.setFeedLag(30);
  try { assert.equal((await feed({ axis: 'items', limit: 200 })).data.some((r) => r.id === it.id), false, 'dòng mới hơn khoảng trễ chưa phát'); } finally { C.setFeedLag(0); }
});

test('digest đủ id; bản chiếu không phát lại; vòng kín feed ⇒ sổ nhận ở đơn vị khác (fixture)', { skip }, async () => {
  const d = await data(C.syncDigestAction, { axis: 'items' });
  const feedIds = (await pullAll('items', 200)).map((r) => r.id).sort();
  assert.deepEqual(d.rows.map((r) => r.id).sort(), feedIds);
  assert.deepEqual(d.meta.owner, { instance: 'kiot-thu', epoch: 1 });
  // t2 đã chuyển trục partner sang bản chiếu ⇒ không phát
  await c.query("INSERT INTO data_authority (tenant_id, axis, owner_instance, epoch, state) VALUES ($1, 'partner', 'ketoan-1', 3, 'replica')", [t2]);
  const e = await goi(C.syncPageAction, { axis: 'partners' }, chu(t2)).catch((x) => x);
  assert.equal(e.code, 'CONFLICT'); assert.equal(e.details.reason, 'NOT_OWNER');
  // vòng kín: t2 là bản chiếu của trục item, chủ kiot-thu epoch 1 ⇒ áp trang feed của t1
  await c.query("INSERT INTO data_authority (tenant_id, axis, owner_instance, epoch, state) VALUES ($1, 'item', 'kiot-thu', 1, 'replica')", [t2]);
  const src = { peer: 'kiot-thu', axis: 'item' };
  let since = null; let applied = 0;
  for (let i = 0; i < 20; i++) {
    const page = await feed({ axis: 'items', since: since ?? undefined, limit: 2 });
    const r = await db.transaction().execute((trx) => syncReceiver.applyPage(trx, t2, src, page));
    applied += r.applied.insert; since = r.cursor;
    assert.equal(r.quarantined, 0); assert.equal(r.ownerUnverified, false, 'feed lõi có owner ⇒ bên nhận kiểm được chủ');
    if (r.done) break;
  }
  assert.equal(applied, feedIds.length, 'bản chiếu nhận đủ');
  const again = await feed({ axis: 'items', limit: 200 });
  const r2 = await db.transaction().execute((trx) => syncReceiver.applyPage(trx, t2, src, again));
  assert.deepEqual([r2.applied.insert + r2.applied.update, r2.skipped.DUPLICATE], [0, feedIds.length], 'kéo lại từ đầu ⇒ toàn bộ là trùng, không áp lại');
});
