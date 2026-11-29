// [2026-11-29 04:11 PM Johnny Chu - Chu Hoàng Anh] S006-C2-2 — đệm trạng thái phiên (core/security/session-state.ts) sau khi dời sang defineCache: hạn 15 s,
// forgetSession / bumpSession đọc lại, người dùng không tồn tại không bị đệm, checkSession không đệm. Trước đây tệp này chưa có test.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { csdlMoi, themDonVi, skip } from './_csdl.mjs';

const url = await csdlMoi('oc_t_session_state');
const { sessionStillValid, checkSession, bumpSession, forgetSession } = await import('../dist/core/security/session-state.js');
const { withRequestContext } = await import('../dist/core/request-context.js');
const { db } = await import('../dist/db/client.js');
const { listCaches } = await import('../dist/cache/cache.js');

let t, admin;
const chay = (q, v) => admin.query(q, v);
const DEM = process.env.CACHE !== 'off';
const trong = (fn) => withRequestContext({ requestId: 'r-sess-00001', correlationId: 'c-sess-00001', tenantId: t }, fn);
before(async () => {
  if (!url) return;
  t = await themDonVi(url, 'phien');
  admin = new pg.Client({ connectionString: url });
  await admin.connect();
  await chay(`INSERT INTO users (id, tenant_id, email, full_name, password_hash, role) VALUES (1, $1, 'p@x.vn', 'P', 'x', 'viewer')`, [t]);
});
after(async () => { await admin?.end(); await db.destroy(); });

test('đệm 15 s: đổi session_version ở CSDL chưa thấy ngay; forgetSession thì đọc lại', { skip }, async () => {
  assert.equal(await trong(() => sessionStillValid('1', 0)), true);
  await chay('UPDATE users SET session_version = 1 WHERE id = 1');
  // [2026-11-29 04:57 PM Johnny Chu - Chu Hoàng Anh] S006-C1-3 — SC-CACHE-P2 (bizcity_cache@1): bộ test phải xanh khi CACHE=off: bật ⇒ dùng đệm (vé cũ còn hợp lệ trong hạn); tắt ⇒ đọc thẳng CSDL (vé cũ hết hợp lệ ngay)
  assert.equal(await trong(() => sessionStillValid('1', 0)), DEM, DEM ? 'trong hạn: dùng đệm như cũ' : 'CACHE=off: đọc thẳng CSDL');
  trong(() => forgetSession('1'));
  assert.equal(await trong(() => sessionStillValid('1', 0)), false);
  assert.equal(await trong(() => sessionStillValid('1', 1)), true);
  const s = listCaches().find((x) => x.name === 'core.auth.session-state');
  assert.equal(s.ttlMs, 15_000);
  assert.ok(DEM ? s.hits >= 2 : s.bypass >= 2);
});

test('bumpSession: tăng số, xoá đệm — vé cũ hết hiệu lực ngay trong tiến trình này', { skip }, async () => {
  assert.equal(await trong(() => sessionStillValid('1', 1)), true);
  const sv = await trong(() => db.transaction().execute((trx) => bumpSession(trx, '1')));
  assert.equal(sv, 2);
  assert.equal(await trong(() => sessionStillValid('1', 1)), false);
  assert.equal(await trong(() => sessionStillValid('1', 2)), true);
});

test('người dùng không tồn tại: trả false và KHÔNG đệm (tạo xong thấy ngay)', { skip }, async () => {
  assert.equal(await trong(() => sessionStillValid('9', 0)), false);
  await chay(`INSERT INTO users (id, tenant_id, email, full_name, password_hash, role) VALUES (9, $1, 'q@x.vn', 'Q', 'x', 'viewer')`, [t]);
  assert.equal(await trong(() => sessionStillValid('9', 0)), true);
});

test('checkSession không đệm: khoá tài khoản có hiệu lực ngay', { skip }, async () => {
  assert.equal((await trong(() => checkSession('9', 0))).valid, true);
  await chay('UPDATE users SET is_active = false WHERE id = 9');
  assert.equal((await trong(() => checkSession('9', 0))).valid, false);
});
