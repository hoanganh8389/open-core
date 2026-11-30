// [2026-11-30 05:47 PM Johnny Chu - Chu Hoàng Anh] S006-I5-3 — trang thử: vẽ InspectorBar + INSPECTOR_CSS THẬT (React, render máy chủ) với tokens.css,
// chụp bằng Edge headless để đặt cạnh mockup ban-soi.html #i1 / #i2 / #i4 / #i5 đã duyệt. Không phải test (pnpm test không chạy). Dữ liệu minh hoạ.
//
//   pnpm --filter @bizcity/web-shell build && node packages/web-shell/test/chup/chup-ban-soi.mjs
//   EDGE="C:/…/msedge.exe" node …     # đường Edge khác mặc định; không có Edge ⇒ chỉ ghi HTML, báo SKIP phần chụp
// Ra: docs/ui/mockup-shots/that-i1-tong-quan.png, that-i2-sql.png, that-i4-khong-quyen.png, that-i5-dien-thoai.png
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../../../..');
const { InspectorBar } = await import('../../dist/inspector-bar.js');
const { INSPECTOR_CSS } = await import('../../dist/inspector-css.js');
const { DASHBOARD_CSS } = await import('../../dist/dashboard-css.js');
const { OpenSilkFooter } = await import('../../dist/footer.js');
const tokens = readFileSync(path.join(root, 'docs/ui/mockup-src/tokens.css'), 'utf8');

const T = 'df9de1e0aaaabbbbccccddddeeeeffff';
let t0 = 0;
const span = (id, name, parent, ms = 2, extra = {}) => ({ spanId: id, parentSpanId: parent, name, startMs: (t0 += 1), durationMs: ms, error: false, attributes: {}, ...extra });
const g = (fp, op, table, text, count, totalMs, caller, dup) => ({ fingerprint: fp, op, table, text, count, totalMs, callers: [{ caller, count }], flags: dup ? ['duplicate', 'n1'] : [] });
const detail = {
  traceId: T, root: 'HTTP POST /api/v1/actions/ban-hang.don.duyet', durationMs: 184, sqlCount: 23, sqlMs: 61, errors: 0, rejected: 0, duplicateGroups: 1, n1Groups: 1, cacheReads: 5, cacheHits: 4,
  spans: [
    span('1', 'HTTP POST /api/v1/actions/ban-hang.don.duyet', undefined, 184, { attributes: { 'http.response.status_code': 200 } }),
    span('2', 'action ban-hang.don.duyet', '1', 180), span('3', 'cache core.authz.extra-roles', '2', 0.4), span('4', 'db SELECT documents', '2', 6.2),
    ...Array.from({ length: 12 }, (_, i) => span(String(10 + i), 'db SELECT document_lines', '2', 2.6)),
    span('30', 'db UPDATE documents', '2', 4.8), span('31', 'db INSERT event_outbox', '2', 2), span('32', 'db INSERT event_outbox', '2', 1.9), span('33', 'db INSERT audit_logs', '2', 2.7),
  ],
  groups: [
    g('a3f1', 'SELECT', 'document_lines', 'select * from "document_lines" where "document_id" = ? and "tenant_id" = ?', 12, 31.4, 'modules/ban-hang/src/duyet.ts:48', true),
    g('7b02', 'SELECT', 'documents', 'select * from "documents" where "id" = ? for update', 1, 6.2, 'core/document/repo.ts:112'),
    g('c91e', 'UPDATE', 'documents', 'update "documents" set "status" = ?, "version" = "version" + ? where "id" = ?', 1, 4.8, 'core/document/repo.ts:140'),
    g('0d44', 'INSERT', 'event_outbox', 'insert into "event_outbox" ("type", "payload", "trace_parent") values (?, ?, ?)', 2, 3.9, 'core/events/outbox.ts:61'),
    g('5e7a', 'INSERT', 'audit_logs', 'insert into "audit_logs" (…) values (?, ?, ?, ?, ?)', 1, 2.7, 'core/audit.ts:33'),
  ],
  actions: [{ spanId: '2', action: 'ban-hang.don.duyet', outcome: 'ok', authz: 'allowed', idempotency: 'new', durationMs: 180, sql: { count: 23, ms: 61 } }],
  cacheGroups: [{ cache: 'core.authz.extra-roles', hits: 4, misses: 1, stale: 0, errors: 0, loadMs: 3, keys: 1 }],
};
const summary = { ...detail, spans: undefined, groups: undefined, actions: undefined, cacheGroups: undefined };
const traces = [summary, ...Array.from({ length: 7 }, (_, i) => ({ ...summary, traceId: `${i}`.repeat(32) }))];
const links = { events: [{ id: '1', type: 'ban-hang.don.duyet', deliveries: [{ consumer: 'kho', status: 'done', attempts: 1, lastError: null }] }, { id: '2', type: 'ban-hang.don.thay-doi', deliveries: [] }], audit: [] };

const call = async () => ({});
const ve = (initial) => renderToStaticMarkup(h('div', { className: 'harness' },
  h('div', { className: 'app-gia' }, h('h1', null, 'Đơn bán hàng'), h('div', { className: 'ghost' }), h('div', { className: 'ghost', style: { height: 420 } })),
  h(InspectorBar, { call, initial: { traces, mode: 'dev', detail, links, env: { openSilk: '0.7.1', app: 'open-cake 0.1.0', modules: [{ key: 'ban-hang', version: '0.3.1' }, { key: 'kho', version: '0.2.0' }], lastMigration: '0011_platform_quy_tac_thong_bao.sql', tenant: 't-•••42' }, ...initial } }),
  h(OpenSilkFooter, { call, initial: { openSilk: { version: '0.7.1' } } })));

const trang = (w, body, nhan) => `<!doctype html><html lang="vi"><head><meta charset="utf-8"><style>${tokens}</style><style>${DASHBOARD_CSS}${INSPECTOR_CSS}
body{margin:0;background:var(--background)} .harness{min-height:100vh;display:grid;grid-template-rows:1fr auto auto;width:${w}px}
.app-gia{padding:${w < 600 ? 60 : 48}px ${w < 600 ? 14 : 28}px 22px;display:grid;gap:14px;align-content:start;opacity:.55} .app-gia h1{margin:0;font:800 26px Manrope,sans-serif}
.ghost{height:44px;background:var(--card);border:1px solid var(--border);border-radius:8px}
.nhan{position:fixed;right:12px;top:10px;font:12px Manrope,sans-serif;background:var(--warning-soft);color:var(--warning);border-radius:6px;padding:2px 8px;z-index:99;max-width:${w - 40}px}
</style></head><body><span class="nhan">${nhan}</span>${body}</body></html>`;

const out = mkdtempSync(path.join(tmpdir(), 'oc-chup-bs-'));
const shots = path.join(root, 'docs/ui/mockup-shots');
const edge = process.env.EDGE || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const NHAN = 'Mã thật · InspectorBar + INSPECTOR_CSS · dữ liệu minh hoạ';
const viec = [
  ['that-i1-tong-quan', 1800, 1100, ve({ open: true, tab: 'overview' })],
  ['that-i2-sql', 1800, 1100, ve({ open: true, tab: 'sql' })],
  ['that-i4-khong-quyen', 1800, 800, ve({ traces: undefined, detail: undefined, error: { code: 'FORBIDDEN' }, open: true })],
  ['that-i5-dien-thoai', 390, 844, ve({ open: true, tab: 'sql' })],
];
let chup = 0;
for (const [ten, w, hgt, body] of viec) {
  const f = path.join(out, `${ten}.html`);
  writeFileSync(f, trang(w, body, NHAN));
  if (!existsSync(edge)) continue;
  const r = spawnSync(edge, ['--headless=new', '--disable-gpu', '--hide-scrollbars', `--window-size=${w},${hgt}`, `--screenshot=${path.join(shots, `${ten}.png`)}`, pathToFileURL(f).href]);
  if (r.status === 0 && existsSync(path.join(shots, `${ten}.png`))) chup++;
}
console.log(existsSync(edge) ? `ĐẠT: chụp ${chup} / ${viec.length} ảnh vào docs/ui/mockup-shots/that-i*.png · HTML: ${out}` : `SKIP: không có Edge (đặt EDGE=…) · HTML: ${out}`);
