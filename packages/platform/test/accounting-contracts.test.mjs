// [2026-11-29 02:00 PM Johnny Chu - Chu Hoàng Anh] S004-W2-8 (B-12, Q-P4-6 / 7 / 8) — tách @bizcity/accounting-contracts không đổi hành vi:
//   (1) chỉ lõi (chưa nạp gói kế toán): không có luật nhắc / mã đầu vào / căn cứ VN — còn đúng thư viện lõi (LIB-*, căn cứ NOI-BO);
//   (2) nạp gói kế toán: FINDINGS_LIBRARY, CATALOG_HINTS (+ hintHash), CATALOG_HINT_EXAMPLES, basisOf, LEGAL_BASES TRÙNG ĐÚNG mốc chụp trước khi tách
//       (fixtures/w28-goc.json); CATALOG_HINTS / FINDINGS_LIBRARY là cùng một đối tượng (chỗ đã giữ tham chiếu thấy đủ).
//   Mỗi tệp test chạy tiến trình riêng ⇒ (1) đo đúng trạng thái "chưa nạp".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const goc = JSON.parse(readFileSync(new URL('./fixtures/w28-goc.json', import.meta.url), 'utf8'));
const C = await import('@bizcity/contracts');
const truocNap = { findings: C.FINDINGS_LIBRARY.length, hints: Object.keys(C.CATALOG_HINTS).length, examples: Object.keys(C.CATALOG_HINT_EXAMPLES).length, lib: C.basisOf('LIB-UNKNOWN-001'), part: C.basisOf('PART-HINT-003') };
let loiChuaKhai;
try { C.catalogFinding('PART-HINT-003'); } catch (e) { loiChuaKhai = e.message; }
const refHints = C.CATALOG_HINTS, refFindings = C.FINDINGS_LIBRARY;
// [2026-11-29 11:01 PM Johnny Chu - Chu Hoàng Anh] S004-W2-8 phần 2b-1 — phương án khắc phục: chụp trạng thái chỉ lõi trước khi nạp gói kế toán
const remedyTruoc = { keys: Object.keys(C.ERROR_REMEDY), stop: C.STOP_THE_LINE_STEP.role, screens: 'SCREENS' in C, chief: C.REMEDY_ROLE_LABELS.chief_accountant }; const refRemedy = C.ERROR_REMEDY;

test('chỉ lõi: không có nội dung kế toán VN; thư viện lõi (LIB-*) vẫn đủ, căn cứ NOI-BO', () => {
  assert.equal(truocNap.hints, 0);
  assert.equal(truocNap.examples, 0);
  assert.equal(truocNap.findings, goc.findings.filter((f) => JSON.parse(f).gate === 'L').length);
  assert.deepEqual(truocNap.lib, [{ key: 'NOI-BO', title: 'Quy ước phần mềm', page: 'docs/can-cu/02-chuc-nang-va-can-cu.md' }]);
  assert.deepEqual(truocNap.part, []);
  assert.match(loiChuaKhai, /chưa khai trong CATALOG_HINTS/);
});

test('nạp @bizcity/accounting-contracts ⇒ trùng ĐÚNG mốc trước khi tách (thứ tự, nội dung, căn cứ, hintHash); cùng đối tượng', async () => {
  const A = await import('../../accounting-contracts/dist/index.js');
  assert.equal(C.CATALOG_HINTS, refHints, 'CATALOG_HINTS giữ đối tượng');
  assert.equal(C.FINDINGS_LIBRARY, refFindings, 'FINDINGS_LIBRARY giữ mảng');
  assert.deepEqual(C.FINDINGS_LIBRARY.map((f) => JSON.stringify(f)), goc.findings);
  assert.deepEqual(Object.keys(C.CATALOG_HINTS).map((k) => [k, C.hintHash(k)]), goc.hints);
  assert.equal(Object.keys(C.CATALOG_HINT_EXAMPLES).length, goc.examples);
  assert.deepEqual(Object.fromEntries(Object.keys(goc.basis).map((k) => [k, C.basisOf(k)])), goc.basis);
  assert.deepEqual(A.LEGAL_BASES, goc.legal);
  assert.equal(C.catalogFinding('PART-HINT-003', { other: 'KH01', name: 'An' }).code, 'PART-HINT-003');
  // gói kế toán xuất lại TOÀN BỘ gói chung (alias @ketoan/contracts → gói này không mất tên nào)
  for (const k of Object.keys(C)) assert.ok(k in A, `thiếu ${k} ở gói kế toán`);
  for (const k of ['INTAKE_CATALOG', 'QT_DOI_TUONG', 'QT_NHOM_HANG', 'QT_TO_CHUC_NGAN_HANG', 'FINDING_BASIS', 'BASE_HINTS']) assert.ok(k in A, k);
});

// [2026-11-29 11:01 PM Johnny Chu - Chu Hoàng Anh] S004-W2-8 phần 2b-1 — phương án khắc phục của kế toán: lõi riêng rỗng, nạp gói kế toán ⇒ đủ như trước khi tách, cùng đối tượng
test('phương án khắc phục: chỉ lõi rỗng (vai dừng ghi sổ = owner, không SCREENS); nạp gói kế toán ⇒ 4 mục sổ, 23 màn, vai + nhãn kế toán', async () => {
  assert.deepEqual(remedyTruoc, { keys: [], stop: 'owner', screens: false, chief: undefined });
  const A = await import('../../accounting-contracts/dist/index.js');
  assert.equal(C.ERROR_REMEDY, refRemedy, 'ERROR_REMEDY giữ đối tượng');
  assert.deepEqual(Object.keys(C.ERROR_REMEDY), ['UNBALANCED_ENTRY', 'PERIOD_LOCKED', 'POSTING_FAILED', 'LEDGER_APPEND_ONLY']);
  assert.equal(C.ERROR_REMEDY.PERIOD_LOCKED.owner, 'chief_accountant');
  assert.equal(C.ERROR_REMEDY.PERIOD_LOCKED.steps[1].screen, A.SCREENS.ACC2);
  assert.equal(C.STOP_THE_LINE_STEP.role, 'chief_accountant');
  assert.equal(C.ERROR_REMEDY.UNBALANCED_ENTRY.steps[0], C.STOP_THE_LINE_STEP, 'bước dừng ghi sổ là cùng đối tượng');
  assert.equal(C.REMEDY_ROLE_LABELS.chief_accountant, 'kế toán trưởng');
  assert.equal(Object.keys(A.SCREENS).length, 23);
});
