# PHASE-004 · 30 — Ranh giới Core: kế toán ra khỏi lõi, lõi giữ hạ tầng
<!-- [2026-11-28 09:21 PM Johnny Chu - Chu Hoàng Anh] PHASE-004 W2 — chủ: "Làm sạch ranh giới Core: không chứa logic ledger, costing, kho và vai kế toán đặc thù… Tách rõ ranh giới, nâng cấp core độc lập." Kiểm kê đo trên open-core main sau #21. -->

> **Luật (R-CORE-8):** lõi chỉ chứa **cơ chế** dùng được cho mọi app (chứng từ, sự kiện, quyền, cài đặt, danh sách, tệp, bằng chứng…). **Nội dung nghiệp vụ** — sổ cái, giá vốn, kho, công nợ, thuế, vai / vai ký kế toán — thuộc app sở hữu nó. Khi lõi cần gọi nghiệp vụ của app thì gọi qua **cổng (port)** app đăng ký lúc khởi động; khi cần dữ liệu của app thì app **mở rộng khai báo** (kiểu, thang cài đặt, mã lỗi, vai ký).

## 1. Kiểm kê — thứ kế toán còn trong lõi

| # | Chỗ | Là gì | Đi đâu | Cách |
|---|---|---|---|---|
| B-1 | `db/types.ts` | kiểu Kysely của ≈ 50 bảng kế toán (`ledger_*`, `accounting_*`, `inventory_*`, `stock_*`, `tax_*`, `debt_*`, `purchase_*`, `sales_*`, `warehouses`, `items`, `partners`, `period_locks`, `cost_norms`, `voucher_*`…) | open-ketoan `apps/api/src/db/types.ts` | dùng cơ chế **đã có** `AppDatabase` + `declare module '@bizcity/platform/db/types'` (P2b-4): lõi chỉ khai bảng lõi, kế toán gộp ≈ 50 kiểu của mình; không đổi 237 chỗ `import { db }` (Q-P4-2, chốt). **Đã làm (S004-W2-2):** `Database` = `CoreDatabase` (21 bảng do migration lõi tạo) + `AppDatabase`; 110 bảng / khung nhìn kế toán sang **khu cách ly** `src/ketoan-legacy/db-types.ts` (chỉ có kiểu khi import); kiểu trợ giúp (`Json`, `Numeric`, `Timestamp`…) xuất ra; `tsconfig.core-only.json` (trong `pnpm test`) biên dịch lõi không có khu cách ly ⇒ mã lõi truy vấn có kiểu bảng kế toán là **lỗi biên dịch** |
| B-2 | `core/actions.ts` — `ctx.ledger.{query, submit, cancel, get, allocateDebt}` + `registerLedgerReader / Submitter / CancelGate` + kiểu `LedgerQuery`, `IngestResult` | cổng sổ trong ngữ cảnh action của **mọi** app | cổng chung của lõi + gói cổng sổ của kế toán | §3 (Q-P4-1) |
| B-3 | `masterdata/default-warehouse.ts` | kho mặc định theo chi nhánh | open-ketoan Kernel (chủ danh mục theo R-CHAIN-0) | dời nguyên; app khác đọc qua API / changefeed của kế toán |
| B-4 | `masterdata/partner.repository.ts` | đối tượng công nợ (`PartnerAccountingInfo`…) | open-ketoan Kernel | như B-3 |
| B-5 | `masterdata/catalog-ensure.ts` | bảo đảm danh mục hàng / ĐVT | open-ketoan Kernel | như B-3. **B-3…B-5 đã vào khu cách ly (S004-W2-2):** `ketoan-legacy/masterdata/*`, đường cũ là tệp trỏ (deprecated, xoá ở 0.8) |
| B-6 | `core/errors.ts` — `classifyLedgerTriggerError` | đổi lỗi trigger bảng sổ sang mã chuẩn | open-ketoan Kernel | **đã làm (S004-W2-4a):** lõi giữ **móc** `registerDbErrorClassifier(fn, { replaceDefaults? })` (gọi từ `errors.ts` và `http.ts`); mã `UNBALANCED_ENTRY`, `POSTING_FAILED` vẫn trong danh mục lỗi chung — đã có `category: ledger`, `owner: kernel` (Q-P4-3, chốt); `PERIOD_LOCKED` là của lõi (khoá ngày chứng từ chung — `date-rules.ts`) |
| B-7 | `documents/signature.routes.ts` — `SIGN_ROLES = preparer, cashier, chief_accountant, director`, `signProblem` kiểm theo quyền `periods:lock`, `payments:approve-final`, bảng `document_signatures` theo `event_id` | **cả tệp là tính năng "ký phiếu kế toán"**, không phải hạ tầng ký | open-ketoan `apps/api` (dời nguyên tệp) | **đo lại 2026-11-28: không cần móc `registerSignRoles`** — lõi đã có `documents.sign(docRef, role)` chung (vai theo `SIGN_ROLE_RE`, gắn phiên bản lúc ký); chỉ dời tệp route sang kế toán (S004-W2-4b). **Đã vào khu cách ly (S004-W2-2):** `ketoan-legacy/signature.routes.ts` + tệp trỏ |
| B-8 | `core/settings.ts` — bậc `accounting_unit` cứng trong thang | thang cài đặt kế toán | thang lõi `install → site → tenant → branch → user` (Q-PIL-6) + bậc app khai | **đã làm (S004-W2-4a):** lõi **0006** bỏ ràng buộc `setting_values_scope_type_check` liệt kê cứng; `registerSettingScopes([{ key: 'accounting_unit', between: { wider: 'tenant', narrower: 'branch' }, exists }])` — `exists` kiểm bản ghi có thật (thay cho tra bảng `accounting_units` cứng) (Q-P4-4, chốt) · **sửa kèm W2-6** <!-- [2026-11-29 10:02 AM Johnny Chu - Chu Hoàng Anh] S004-W2-6 -->: `registerSettingScopes` nhận `alias` (trường tương thích trên SettingScope) — lõi không còn nhắc `accounting_unit`; open-ketoan đăng ký bậc `accounting_unit` (alias `accountingUnitId`, tồn tại = `accounting_units`) trong `installKetoanLegacy()` |
| B-9 | `config/env.ts` — `BOOK_MODE` | chế độ sổ nội bộ / thuế | open-ketoan cấu hình | **đã làm (S004-W2-4c)** <!-- [2026-11-29 10:02 AM Johnny Chu - Chu Hoàng Anh] S004-W2-6 -->: lõi có `extendEnv(shape)` + kiểu `AppEnv` (gộp khai báo); `BOOK_MODE` bỏ khỏi lược đồ lõi, khai ở khu cách ly (`db-types.ts` kiểu, `installKetoanLegacy()` giá trị) |
| B-10 | `core/authz-ketoan-legacy.ts`, `db/migrate-ketoan-legacy.ts` | tệp chuyển tiếp (preset vai kế toán, hook migration cũ) | open-ketoan `apps/api` | giữ ở lõi tới B4 (S001-9) để kế toán chuyển một lần; xoá khỏi lõi ngay sau |
| B-11 | `system/diagnostics.ts` | **đã sạch** — chỉ mục chung (`MIGRATIONS_PENDING`, `DB_WRITABLE`, `EVIDENCE_CHAIN`, `TENANT_ISOLATION`, `EVENT_DEAD`); mục kiểm sổ (Nợ = Có, công nợ ↔ 331…) đang ở open-ketoan | — | **không cần móc mới:** `registerDiagnostics(checks)` đã có (mục chung `PLATFORM_DIAGNOSTICS` + app đăng ký thêm) |

| B-12 | `@bizcity/contracts` (31 tệp) <!-- [2026-11-28 09:37 PM Johnny Chu - Chu Hoàng Anh] PHASE-004 W2-1 — bộ kiểm ranh giới đo thêm: contracts cũng chứa nội dung kế toán --> | **rò rỉ chưa kiểm kê ở bản đầu:** vai kế toán (`ROLES`, `chief_accountant`) và `owner: 'chief_accountant'` trong danh mục khắc phục, khuôn chứng từ kế toán nhập tay (`vouchers`), hoá đơn (`invoices`), công thức giá vốn (`costing-formula`), truy vấn / nộp sổ (`ledger-query`, `IngestResult` ở `documents`), phát hiện nhập sổ (`intake-findings`, 375 dòng), căn cứ pháp lý (`legal-basis`), hồ sơ / mẫu in kế toán (`print-profile`, `print-templates`), bộ quy tắc VN (`quy-tac/*`: đối tượng, nhóm hàng, tổ chức ngân hàng) | gói **`@bizcity/accounting-contracts`** do open-ketoan phát hành (đề xuất Q-P4-6); lõi giữ phần dùng chung (liệt kê dưới) | giữ xuất lại từ `@bizcity/contracts` một bản phát hành (deprecated) rồi bỏ; vai: `Role = string` đã làm (P2b-3) — chỉ cần dời bảng `ROLES` + nhãn · **phần 1 xong (S004-W2-8)** <!-- [2026-11-29 02:14 PM Johnny Chu - Chu Hoàng Anh] S004-W2-8 -->: gói `@bizcity/accounting-contracts` (open-core, giao open-ketoan ở 0.8) chứa `vouchers`, `invoices`, `costing-formula`, `intake-findings`, `print-profile`, `print-templates`, `quy-tac/*`, nội dung luật nhắc (`goi-y-danh-muc`), căn cứ VN (`can-cu-vn`); contracts giữ cơ chế + sổ đăng ký (`registerFindingsData`). **Phần 2 (0.8):** `ROLES` / `ROLE_LABELS`, `RemedyRole` vai kế toán, `IngestResult`, `LedgerQuery` |
| B-13 <!-- [2026-11-29 12:10 AM Johnny Chu - Chu Hoàng Anh] S004-W2-2 --> | `core/auth.ts` — `resolveInstallation` (khoá cài đặt open-pos `okti_`, ADR-0037) đọc bảng `pos_installations` / `pos_installation_blogs` của kế toán — **đo thêm lúc làm W2-2** | xác thực khoá của một app | open-ketoan | **đã làm:** lõi có móc `registerApiKeyResolver({ prefix, resolve })`; bộ giải sang `ketoan-legacy/pos-installation-auth.ts`, kế toán gọi `installKetoanLegacy()` lúc khởi động. Chưa đăng ký ⇒ khoá đó đi đường khoá API thường (không khớp ⇒ 401) |
| B-14 | `core/catalog-warn.ts` — `reviewFindings` đọc bảng `catalog_rule_reviews` (0063 của kế toán); lõi không ai gọi | duyệt luật nhắc danh mục của kế toán | open-ketoan | **đã làm:** cả tệp vào khu cách ly (sửa nhận định cũ "giữ ở lõi") |
| B-15 | SQL thô đọc bảng kế toán: `core/settings.ts` (`fiscal_periods`, `period_locks`, `intake_inbox` — xem trước tác động cài đặt), `core/authz/scope.ts` + `store.ts` (`branches`, `warehouses` — phạm vi vai), `core/metrics.ts` (`posting_log`), `db/site-backup.ts` (`ledger_entries`) | không qua kiểu Kysely nên W2-2 không bắt | móc khai báo của app (như `registerSettingScopes`) | **một phần xong** <!-- [2026-11-29 12:55 AM Johnny Chu - Chu Hoàng Anh] S004-W2-9 -->: `authz/scope.ts` + `store.ts` đi qua cổng `MASTERDATA` (nhà cấp open-ketoan ở khu cách ly, đúng SQL cũ; thiếu nhà cấp ⇒ đóng). **Xong phần SQL** <!-- [2026-11-29 01:09 AM Johnny Chu - Chu Hoàng Anh] S004-W2-10 -->: `settings.ts` — kỳ khoá + bể chờ nạp qua `registerSettingImpactSource`, bậc `branch` xác nhận qua cổng `MASTERDATA` (thiếu ⇒ từ chối); `site-backup.ts` — bảng bắt buộc qua `registerBackupRequiredTables`; bản open-ketoan (đúng SQL cũ) ở khu cách ly, `installKetoanLegacy()` đăng ký. Bộ kiểm ranh giới đo thêm `fiscal_periods`, `intake_inbox`, `posting_log`, `branches`. **Còn:** `metrics.ts` chỉ khai *tên* số đo sổ (`postings`, `ledgerEntries24h`…; bộ thu do kế toán đăng ký, không SQL) — dời cùng bộ thu ở 0.8 |

**Giữ ở `@bizcity/contracts` (hợp đồng dùng chung nhiều app):** `spine`, `doc-refs`, `documents` (phần `DocRef`, `DocLink`, đầu phiếu — trừ `IngestResult`), `api`, `errors`, `remedy`, `findings`, `money`, `module`, `connections`, `ket-noi`, `ma-tra-cuu`, `loi-trinh-duyet`, `ban-dieu-tra`, `lineage` (`bizcity_lineage@1`), `item-master` / `dvt` / `entity-codes` (trụ cột mặt hàng, đơn vị nhỏ nhất, mã — R-CANON-18), `catalog-hint` (`bizcity_catalog_hint@1`, chuẩn danh mục dùng chung; bộ `quy-tac/*` nó đọc là dữ liệu VN → sang `accounting-contracts`, `catalog-hint` nhận bộ quy tắc qua đăng ký), `library-*`.

**Không phải rò rỉ (giữ ở lõi):** `quy-tac.ts` (lỗi theo quy tắc khai báo — cơ chế), `catalog-warn.ts` (cảnh báo mềm có lý do — cơ chế), `libraries/*` (thư viện có băm nội dung — cơ chế; nội dung thư viện VN ở `vn-rulepacks` của kế toán), `date-rules.ts` (khoá ngày chứng từ), `evidence-export.ts`, 12 quyền nền.

## 2. Bộ kiểm ranh giới (chạy trong `pnpm test`)

`tools/kiem-ranh-gioi.mjs` (S004-W2-1, **đã có**) — đo từng (tệp, luật) trong `packages/*/src` (bỏ chú thích), so với sổ nợ `docs/scoreboard/ranh-gioi.json`. Chế độ: không cờ = in số đo; `--check` (trong `pnpm test`) **chặn khi số vi phạm TĂNG**; `--ghi` cập nhật sổ (từ chối nếu tăng); `--strict` chặn mọi vi phạm (S004-W2-6). Luật đo: R-BANG (tên bảng kế toán), R-IMPORT (`@ketoan/*`), R-SO (`ctx.ledger` / `registerLedger*` / `LedgerQuery`), R-VAI (vai / vai ký / quyền kế toán), R-THANG (`accounting_unit`), R-ENV (`BOOK_MODE`), R-TEP (tệp `*-ketoan-*`). **Đo lần đầu 2026-11-28: 158 vi phạm / 22 tệp**; sau W2-2 <!-- [2026-11-29 12:10 AM Johnny Chu - Chu Hoàng Anh] S004-W2-2 -->: **97 / 29 tệp** = 84 vi phạm nghiệp vụ + 13 R-CACH-LY (mỗi tệp của khu cách ly / tệp trỏ tính 1 — đếm để xoá hết ở 0.8; mã lõi ngoài khu import vào khu cũng tính) (R-BANG 65 · R-VAI 65 · R-SO 19 · R-THANG 6 · R-TEP 2 · R-ENV 1). Ý định ban đầu của bộ kiểm — **KHÔNG ĐẠT** khi `packages/*/src` của lõi:
- nhắc tên bảng nằm trong danh sách bảng nghiệp vụ (`ledger_`, `accounting_`, `inventory_`, `stock_`, `tax_`, `debt_`, `purchase_`, `sales_`, `warehouses`, `items`, `partners`, `period_locks`, `cost_`, `voucher_`) ở mã chạy (không tính chú thích / tài liệu);
- import `@ketoan/*` hoặc đường dẫn của app;
- khai quyền / vai / vai ký có tiền tố nghiệp vụ;
- có tệp `*-ketoan-*` sau mốc B4.

Sổ nợ `ranh-gioi.json` liệt kê số vi phạm còn mở theo tệp; mỗi PR chỉ được giảm, không được thêm (như `no-chuan` của open-platform). Phân bố nợ lần đầu: `db/types.ts` (R-BANG 42), `core/authz-ketoan-legacy.ts` (R-VAI 23), `contracts/intake-findings.ts` (R-VAI 21), `core/actions.ts` (R-SO 17), `masterdata/*` (R-BANG 16), `documents/signature.routes.ts` (R-VAI 8 + R-BANG 3).

**Gói `@bizcity/catalog` (ADR-0002)** <!-- [2026-11-29 01:57 PM Johnny Chu - Chu Hoàng Anh] S004-W2-6b -->: trong `packages/catalog/src`, R-BANG không tính bảng danh mục trung lập ngành (`items`, `item_codes`, `item_classes`, `item_classification`, `warehouses`, `warehouse_types`, `warehouse_type_ops`, `partners`, `partner_groups`, `branches`); bảng kế toán (sổ, thuế, kho vận, định khoản, kỳ…) và mọi luật khác (R-VAI, R-SO…) vẫn áp như lõi.

**Danh sách chuyển tiếp (S004-W2-6)** <!-- [2026-11-29 10:02 AM Johnny Chu - Chu Hoàng Anh] S004-W2-6 -->: khu cách ly `ketoan-legacy/*` + tệp trỏ đường cũ (0.8, W2-7) · `authz-ketoan-legacy.ts`, `migrate-ketoan-legacy.ts` (0.8, B-10) · bí danh `ctx.ledger` ở `actions.ts` (0.8) · `@bizcity/contracts/src/*` R-VAI / R-SO (S004-W2-8). Bỏ qua theo dòng có lý do: `// ranh-gioi: bỏ qua R-XXX — <lý do>` (dùng cho báo nhầm, vd `'items'` là khoá kiểu ở `libraries/index.ts`). Sổ: **88** vi phạm, **0 ngoài danh sách**.

## 3. Cổng (port) thay cho `ctx.ledger`

```ts
// lõi — cơ chế chung, không biết "sổ"
export function definePort<T>(name: string): PortKey<T>;
export function providePort<T>(key: PortKey<T>, make: (c: PortCall) => T): void;
// PortCall = { tx, auth, tenantId, actionId, effect: 'read' | 'write', dryRun } — bên cấp tự kiểm luật (action đọc không nộp / huỷ; docKey mang tiền tố module)
// trong action: ctx.port(key) — thiếu nhà cung cấp ⇒ CAPABILITY_MISSING (đã có trong danh mục lỗi)

// gói cổng sổ do open-ketoan phát hành: @bizcity/ledger-port
export const LEDGER = definePort<{ query(q: LedgerQuery): Promise<LedgerQueryRow[]>; submit(doc): Promise<IngestResult>; cancel(docKey, reason): …; get(docKey): …; allocateDebt(…): … }>('ledger');
// open-ketoan khởi động: providePort(LEDGER, (tx, auth) => ({ query: (q) => ledgerQuery.query(tx, auth.tenantId, q), submit: … }))
// module của kế toán: ctx.port(LEDGER).submit(doc)
```

- Luật sở hữu giữ như cũ nhưng **do bên cấp kiểm**: `ownDocument(module, doc)` (docKey `<module>:…`), action đọc không nộp / huỷ — lõi chỉ truyền `effect` + `actionId` trong `PortCall`.
- Đo: `ctx.ledger` có **49 chỗ gọi / 25 tệp, đều ở open-ketoan** (`modules/pos` 8, `phieu-ban`, `xuat-dieu-chinh`, kernel, test) ⇒ cổng chỉ cần chạy cùng tiến trình.
- App khác (POS, cake) muốn ghi sổ: **không** gọi cổng trực tiếp xuyên tiến trình — gửi chứng từ qua cửa nạp của kế toán (`bizcity_ledger_intake@1`, W5). Cổng chỉ dùng trong cùng tiến trình với Accounting Kernel.
- Chuyển tiếp: `ctx.ledger` giữ ở 0.7 dưới dạng bí danh của `ctx.port(LEDGER)` (deprecated, **không đụng 25 tệp**); codemod `ctx.ledger.` → `ctx.port(LEDGER).` (49 chỗ); xoá bí danh ở 0.8. Kiểu `LedgerQuery` / `IngestResult` xuất lại từ `@bizcity/ledger-port` trước, dời hẳn ở bước cuối W2.

## 3b. S004-W2-8 — tách `@bizcity/accounting-contracts`: thiết kế (chốt 2026-11-29: Q-P4-7 ở open-core → open-ketoan ở 0.8; Q-P4-8 tự đăng ký khi nạp)

<!-- [2026-11-29 02:00 PM Johnny Chu - Chu Hoàng Anh] S004-W2-8 — đo trước khi làm (chủ: "làm cẩn thận") -->

**Đo (open-core `main` sau #43):**
- 11 tệp kế toán trong `packages/contracts/src`, **107 tên xuất**: `vouchers`, `invoices`, `costing-formula`, `ledger-query`, `intake-findings`, `legal-basis`, `print-profile`, `print-templates`, `quy-tac/{doi-tuong, nhom-hang, to-chuc-ngan-hang}`. Thêm: `ROLES` / `ROLE_LABELS` (`enums.ts`), vai kế toán trong `RemedyRole` (`remedy.ts`), `IngestResult` (`documents.ts`).
- **Ai dùng:** open-cake **0** tên · lõi ngoài khu cách ly: `actions.ts` (`LedgerQuery`, `IngestResult` — bí danh `ctx.ledger`, đã trong danh sách chuyển tiếp), `core/quy-tac.ts` (`CATALOG_HINTS`) · open-ketoan: qua `@ketoan/contracts`, lúc đổi nguồn được **alias** về gói lõi (10 §1).
- **Ba chỗ dùng chung ghép dữ liệu kế toán lúc nạp gói** (không dời tệp được nếu không gỡ): `findings.ts` (`FINDINGS_LIBRARY` gộp `INTAKE_CATALOG` + căn cứ `basisOf`) · `catalog-hint.ts` (`CATALOG_HINTS` gộp `QT_DOI_TUONG`, `QT_NHOM_HANG`, `QT_TO_CHUC_NGAN_HANG`) · `legal-basis.ts` (`LEGAL_BASES` = luật kế toán / thuế VN; `FINDING_BASIS` theo mã).

**Thiết kế:**

| # | Việc | Giữ tương thích bằng |
|---|---|---|
| 1 | Gói mới **`@bizcity/accounting-contracts`**: index = `export * from '@bizcity/contracts'` **+** các tệp kế toán ⇒ **bao trọn** gói chung | lúc đổi nguồn: alias `@ketoan/contracts` → `@bizcity/accounting-contracts` (thay vì `@bizcity/contracts`) — open-ketoan **không đổi một dòng import nào**; codemod chỉ sửa `package.json` |
| 2 | Chiều phụ thuộc: `accounting-contracts` → `contracts`; **contracts không bao giờ import gói kế toán** | — |
| 3 | `legal-basis`: contracts giữ kiểu `LegalBasis` + `registerLegalBases(bases, findingBasis)` + `basisOf(code)` đọc sổ đăng ký; dữ liệu VN (`LEGAL_BASES`, `FINDING_BASIS`) sang gói kế toán | `basisOf` giữ chữ ký; chưa đăng ký ⇒ `[]` |
| 4 | `catalog-hint`: `CATALOG_HINTS` = **cùng một đối tượng**, khởi tạo bằng `BASE_HINTS`; `registerCatalogHints(map)` gộp thêm (QT_* do gói kế toán đăng ký) | mọi chỗ đang giữ tham chiếu `CATALOG_HINTS` (lõi `quy-tac.ts`, lane T) thấy bộ đầy đủ sau khi gói kế toán được nạp |
| 5 | `findings`: `FINDINGS_LIBRARY` = **mảng sống** + `BY_CODE` dựng lại khi `registerFindingSource(source, entries)` (intake do gói kế toán đăng ký) | tên + kiểu giữ nguyên |
| 6 | `RemedyRole` = vai chung (`creator`, `owner`, `operator`, `core_team`) `| (string & {})` + `registerRemedyRoleLabels`; vai kế toán + nhãn sang gói kế toán | kiểu rộng hơn — chỗ gọi cũ vẫn biên dịch |
| 7 | `ROLES` / `ROLE_LABELS`, `IngestResult`, `LedgerQuery`: **sang gói kế toán**; `@bizcity/contracts` **xuất lại một bản (deprecated)** tới 0.8 vì `authz-ketoan-legacy.ts` và `actions.ts` (bí danh `ctx.ledger`) còn dùng | danh sách chuyển tiếp |
| 8 | Gói kế toán tự đăng ký (3)(4)(5)(6) **khi được nạp** (một tệp `dang-ky.ts`, import ở index) | khu cách ly của lõi (`installKetoanLegacy`) import gói kế toán ⇒ đăng ký có trước khi app chạy |

**Đã làm (phần 1)** <!-- [2026-11-29 02:14 PM Johnny Chu - Chu Hoàng Anh] S004-W2-8 -->: đúng thiết kế, trừ mục 7 — `ROLES` / `ROLE_LABELS`, `IngestResult`, `LedgerQuery`, `remedy` **ở lại contracts tới 0.8** (gói kế toán có qua `export *`; dời ngay sẽ trùng tên hai `export *` và lõi `actions.ts` / `authz-ketoan-legacy.ts` còn dùng). Mốc chụp trước khi tách (`test/fixtures/w28-goc.json`): 109 phát hiện · 65 luật nhắc · 56 ví dụ · 109 căn cứ — nạp gói kế toán ⇒ **trùng đúng** (thứ tự, nội dung, `hintHash`, `basisOf`, `LEGAL_BASES`), cùng đối tượng `CATALOG_HINTS` / `FINDINGS_LIBRARY`; chỉ lõi ⇒ 0 luật nhắc, 7 mã `LIB-*` căn cứ NOI-BO.

**Kiểm (bắt buộc trước khi gộp):** ma trận `--strict --chay-that` (open-ketoan với alias mới: khớp tên 0 thiếu, lỗi kiểu MỚI 0; open-cake 199 / 199) · `selfcheck --strict` của open-ketoan trên bản chép: SC-FIND-* không thêm phát hiện · test lõi: `FINDINGS_LIBRARY` / `CATALOG_HINTS` / `basisOf` trước và sau khi nạp gói kế toán (bằng đúng bản cũ khi đã nạp) · `kiem-ranh-gioi --strict`: mục `packages/contracts/src/*` co lại chỉ còn phần xuất lại (7).

## 4. Thứ tự làm (W2)

| Bước | Việc | Chạm hành vi sổ? |
|---|---|---|
| W2-1 | bộ kiểm ranh giới + sổ nợ (đo; `--check` chặn tăng) — **xong** | không |
| W2-2 | `CoreDatabase` + app mở rộng kiểu (B-1) — **xong**: khu cách ly `ketoan-legacy` (kiểu + B-3…B-5, B-7, B-13, B-14) + codemod đổi nguồn | không — chỉ kiểu + móc khoá |
| W2-3 | cơ chế cổng + `@bizcity/ledger-port` + bí danh `ctx.ledger` (B-2) | không — cùng hàm, đổi đường gọi |
| W2-4 | **4a xong:** thang cài đặt mở + 0006, bộ phân loại lỗi CSDL (B-6, B-8). **4b:** dời `signature.routes.ts` (B-7). **4c:** `BOOK_MODE` (B-9). Chẩn đoán (B-11) đã sạch | không |
| W2-5 | `masterdata/*` sang Kernel kế toán (B-3…B-5) | không — dời nguyên tệp |
| W2-6 | bộ kiểm ranh giới chuyển sang **chặn** — **đã bật** <!-- [2026-11-29 10:02 AM Johnny Chu - Chu Hoàng Anh] S004-W2-6 -->: `--strict` trong `pnpm test`, mọi vi phạm còn lại phải thuộc **danh sách chuyển tiếp** của sổ (`chuyen_tiep`: 8 mục, mỗi mục có mốc xoá + lý do); ngoài danh sách ⇒ chặn dù tổng không tăng; phát hành lõi **0.7.0** | — |
| W2-7 (sau B4) | xoá `*-ketoan-legacy` khỏi lõi (B-10) | — |

Mỗi bước kiểm bằng ma trận `--chay-that`: open-cake + open-ketoan 0 lỗi kiểu mới, test đạt — mã kế toán đi ra từ lõi phải có mặt ở kế toán **cùng PR / cùng bản phát hành** (gộp ở open-ketoan theo R-FLOW trước khi lõi xoá).
