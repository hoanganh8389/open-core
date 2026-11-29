// [2026-11-29 04:08 PM Johnny Chu - Chu Hoàng Anh] ADR-0008 — vector ULID chung (packages/contracts/vectors/ulid.vectors.json): một thuật toán ở open-core,
// mọi hiện thực (TS ở đây; PHP, SQL chạy cùng tệp) phải ra đúng chuỗi. Khuôn chung ULID_RE: ký tự đầu 0–7 (không tràn 48 bit thời gian).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const V = JSON.parse(readFileSync(new URL('../../contracts/vectors/ulid.vectors.json', import.meta.url), 'utf8'));
const { ulidFrom, ulidTime, ULID_RE, ulidSchema, newId, ID_KINDS } = await import('@bizcity/contracts');
const bytes = (h) => Uint8Array.from(Buffer.from(h, 'hex'));

test('vector: (ms, 10 byte) ⇒ đúng chuỗi; ulidTime đọc lại đúng ms', () => {
  assert.equal(V.schema, 'bizcity_ulid_vectors@1');
  assert.ok(V.cases.length >= 6);
  for (const c of V.cases) {
    assert.equal(ulidFrom(c.ms, bytes(c.random_hex)), c.ulid, `ms ${c.ms}`);
    assert.equal(ulidTime(c.ulid), c.ms);
    assert.match(c.ulid, ULID_RE);
  }
});

test('khuôn chung: chuỗi sai (thiếu ký tự, chữ thường, I L O U, ký tự đầu > 7) bị chặn ở ULID_RE và ulidSchema', () => {
  assert.equal(String(ULID_RE), String(new RegExp(V.canonical)));
  for (const s of V.invalid) {
    assert.equal(ULID_RE.test(s), false, s);
    assert.equal(ulidSchema.safeParse(s).success, false, s);
  }
  assert.throws(() => ulidTime('81ARYZ6S41000G40R40M30E209'), RangeError, 'tràn 48 bit');
});

test('đầu vào sai ⇒ RangeError; newId mọi trục khoá bằng ID qua khuôn chung', () => {
  for (const e of V.errors) assert.throws(() => ulidFrom(e.ms, bytes(e.random_hex)), RangeError, JSON.stringify(e));
  for (const k of ID_KINDS) assert.match(newId(k), ULID_RE);
});
