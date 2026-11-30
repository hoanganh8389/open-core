// [2026-11-30 05:56 PM Johnny Chu - Chu Hoàng Anh] S007-T-6 — chạy vector chung định danh + chủ dữ liệu (packages/contracts/vectors/identity-authority.vectors.json)
// trên hiện thực TS: khuôn spine trên dây, tra mã theo ngày, cổng ghi cục bộ, nhận thay đổi từ chủ. Hiện thực PHP / SQL của app chạy cùng tệp.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const C = await import('@bizcity/contracts');
const V = JSON.parse(readFileSync(new URL('../../contracts/vectors/identity-authority.vectors.json', import.meta.url), 'utf8'));
const SCHEMA = { item: C.itemRefSchema, partner: C.partnerRefSchema, contact: C.contactRefSchema, branch: C.branchRefSchema };

test('vector: đúng tên khuôn và đủ các phần', () => {
  assert.equal(V.schema, 'bizcity_identity_vectors@1');
  for (const k of ['wireRef', 'codeAt', 'localWrite', 'incoming', 'transition', 'mapping']) assert.ok(V[k].cases.length > 0, k);
});

test('vector wireRef: tham chiếu trên dây theo spine (ID nào được đi, ID nào bị cấm)', () => {
  for (const c of V.wireRef.cases) {
    const r = SCHEMA[c.axis].safeParse(c.value);
    assert.equal(r.success, c.ok, c.name);
    if (!c.ok) assert.equal(r.error.issues[0].path.join('.'), c.path, `${c.name}: trường bị báo`);
  }
});

test('vector codeAt: tra (mã, ngày) ra đúng một khoảng hiệu lực', () => {
  for (const c of V.codeAt.cases) {
    const r = C.resolveCodeAt(c.ranges, c.day);
    assert.equal(r.status, c.expect.status, c.name);
    assert.equal(r.range, c.expect.range === null ? null : c.ranges[c.expect.range], `${c.name}: khoảng`);
    if (c.expect.refs) assert.deepEqual(r.refs, c.expect.refs, `${c.name}: refs`);
  }
});

test('vector localWrite + incoming: ai được ghi, thay đổi nào bản chiếu nhận', () => {
  for (const c of V.localWrite.cases) assert.deepEqual(C.decideLocalWrite(c.authority ?? undefined, c.instance), c.expect, c.name);
  for (const c of V.incoming.cases) assert.deepEqual(C.decideIncomingChange(c.authority ?? undefined, c.change), c.expect, c.name);
});

// [2026-11-30 09:30 PM Johnny Chu - Chu Hoàng Anh] S007-T-11 — vector chuyển chủ + đề xuất ánh xạ
test('vector transition + mapping: chuyển chủ đi một chiều, ánh xạ chỉ theo (kind, code) khớp chính xác', () => {
  assert.ok(V.transition.cases.length >= 10 && V.mapping.cases.length >= 3);
  for (const c of V.transition.cases) assert.deepEqual(C.decideTransition(c.authority ?? undefined, c.op, c.target), c.expect, c.name);
  for (const c of V.mapping.cases) assert.deepEqual(C.proposeMapping(c.local, c.remote), c.expect, c.name);
});
