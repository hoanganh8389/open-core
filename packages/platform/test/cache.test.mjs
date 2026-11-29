// [2026-11-29 03:50 PM Johnny Chu - Chu Hoàng Anh] S006-C1-1 — defineCache (ADR-0007): phạm vi site / đơn vị / global, hạn, phiên bản, LRU, chống dồn nạp,
// lỗi nạp không vào đệm, xoá, số đếm, tên sai / trùng. Không cần CSDL.
import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL ??= 'postgres://x@localhost/x';
const { defineCache, listCaches, CacheScopeError } = await import('../dist/cache/cache.js');
const { withRequestContext } = await import('../dist/core/request-context.js');

const ctx = (siteId, tenantId) => (fn) => withRequestContext({ requestId: 'r-cache-0001', correlationId: 'c-cache-0001', ...(siteId ? { siteId } : {}), ...(tenantId ? { tenantId } : {}) }, fn);
let n = 0;
const ten = () => `thu.cache-${++n}`;
const dem = () => { let k = 0; const f = async () => `v${++k}`; f.count = () => k; return f; };

test('phạm vi site: cùng khoá, khác site ⇒ hai mục riêng (lỗi của role-assignments không thể xảy ra)', async () => {
  const c = defineCache({ name: ten() });
  const a = await ctx('site-a')(() => c.get('1', {}, async () => 'của A'));
  const b = await ctx('site-b')(() => c.get('1', {}, async () => 'của B'));
  assert.deepEqual([a, b], ['của A', 'của B']);
  assert.equal(await ctx('site-a')(() => c.get('1', {}, async () => 'không được nạp lại')), 'của A');
});

test('phạm vi tenant: thiếu đơn vị ⇒ CacheScopeError; khác đơn vị ⇒ mục riêng', async () => {
  const c = defineCache({ name: ten(), scope: 'tenant' });
  await assert.rejects(ctx('site-a')(() => c.get('k', {}, async () => 1)), CacheScopeError);
  assert.throws(() => ctx('site-a')(() => c.peek('k')), CacheScopeError);
  assert.equal(await ctx('site-a', '1')(() => c.get('k', {}, async () => 'đv1')), 'đv1');
  assert.equal(await ctx('site-a', '2')(() => c.get('k', {}, async () => 'đv2')), 'đv2');
  assert.equal(await ctx('site-b', '1')(() => c.get('k', {}, async () => 'site b đv1')), 'site b đv1');
});

// [2026-11-29 04:15 PM Johnny Chu - Chu Hoàng Anh] S006-C1-2 — đơn vị tường minh cho scope tenant
test('phạm vi tenant, đơn vị tường minh: chạy không cần ngữ cảnh; khác ngữ cảnh ⇒ ném; forget theo đơn vị', async () => {
  const c = defineCache({ name: ten(), scope: 'tenant' });
  assert.equal(await ctx('site-a')(() => c.get('k', { tenantId: '7' }, async () => 'đv7')), 'đv7');
  assert.equal(ctx('site-a')(() => c.peek('k', { tenantId: '7' })), 'đv7');
  assert.equal(ctx('site-a', '7')(() => c.peek('k')), 'đv7', 'cùng đơn vị qua ngữ cảnh ⇒ cùng mục');
  assert.throws(() => ctx('site-a', '8')(() => c.peek('k', { tenantId: '7' })), /khác đơn vị/);
  ctx('site-a')(() => c.forget('k', { tenantId: '7' }));
  assert.equal(ctx('site-a')(() => c.peek('k', { tenantId: '7' })), undefined);
});

test('phạm vi global: dùng chung mọi site', async () => {
  const c = defineCache({ name: ten(), scope: 'global' });
  await ctx('site-a')(() => c.get('tep', {}, async () => 'nội dung'));
  assert.equal(ctx('site-b')(() => c.peek('tep')), 'nội dung');
});

test('hạn: quá ttlMs ⇒ cũ (stale) và nạp lại', async () => {
  let t = 1_000;
  const c = defineCache({ name: ten(), ttlMs: 100, now: () => t });
  const load = dem();
  assert.equal(await c.get('k', {}, load), 'v1');
  t += 99;
  assert.equal(await c.get('k', {}, load), 'v1');
  t += 2;
  assert.equal(await c.get('k', {}, load), 'v2');
  const s = c.stats();
  assert.deepEqual([s.hits, s.misses, s.stale, s.loads], [1, 1, 1, 2]);
});

test('phiên bản: khác version ⇒ nạp lại; cùng version ⇒ trúng', async () => {
  const c = defineCache({ name: ten() });
  const load = dem();
  assert.equal(await c.get('k', { version: 3 }, load), 'v1');
  assert.equal(await c.get('k', { version: 3 }, load), 'v1');
  assert.equal(await c.get('k', { version: 4 }, load), 'v2');
  assert.equal(c.peek('k', { version: 3 }), undefined);
  assert.equal(c.peek('k', { version: 4 }), 'v2');
});

test('LRU: vượt max ⇒ bỏ mục dùng lâu nhất, đếm lý do lru', async () => {
  const c = defineCache({ name: ten(), max: 2 });
  await c.get('a', {}, async () => 'A');
  await c.get('b', {}, async () => 'B');
  await c.get('a', {}, async () => 'không nạp'); // a vừa dùng ⇒ b là cũ nhất
  await c.get('c', {}, async () => 'C');
  assert.equal(c.peek('b'), undefined);
  assert.equal(c.peek('a'), 'A');
  assert.equal(c.stats().evictions.lru, 1);
  assert.equal(c.stats().size, 2);
});

test('chống dồn nạp: 10 lời gọi đồng thời cùng khoá ⇒ nạp một lần', async () => {
  const c = defineCache({ name: ten() });
  let calls = 0;
  const load = () => new Promise((r) => setTimeout(() => r(`v${++calls}`), 10));
  const out = await Promise.all(Array.from({ length: 10 }, () => c.get('k', {}, load)));
  assert.equal(calls, 1);
  assert.ok(out.every((v) => v === 'v1'));
});

test('lỗi nạp: không vào đệm, ném lại nguyên lỗi, lần sau nạp lại', async () => {
  const c = defineCache({ name: ten() });
  await assert.rejects(c.get('k', {}, async () => { throw new Error('hỏng có chủ ý'); }), /hỏng có chủ ý/);
  assert.equal(c.peek('k'), undefined);
  assert.equal(await c.get('k', {}, async () => 'ok'), 'ok');
  assert.equal(c.stats().loadErrors, 1);
});

test('xoá: forget một khoá của site đang chạy; forgetScope chỉ site đang chạy; forgetAll mọi site', async () => {
  const c = defineCache({ name: ten() });
  for (const s of ['site-a', 'site-b']) for (const k of ['1', '2']) await ctx(s)(() => c.get(k, {}, async () => `${s}:${k}`));
  ctx('site-a')(() => c.forget('1'));
  assert.equal(ctx('site-a')(() => c.peek('1')), undefined);
  assert.equal(ctx('site-b')(() => c.peek('1')), 'site-b:1', 'forget ở site A không xoá site B');
  ctx('site-a')(() => c.forgetScope());
  assert.equal(ctx('site-a')(() => c.peek('2')), undefined);
  assert.equal(ctx('site-b')(() => c.peek('2')), 'site-b:2');
  c.forgetAll();
  assert.equal(c.stats().size, 0);
  assert.equal(c.stats().evictions.forget, 4);
});

test('tên sai / trùng / tham số sai ⇒ ném lúc khai báo; listCaches không có khoá hay giá trị', () => {
  assert.throws(() => defineCache({ name: 'Sai Ten' }), /chữ thường/);
  const name = ten();
  defineCache({ name });
  assert.throws(() => defineCache({ name }), /trùng vùng tên/);
  assert.throws(() => defineCache({ name: ten(), max: 0 }), /max/);
  assert.throws(() => defineCache({ name: ten(), ttlMs: 0 }), /ttlMs/);
  const s = listCaches().find((x) => x.name === name);
  assert.deepEqual(Object.keys(s).sort(), ['evictions', 'hits', 'loadErrors', 'loadMs', 'loads', 'max', 'misses', 'name', 'scope', 'size', 'stale']);
});
