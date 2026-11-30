// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-01 12:00 AM Johnny Chu - Chu Hoàng Anh] M2 S003-12 — token một nguồn của bizcity_ux@1 (chuẩn §1): giá trị chép từ token open-cake đã duyệt
//   (docs/ui/mockup-src/tokens.css) + --brand của BRAND.md + phông / thang khoảng cách của chuẩn (Q-UX-2, §1). ĐÂY là nơi DUY NHẤT có mã màu (SC-UX-1);
//   thành phần chỉ đọc var(--tên). Chế độ tối: chuẩn chưa có giá trị đã duyệt (Q-UX-3 "bật sau") ⇒ chưa khai, không tự chọn màu.

/** Tên token mà thành phần của ui-kit và web-shell đọc. App có thể đè giá trị, không đổi tên. */
export const TOKEN_NAMES = [
  'background', 'card', 'popover', 'muted', 'accent',
  'border', 'input', 'border-strong',
  'foreground', 'muted-foreground', 'subtle-foreground',
  'primary', 'primary-hover', 'primary-soft', 'primary-foreground',
  'brand', 'brand-ink',
  'success', 'success-soft', 'warning', 'warning-soft', 'destructive', 'destructive-soft', 'info',
  'selected', 'overlay', 'shadow',
  'font-sans', 'font-mono',
  'fs-xs', 'fs-sm', 'fs-md', 'fs-lg', 'fs-xl', 'fs-2xl',
  'radius', 'radius-sm', 'radius-lg', 'control', 'control-sm',
  'space-1', 'space-2', 'space-3', 'space-4', 'space-5', 'space-6', 'space-7', 'space-8',
] as const;

/** Màu nhấn theo app (chuẩn Q-UX-1, `<html data-accent="…">`). Chỉ các bản đã duyệt trong mockup. */
export const ACCENTS = ['blue', 'red', 'ink'] as const;

export const TOKENS_CSS = `:root{color-scheme:light;
--background:#eceef3;--card:#ffffff;--popover:#ffffff;--muted:#f2f3f6;--accent:#e3e6ec;
--border:#dde1e7;--input:#c9cdd6;--border-strong:#b2b8c4;
--foreground:#0f1f3d;--muted-foreground:#5c6b84;--subtle-foreground:#7a889e;
--primary:#1f6bf2;--primary-hover:#1557d6;--primary-soft:#e4effd;--primary-foreground:#ffffff;
--brand:#E6040E;--brand-ink:#13171A;
--success:#2e9e5b;--success-soft:#e6f6ec;--warning:#b8860b;--warning-soft:#fdf4dc;--destructive:#c92222;--destructive-soft:#fdeaea;--info:#1f6bf2;
--selected:var(--primary-soft);--overlay:rgba(15,31,61,.28);--shadow:0 1px 2px rgba(15,31,61,.06),0 4px 16px rgba(15,31,61,.06);
--font-sans:Manrope,"Segoe UI",Roboto,sans-serif;--font-mono:"IBM Plex Mono",ui-monospace,Consolas,monospace;
--fs-xs:12px;--fs-sm:14px;--fs-md:15px;--fs-lg:17px;--fs-xl:20px;--fs-2xl:26px;
--radius:12px;--radius-sm:8px;--radius-lg:16px;--control:44px;--control-sm:36px;
--space-1:4px;--space-2:8px;--space-3:12px;--space-4:16px;--space-5:20px;--space-6:24px;--space-7:28px;--space-8:32px}
html[data-accent="red"]{--primary:#d0021b;--primary-hover:#a80116;--primary-soft:#fff1f2}
html[data-accent="ink"]{--primary:#1a1a1a;--primary-hover:#000000;--primary-soft:#ececec}`;
