// [2026-11-29 10:26 PM Johnny Chu - Chu Hoàng Anh] R-UX-14 — trang thử: vẽ DashboardScreen + OpenSilkFooter + DASHBOARD_CSS THẬT (React, render máy chủ) với tokens.css,
// chụp bằng Edge headless để đặt cạnh mockup d1 / d3 / d4 đã duyệt. Không phải test (pnpm test không chạy). Dữ liệu minh hoạ.
//
//   pnpm --filter @bizcity/web-shell build && node packages/web-shell/test/chup/chup-dashboard.mjs
//   EDGE="C:/…/msedge.exe" node …     # đường Edge khác mặc định; không có Edge ⇒ chỉ ghi HTML, báo SKIP phần chụp
// Ra: docs/ui/mockup-shots/that-d1-dashboard.png, that-d3-bon-trang-thai.png, that-d4-dien-thoai.png (+ HTML cạnh đó trong thư mục tạm).
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../../../..');
const { DashboardScreen } = await import('../../dist/dashboard.js');
const { OpenSilkFooter } = await import('../../dist/footer.js');
const { DASHBOARD_CSS } = await import('../../dist/dashboard-css.js');
const tokens = readFileSync(path.join(root, 'docs/ui/mockup-src/tokens.css'), 'utf8');

const tien = (n) => `${(n / 1e6).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} tr ₫`;
const cards = [
  { key: 'dt', title: 'Doanh thu tuần', kind: 'kpi', action: 'x', value: (d) => tien(d.v), delta: () => ({ text: '▲ 12% so tuần trước', tone: 'up' }) },
  { key: 'don', title: 'Đơn mới', kind: 'kpi', action: 'x', value: (d) => String(d.v), delta: () => ({ text: '▲ 8%', tone: 'up' }) },
  { key: 'cho', title: 'Đơn chờ duyệt', kind: 'kpi', action: 'x', value: (d) => String(d.v), delta: () => ({ text: '▲ 5 đơn quá 24 giờ', tone: 'down' }) },
  { key: 'ton', title: 'Tồn dưới mức', kind: 'kpi', action: 'x', value: (d) => `${d.v} mặt hàng`, delta: () => ({ text: 'cần đặt thêm' }) },
  { key: 'tuan', title: 'Doanh thu 12 tuần', note: 'nguồn: báo cáo bán hàng', kind: 'bars', action: 'x', bars: (d) => d },
  { key: 'viec', title: 'Việc của tôi', note: '4 việc', kind: 'list', action: 'x', rows: (d) => d, empty: 'Không còn việc nào' },
  { key: 'hd', title: 'Hoạt động gần đây', note: 'bấm một dòng mở chứng từ', kind: 'list', action: 'x', rows: (d) => d },
  { key: 'kn', title: 'Kết nối', note: 'bốn bước', kind: 'list', action: 'x', rows: (d) => d },
];
const du = {
  dt: { data: { v: 128400000 } }, don: { data: { v: 214 } }, cho: { data: { v: 17 } }, ton: { data: { v: 9 } },
  tuan: { data: [42, 55, 48, 62, 58, 70, 66, 74, 69, 81, 77, 88].map((value, i) => ({ label: `T${36 + i}`, value })) },
  viec: { data: [
    { label: 'Đơn DB-2026-0142', tag: 'Chờ duyệt', tone: 'warn', meta: 'hạn hôm nay' }, { label: 'Đơn DB-2026-0141', tag: 'Chờ duyệt', tone: 'warn', meta: 'hạn hôm nay' },
    { label: 'Khách Sen Vàng', tag: 'Gọi lại', meta: '15:00' }, { label: 'Kiểm kho Quận 3', tag: 'Quá hạn', tone: 'bad', meta: '2 ngày' }] },
  hd: { data: [
    { label: 'Mai duyệt đơn DB-2026-0139', tag: 'Đã duyệt', tone: 'ok', meta: '5 phút trước' }, { label: 'Hùng tạo phiếu xuất PX-2026-0088', tag: 'Đã tạo', meta: '20 phút trước' },
    { label: 'open-ketoan nhận bút toán từ đơn DB-2026-0137', tag: 'Đã ghi sổ', tone: 'ok', meta: '1 giờ trước' }] },
  kn: { data: [{ label: 'Tài khoản BizCity', tag: 'Đạt', tone: 'ok' }, { label: 'open-ketoan · đồng bộ 2 phút trước', tag: 'Đạt', tone: 'ok' }, { label: 'Kênh Zalo', tag: 'Chưa xong', tone: 'warn', meta: 'Hoàn tất kết nối' }] },
};
const loi = { tuan: { error: { code: 'NOT_READY', message: 'Không tải được doanh thu', details: { remedy: { hint: 'bấm Nạp lại; còn lỗi thì gửi mã tra cứu cho hỗ trợ.' } } } } };
const ve = (initial, list = cards) => renderToStaticMarkup(h('div', { className: 'harness' },
  h(DashboardScreen, { title: 'Chào Lan 👋', cards: list, call: async () => ({}), initial }),
  h(OpenSilkFooter, { call: async () => ({}), initial: { openSilk: { version: '0.7.0' } } })));

const trang = (w, body, nhan) => `<!doctype html><html lang="vi"><head><meta charset="utf-8"><style>${tokens}</style><style>${DASHBOARD_CSS}
body{margin:0;background:var(--background)} .harness{min-height:100vh;display:grid;grid-template-rows:1fr auto;box-sizing:border-box;width:${w}px;padding:${w < 600 ? 64 : 24}px ${w < 600 ? 14 : 28}px 0}
.nhan{position:fixed;right:12px;top:10px;font:12px Manrope,sans-serif;background:var(--warning-soft);color:var(--warning);border-radius:6px;padding:2px 8px}
</style></head><body><span class="nhan">${nhan}</span>${body}</body></html>`;

const out = mkdtempSync(path.join(tmpdir(), 'oc-chup-'));
const shots = path.join(root, 'docs/ui/mockup-shots');
const edge = process.env.EDGE || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const NHAN = 'Mã thật · DashboardScreen + OpenSilkFooter + DASHBOARD_CSS · dữ liệu minh hoạ · khung trên / menu là của web-shell (lane T), không vẽ ở đây';
const viec = [
  ['that-d1-dashboard', 1552, 1100, ve(du)],
  ['that-d3-bon-trang-thai', 1552, 1100, ve({ dt: du.dt, don: du.don, cho: { error: { code: 'FORBIDDEN', message: 'x' } }, tuan: loi.tuan, viec: { data: [] }, hd: du.hd, kn: du.kn })],
  ['that-d4-dien-thoai', 390, 844, ve(du, cards.filter((c) => ['dt', 'don', 'cho', 'ton', 'viec'].includes(c.key)))],
];
let chup = 0;
for (const [ten, w, hgt, body] of viec) {
  const f = path.join(out, `${ten}.html`);
  writeFileSync(f, trang(w, body, NHAN));
  if (!existsSync(edge)) continue;
  const r = spawnSync(edge, ['--headless=new', '--disable-gpu', '--hide-scrollbars', `--window-size=${w},${hgt}`, `--screenshot=${path.join(shots, `${ten}.png`)}`, pathToFileURL(f).href]);
  if (r.status === 0 && existsSync(path.join(shots, `${ten}.png`))) chup++;
}
console.log(existsSync(edge) ? `ĐẠT: chụp ${chup} / ${viec.length} ảnh vào docs/ui/mockup-shots/that-*.png · HTML: ${out}` : `SKIP: không có Edge (đặt EDGE=…) · HTML: ${out}`);
