// [2026-11-30 07:18 PM Johnny Chu - Chu Hoàng Anh] S007-T-10 phần 1 — chạy vector chung phía nhận bizcity_sync@1 (packages/contracts/vectors/sync.vectors.json)
// trên hiện thực TS: khuôn trang, quyết định áp từng dòng (lặp / sai thứ tự / bia mộ / sai chủ / sai epoch), con trỏ, so digest.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const C = await import('@bizcity/contracts');
const V = JSON.parse(readFileSync(new URL('../../contracts/vectors/sync.vectors.json', import.meta.url), 'utf8'));

test('vector: đúng tên khuôn và đủ bốn phần', () => {
  assert.equal(V.schema, 'bizcity_sync_vectors@1');
  for (const k of ['page', 'apply', 'cursor', 'digest']) assert.ok(V[k].cases.length > 0, k);
});

test('vector page: khuôn một trang feed', () => {
  for (const c of V.page.cases) {
    const r = C.changePageSchema.safeParse(c.value);
    assert.equal(r.success, c.ok, c.name);
    if (!c.ok) assert.equal(r.error.issues[0].path.join('.'), c.path, `${c.name}: trường bị báo`);
  }
});

test('vector apply: lặp không áp hai lần, dòng cũ không hồi sinh bia mộ, sai chủ / epoch ⇒ cách ly', () => {
  for (const c of V.apply.cases) {
    const a = c.authority === 'replica' ? V.apply.replica : c.authority ?? undefined;
    assert.deepEqual(C.decideApply(a, c.owner ?? undefined, c.local, c.row), c.expect, c.name);
  }
});

test('vector cursor + digest', () => {
  for (const c of V.cursor.cases) {
    const page = { data: Array.from({ length: c.rows }, () => ({})), meta: c.meta };
    assert.deepEqual(C.nextCursor(c.prev, page), c.expect, c.name);
  }
  for (const c of V.digest.cases) assert.deepEqual(C.diffDigest(c.local, c.remote), c.expect, c.name);
});
