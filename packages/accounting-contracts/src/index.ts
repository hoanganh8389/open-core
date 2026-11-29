// @bizcity-layer C contracts
// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-11-29 02:00 PM Johnny Chu - Chu Hoàng Anh] S004-W2-8 (B-12, Q-P4-6 / 7 / 8) — @bizcity/accounting-contracts = TOÀN BỘ @bizcity/contracts + phần riêng của kế toán.
//   open-ketoan khi đổi nguồn: alias `@ketoan/contracts` → gói này (không đổi dòng import nào). Nạp gói ⇒ dang-ky.ts đưa nội dung VN vào sổ của lõi.
//   Chuyển tiếp: open-core phát hành cùng 0.7; giao open-ketoan ở 0.8 (Q-P4-7).
import './dang-ky.js';
export * from '@bizcity/contracts';
export * from './vouchers.js';
export * from './invoices.js';
export * from './costing-formula.js';
export * from './intake-findings.js';
export * from './print-profile.js';
export * from './print-templates.js';
export * from './quy-tac/doi-tuong.js';
export * from './quy-tac/nhom-hang.js';
export * from './quy-tac/to-chuc-ngan-hang.js';
export * from './goi-y-danh-muc.js';
export * from './can-cu-vn.js';
