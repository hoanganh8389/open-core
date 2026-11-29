# PHASE-004 · 40 — Khoảng trống khi open-ketoan đổi nguồn sang lõi 0.7

<!-- [2026-11-29 03:49 PM Johnny Chu - Chu Hoàng Anh] S004-W1-8…11 — rà lại open-ketoan sau W2 (chủ: "reflect lại open-ketoan để xem quá trình tách core có gap và thiếu sót nào không" → "tạo tài liệu xử lý khoảng trống này") -->

> **Kết luận một câu:** phần **kiểu và tên** đã sạch; phần **lúc chạy** còn khoảng trống — mọi phép kiểm trước nay (ma trận app) dừng ở biên dịch, chưa lần nào chạy test hay diễn tập của open-ketoan trên lõi.
> **Đo trên:** open-ketoan `origin/main` `25149f9` (đi trước `dev` 27 commit) · open-core `main` sau #50.

## 1. Đã chắc (đo, không suy)

| Mục | Kết quả |
|---|---|
| Nền riêng có trôi không | 0 commit chạm `packages/{platform, contracts, module-sdk}` kể từ điểm tách `4e5cbc8`, ở `dev`, `main` và mọi nhánh remote |
| Tên import gói lõi ở **mọi** vùng (kể cả vùng ma trận không đo: `apps/web`, `tests`, `templates`) | 1287 import; sau codemod đổi nguồn: thiếu 0 (`SYSTEM_ROLES` + 20 tên kiểu bảng ở Kernel là đúng việc của codemod) |
| Kiểu `apps/api` trên `main` | ma trận `--ketoan-ref origin/main --strict`: MỚI 0 |
| Kiểu `apps/web` (lần đầu đo) | 0 lỗi với `@ketoan/contracts` = gói kế toán của lõi |

## 2. Khoảng trống

### G-1 — migration của open-ketoan đi sai đường trên lõi · **nghiêm trọng**

- open-ketoan gọi `runMigrations()` / `pendingMigrations()` **không tham số** ở `apps/api/src/db/migrate.ts`, `main.ts`, test.
- Trên lõi, không tham số ⇒ một nguồn `app` (`db/migrations`), **không** nguồn lõi (`0001…0009 platform`), **không** `ketoanLegacyHooks` (gộp tệp gốc, tệp đổi tên, `coveredBy`).
- Hậu quả trên CSDL đang chạy: tệp gốc / đổi tên bị coi là chưa áp ⇒ API từ chối khởi động, hoặc `db:migrate` chạy lại chúng trên dữ liệu thật; migration lõi 0005…0009 không bao giờ chạy.
- **Nguồn lỗi:** S004-W1-7a (lane R) cho `pendingMigrations()` nhận lời gọi không tham số để hết lỗi kiểu E-1…E-4 — trong khi chính lỗi kiểu đó báo open-ketoan phải truyền nguồn + hook.

### G-2 — `installKetoanLegacy()` chỉ gắn vào `main.ts` · **nghiêm trọng**

Codemod đổi nguồn chèn tệp nạp vào `apps/api/src/main.ts`. open-ketoan còn **6 điểm vào** khác chạy mã lõi mà không qua `main.ts`:

| Điểm vào | Chạy gì |
|---|---|
| `apps/api/test/setup.ts` (vitest `setupFiles`) | 146 tệp test |
| `apps/api/test/global-setup.ts` (vitest `globalSetup`) | migration CSDL test |
| `apps/api/src/db/setup.ts` | job cài đặt (`buildApp` + migration + seed) |
| `apps/api/src/db/migrate.ts` (`db:migrate`) | migration |
| `apps/api/src/db/seed.ts` (`db:seed`) | dữ liệu mẫu |
| `apps/api/src/cli/module.ts` (`module`) | cài / nâng module |

Thiếu ⇒ không có vai / quyền kế toán, `BOOK_MODE`, cổng `MASTERDATA`, bậc `accounting_unit`, khoá `okti_`, nội dung luật nhắc VN.

### G-3 — S005-ML-2 (#57) dựng trùng cơ chế module đã có · **nghiêm trọng** (chưa gộp)

- Lõi có sẵn `db/module-db.ts`: `ensureModuleDb` + `runModuleMigrations` — mỗi module một schema `mod_<key>`, vai trò `mod_<key>_owner` / `_rw`, **bắt buộc RLS + FORCE**, ghi `schema_migrations` tên `<key>/<tệp>`, `module = key`. Module của open-ketoan (`pos`, `loyalty`, `phieu-ban`, `voucher`) đi đường này.
- `installModules` của #57 chạy migration module vào `public`, nguồn `mod_<key>` — **bỏ qua lớp cách ly** và khác cách ghi sổ migration.
- **Đã sửa** <!-- [2026-11-29 04:22 PM Johnny Chu - Chu Hoàng Anh] S005-ML-2 (G-3) --> trên nhánh #57: `installModules` gọi `runModuleMigrations`; test: bảng ở `mod_catalog_uom`, không ở `public`; thiếu RLS ⇒ quay lui, không cài; sổ `<khoá>/<tệp>`.

### G-4 — chưa có bằng chứng lúc chạy · **nghiêm trọng**

Chưa chạy test của open-ketoan trên lõi; chưa diễn tập trên bản sao CSDL (S004-W1-6). G-1, G-2 lộ ngay ở lần chạy đầu.

### G-5 — ma trận đo nhánh cũ · vừa

`tools/ma-tran-app.mjs` mặc định `--ketoan-ref origin/dev`; `main` của open-ketoan đi trước 27 commit (khuyến mãi, POS lô / hạn dùng…).

### G-6 — 77 tệp tham chiếu thẳng đường dẫn nền riêng · vừa (trước khi xoá nền riêng)

| Nhóm | Tệp |
|---|---|
| bộ kiểm chuẩn `tests/conformance` | ~20 nhóm check (`contract`, `action`, `remedy`, `release`, `ui`, `gates`, `library`, `document`, `docs`, `authz`, `pillar`), `lib/{layers, framework-files, depgraph}.mjs`, `diagnostics/{evidence, events}.diag.mjs`, `baseline.json` (88 dòng), `fixtures/expect.json` |
| script | `do-bang-chung-core.mjs`, `sinh-ma-loi.mjs`, `ra-soat-dong-gop.mjs`, `phan-quyen/tgs-anh-xa.mjs`, `kiem-nang-cap.sh`, `kiem-chuan.sh` |
| `packages/cli` | `lib/{sources, library}.mjs`, `test/accounting-cli.test.mjs` |
| triển khai | `docker/api.Dockerfile` (7 dòng `COPY packages/{contracts, platform, module-sdk}`), `.github/workflows/ci.yml` (`npm run build -w @bizcity/platform`, `-w @ketoan/contracts`) |

### G-7 — 19 `package.json` ghim cứng phiên bản nền riêng · vừa

`apps/api`, `apps/web`, 12 module, `modules/mua-hang/domain`, `packages/kernel`, `templates/starter-module` ghim `@bizcity/module-sdk` **1.0.0**, `@bizcity/platform` 0.1.0, `@ketoan/contracts` 0.1.0. Lõi phát hành `module-sdk` **0.7.0** — số **lùi**; codemod chưa sửa `package.json`.

### G-8 — lược đồ lõi còn dấu kế toán · nhỏ

`document_signatures` có `event_id` + danh sách vai ký phiếu kế toán (`preparer`, `cashier`, `chief_accountant`, `director`) trong CHECK. Bộ kiểm ranh giới quét `src/*.ts`, **không quét SQL migration**.

### G-9 — tài liệu quy trình của open-ketoan chỉ vào nền riêng · nhỏ

`AGENTS.md`, mẫu PR, `.github/copilot-instructions.md` còn ghi `packages/platform/src/db/types.ts`, `packages/contracts`.

## 3. Cách xử lý

| Mã việc | Khoảng trống | Làm gì | Bằng chứng xong | Bản |
|---|---|---|---|---|
| **S004-W1-8** | G-1 | Lõi có **cấu hình migration mặc định của app**: `registerMigrationDefaults({ sources, hooks })`; `runMigrations()` / `pendingMigrations()` không tham số dùng cấu hình đó (không đăng ký ⇒ hành vi cũ). `installKetoanLegacy()` đăng ký nguồn **lõi + app** và `ketoanLegacyHooks` | test: CSDL dựng theo kiểu open-ketoan cũ (có tệp gốc / đổi tên đã áp) ⇒ lời gọi không tham số **không** chạy lại tệp cũ, chạy migration lõi theo `coveredBy` | **0.7.0** |
| **S004-W1-9** | G-2, G-7 | Codemod đổi nguồn: chèn tệp nạp vào đủ **7 điểm vào**; sửa 19 `package.json` sang URL tgz của bản lõi | ma trận: bản tạm sau codemod có tệp nạp ở 7 điểm vào; `package.json` không còn `0.1.0` / `1.0.0` của gói lõi | **0.7.0** |
| **S005-ML-2 (sửa #57)** | G-3 | `installModules` dùng `ensureModuleDb` + `runModuleMigrations` có sẵn (schema `mod_<key>`, RLS); bỏ đường chạy migration module vào `public` | test: bảng của module nằm ở schema `mod_<key>`, có RLS; ghi `schema_migrations` đúng cách cũ | 0.8 |
| **S004-W1-10** | G-4, G-5 | Ma trận: mặc định `origin/main`; **làn chạy thật open-ketoan** (CSDL test riêng, `vitest` của `apps/api` sau codemod) | số test qua / hỏng / bỏ qua của open-ketoan trên lõi, so với chạy trên nền riêng | trước khi đổi nguồn |
| **S004-W1-11** | G-6, G-9 | Danh sách đủ 77 tệp + tài liệu quy trình ở bản đồ tương thích; việc sửa thuộc open-ketoan (R-FLOW) khi bỏ nền riêng | bản đồ tương thích có bảng tệp | trước khi xoá nền riêng |
| S004-W2-8 phần 2 | G-8 | Dời `event_id` / vai ký phiếu kế toán khỏi CHECK lõi (migration nới ràng buộc, như 0002) + bộ kiểm ranh giới quét SQL | `kiem-ranh-gioi` có luật cho migration | 0.8 |

**Thứ tự:** W1-8 → W1-9 (cùng PR) → gắn tag v0.7.0 → sửa #57 → W1-10 → W1-11.

### Quyết định khi làm W1-8 — "chờ" là **hoãn**, không phải "đã có" <!-- [2026-11-29 04:05 PM Johnny Chu - Chu Hoàng Anh] S004-W1-8/9 -->

- Trước W1-8, mọi mục của `CORE_COVERED_BY_KETOAN` đi qua `coveredBy` ⇒ trình chạy **ghi sổ** tệp lõi là đã áp mà không chạy SQL. Với mục "chờ" (0005, 0007…0010) đó là lỗi: khi open-ketoan lên lõi và bỏ mục, tệp lõi **không bao giờ** chạy (đã có trong `schema_migrations`).
- Sửa: hook mới **`deferred`** — lần này không chạy, **không ghi sổ**, không tính là chưa áp (API vẫn khởi động). Mục bắt đầu bằng "chờ" ⇒ `deferred`; mục khác (0001…0004 bản tương đương, 0006 "không chạy") ⇒ `coveredBy` như cũ.
- Đo: 0005…0010 đều `IF NOT EXISTS` và không trùng tên bảng nào của open-ketoan ⇒ khi bỏ hoãn, chạy trên CSDL kế toán là an toàn (trừ 0005: `business_documents` của kế toán sinh ở 0156 — đúng lý do nó chờ 0187).

## 4. Bài học (đưa vào cách làm)

- **Lỗi kiểu là tín hiệu, không phải mục tiêu.** Bịt lỗi kiểu bằng cách nới API lõi (W1-7a) có thể giấu lỗi lúc chạy. Trước khi nới, đọc lời gọi để biết nó cần gì.
- **"Biên dịch qua" không phải "tương thích".** Ma trận phải có làn chạy thật cho mọi app đổi nguồn, như open-cake đã có.
- **Rút lên lõi phải đọc mã lõi có sẵn trước.** ML-2 viết lại cơ chế mà `module-db.ts` đã có.
