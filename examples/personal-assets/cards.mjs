// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-03 07:38 PM Johnny Chu - Chu Hoàng Anh] DX-P0 — dashboard cards of personal-assets (plain module: the page and the tests import the same file).
//   Each card calls the entity's own list action. Count = `count=exact` (meta.total); total = `sums=1` (meta.sums, summed by PostgreSQL in numeric).
//   Archived assets are left out (scope.json assumption 2–3). Nothing is added up in the browser.
export const DASHBOARD = 'tong-quan';
export const ACTIVE = { 'f.archived_at.null': 'true' };
const vnd = (n) => `${new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 }).format(Number(n ?? 0))} ₫`;

export const CARDS = [
  { key: 'so-tai-san', kind: 'kpi', title: 'Số tài sản', action: 'personal.asset.list', input: { ...ACTIVE, count: 'exact', limit: '1' }, value: (_d, m) => String(m?.total ?? 0) },
  { key: 'tong-gia-mua', kind: 'kpi', title: 'Tổng giá mua', action: 'personal.asset.list', input: { ...ACTIVE, sums: '1', limit: '1' }, value: (_d, m) => vnd(m?.sums?.purchase_price) },
  // [2026-12-03 08:00 PM Johnny Chu - Chu Hoàng Anh] DX-P0-C — "sắp hết bảo hành" = hết hạn từ hôm nay tới 30 ngày sau (scope.json revision 2); lọc ở máy chủ bằng phép between của danh sách
  { key: 'sap-het-bao-hanh', kind: 'list', title: 'Sắp hết bảo hành', note: 'trong 30 ngày tới', action: 'personal.asset.list', get input() { return { ...ACTIVE, ...expiringSoon(), sort: 'warranty_until', limit: '5' }; },
    rows: (d) => (Array.isArray(d) ? d : []).map((r) => ({ label: r.name, tag: ngay(r.warranty_until), tone: 'warn', href: `#/personal.asset/detail/${encodeURIComponent(r.id)}` })),
    empty: 'Không có tài sản nào sắp hết bảo hành' },
];

/** Filter "expiring within `days` days from `today`" (local date) — the same parameters the list screen and the API accept. */
export function expiringSoon(today = new Date(), days = 30) {
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const end = new Date(today); end.setDate(end.getDate() + days);
  return { 'f.warranty_until.between': `${iso(today)}..${iso(end)}` };
}
const ngay = (s) => (typeof s === 'string' && /^\d{4}-\d{2}-\d{2}/.test(s) ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : '');
