// [2026-12-02 03:05 PM Johnny Chu - Chu Hoàng Anh] S007-I-3 — PHÉP THỬ 6 (gom): cô lập trace + cache giữa đơn vị và giữa instance, một tệp test ÂM.
//   Đơn vị A (devtools:read) không đọc được trace / liên kết / gói truy vết / lần đọc đệm của B; giá trị đệm phạm vi tenant không đi sang B;
//   khoá đệm trên trace chỉ ở dạng băm; core.inspect.caches không có khoá / giá trị / mã đơn vị — NHƯNG số đếm là của CẢ TIẾN TRÌNH (ghi rõ, chờ chủ: Q-I-6);
//   instance khác (tiến trình khác) không thấy đệm của tiến trình này (đệm trong bộ nhớ, không kho dùng chung — chủ chốt Q-C-5: không Redis cho 1.0).
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { z } from 'zod';
import { csdlMoi, themDonVi, nguoi, skip } from './_csdl.mjs';

const url = await csdlMoi('oc_t_inspect_co_lap');
const { env } = await import('../dist/config/env.js');
env.OTEL_SDK_DISABLED = '';
const { initTracing, disableTracing } = await import('../dist/core/tracing.js');
initTracing();
const ins = await import('../dist/inspect/collector.js');
const A = await import('../dist/inspect/actions.js');
const { defineCache } = await import('../dist/cache/cache.js');
const { defineAction, runAction } = await import('../dist/core/actions.js');
const { db } = await import('../dist/db/client.js');

const skipDem = skip || (process.env.CACHE === 'off' && 'CACHE=off: ca này đo giá trị trong đệm');
let tA, tB;
before(async () => { if (url) { tA = await themDonVi(url, 'co-lap-a'); tB = await themDonVi(url, 'co-lap-b'); } });
after(async () => { ins.disableInspector(); await disableTracing(); await db.destroy(); });
beforeEach(() => { ins.disableInspector(); ins.enableInspector(); });

const MOI = 'moi-co-lap-0909123456';
const DEM = defineCache({ invalidatedBy: ['phép thử 6'], name: 'thu.co-lap.ten', scope: 'tenant' });
const GHI_DOC = defineAction({
  id: 'thu.co-lap.lam', title: 'Phép thử 6: ghi + đọc đệm', permission: 'documents:write', effect: 'write', idempotency: 'required', sideEffects: ['documents'], expose: {},
  input: z.object({ ten: z.string(), khoa: z.string().default('khoa-chung') }), output: z.object({ ten: z.string() }),
  async handler(ctx, { ten, khoa }) {
    const v = await DEM.get(khoa, { tenantId: ctx.tenant.id }, async () => `${ten}|${MOI}`);
    await ctx.events.emit('thu.co-lap.da-lam', { ten: MOI }, { subject: `thu.co-lap:${ctx.tenant.id}` });
    return { ten: v.split('|')[0] };
  },
});
const dev = (t) => nguoi(t, 9, 'devtools:read');
const ghi = (t) => nguoi(t, 1, 'documents:write');
let k = 0;
const goi = (def, input, auth) => runAction(def, input, { auth, requestId: `r-co-lap-${++k}`, ...(def.effect === 'write' ? { idempotencyKey: `khoa-co-lap-${k}` } : {}) });
const maLoi = async (p) => { try { await p; return 'OK'; } catch (e) { return e.code; } };
const traceCua = async (t, id) => (await goi(A.inspectTracesAction, {}, dev(t))).data.traces.find((x) => JSON.stringify(x).includes(id));

test('trace: A chỉ thấy lượt của A; mã trace của B ⇒ NOT_FOUND ở chi tiết và gói truy vết, liên kết rỗng', { skip }, async () => {
  await goi(GHI_DOC, { ten: 'cua-a' }, ghi(tA));
  await goi(GHI_DOC, { ten: 'cua-b' }, ghi(tB));
  const dsA = (await goi(A.inspectTracesAction, {}, dev(tA))).data.traces;
  assert.ok(dsA.length >= 1 && dsA.every((x) => x.tenantId === tA), 'danh sách của A chỉ có lượt của A');
  const trB = await traceCua(tB, 'thu.co-lap.lam');
  assert.ok(trB, 'B thấy lượt của B');
  assert.ok(!dsA.some((x) => x.traceId === trB.traceId));
  assert.equal(await maLoi(goi(A.inspectTraceAction, { traceId: trB.traceId }, dev(tA))), 'NOT_FOUND');
  assert.equal(await maLoi(goi(A.inspectPackAction, { traceId: trB.traceId }, dev(tA))), 'NOT_FOUND');
  const lk = (await goi(A.inspectLinksAction, { traceId: trB.traceId }, dev(tA))).data;
  assert.deepEqual([lk.events.length, lk.audit.length], [0, 0], 'không thấy sự kiện / bằng chứng của B');
});

test('đệm phạm vi tenant: cùng khoá, A và B mỗi bên một giá trị; lần đọc đệm của B không nằm trong trace của A; khoá chỉ ở dạng băm', { skip: skipDem }, async () => {
  ins.clearInspector();
  const a = await goi(GHI_DOC, { ten: 'gia-tri-a', khoa: 'khoa-hai' }, ghi(tA)); // khoá riêng: ca trước đã nạp khoa-chung
  const b = await goi(GHI_DOC, { ten: 'gia-tri-b', khoa: 'khoa-hai' }, ghi(tB));
  assert.equal(a.data.ten, 'gia-tri-a'); assert.equal(b.data.ten, 'gia-tri-b', 'B không nhận giá trị đệm của A');
  const trA = await traceCua(tA, 'thu.co-lap.lam');
  const ct = (await goi(A.inspectTraceAction, { traceId: trA.traceId }, dev(tA))).data;
  const raw = JSON.stringify(ct);
  assert.ok(ct.cache.length >= 1, 'trace của A có lần đọc đệm');
  for (const bi of ['khoa-hai', 'gia-tri-b', MOI, `"${tB}"`]) assert.ok(!raw.includes(bi), `trace của A không có ${bi}`);
});

test('core.inspect.caches: không khoá, không giá trị, không mã đơn vị — số đếm là của CẢ TIẾN TRÌNH (Q-I-6, chờ chủ)', { skip: skipDem }, async () => {
  ins.clearInspector();
  await goi(GHI_DOC, { ten: 'chi-b-doc' }, ghi(tB));
  const r = (await goi(A.inspectCachesAction, {}, dev(tA))).data;
  const raw = JSON.stringify(r);
  for (const bi of ['khoa-chung', 'chi-b-doc', MOI, `"${tA}"`, `"${tB}"`]) assert.ok(!raw.includes(bi), `không có ${bi}`);
  const c = r.caches.find((x) => x.name === 'thu.co-lap.ten');
  assert.ok(c && c.size >= 2, 'HIỆN TRẠNG: cỡ đệm gồm mục của cả A và B — A thấy mức hoạt động của B (số đếm, không nội dung). Đổi hành vi theo Q-I-6 thì sửa ca này.');
});

test('instance khác (tiến trình khác) không thấy đệm của tiến trình này: đệm trong bộ nhớ, không kho dùng chung', { skip: skipDem }, async () => {
  const pre = `const { defineCache } = await import(${JSON.stringify(new URL('../dist/cache/cache.js', import.meta.url).href)});
    const d = defineCache({ invalidatedBy: ['phép thử 6'], name: 'thu.co-lap.ten', scope: 'global' });
    let nap = 0; const v = await d.get('khoa-chung', {}, async () => { nap++; return 'cua-tien-trinh-moi'; });
    console.log(JSON.stringify({ nap, v }));`;
  const G = defineCache({ invalidatedBy: ['phép thử 6'], name: 'thu.co-lap.chung', scope: 'global' });
  await G.get('khoa-chung', {}, async () => 'cua-tien-trinh-nay');
  const r = spawnSync(process.execPath, ['--input-type=module', '-e', pre], { env: { ...process.env, BIZCITY_INSTANCE: 'oc-instance-khac' }, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const out = JSON.parse(r.stdout.trim().split('\n').pop());
  assert.deepEqual(out, { nap: 1, v: 'cua-tien-trinh-moi' }, 'tiến trình khác tự nạp, không đọc được giá trị của tiến trình này');
});
