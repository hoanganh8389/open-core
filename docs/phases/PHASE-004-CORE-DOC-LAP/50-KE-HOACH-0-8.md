# PHASE-004 · 50 — Kế hoạch 0.8: xoá phần chuyển tiếp sau khi open-ketoan đổi nguồn

<!-- [2026-11-30 05:54 PM Johnny Chu - Chu Hoàng Anh] S004-W2-7 — kế hoạch tách nốt (chủ: "tiếp"; lane R). -->

> **Mục tiêu 0.8:** nợ ranh giới **69 → 0**, danh sách chuyển tiếp (`ranh-gioi.json` `chuyen_tiep`) **rỗng**, `kiem-ranh-gioi --strict` không cần ngoại lệ. Lõi không còn dòng nào biết kế toán.
> **Điều kiện vào:** open-ketoan **đã đổi nguồn** sang lõi 0.7.x (S004-W1-7 merge — cổng ①–④ ở [10 §7](10-BAN-DO-TUONG-THICH-OPEN-KETOAN.md)). Trước ngày đó không xoá gì: open-ketoan còn chạy trên nền riêng, xoá ở lõi là phá ngày đổi nguồn.

## 1. Nợ còn lại (đo 2026-11-30, `main` 48cdc32)

| Nhóm | Luật | Số | Tệp |
|---|---|---|---|
| Gói nội dung kế toán | R-CACH-LY | 13 | `packages/accounting-contracts/src/*` |
| Khu cách ly | R-CACH-LY | 8 | `platform/src/ketoan-legacy/*` (kiểu bảng, `installKetoanLegacy`, masterdata ×3, khoá `okti_`, ký phiếu, cảnh báo danh mục) |
| Tệp trỏ đường cũ | R-CACH-LY | 5 | `masterdata/*` ×3, `documents/signature.routes.ts`, `core/catalog-warn.ts` |
| Cổng sổ cứng | R-SO | 19 | `core/actions.ts` (bí danh `ctx.ledger`, 17), `contracts/src/{documents, ledger-query}.ts` (`IngestResult`, `LedgerQuery`) |
| Vai / quyền kế toán | R-VAI | 22 | `core/authz-ketoan-legacy.ts` (`ketoanAuthzPreset`) |
| Tệp chuyển tiếp | R-TEP | 2 | `authz-ketoan-legacy.ts`, `db/migrate-ketoan-legacy.ts` |
| **Cộng** | | **69** | |

Ngoài số đo (bộ kiểm chưa quét SQL): **G-8** — `document_signatures` còn `event_id` + vai ký phiếu kế toán trong CHECK.

## 2. Ba đợt — mỗi đợt: open-ketoan có bản tương đương TRƯỚC, lõi xoá SAU

Quy tắc chung mỗi đợt: (1) open-ketoan thêm mã tương đương + đổi chỗ gọi (R-FLOW, PR ở open-ketoan); (2) lõi phát hành **0.8.0-beta.N** đánh dấu phần cũ *deprecated* nhưng **chưa xoá**; (3) open-ketoan lên beta.N, ma trận + làn chạy thật + làn tgz đạt; (4) lõi **xoá** ở beta.N+1. Không đợt nào xoá trước khi bước (3) đạt.

| Đợt | open-ketoan làm (R-FLOW) | Lõi xoá | Nợ giảm | Bằng chứng xong |
|---|---|---|---|---|
| **A — nội dung + kiểu bảng** | (a) nhận gói `@bizcity/accounting-contracts` về repo mình (Q-P4-7), alias `@ketoan/contracts` trỏ gói trong repo; (b) Kernel kế toán nhận `ketoan-legacy/*`: kiểu bảng vào `AppDatabase` của app, `masterdata/*` (W2-5), ký phiếu (W2-4b), khoá `okti_`, cảnh báo danh mục; `installKetoanLegacy()` thành mã của app | gói `accounting-contracts` khỏi Release; khu `ketoan-legacy/*`; 5 tệp trỏ đường cũ | **26** (R-CACH-LY) | lõi build không có hai thư mục đó; open-ketoan test ≥ mốc |
| **B — sổ** | gói `ledger-port` (W2-3b): kiểu `IngestResult` / `LedgerQuery` + khoá `LEDGER` + `providePort(LEDGER, …)` mang luật `ownDocument`; codemod 49 chỗ `ctx.ledger.*` → `ctx.port(LEDGER).*` | bí danh `ctx.ledger` ở `actions.ts`; `IngestResult` / `LedgerQuery` khỏi `contracts` (W2-8 phần 2b-2) | **19** (R-SO) | `grep ctx.ledger` ở open-ketoan = 0; open-cake không đổi |
| **C — quyền + migration** | gọi `registerRoles` / `registerModulePermissions` của chính mình (bản sao `ketoanAuthzPreset`, giữ nguyên chuỗi); giữ `ketoanLegacyHooks` + `CORE_COVERED_BY_KETOAN` trong repo mình và truyền qua `registerMigrationDefaults` | `authz-ketoan-legacy.ts`, `migrate-ketoan-legacy.ts`; migration lõi **0012** nới CHECK của `document_signatures` (G-8, như 0002 / 0006); `kiem-ranh-gioi` thêm luật quét SQL migration | **24** (R-VAI 22 + R-TEP 2) | diễn tập trên bản sao CSDL thật lại đạt (bước C đụng migration) |

**Thứ tự:** A → B → C. A trước vì nhỏ rủi ro nhất (chỉ dời tệp, không đổi hành vi) và gỡ phụ thuộc của B (kiểu bảng sổ đang ở khu cách ly). C cuối vì đụng migration + quyền — cần diễn tập lại.

## 3. Phát hành

| Bản | Gồm | Điều kiện |
|---|---|---|
| 0.7.2 | bắt trôi tới commit đổi nguồn (S004-W1-13) | ngay trước PR đổi nguồn của open-ketoan |
| 0.8.0-beta.1 / .2 | đợt A: deprecated → xoá | open-ketoan lên beta.1 đạt |
| 0.8.0-beta.3 / .4 | đợt B | như trên |
| 0.8.0-beta.5 / .6 | đợt C + migration 0012 | như trên + diễn tập CSDL thật |
| **0.8.0** | ranh giới 0, `chuyen_tiep` rỗng; lưu ý nâng cấp ghi đủ phá vỡ | open-cake + open-ketoan cùng đạt trên bản cuối |

## 4. Rủi ro và cách chặn

| Rủi ro | Chặn |
|---|---|
| open-ketoan vẫn sửa phần sắp dời trong lúc chuyển | ma trận báo trôi (`troi-ketoan.json`) — mỗi đợt bắt trôi trước khi xoá |
| Xoá ở lõi trước khi app có bản tương đương | quy tắc beta deprecated → xoá; ma trận `--strict` + làn chạy thật bắt buộc trên PR xoá |
| Đợt C đổi quyền làm lệch vai (H-4) | so ma trận quyền `do-api.mjs` bản A ↔ B; diễn tập |
| App khác (open-cake…) dùng tên sắp xoá | ma trận open-cake mỗi đợt; tên xoá đều đã nằm trong danh sách chuyển tiếp từ 0.7 |

## 4b. Phụ thuộc dùng chung (thêm 2026-11-30 10:48 PM Johnny Chu - Chu Hoàng Anh BẢO MẬT)

| Việc | Vì sao | Cách |
|---|---|---|
| `fastify`, `kysely`, `zod`, `pg` thành **peerDependencies** của `@bizcity/platform` (app cấp một bản) | lõi khai `dependencies` ⇒ app ghim bản khác là có hai bản, kiểu không gán được (open-cake 25 lỗi khi lõi lên fastify 5.12.8) | 0.8.0 (phá vỡ đóng gói); trước đó codemod + ghi chú nâng cấp giữ app cùng bản |
| `kysely` 0.27 → ≥ 0.28.17 | GHSA-wmrf-hv6w-mr66 (lõi không dùng JSON path — chưa khai thác được qua lõi) | cùng PR với open-ketoan / open-cake; chạy đủ làn chạy thật |
| `zod` 3 → 4, `fastify-type-provider-zod` 4 → 7 | GHSA-mrhx-c7xc-m3w5 (cạn bộ nhớ khi kiểm tập hợp quá lớn; giới hạn cỡ thân yêu cầu đang chặn phần lớn) | 0.8, sau đợt B |

## 5. Không thuộc 0.8 (tách xong không cần)

W3 (`@bizcity/server` / `createServer`), W4-3…4 và W5 (chứng từ / sự kiện giữa hai app), DM-4…5, DB-1…4 — theo PHASE-004 README và lane T.
