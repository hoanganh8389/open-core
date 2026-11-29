// @bizcity-layer C contracts
// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-11-29 02:00 PM Johnny Chu - Chu Hoàng Anh] S004-W2-8 (Q-P4-8 chốt: tự đăng ký khi nạp gói) — đưa nội dung kế toán VN vào sổ của @bizcity/contracts:
//   luật nhắc danh mục (chung + quy-tac/*), ví dụ minh hoạ, mã đầu vào Gate B, văn bản căn cứ + căn cứ theo mã. Thứ tự như bản trước khi tách
//   ({ ...BASE_HINTS, ...QT_DOI_TUONG, ...QT_TO_CHUC_NGAN_HANG, ...QT_NHOM_HANG }) ⇒ FINDINGS_LIBRARY / CATALOG_HINTS / basisOf trùng đúng bản cũ.
import { registerFindingsData } from '@bizcity/contracts';
import { BASE_HINTS, CATALOG_HINT_EXAMPLES_VN } from './goi-y-danh-muc.js';
import { QT_DOI_TUONG } from './quy-tac/doi-tuong.js';
import { QT_TO_CHUC_NGAN_HANG } from './quy-tac/to-chuc-ngan-hang.js';
import { QT_NHOM_HANG } from './quy-tac/nhom-hang.js';
import { INTAKE_CATALOG } from './intake-findings.js';
import { LEGAL_BASES, FINDING_BASIS } from './can-cu-vn.js';

registerFindingsData({
  hints: { ...BASE_HINTS, ...QT_DOI_TUONG, ...QT_TO_CHUC_NGAN_HANG, ...QT_NHOM_HANG },
  hintExamples: CATALOG_HINT_EXAMPLES_VN,
  intake: INTAKE_CATALOG,
  bases: LEGAL_BASES,
  basis: FINDING_BASIS,
});
