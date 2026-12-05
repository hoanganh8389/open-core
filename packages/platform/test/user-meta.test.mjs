// [2026-12-01 10:55 PM Johnny Chu - Chu Hoàng Anh] S003-2 — tuỳ chọn cá nhân (≈ wp_usermeta) ở lõi, chạy thật:
//   sổ khoá chặn khai sai · kiểm giá trị theo từng kiểu · ctx.userMeta trong action của app ghi / đọc của CHÍNH người gọi · core.me.meta.* list / set / delete
//   · người khác / đơn vị khác không thấy · khoá API ⇒ UNAUTHORIZED · khoá chưa đăng ký / sai kiểu / quá 16 KB ⇒ VALIDATION · trợ lý không gọi được.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { z } from 'zod';
import { csdlMoi, themDonVi, nguoi, ma, skip } from './_csdl.mjs';

const url = await csdlMoi('oc_t_user_meta');
const { registerUserMetaKeys, checkUserMetaValue, listUserMetaKeys } = await import('../dist/core/user-meta.js');
const UM = await import('../dist/core/user-meta-actions.js');
const { defineAction, runAction } = await import('../dist/core/actions.js');
const { db } = await import('../dist/db/client.js');

registerUserMetaKeys('thu', [
  { key: 'thu.ds.cot', label: 'Cột hiện', type: 'string[]' },
  { key: 'thu.ds.loc', label: 'Bộ lọc đã lưu', type: 'json' },
  { key: 'thu.in.kho', label: 'Khổ giấy', type: 'enum', values: ['a4', 'a5', 'k80'] },
  { key: 'thu.ds.trang', label: 'Số dòng mỗi trang', type: 'int' },
]);

test('sổ khoá: sai tiền tố app, sai khuôn, enum rỗng, khoá của app khác ⇒ chặn lúc nạp', () => {
  assert.throws(() => registerUserMetaKeys('thu', [{ key: 'kho.ds.cot', label: 'x', type: 'string' }]), /phải bắt đầu bằng "thu\."/);
  assert.throws(() => registerUserMetaKeys('thu', [{ key: 'thu', label: 'x', type: 'string' }]), /sai khuôn/);
  assert.throws(() => registerUserMetaKeys('thu', [{ key: 'thu.x.y', label: 'x', type: 'enum', values: [] }]), /enum cần values/);
  assert.throws(() => registerUserMetaKeys('khac', [{ key: 'thu.ds.cot', label: 'x', type: 'string' }]), /phải bắt đầu bằng "khac\."/);
  assert.ok(listUserMetaKeys().some((k) => k.key === 'thu.in.kho' && k.app === 'thu'));
});

test('kiểm giá trị theo từng kiểu (hàm thuần)', () => {
  const d = (type, values) => ({ key: 'k', label: 'Ô', type, values });
  const ok = [['string', 'a'], ['text', 'dòng 1\ndòng 2'], ['int', 20], ['bool', false], ['date', '2026-02-28'], ['enum', 'a4', ['a4']], ['string[]', ['a', 'b']], ['json', { a: 1 }], ['json', [1]]];
  for (const [t, v, vs] of ok) assert.equal(checkUserMetaValue(d(t, vs), v), null, `${t} ${JSON.stringify(v)}`);
  const bad = [['string', 'a\nb'], ['string', 'x'.repeat(501)], ['int', 1.5], ['int', '20'], ['bool', 'true'], ['date', '2026-02-30'], ['date', '2026-2-1'], ['enum', 'a3', ['a4']], ['string[]', [1]], ['json', 'chuỗi'], ['json', null]];
  for (const [t, v, vs] of bad) assert.notEqual(checkUserMetaValue(d(t, vs), v), null, `${t} ${JSON.stringify(v)} phải sai`);
  assert.match(checkUserMetaValue(d('text'), 'x'.repeat(17_000)), /quá 16384 byte/);
});

let t1, t2, c;
before(async () => {
  if (!url) return;
  t1 = await themDonVi(url, 'um-1'); t2 = await themDonVi(url, 'um-2');
  c = new pg.Client({ connectionString: url }); await c.connect();
  for (const [id, t] of [[901, t1], [902, t1], [903, t2]]) await c.query("INSERT INTO users (id, tenant_id, email, full_name, password_hash, role, is_active) VALUES ($1, $2, $3, $3, 'x', 'staff', true)", [id, t, `u${id}@um.vn`]);
});
after(async () => { await c?.end(); await db.destroy(); });
let k = 0;
const goi = (def, input, auth, extra = {}) => runAction(def, input, { auth, requestId: `r-um-${++k}`, ...extra });
const u = (t, id) => nguoi(t, id, 'documents:read');

// action của app dùng ctx.userMeta (đường mà app sẽ dùng thật)
const nhoTrang = defineAction({
  id: 'thu.ds.nho-trang', title: 'Nhớ số dòng', permission: 'documents:read', effect: 'write', idempotency: 'natural', sideEffects: ['settings'],
  input: z.object({ n: z.number().int() }), output: z.object({ truoc: z.unknown(), sau: z.unknown() }), expose: { mcp: false, ai: 'deny' },
  async handler(ctx, { n }) { const truoc = await ctx.userMeta.get('thu.ds.trang'); await ctx.userMeta.set('thu.ds.trang', n); return { truoc: truoc ?? null, sau: await ctx.userMeta.get('thu.ds.trang') }; },
});

test('ctx.userMeta trong action của app: ghi / đọc của chính người gọi', { skip }, async () => {
  assert.deepEqual((await goi(nhoTrang, { n: 50 }, u(t1, 901))).data, { truoc: null, sau: 50 });
  assert.deepEqual((await goi(nhoTrang, { n: 100 }, u(t1, 901))).data, { truoc: 50, sau: 100 });
  assert.deepEqual((await goi(nhoTrang, { n: 20 }, u(t1, 902))).data, { truoc: null, sau: 20 }, 'người khác: giá trị riêng');
  assert.equal(await ma(goi(nhoTrang, { n: 1 }, { ...u(t1, 901), kind: 'apikey', actor: 'apikey:k1' })), 'UNAUTHORIZED', 'khoá API không có tuỳ chọn cá nhân');
});

test('core.me.meta.*: list / set / delete; người khác và đơn vị khác không thấy; lỗi rõ', { skip }, async () => {
  await goi(UM.meMetaSetAction, { key: 'thu.ds.cot', value: ['ma', 'ten'] }, u(t1, 901));
  await goi(UM.meMetaSetAction, { key: 'thu.ds.loc', value: { trang_thai: 'mo' } }, u(t1, 901));
  await goi(UM.meMetaSetAction, { key: 'thu.ds.cot', value: ['ma', 'ten', 'gia'] }, u(t1, 901)); // ghi đè
  assert.deepEqual((await goi(UM.meMetaListAction, { prefix: 'thu.ds' }, u(t1, 901))).data.values, { 'thu.ds.cot': ['ma', 'ten', 'gia'], 'thu.ds.loc': { trang_thai: 'mo' }, 'thu.ds.trang': 100 });
  assert.deepEqual((await goi(UM.meMetaListAction, {}, u(t1, 902))).data.values, { 'thu.ds.trang': 20 }, 'người khác chỉ thấy của mình');
  assert.deepEqual((await goi(UM.meMetaListAction, {}, u(t2, 903))).data.values, {}, 'đơn vị khác không thấy');
  assert.deepEqual((await goi(UM.meMetaDeleteAction, { key: 'thu.ds.loc' }, u(t1, 901))).data, { key: 'thu.ds.loc', deleted: true });
  assert.deepEqual((await goi(UM.meMetaDeleteAction, { key: 'thu.ds.loc' }, u(t1, 901))).data, { key: 'thu.ds.loc', deleted: false });
  assert.equal(await ma(goi(UM.meMetaSetAction, { key: 'thu.chua.khai', value: 1 }, u(t1, 901))), 'VALIDATION_ERROR', 'khoá chưa đăng ký');
  assert.equal(await ma(goi(UM.meMetaSetAction, { key: 'thu.in.kho', value: 'a3' }, u(t1, 901))), 'VALIDATION_ERROR', 'enum ngoài danh sách');
  assert.equal(await ma(goi(UM.meMetaSetAction, { key: 'thu.ds.loc', value: { x: 'y'.repeat(17_000) } }, u(t1, 901))), 'VALIDATION_ERROR', 'quá 16 KB');
  assert.equal(await ma(goi(UM.meMetaListAction, {}, { tenantId: t1, actor: 'public', kind: 'public', permissions: new Set() })), 'UNAUTHORIZED', 'chưa đăng nhập ⇒ UNAUTHORIZED (cổng là "đã đăng nhập", R-USER-32)');
  assert.equal(await ma(goi(UM.meMetaSetAction, { key: 'thu.ds.cot', value: [] }, u(t1, 901), { via: 'mcp:thu' })), 'FORBIDDEN', 'trợ lý không ghi tuỳ chọn của người');
  const r = (await c.query("SELECT key, updated_by FROM user_meta_values WHERE tenant_id = $1 AND user_id = 901 ORDER BY key", [t1])).rows;
  assert.deepEqual(r, [{ key: 'thu.ds.cot', updated_by: 'user:901' }, { key: 'thu.ds.trang', updated_by: 'user:901' }]);
});

// [2026-12-05 06:30 PM Johnny Chu - Chu Hoàng Anh] USERS-CORE-DRIFT — B9 (R-USER-16/32): từ cấm trong khoá, cờ adminVisible, khoá hồ sơ lõi, cổng "đã đăng nhập" của core.me.meta.*, helper cho core.users.get.
test('R-USER-16: khoá chứa từ cấm (đoạn tách theo . và _) bị chặn lúc khai; từ chứa trong từ khác thì không', () => {
  for (const w of ['price', 'amount', 'qty', 'tax', 'status', 'role', 'perm', 'permission', 'token', 'cookie', 'password', 'secret']) {
    assert.throws(() => registerUserMetaKeys('thu', [{ key: `thu.ds.${w}`, label: 'x', type: 'string' }]), /từ cấm/, w);
    assert.throws(() => registerUserMetaKeys('thu', [{ key: `thu.${w}_cua_toi.a`, label: 'x', type: 'string' }]), /từ cấm/, `${w}_…`);
  }
  assert.doesNotThrow(() => registerUserMetaKeys('thu', [{ key: 'thu.ds.taxonomy_cot', label: 'x', type: 'string' }])); // "taxonomy" ≠ "tax"
});

test('R-USER-32: khoá hồ sơ lõi + cờ adminVisible; manifest dùng admin_visible', async () => {
  const keysNow = Object.fromEntries(listUserMetaKeys().map((x) => [x.key, x]));
  assert.equal(keysNow['bizcity.profile.locale']?.adminVisible, true);
  assert.equal(keysNow['bizcity.profile.phone_display']?.adminVisible, true);
  assert.equal(keysNow['bizcity.profile.phone_display']?.pii, true);
  assert.notEqual(keysNow['bizcity.list.saved_views']?.adminVisible, true, 'bộ lọc đã lưu không bao giờ lộ cho quản trị');
  assert.notEqual(keysNow['bizcity.import.mappings']?.adminVisible, true);
  const UMod = await import('../dist/core/user-meta.js');
  assert.deepEqual(UMod.adminVisibleMetaKeys(), ['bizcity.profile.locale', 'bizcity.profile.phone_display']);
  const { authzManifest } = await import('../dist/core/authz-manifest.js');
  const m = authzManifest('thu', { userMeta: [{ key: 'thu.ds.ghi_chu', label: 'Ghi chú', type: 'text', adminVisible: true }, { key: 'thu.ds.cot', label: 'Cột', type: 'string[]', adminVisible: false }] });
  assert.deepEqual(m.user_meta, [{ key: 'thu.ds.cot', label: 'Cột', type: 'string[]' }, { key: 'thu.ds.ghi_chu', label: 'Ghi chú', type: 'text', admin_visible: true }]);
});

test('core.me.meta.*: cổng là "đã đăng nhập" (không cần documents:read); khoá API ⇒ UNAUTHORIZED', { skip }, async () => {
  await c.query("INSERT INTO users (id, tenant_id, email, full_name, password_hash, role, is_active) VALUES (904, $1, 'u904@um.vn', 'u904', 'x', 'viewer', true)", [t1]);
  const trong = nguoi(t1, 904); // không quyền nào
  assert.deepEqual((await goi(UM.meMetaSetAction, { key: 'bizcity.profile.locale', value: 'en' }, trong)).data, { key: 'bizcity.profile.locale' });
  assert.deepEqual((await goi(UM.meMetaListAction, { prefix: 'bizcity.profile' }, trong)).data.values, { 'bizcity.profile.locale': 'en' });
  assert.equal(await ma(goi(UM.meMetaSetAction, { key: 'bizcity.profile.locale', value: 'en' }, { ...trong, kind: 'apikey', actor: 'apikey:k9' })), 'UNAUTHORIZED');
  assert.equal(await ma(goi(UM.meMetaSetAction, { key: 'bizcity.profile.locale', value: 'en' }, { tenantId: t1, actor: 'public', kind: 'public', permissions: new Set() })), 'UNAUTHORIZED');
  assert.equal(await ma(goi(UM.meMetaSetAction, { key: 'bizcity.profile.locale', value: 'en' }, trong, { via: 'mcp:thu' })), 'FORBIDDEN', 'trợ lý vẫn không ghi tuỳ chọn của người');
});

test('listAdminVisibleMeta: chỉ khoá adminVisible của đúng người, đúng đơn vị', { skip }, async () => {
  const { listAdminVisibleMeta } = await import('../dist/core/user-meta.js');
  await goi(UM.meMetaSetAction, { key: 'bizcity.profile.phone_display', value: '0901 000 111' }, u(t1, 901));
  await goi(UM.meMetaSetAction, { key: 'bizcity.profile.locale', value: 'vi' }, u(t1, 901));
  await goi(UM.meMetaSetAction, { key: 'bizcity.list.saved_views', value: { a: 1 } }, u(t1, 901));
  await goi(UM.meMetaSetAction, { key: 'thu.ds.cot', value: ['x'] }, u(t1, 901));
  const tx = db; // đọc bằng kết nối thử (RLS không bật cho vai thử khi không đặt tenant) — điều kiện tenant_id nằm trong câu
  assert.deepEqual(await listAdminVisibleMeta(tx, t1, '901'), { 'bizcity.profile.locale': 'vi', 'bizcity.profile.phone_display': '0901 000 111' });
  assert.deepEqual(await listAdminVisibleMeta(tx, t2, '901'), {}, 'đơn vị khác: không có');
  assert.deepEqual(await listAdminVisibleMeta(tx, t1, '902'), {}, 'người khác: không có');
});
