// [2026-12-05 07:01 PM Johnny Chu - Chu Hoàng Anh] USERS-CORE-STEPUP — R-USER-36 (bizcity_users@1 1.2.1): bộ hãm dò mật khẩu hiện tại change-password.user + stepup.user trên Postgres thật
//   + Fastify thật (inject), vai oc_app. Hai bộ đếm RIÊNG ở auth_throttle (khoá bucketHash(kind, [tenant, user]), locked_until), không dùng bộ đếm đăng nhập: sai ⇒ 401
//   AUTH_INVALID_CREDENTIALS, chạm ngưỡng ⇒ 429 AUTH_TEMPORARILY_LOCKED (+ retryAfter), đang khoá ⇒ không kiểm mật khẩu, không đếm thêm; đúng ⇒ bộ đó về 0; gấp đôi, trần 24 giờ;
//   ngưỡng của đơn vị; kẻ cầm vé trộm đoán confirmPassword không khoá được người thật khỏi ĐĂNG NHẬP; bí mật không vào nhật ký.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { csdlMoi, themDonVi, skip } from './_csdl.mjs';

process.env.DB_SET_ROLE = 'oc_app';
process.env.JWT_SECRET ??= 'khoa-thu-phien-dang-nhap-32-ky-tu-tro-len';
const url = await csdlMoi('oc_t_stepup_guess');
const Fastify = (await import('fastify')).default;
const { validatorCompiler, serializerCompiler } = await import('fastify-type-provider-zod');
const A = await import('../dist/core/auth-actions.js');
const S = await import('../dist/core/step-up.js');
const { authPlugin } = await import('../dist/core/auth.js');
const { mountActions } = await import('../dist/core/actions.js');
const { registerErrorHandler } = await import('../dist/core/http.js');
const { registerRequestContext, withRequestContext } = await import('../dist/core/request-context.js');
const { hashPassword } = await import('../dist/core/security/password.js');
const P = await import('../dist/core/security/auth-policy.js');
const { db } = await import('../dist/db/client.js');

const PW = { an: 'Mat-khau-dung-1', binh: 'Mat-khau-dung-2', chi: 'Mat-khau-dung-3', moi: 'Ngua-xanh-moi-77' };
const SECRETS = [...Object.values(PW), 'sai-mat-khau-so-', 'doan-mo-'];
let app, admin, tA, tB;
const q = (s, v) => admin.query(s, v);
let ipSeq = 10;
const nextIp = () => `198.51.100.${(ipSeq += 1)}`;
const call = (method, path, { body, token } = {}) => app.inject({
  method, url: path, remoteAddress: nextIp(), ...(body === undefined ? {} : { payload: body }), headers: token ? { authorization: `Bearer ${token}` } : {},
});
const login = (email, password, tenantCode = 'dv-a') => call('POST', '/api/v1/auth/login', { body: { tenantCode, email, password, refreshTransport: 'body' } });
const tokenOf = async (email, password, tenantCode) => { const r = await login(email, password, tenantCode); assert.equal(r.statusCode, 200, r.body); return r.json().data.accessToken; };
const errOf = (res) => { const b = res.json(); return { status: res.statusCode, code: b.error?.code, reason: b.error?.details?.reason, retryAfter: b.error?.details?.retryAfter }; };
const stepUp = (token, password) => call('POST', '/api/v1/auth/step-up', { token, body: { password } });
const change = (token, currentPassword, newPassword = PW.moi) => call('POST', '/api/v1/auth/change-password', { token, body: { currentPassword, newPassword, refreshTransport: 'body' } });
const bucket = (kind, userId, tenant = tA) => P.bucketHash(kind, [tenant, String(userId)]);
const row = async (kind, userId) => (await q('SELECT count, locked_until, EXTRACT(EPOCH FROM locked_until)::bigint AS lu FROM auth_throttle WHERE bucket_hash = $1 AND window_start = 0', [bucket(kind, userId)])).rows[0];
const unlock = (kind, userId) => q("UPDATE auth_throttle SET locked_until = now() - interval '1 second' WHERE bucket_hash = $1", [bucket(kind, userId)]);
const reset = (userId) => q('DELETE FROM auth_throttle WHERE bucket_hash = ANY($1)', [[bucket('stepup.user', userId), bucket('change-password.user', userId)]]);
const wrong = async (fn, n, prefix = 'sai-mat-khau-so-') => { const out = []; for (let i = 0; i < n; i += 1) out.push(errOf(await fn(`${prefix}${i}-xxxx`))); return out; };
const INVALID = { status: 401, code: 'UNAUTHORIZED', reason: 'AUTH_INVALID_CREDENTIALS' };

before(async () => {
  if (!url) return;
  tA = await themDonVi(url, 'dv-a');
  tB = await themDonVi(url, 'dv-b');
  admin = new pg.Client({ connectionString: url });
  await admin.connect();
  const add = async (id, email, pw, tn = tA) => q("INSERT INTO users (id, tenant_id, email, full_name, password_hash, role, password_set_at) VALUES ($1, $2, $3, $4, $5, 'owner', now())", [id, tn, email, `Người ${id}`, await hashPassword(pw)]);
  await add(1, 'an@a.vn', PW.an);
  await add(2, 'binh@a.vn', PW.binh);
  await add(3, 'chi@a.vn', PW.chi);
  await add(4, 'dung@b.vn', PW.an, tB);
  app = Fastify();
  app.setValidatorCompiler(validatorCompiler); app.setSerializerCompiler(serializerCompiler);
  registerRequestContext(app);
  registerErrorHandler(app);
  await app.register(authPlugin);
  mountActions(app, [...A.AUTH_ACTIONS]);
  await app.ready();
});
after(async () => { await app?.close(); await admin?.end(); await db.destroy(); });

test('xác thực lại: sai ⇒ 401 ×4, lần 5 ⇒ 429 retryAfter ≈ 900; đang khoá ⇒ đúng mật khẩu cũng chưa qua và KHÔNG đếm thêm', { skip }, async () => {
  const tok = await tokenOf('an@a.vn', PW.an);
  const r = await wrong((p) => stepUp(tok, p), 5);
  assert.deepEqual(r.slice(0, 4).map(({ status, code, reason }) => ({ status, code, reason })), Array(4).fill(INVALID));
  assert.deepEqual([r[4].status, r[4].code, r[4].reason], [429, 'RATE_LIMITED', 'AUTH_TEMPORARILY_LOCKED']);
  assert.ok(r[4].retryAfter >= 895 && r[4].retryAfter <= 900, `retryAfter ${r[4].retryAfter}`);
  const b = await row('stepup.user', 1);
  assert.equal(b.count, 5);
  const lu = Number(b.lu);
  const e = errOf(await stepUp(tok, PW.an));
  assert.deepEqual([e.status, e.reason], [429, 'AUTH_TEMPORARILY_LOCKED'], 'đúng mật khẩu khi đang khoá vẫn 429');
  assert.ok(e.retryAfter <= 900 && e.retryAfter > 0);
  await wrong((p) => stepUp(tok, p), 3);
  const b2 = await row('stepup.user', 1);
  assert.equal(b2.count, 5, 'đang khoá: không đếm thêm');
  assert.equal(Number(b2.lu), lu, 'đang khoá: không dời thời điểm khoá');
});

test('hết khoá + đúng ⇒ qua và bộ đếm về 0; sai tiếp đếm lại từ 1', { skip }, async () => {
  const tok = await tokenOf('an@a.vn', PW.an);
  await unlock('stepup.user', 1);
  const okRes = await stepUp(tok, PW.an);
  assert.equal(okRes.statusCode, 200, okRes.body);
  assert.equal((await row('stepup.user', 1)).count, 0);
  assert.equal((await row('stepup.user', 1)).locked_until, null);
  assert.deepEqual((await wrong((p) => stepUp(tok, p), 4)).map((x) => x.status), [401, 401, 401, 401], 'sau lần đúng, 4 lần sai chưa khoá');
  assert.equal((await stepUp(tok, PW.an)).statusCode, 200);
  assert.equal((await row('stepup.user', 1)).count, 0, 'đúng ⇒ về 0 lần nữa');
});

test('gấp đôi mỗi lần khoá (900 → 1800) và trần 24 giờ (86 400)', { skip }, async () => {
  await reset(2);
  const tok = await tokenOf('binh@a.vn', PW.binh);
  assert.equal((await wrong((p) => stepUp(tok, p), 5)).pop().retryAfter <= 900, true);
  await unlock('stepup.user', 2);
  const r = await wrong((p) => stepUp(tok, p), 5);
  assert.deepEqual(r.slice(0, 4).map((x) => x.status), [401, 401, 401, 401], 'lần 6…9 chưa khoá (chưa tới bội số ngưỡng)');
  assert.equal(r[4].status, 429);
  assert.ok(r[4].retryAfter > 1795 && r[4].retryAfter <= 1800, `đợt hai 1800 s, được ${r[4].retryAfter}`);
  // đã sai 39 lần ⇒ lần 40 = bội số thứ 8 ⇒ 900 × 2^7 = 115 200 ⇒ cắt ở 86 400
  await q('UPDATE auth_throttle SET count = 39, locked_until = now() - interval \'1 second\' WHERE bucket_hash = $1', [bucket('stepup.user', 2)]);
  const cap = errOf(await stepUp(tok, 'doan-mo-cuoi-cung'));
  assert.equal(cap.status, 429);
  assert.ok(cap.retryAfter > 86_395 && cap.retryAfter <= 86_400, `trần 24 giờ, được ${cap.retryAfter}`);
});

test('đổi mật khẩu: sai currentPassword đếm ở change-password.user; khoá 5 lần; đang khoá không kiểm mật khẩu; đúng sau khi hết khoá đổi được', { skip }, async () => {
  await reset(3);
  const tok = await tokenOf('chi@a.vn', PW.chi);
  const r = await wrong((p) => change(tok, p), 5);
  assert.deepEqual(r.slice(0, 4).map(({ status, code, reason }) => ({ status, code, reason })), Array(4).fill(INVALID));
  assert.deepEqual([r[4].status, r[4].reason], [429, 'AUTH_TEMPORARILY_LOCKED']);
  const hashBefore = (await q('SELECT password_hash FROM users WHERE id = 3')).rows[0].password_hash;
  assert.equal(errOf(await change(tok, PW.chi)).reason, 'AUTH_TEMPORARILY_LOCKED', 'đang khoá: đúng mật khẩu cũng 429');
  assert.equal((await q('SELECT password_hash FROM users WHERE id = 3')).rows[0].password_hash, hashBefore, 'chưa đổi');
  assert.equal((await row('change-password.user', 3)).count, 5);
  assert.equal(await row('stepup.user', 3), undefined, 'không chạm bộ stepup');
  await unlock('change-password.user', 3);
  const done = await change(tok, PW.chi);
  assert.equal(done.statusCode, 200, done.body);
  assert.equal((await row('change-password.user', 3)).count, 0, 'đúng ⇒ về 0');
});

test('hai bộ hãm tách bạch: khoá stepup không khoá đổi mật khẩu và ngược lại', { skip }, async () => {
  await reset(1);
  const tok = await tokenOf('an@a.vn', PW.an);
  await wrong((p) => stepUp(tok, p), 5);
  assert.equal(errOf(await stepUp(tok, PW.an)).reason, 'AUTH_TEMPORARILY_LOCKED');
  const c = await change(tok, 'sai-mat-khau-hien-tai');
  assert.deepEqual([c.statusCode, errOf(c).reason], [401, 'AUTH_INVALID_CREDENTIALS'], 'stepup khoá, đổi mật khẩu vẫn chỉ 401 lần đầu');
  assert.equal((await row('change-password.user', 1)).count, 1);
  await wrong((p) => change(tok, p), 4);
  assert.equal(errOf(await change(tok, PW.an)).reason, 'AUTH_TEMPORARILY_LOCKED');
  await unlock('stepup.user', 1);
  assert.equal((await stepUp(tok, PW.an)).statusCode, 200, 'mở bộ stepup xong thì xác thực lại qua dù bộ đổi mật khẩu còn khoá');
  assert.equal(errOf(await change(tok, PW.an)).reason, 'AUTH_TEMPORARILY_LOCKED', 'bộ change-password vẫn khoá');
});

test('KHÔNG khoá được người thật khỏi đăng nhập: đoán confirmPassword / currentPassword 10 lần ⇒ đăng nhập đúng mật khẩu vẫn vào, cột users và đếm đăng nhập không đổi', { skip }, async () => {
  await reset(2);
  const tok = await tokenOf('binh@a.vn', PW.binh);
  await wrong((p) => stepUp(tok, p), 10, 'doan-mo-');
  await wrong((p) => change(tok, p), 10, 'doan-mo-');
  const u = (await q('SELECT failed_login_count, locked_until FROM users WHERE id = 2')).rows[0];
  assert.deepEqual([u.failed_login_count, u.locked_until], [0, null]);
  const again = await login('binh@a.vn', PW.binh);
  assert.equal(again.statusCode, 200, again.body);
  assert.equal((await q("SELECT count(*)::int AS n FROM auth_throttle WHERE locked_until > now() AND bucket_hash <> ALL($1)", [[bucket('stepup.user', 2), bucket('change-password.user', 2), bucket('stepup.user', 1), bucket('change-password.user', 1)]])).rows[0].n, 0);
});

test('ngưỡng của đơn vị (bizcity.auth.lockout_threshold = 3) áp cho cả hai bộ: khoá ở lần thứ 3; đơn vị khác (ngưỡng 5) không bị ảnh hưởng', { skip }, async () => {
  await q("INSERT INTO setting_values (id, tenant_id, key, scope_type, scope_id, value, version, created_by) VALUES ((SELECT coalesce(max(id), 0) + 1 FROM setting_values), $1, 'bizcity.auth.lockout_threshold', 'tenant', '', '3', 1, 'test')", [tB]);
  const tok = await tokenOf('dung@b.vn', PW.an, 'dv-b');
  assert.deepEqual((await wrong((p) => stepUp(tok, p), 3)).map((x) => x.status), [401, 401, 429]);
  assert.deepEqual((await wrong((p) => change(tok, p), 3)).map((x) => x.status), [401, 401, 429]);
  assert.equal((await row('stepup.user', 4)) === undefined, true, 'khoá theo (tenant, user) của dv-a không có dòng của người dv-b');
  assert.equal(Number((await q('SELECT count FROM auth_throttle WHERE bucket_hash = $1', [bucket('stepup.user', 4, tB)])).rows[0].count), 3);
});

test('requireStepUp (cổng của core.roles.assign / core.users.lock / reset-password / create): confirmPassword sai đếm ở stepup.user và trả AUTH_INVALID_CREDENTIALS', { skip }, async () => {
  await reset(1);
  const me = { kind: 'user', tenantId: tA, actor: 'user:1', actorName: 'An', userId: '1', role: 'owner', permissions: new Set() };
  const run = (pw) => withRequestContext({ requestId: 'r-su-1', correlationId: 'c-su-1', tenantId: tA }, () => S.requireStepUp(db, me, pw)).then(() => 'qua', (e) => e);
  const e1 = await run('doan-mo-1-xxxx');
  assert.deepEqual([e1.httpStatus, e1.details?.reason], [401, 'AUTH_INVALID_CREDENTIALS']);
  assert.equal((await row('stepup.user', 1)).count, 1);
  assert.equal(await run(PW.an), 'qua');
  assert.equal((await row('stepup.user', 1)).count, 0);
  const none = await run(undefined);
  assert.deepEqual([none.httpStatus, none.details?.reason], [403, 'AUTH_STEP_UP_REQUIRED'], 'không gửi mật khẩu ⇒ vẫn đòi xác thực lại, không đếm');
});

test('khoá bộ hãm là băm theo (tenant, người); bí mật và mật khẩu đoán không vào nhật ký / action_requests / auth_throttle', { skip }, async () => {
  const rows = (await q('SELECT bucket_hash FROM auth_throttle WHERE locked_until IS NOT NULL OR count > 0')).rows.map((r) => r.bucket_hash);
  assert.ok(rows.includes(bucket('stepup.user', 1)) || rows.includes(bucket('change-password.user', 1)) || rows.length > 0);
  assert.notEqual(bucket('stepup.user', 1), bucket('change-password.user', 1));
  assert.notEqual(bucket('stepup.user', 1), bucket('stepup.user', 2));
  assert.match(bucket('stepup.user', 1), /^[0-9a-f]{64}$/);
  const dump = JSON.stringify((await q('SELECT * FROM audit_logs')).rows) + JSON.stringify((await q('SELECT * FROM action_requests')).rows) + JSON.stringify((await q('SELECT * FROM auth_throttle')).rows);
  for (const s of SECRETS) assert.ok(!dump.includes(s), `không lộ "${s}"`);
});
