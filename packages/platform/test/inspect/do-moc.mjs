// [2026-11-29 09:58 PM Johnny Chu - Chu Hoàng Anh] S006-I1-4 — đo mốc chi phí Bàn soi trên module golden thật (không phải test: số đo thời gian không chạy trong pnpm test)
//
// Cách chạy (cần Postgres thử như pnpm test):
//   TEST_DATABASE_URL=postgres://… node packages/platform/test/inspect/do-moc.mjs            # 5 chế độ × 2 vòng, in bảng Markdown
//   DO_MOC_N=300 node …                                                                      # ít lượt hơn để thử nhanh
// Một "lượt" = thêm Nhóm khách (ghi, có bằng chứng + sự kiện) + đọc lại + danh sách (đọc). Mỗi chế độ chạy trong MỘT TIẾN TRÌNH RIÊNG
// (không lẫn JIT / bộ nhớ giữa các chế độ), khởi động 100 lượt rồi đo N lượt; bộ nhớ = heapUsed sau khi ép dọn rác, đầu và cuối phần đo.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const MODES = ['khong-truy-vet', 'off', 'dev', 'sampled-khong-co', 'sampled-20'];
const NHAN = {
  'khong-truy-vet': 'không truy vết (OTEL tắt, không span)',
  off: '`INSPECTOR` tắt (truy vết bật)',
  dev: '`INSPECTOR=dev`',
  'sampled-khong-co': '`INSPECTOR=sampled`, chưa đặt cờ',
  'sampled-20': '`INSPECTOR=sampled`, cờ 20 %',
};
const self = fileURLToPath(import.meta.url);
const mode = process.argv[2];

if (!mode) {
  // Tiến trình cha: chạy từng chế độ, hai vòng, gom bảng.
  const rows = {};
  for (let vong = 1; vong <= 2; vong++) {
    for (const m of MODES) {
      const r = spawnSync(process.execPath, ['--expose-gc', self, m], { encoding: 'utf8', env: process.env });
      const line = (r.stdout || '').trim().split('\n').pop();
      if (r.status !== 0 || !line?.startsWith('{')) { console.error(`chế độ ${m} hỏng:\n${r.stderr}`); process.exit(1); }
      (rows[m] ??= []).push(JSON.parse(line));
    }
  }
  const f = (n) => n.toFixed(2).replace('.', ',');
  const khoang = (a) => (Math.abs(a[0] - a[1]) < 0.005 ? f(a[0]) : `${f(Math.min(...a))}–${f(Math.max(...a))}`);
  console.log(`N = ${rows.off[0].n} lượt / chế độ / vòng, 2 vòng · Node ${process.version} · ${process.platform}\n`);
  console.log('| Chế độ | P50 (ms) | P95 (ms) | Heap tăng trong lúc đo (MB) | Trace giữ lại |');
  console.log('|---|---|---|---|---|');
  for (const m of MODES) {
    const x = rows[m];
    console.log(`| ${NHAN[m]} | ${khoang(x.map((r) => r.p50))} | ${khoang(x.map((r) => r.p95))} | ${khoang(x.map((r) => r.heapMb))} | ${x.map((r) => r.traces).join(' / ')} |`);
  }
  process.exit(0);
}

// Tiến trình con: một chế độ.
const { csdlMoi, themDonVi, nguoi } = await import('../_csdl.mjs');
const url = await csdlMoi(`oc_t_moc_${mode.replace(/-/g, '_')}`);
if (!url) { console.error('cần TEST_DATABASE_URL'); process.exit(2); }
const c0 = new pg.Client({ connectionString: url }); await c0.connect();
try { await c0.query(readFileSync(new URL('../golden/0001_golden.sql', import.meta.url), 'utf8')); } finally { await c0.end(); }

const { env } = await import('../../dist/config/env.js');
const tracing = await import('../../dist/core/tracing.js');
if (mode !== 'khong-truy-vet') { env.OTEL_SDK_DISABLED = ''; tracing.initTracing(); }
const ins = await import('../../dist/inspect/collector.js');
if (mode === 'dev') ins.enableInspector();
if (mode.startsWith('sampled')) ins.enableInspector({ mode: 'sampled' });
if (mode === 'sampled-20') ins.armSampling({ rate: 0.2, minutes: 60, by: 'do-moc' });

const { runAction } = await import('../../dist/core/actions.js');
const { db } = await import('../../dist/db/client.js');
const nk = await import('../golden/nhom-khach.mjs');
const t = await themDonVi(url, 'moc-1');
const ai = nguoi(t, 1, 'documents:read', 'documents:write');
let k = 0;
const luot = async () => {
  const i = ++k;
  const a = (await runAction(nk.createNhomKhach, { code: `M${i}`, name: `Nhóm ${i}`, discount: '5' }, { auth: ai, requestId: `r-moc-${i}`, idempotencyKey: `moc-khoa-${String(i).padStart(6, '0')}` })).data;
  await runAction(nk.getNhomKhach, { id: a.id }, { auth: ai, requestId: `r-moc-g${i}` });
  await runAction(nk.nhomKhachList.list, {}, { auth: ai, requestId: `r-moc-l${i}` });
};

const N = Number(process.env.DO_MOC_N || 1000);
for (let i = 0; i < 100; i++) await luot();
global.gc(); global.gc();
const heap0 = process.memoryUsage().heapUsed;
const ms = [];
for (let i = 0; i < N; i++) { const s = performance.now(); await luot(); ms.push(performance.now() - s); }
global.gc(); global.gc();
const heap1 = process.memoryUsage().heapUsed;
ms.sort((a, b) => a - b);
const q = (p) => ms[Math.min(ms.length - 1, Math.floor(p * ms.length))];
const traces = ins.inspectorStats().traces;
await db.destroy();
if (mode !== 'khong-truy-vet') await tracing.disableTracing();
console.log(JSON.stringify({ mode, n: N, p50: q(0.5), p95: q(0.95), heapMb: (heap1 - heap0) / 1048576, traces }));
