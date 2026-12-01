// [2026-12-01 02:28 PM Johnny Chu - Chu Hoàng Anh] LOI-DA-GAP L-99 — đo trên Edge headless: computed style của các lớp chung trong màn với ui-kit nạp TRƯỚC · SAU · KHÔNG nạp phải bằng nhau.
//   pnpm --filter @bizcity/web-shell build && node packages/web-shell/test/chup/do-thu-tu-css.mjs   (không nằm trong pnpm test; không có Edge ⇒ SKIP; lệch ⇒ thoát 1)
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const dir = process.argv[2] ?? path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const imp = (f) => import(pathToFileURL(path.join(dir, 'dist', f)));
const { TOKENS_CSS, UI_KIT_CSS } = await imp('ui-kit.js');
const S = (await imp('screen-css.js')).SCREEN_CSS, Dh = (await imp('dashboard-css.js')).DASHBOARD_CSS, I = (await imp('inspector-css.js')).INSPECTOR_CSS;
const edge = process.env.EDGE ?? ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find(existsSync);
if (!edge) { console.log('SKIP: không có Edge'); process.exit(0); }
const body = `
<section class="bz-list"><header class="bz-toolbar"><input id="search" class="bz-search" type="search"></header>
 <div class="bz-chips"><span id="chip" class="bz-chip">Loại: xe<button>✕</button></span></div>
 <div id="state" class="bz-state bz-error">Lỗi</div></section>
<section class="bz-detail"><header><h1>TS-1</h1><span id="badge" class="bz-badge">Đã lưu trữ</span></header></section>
<div class="bz-dashboard"><div class="bz-head"><button id="dbtn" class="bz-btn">Tải lại</button></div></div>
<div class="bz-ins"><button id="ibtn" class="bz-btn">Đọc lại</button><button id="ichip" class="bz-chip bz-on">Chỉ câu trùng</button></div>
<pre id="out"></pre>
<script>
const P = ['display','height','paddingLeft','paddingTop','borderTopWidth','borderTopLeftRadius','backgroundColor','color','fontSize','fontWeight','textAlign','justifyItems','minWidth','cursor'];
const o = {}; for (const id of ['search','chip','state','badge','dbtn','ibtn','ichip']) { const c = getComputedStyle(document.getElementById(id)); o[id] = Object.fromEntries(P.map((p) => [p, c[p]])); }
document.getElementById('out').textContent = 'KQ' + JSON.stringify(o) + 'KQ';
</script>`;
const tmp = mkdtempSync(path.join(tmpdir(), 'css-thu-tu-'));
const run = (ten, sheets) => {
  const f = path.join(tmp, `${ten}.html`);
  writeFileSync(f, `<!doctype html><meta charset="utf-8"><style>${TOKENS_CSS}</style>${sheets.map((c) => `<style>${c}</style>`).join('')}<body>${body}`);
  const r = spawnSync(edge, ['--headless=new', '--disable-gpu', '--no-first-run', `--user-data-dir=${path.join(tmp, 'p-' + ten)}`, '--virtual-time-budget=2000', '--dump-dom', pathToFileURL(f).href], { encoding: 'utf8' });
  const m = /KQ(\{.*\})KQ/s.exec(r.stdout ?? '');
  if (!m) throw new Error('không đọc được DOM: ' + (r.stderr ?? '').slice(0, 300));
  return JSON.parse(m[1].replace(/&quot;/g, '"'));
};
const a = run('truoc', [UI_KIT_CSS, S, Dh, I]);
const b = run('sau', [S, Dh, I, UI_KIT_CSS]);
const c = run('khong', [S, Dh, I]);
let lech = 0;
const so = (ten, x, y) => { for (const id of Object.keys(x)) for (const p of Object.keys(x[id])) if (x[id][p] !== y[id][p]) { lech++; console.log(`LỆCH [${ten}] #${id}.${p}: ${x[id][p]} ≠ ${y[id][p]}`); } };
so('ui-kit trước ↔ sau', a, b);
so('có ui-kit ↔ không', a, c);
console.log(lech ? `FAIL: ${lech} thuộc tính lệch` : 'PASS: 7 phần tử × 14 thuộc tính giống nhau ở cả ba cách nạp (ui-kit trước · sau · không nạp)');
if (lech) process.exitCode = 1;
