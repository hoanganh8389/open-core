// [2026-11-29 04:11 PM Johnny Chu - Chu Hoàng Anh] S006-I7-1 — khối Cache trên Bàn soi: mỗi lần đọc defineCache trong yêu cầu nằm trong trace (trúng / trượt / lỗi,
// thời gian nạp, khoá chỉ ở dạng băm); core.inspect.caches trả số đếm theo vùng tên; Bàn soi tắt ⇒ không thu, enabled=false.
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { z } from 'zod';
import { csdlMoi, themDonVi, nguoi, skip } from './_csdl.mjs';

const url = await csdlMoi('oc_t_inspect_cache');
const { env } = await import('../dist/config/env.js');
env.OTEL_SDK_DISABLED = ''; // cần span thật; không bộ xuất nào
const { initTracing, disableTracing } = await import('../dist/core/tracing.js');
initTracing();
const ins = await import('../dist/inspect/collector.js');
const { inspectTracesAction, inspectTraceAction, inspectCachesAction } = await import('../dist/inspect/actions.js');
const { defineCache } = await import('../dist/cache/cache.js');
// [2026-11-29 04:50 PM Johnny Chu - Chu Hoàng Anh] S006-C1-3 — mọi vùng tên khai invalidatedBy (bizcity_cache@1 R-STD-CACHE-4)
const IV = ['ca kiểm'];
// [2026-11-29 04:57 PM Johnny Chu - Chu Hoàng Anh] S006-C1-3 — SC-CACHE-P2 (bizcity_cache@1): bộ test phải xanh khi CACHE=off: ca đo trúng / trượt của đệm bỏ qua khi tắt
const skipDem = skip || (process.env.CACHE === 'off' && 'CACHE=off: ca này đo trúng / trượt của đệm');
const { defineAction, runAction } = await import('../dist/core/actions.js');
const { db } = await import('../dist/db/client.js');

let t1;
before(async () => { if (url) t1 = await themDonVi(url, 'soi-cache'); });
after(async () => { ins.disableInspector(); await disableTracing(); await db.destroy(); });
beforeEach(() => { ins.disableInspector(); ins.enableInspector(); });

const DANH_MUC = defineCache({ invalidatedBy: IV, name: 'thu.soi.danh-muc', scope: 'tenant' });
const DOC = defineAction({
  id: 'thu.soi3.doc', title: 'Soi: đọc đệm', permission: 'documents:read', effect: 'read', idempotency: 'natural',
  input: z.object({ hong: z.boolean().default(false) }), output: z.object({ n: z.number() }), expose: {},
  async handler(ctx, { hong }) {
    const o = { tenantId: ctx.tenant.id }; // runAction gọi thẳng không có đơn vị trong ngữ cảnh yêu cầu ⇒ truyền tường minh
    let n = 0;
    for (const k of ['ma-bi-mat-01', 'ma-bi-mat-01', 'ma-bi-mat-02']) n += (await DANH_MUC.get(k, o, async () => `giá trị của ${k}`)).length > 0 ? 1 : 0;
    if (hong) await DANH_MUC.get('ma-loi', o, async () => { throw new Error('nạp hỏng có chủ ý'); });
    return { n };
  },
});
const goi = (def, input, auth) => runAction(def, input, { auth, requestId: 'r-soi3-0001' });
const nv = () => nguoi(t1, 1, 'documents:read');
const dev = () => nguoi(t1, 9, 'devtools:read');

test('trace có từng lần đọc đệm: 1 trúng + 2 trượt, hai khoá khác nhau, khoá chỉ ở dạng băm', { skip: skipDem }, async () => {
  DANH_MUC.forgetAll();
  await goi(DOC, {}, nv());
  const [s] = (await goi(inspectTracesAction, {}, dev())).data.traces;
  assert.deepEqual([s.cacheReads, s.cacheHits], [3, 1]);
  const d = (await goi(inspectTraceAction, { traceId: s.traceId }, dev())).data;
  const g = d.cacheGroups.find((x) => x.cache === 'thu.soi.danh-muc');
  assert.deepEqual([g.hits, g.misses, g.errors, g.keys], [1, 2, 0, 2]);
  assert.ok(d.cache.every((c) => /^[0-9a-f]{8}$/.test(c.keyHash)));
  const raw = JSON.stringify(d);
  assert.ok(!raw.includes('ma-bi-mat') && !raw.includes('giá trị của'), 'không khoá thật, không giá trị');
});

test('lỗi nạp hiện là error trên trace; action vẫn báo lỗi như thường', { skip: skipDem }, async () => {
  DANH_MUC.forgetAll();
  await assert.rejects(goi(DOC, { hong: true }, nv()), /nạp hỏng có chủ ý/);
  const [s] = (await goi(inspectTracesAction, {}, dev())).data.traces;
  const d = (await goi(inspectTraceAction, { traceId: s.traceId }, dev())).data;
  assert.equal(d.cacheGroups.find((x) => x.cache === 'thu.soi.danh-muc').errors, 1);
});

test('core.inspect.caches: số đếm theo vùng tên, không khoá / giá trị; tắt ⇒ enabled=false', { skip: skipDem }, async () => {
  await goi(DOC, {}, nv());
  const r = (await goi(inspectCachesAction, {}, dev())).data;
  assert.equal(r.enabled, true);
  const c = r.caches.find((x) => x.name === 'thu.soi.danh-muc');
  assert.equal(c.scope, 'tenant');
  assert.ok(c.hits >= 1 && c.misses >= 1);
  assert.ok(!JSON.stringify(r).includes('ma-bi-mat'));
  ins.disableInspector();
  assert.deepEqual((await goi(inspectCachesAction, {}, dev())).data, { enabled: false, caches: [] });
});

test('Bàn soi tắt: đọc đệm vẫn chạy, không thu gì', { skip }, async () => {
  ins.disableInspector();
  assert.deepEqual((await goi(DOC, {}, nv())).data, { n: 3 });
  assert.equal(ins.listInspectorTraces().length, 0);
});
