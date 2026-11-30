// [2026-11-29 10:47 PM Johnny Chu - Chu Hoàng Anh] R-MONEY-11 — bất biến tiền chạy thật: Σ dòng = tổng, Nợ = Có, Σ phân bổ = tổng gốc; tính chính xác;
// lỗi TRUY ĐƯỢC (docs/R-MONEY.md §3b): rule · chứng từ (docRef, docNo, link) · dòng · trường · expected / actual / diff chuỗi chính xác · remedy (bizcity_remedy@1);
// câu báo nêu số chứng từ + số tiền; nhiều dòng sai ⇒ báo từng dòng; trục chứng từ chặn ghi khi truyền dòng mà lệch, số chứng từ không bị tiêu.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { csdlMoi, themDonVi, nguoi, skip } from './_csdl.mjs';

const url = await csdlMoi('oc_t_money_inv');
const M = await import('../dist/core/money-invariants.js');
const { parseWorkflow } = await import('../dist/core/workflow.js');
const { defineDocumentType, documentSpine } = await import('../dist/core/document-spine.js');
const { db } = await import('../dist/db/client.js');

const bat = (fn) => { try { fn(); return null; } catch (e) { return e; } };
const doc = { docRef: 'ban-hang.hoa-don:HD-2026-0142', docNo: 'HD-2026-0142', label: 'Hoá đơn' };

test('Σ dòng = tổng: đúng thì qua; lệch ⇒ lỗi nêu chứng từ, link, hai số tiền, độ lệch, từng dòng, cách sửa', () => {
  M.assertLinesTotal(doc, 1250000, [{ key: 'L1', index: 1, amount: 1000000 }, { key: 'L2', index: 2, amount: '250000' }], { scale: 0 });
  M.assertLinesTotal(doc, '0.30', [{ key: 'a', amount: 0.1 }, { key: 'b', amount: '0.2' }], { scale: 2 }); // số thực sẽ ra 0.30000000000000004
  const e = bat(() => M.assertLinesTotal(doc, 1250000, [{ key: 'L1', index: 1, amount: 1000000 }, { key: 'L2', index: 2, amount: 150000 }, { key: 'L3', index: 3, amount: 99999 }], { scale: 0 }));
  assert.equal(e.code, 'VALIDATION_ERROR');
  assert.equal(e.message, 'Hoá đơn HD-2026-0142: tổng các dòng 1.249.999, tổng chứng từ 1.250.000 — lệch -1');
  const d = e.details;
  assert.equal(d.rule, 'R-MONEY-11.lines-total');
  assert.deepEqual([d.docRef, d.docNo, d.link], [doc.docRef, doc.docNo, '/app/ban-hang/hoa-don/HD-2026-0142']);
  assert.deepEqual([d.field, d.expected, d.actual, d.diff], ['total', '1250000', '1249999', '-1']);
  assert.deepEqual(d.lines.map((l) => [l.key, l.index, l.amount]), [['L1', 1, '1000000'], ['L2', 2, '150000'], ['L3', 3, '99999']]);
  assert.equal(d.remedy.owner, 'creator');
  assert.match(d.remedy.steps[0].text, /Mở Hoá đơn HD-2026-0142 \(\/app\/ban-hang\/hoa-don\/HD-2026-0142\)/);
  assert.ok(d.remedy.forbid.some((f) => /không sửa tổng/i.test(f)));
  assert.equal(d.remedy.verify.code, 'R-MONEY-11.lines-total');
});

test('số tiền sai ở dòng ⇒ báo TỪNG dòng (khoá, thứ tự, trường, giá trị, lý do), không gộp', () => {
  const e = bat(() => M.assertLinesTotal(doc, 100, [{ key: 'L1', index: 1, amount: '50' }, { key: 'L2', index: 2, amount: '1.000' }, { key: 'L3', index: 3, amount: '' }, { key: 'L4', index: 4, amount: '12.5' }], { scale: 0 }));
  assert.equal(e.code, 'VALIDATION_ERROR');
  assert.equal(e.details.rule, 'R-MONEY-11.line-amount');
  assert.equal(e.message, 'Hoá đơn HD-2026-0142: 3 dòng có số tiền không hợp lệ');
  assert.deepEqual(e.details.lines.map((l) => [l.line.key, l.line.index, l.field, l.actual]), [['L2', 2, 'amount', '1.000'], ['L3', 3, 'amount', ''], ['L4', 4, 'amount', '12.5']]);
  assert.ok(e.details.lines.every((l) => l.message.length > 0));
});

test('Nợ = Có: lệch ⇒ UNBALANCED_ENTRY có hai tổng + độ lệch; dòng hai bên / âm ⇒ báo theo dòng', () => {
  M.assertBalanced(doc, [{ key: 'N1', debit: '1100000' }, { key: 'C1', credit: 1000000 }, { key: 'C2', credit: '100000' }], { scale: 0 });
  const e = bat(() => M.assertBalanced(doc, [{ key: 'N1', debit: 1100000 }, { key: 'C1', credit: 1000000 }], { scale: 0 }));
  assert.equal(e.code, 'UNBALANCED_ENTRY');
  assert.equal(e.message, 'Hoá đơn HD-2026-0142: tổng Nợ 1.100.000, tổng Có 1.000.000 — lệch 100.000');
  assert.deepEqual([e.details.rule, e.details.expected, e.details.actual, e.details.diff, e.details.remedy.owner], ['R-MONEY-11.debit-credit', '1000000', '1100000', '100000', 'accountant']);
  const e2 = bat(() => M.assertBalanced(doc, [{ key: 'X', index: 1, debit: 5, credit: 5 }, { key: 'Y', index: 2, debit: -5 }], { scale: 0 }));
  assert.equal(e2.details.rule, 'R-MONEY-11.line-amount');
  assert.deepEqual(e2.details.lines.map((l) => l.line.key), ['X', 'Y']);
});

test('Σ phân bổ = tổng gốc; số lẻ đúng tới xu (tiền 2 chữ số lẻ)', () => {
  M.assertAllocation(doc, '100.00', [{ key: 'a', amount: '33.34' }, { key: 'b', amount: '33.33' }, { key: 'c', amount: '33.33' }]);
  const e = bat(() => M.assertAllocation(doc, '100.00', [{ key: 'a', amount: '33.33' }, { key: 'b', amount: '33.33' }, { key: 'c', amount: '33.33' }]));
  assert.equal(e.details.rule, 'R-MONEY-11.allocation');
  assert.deepEqual([e.details.expected, e.details.actual, e.details.diff], ['100.00', '99.99', '-0.01']);
  assert.equal(e.message, 'Hoá đơn HD-2026-0142: tổng các phần phân bổ 99,99, tổng gốc 100 — lệch -0,01');
});

test('số lớn tính chính xác (vượt độ chính xác của số thực vẫn đúng tới xu)', () => {
  M.assertLinesTotal(doc, '99999999999999.99', [{ key: 'a', amount: '99999999999999' }, { key: 'b', amount: '0.99' }]);
  const e = bat(() => M.assertLinesTotal(doc, '99999999999999.99', [{ key: 'a', amount: '99999999999999' }, { key: 'b', amount: '0.98' }]));
  assert.equal(e.details.diff, '-0.01');
});

// ── trục chứng từ: truyền dòng ⇒ lõi chặn ghi khi lệch ─────────────────────────────────────────────────────────────────────────
const wf = parseWorkflow(`
type: thu.hd
label: Hoá đơn thử
states:
  draft: { group: draft, label: Nháp }
  done:  { group: approved, label: Xong }
transitions:
  ok: { title: Xong, from: [draft], to: done, permission: documents:write }
`, 'thu.hd.yaml');
defineDocumentType({ type: 'thu.hd', label: 'Hoá đơn thử', series: 'HT', workflow: wf });
let t1;
before(async () => { if (url) t1 = await themDonVi(url, 'inv-1'); });
after(async () => { await db.destroy(); });
const tx = (fn) => db.transaction().execute(fn);
const actor = nguoi('1', 1, 'documents:write').actor;

test('trục chứng từ: tạo / sửa có dòng lệch ⇒ chặn, lỗi nêu số chứng từ vừa cấp + link; số không bị tiêu', { skip }, async () => {
  const ok = await tx((trx) => documentSpine.create(trx, t1, 'thu.hd', { total: 300000, lines: [{ key: 'L1', amount: 100000 }, { key: 'L2', amount: 200000 }] }, actor));
  assert.equal(ok.total, 300000);
  const e = await tx((trx) => documentSpine.create(trx, t1, 'thu.hd', { total: 300000, lines: [{ key: 'L1', index: 1, amount: 100000 }, { key: 'L2', index: 2, amount: 199000 }] }, actor)).catch((x) => x);
  assert.equal(e.details?.rule, 'R-MONEY-11.lines-total');
  assert.match(e.message, /^Hoá đơn thử HT-\d{4}-\d+: tổng các dòng 299\.000, tổng chứng từ 300\.000 — lệch -1\.000$/);
  assert.equal(e.details.link, `/app/thu/hd/${e.details.docNo}`);
  const next = await tx((trx) => documentSpine.create(trx, t1, 'thu.hd', { total: 5 }, actor));
  assert.equal(next.docNo, e.details.docNo, 'giao dịch bị huỷ ⇒ số chứng từ dùng lại được, không thủng dãy');
  const e2 = await tx((trx) => documentSpine.update(trx, t1, ok.docRef, { total: 400000, lines: [{ key: 'L1', amount: 100000 }, { key: 'L2', amount: 200000 }] }, actor)).catch((x) => x);
  assert.deepEqual([e2.details?.rule, e2.details?.docNo, e2.details?.expected, e2.details?.actual], ['R-MONEY-11.lines-total', ok.docNo, '400000', '300000']);
  assert.equal((await tx((trx) => documentSpine.get(trx, t1, ok.docRef))).total, 300000, 'sửa bị chặn ⇒ tổng giữ nguyên');
});
