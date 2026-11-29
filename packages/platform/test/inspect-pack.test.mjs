// [2026-11-29 08:07 PM Johnny Chu - Chu Hoàng Anh] S006-I3-2 — gói truy vết bizcity_trace_pack@1: phần thuần (TP-2 đường dẫn, TP-3 thuộc tính, TP-4 trần, TP-7 tự quét)
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { buildTracePack, fitTracePack, scanTracePack, TRACE_PACK_SCHEMA } = await import('../dist/inspect/pack.js');

const META = { version: '0.7.0', modules: [{ id: 'ban-hang', version: '0.3.1' }], lastMigration: '0099_x.sql', now: () => new Date('2026-11-29T00:00:00Z') };
const span = (id, parent, extra = {}) => ({ traceId: 'a'.repeat(32), spanId: id, ...(parent ? { parentSpanId: parent } : {}), name: `s-${id}`, kind: 'internal', startMs: 1732881234567.123456, durationMs: 0.123456789, error: false, attributes: {}, ...extra });
const detail = (over = {}) => ({
  traceId: 'a'.repeat(32), root: 'POST /x', startedAt: '2026-11-29T00:00:00Z', durationMs: 12.3456789, spanCount: 2, sqlCount: 1, sqlMs: 1.23456789, errors: 0, rejected: 0,
  duplicateGroups: 0, n1Groups: 0, slowSql: 0, cacheReads: 0, cacheHits: 0, dropped: { spans: 0, sql: 0, cache: 0 },
  spans: [span('0000000000000001'), span('0000000000000002', '0000000000000001')], sql: [], cache: [], cacheGroups: [],
  groups: [{ fingerprint: 'f1', op: 'SELECT', table: 'documents', text: 'select * from "documents" where "id" = ?', count: 1, totalMs: 1.23456789, maxMs: 1.2, callers: [{ caller: 'modules/ban-hang/src/duyet.ts:48', count: 1 }], flags: [] }],
  ...over,
});

test('dựng gói: đúng schema, có lõi + module + migration cuối, số đo làm tròn 3 chữ số', () => {
  const p = buildTracePack(detail(), META);
  assert.equal(p.schema, TRACE_PACK_SCHEMA);
  assert.deepEqual(p.core, { version: '0.7.0', modules: [{ id: 'ban-hang', version: '0.3.1' }], lastMigration: '0099_x.sql' });
  assert.equal(p.spans[0].durationMs, 0.123);
  assert.equal(p.summary.durationMs, 12.346);
  assert.equal(p.truncated, false);
  assert.deepEqual(scanTracePack(p), [], 'gói sạch không bị tự quét chặn (kể cả số đo thập phân)');
});

test('TP-2: nơi gọi tuyệt đối (Windows, /home, file://) ⇒ cắt về tương đối', () => {
  const g = detail().groups[0];
  const p = buildTracePack(detail({ groups: [{ ...g, callers: [{ caller: 'C:\\Users\\x\\repo\\src\\a.ts:1', count: 1 }, { caller: '/home/u/repo/src/b.ts:2', count: 1 }, { caller: 'file:///srv/app/c.ts:3', count: 1 }] }] }), META);
  assert.deepEqual(p.sql[0].callers.map((c) => c.caller), ['repo/src/a.ts:1', 'repo/src/b.ts:2', 'srv/app/c.ts:3']);
  assert.deepEqual(scanTracePack(p), []);
});

test('TP-3: thuộc tính span ngoài danh sách cho phép bị bỏ', () => {
  const p = buildTracePack(detail({ spans: [span('0000000000000001', undefined, { attributes: { 'bizcity.action.id': 'ban-hang.don.duyet', 'http.request.header.authorization': 'x', 'user.email': 'y' } })] }), META);
  assert.deepEqual(p.spans[0].attributes, { 'bizcity.action.id': 'ban-hang.don.duyet' });
});

test('mã lỗi trên span ⇒ mục lỗi kèm cách sửa theo danh mục', async () => {
  // [2026-11-29 11:27 PM Johnny Chu - Chu Hoàng Anh] S004-W2-8 phần 2b-1 — lõi riêng không còn phương án của sổ kế toán (gói kế toán đăng ký lúc nạp) ⇒ test đăng ký phương án
  //   qua cơ chế chung, rồi kiểm gói trace lấy đúng phương án theo mã (cùng đường như khi app đăng ký).
  const { registerErrorRemedies } = await import('@bizcity/contracts');
  registerErrorRemedies({ remedies: { PERIOD_LOCKED: { steps: [{ text: 'Mở khoá kỳ hoặc lập ở kỳ đang mở' }], owner: 'owner', verify: {} } } });
  const p = buildTracePack(detail({ spans: [span('0000000000000001', undefined, { error: true, attributes: { 'bizcity.error.code': 'PERIOD_LOCKED' } })] }), META);
  assert.equal(p.errors[0].code, 'PERIOD_LOCKED');
  assert.ok(p.errors[0].remedy, 'có cách sửa');
});

test('TP-4: quá trần ⇒ cắt span sâu trước, giữ gốc + span lỗi, ghi truncated', () => {
  const spans = [span('r', undefined), span('e', 'r', { error: true })];
  for (let i = 0; i < 400; i++) spans.push(span(`s${i}`, i === 0 ? 'r' : `s${i - 1}`, { name: 'x'.repeat(200) }));
  const p = fitTracePack(buildTracePack(detail({ spans }), META), 20_000);
  assert.ok(Buffer.byteLength(JSON.stringify(p)) <= 20_000);
  assert.ok(p.truncated && p.truncated.spans > 0);
  const ids = p.spans.map((s) => s.spanId);
  assert.ok(ids.includes('r') && ids.includes('e'), 'giữ gốc và span lỗi');
  assert.ok(!ids.includes('s399'), 'span sâu nhất bị cắt trước');
});

test('TP-7: tự quét bắt email, số điện thoại, token, đường dẫn tuyệt đối', () => {
  const base = buildTracePack(detail(), META);
  const lay = (s) => scanTracePack({ ...base, summary: { ...base.summary, root: s } });
  assert.deepEqual(lay('gửi a.b@vi-du.vn'), ['email']);
  assert.deepEqual(lay('gọi 0909 123 456'), ['phone']);
  assert.deepEqual(lay('Bearer abcdefghijklmnopqrstu'), ['token']);
  assert.deepEqual(lay('mở /home/u/x'), ['abs-path']);
  assert.deepEqual(lay('mở C:\\Users\\x'), ['abs-path']);
});

// [2026-11-29 09:48 PM Johnny Chu - Chu Hoàng Anh] S006-I3-2 — chỉ quét giá trị chữ: số đo dạng số không bao giờ bị nhận nhầm là SĐT
test('TP-7 không chặn nhầm số đo: giá trị số dài (0909123456) vẫn sạch; cùng giá trị ở dạng chữ thì bị chặn', () => {
  const base = buildTracePack(detail(), META);
  const so = { ...base, summary: { ...base.summary, durationMs: 909123456, sqlMs: 84909123456 } };
  assert.deepEqual(scanTracePack(so), []);
  assert.deepEqual(scanTracePack({ ...base, summary: { ...base.summary, root: '0909123456' } }), ['phone']);
  assert.deepEqual(scanTracePack({ ...base, spans: [{ ...base.spans[0], attributes: { '/home/u/x': 'a' } }] }), ['abs-path'], 'tên khoá cũng được quét');
});
