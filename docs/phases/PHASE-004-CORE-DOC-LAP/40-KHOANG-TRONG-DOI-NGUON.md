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

`document_signatures` có `event_id` + danh sách vai ký phiếu kế toán (`preparer`, `cashier`, `chief_accountant`, `director`) trong CHECK. Bộ kiểm ranh giới quét `src/*.ts`, **không quét SQL migration**. <!-- [2026-11-30 07:58 PM Johnny Chu - Chu Hoàng Anh] S004-W2-8 --> **Đã thêm luật R-SQL** cho migration mới (≥ 0012); 0001 (đã phát hành) xử lý bằng migration nới ràng buộc ở đợt C của 0.8.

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

## 4. Kết quả làn chạy thật (S004-W1-10) <!-- [2026-11-29 07:12 PM Johnny Chu - Chu Hoàng Anh] S004-W1-10 -->

`KETOAN_TEST_DATABASE_URL=… node tools/ma-tran-app.mjs --ketoan <repo> --only ketoan --chay-that` · open-ketoan `origin/main` 25149f9 · lõi `main` c99c03d (sau #67) · vitest `apps/api`, 396 tệp, CSDL test mới mỗi lần.

| | Tệp qua / hỏng | Test qua / hỏng / bỏ qua |
|---|---|---|
| nền riêng (mốc) | 379 / 15 | 3122 / 21 / 12 |
| lõi 0.7 sau codemod | 369 / 24 | 3110 / 33 / 12 |

**9 tệp hỏng MỚI** — chạy riêng 9 tệp đó (`--vitest-loc`): **7 qua**, 2 hỏng ⇒ hai khoảng trống mới:

### G-10 — trạng thái rò giữa các tệp test khi chạy trên lõi · vừa

`conformance-engine`, `conformance-gate`, `phase022-checks`, `library-bindings`, `quy-tac-mat-hang`, `thu-vien-module`, `thu-vien-su-dung`: hỏng khi chạy cả bộ, **qua khi chạy riêng**. Dấu hiệu: số đếm gấp đôi / gấp ba (4 thay 2, 6 thay 2, một mã hai lần), lượt Kiểm chuẩn có sẵn ở đơn vị mới. Trên nền riêng không có.

**Nguyên nhân (đã đo)** <!-- [2026-11-29 08:14 PM Johnny Chu - Chu Hoàng Anh] S004-W1-12 -->: **lỗi của ma trận, không phải của lõi.** Từ 0161, nhật ký Kiểm chuẩn / số đếm thư viện / khai báo ghi ra JSONL ở `DATA_DIR/nhat-ky/<luồng>/<id đơn vị>/` (mặc định `./data` của `apps/api`). Ma trận **dựng lại CSDL** mỗi lần ⇒ id đơn vị lặp lại từ 1, nhưng `DATA_DIR` của bản tạm **còn nguyên** ⇒ đơn vị "mới" đọc nhật ký của lần chạy trước cùng id (186 id đơn vị trong `thu-vien/` có dòng từ hai lần chạy). Lần đo nền riêng chạy trên `DATA_DIR` sạch nên qua; lần đo lõi chạy sau nên hỏng — chạy riêng 9 tệp thì id khác nên qua.
**Sửa:** ma trận đặt `DATA_DIR` riêng, mới mỗi lần chạy (`open-ketoan-data-{nen,loi}`). Bài học cho app: test dựa vào id đơn vị lặp lại được + nhật ký ngoài CSDL ⇒ test phụ thuộc trạng thái máy; open-ketoan nên đặt `DATA_DIR` tạm cho vitest.

### G-11 — quyền kế toán không còn trong `PERMISSIONS` tĩnh của lõi · vừa

- `phan-quyen-tgs.test.ts`: đọc `PERMISSIONS` (`@bizcity/platform/core/auth`) để kiểm `ledger:read`… có thật — từ P2b-3, `catalog:*`, `ledger:read`, `payments:*`, `periods:lock` là quyền **module** của kế toán (đăng ký lúc chạy), không còn trong mảng tĩnh. Đúng ra đọc `isKnownPermission`.
- `apps.test.ts`: vé iframe của app `pos-ngoai` thiếu `catalog:read` — phạm vi app kế toán không vào quyền của vé.
- Kiểu vẫn khớp (mảng vẫn có, tên vẫn có) ⇒ ma trận kiểu không thấy; chỉ làn chạy thật thấy.

**Nguyên nhân (đã đo)** <!-- [2026-11-29 08:14 PM Johnny Chu - Chu Hoàng Anh] S004-W1-12 -->: open-ketoan đọc `PERMISSIONS` như "danh sách quyền nền" ở 4 chỗ (`apps.service.ts:170` lọc quyền của vé iframe, `system.routes.ts:351` màn quyền, `phan-quyen-tgs.test.ts`, `authz-manifest.test.ts`). Lõi chỉ còn 12 quyền nền; 6 quyền kế toán là quyền module (`ketoanAuthzPreset`). Đổi sang `isKnownPermission` **sai**: hàm đó nhận mọi quyền module (`ban-hang:*`…) ⇒ vé mang thừa quyền (đã thử, test bắt được).
**Sửa:** khu cách ly xuất `KETOAN_PERMISSIONS` = đúng 18 quyền, đúng thứ tự của `PERMISSIONS` 0.1; codemod đổi `import { PERMISSIONS } from '@bizcity/platform/core/auth'` ⇒ `import { KETOAN_PERMISSIONS as PERMISSIONS } from '@bizcity/platform/ketoan-legacy/index'` (cùng cách `SYSTEM_ROLES`, E-7); thân tệp không đổi. Test: mọi quyền trong danh sách có thật sau `ketoanAuthzPreset`, quyền nền của lõi đều có trong danh sách. Đo: `apps.test` qua, `phan-quyen-tgs` phần "quyền có thật" qua.
**Còn lại (thuộc G-6, không phải lúc chạy):** `phan-quyen-tgs` "khớp nguồn" — `scripts/phan-quyen/tgs-anh-xa.mjs` đọc **văn bản** `packages/platform/src/core/authz/catalog.ts` (18 quyền ở 0.1, lõi còn 12) ⇒ sinh lại khác tệp trong repo. Đã có trong danh sách 10 §8; sửa ở open-ketoan khi bỏ nền riêng.

### Sự cố bản tạm (ghi để không lặp)

Lần chạy đầu, giữa bộ test **nền riêng**, `apps/api` của bản tạm bị xoá (trừ `node_modules`) ⇒ 225 tệp hỏng, lần đo trên lõi "No test files found". Lần sau không lặp; chưa tìm ra tệp test gây ra. Ma trận nay kiểm sau mỗi lần chạy và chép lại `apps/api` từ git; mốc dùng lại bản ghi cùng bản app (`open-ketoan-vitest-nen.log.rev`).

### Đo lại sau khi sửa G-10, G-11 <!-- [2026-11-29 09:27 PM Johnny Chu - Chu Hoàng Anh] S004-W1-12 -->

| | Tệp qua / hỏng | Test qua / hỏng / bỏ qua |
|---|---|---|
| nền riêng (mốc) | 379 / 15 | 3122 / 21 / 12 |
| lõi 0.7 + codemod (lõi 0f63d25) | 375 / 15 | 3113 / 22 / 12 |

- **Tệp hỏng MỚI = 1:** `phan-quyen-tgs` phần "khớp nguồn" — G-6 (script đọc văn bản tệp nền riêng), không phải lúc chạy.
- 4 tệp không xong ở lần này (`entry-edits`, `khuyen-mai-tu-ap`, `mcp-journal`, `rulepack-approval`): vitest báo **"Worker exited unexpectedly"** (5 lần; nền riêng cũng 2 lần). Chạy riêng 4 tệp: **32 / 32 qua** ⇒ do tải máy (lần này 64 phút, chạy song song việc khác trên cùng Postgres), không do lõi.
- ⇒ **Phần lúc chạy của open-ketoan trên lõi 0.7: không còn khoảng trống đã biết**; còn G-6 / G-9 (tệp trỏ đường nền riêng) — việc của open-ketoan khi xoá nền riêng.

### Cổng ② — chạy trên gói tgz như đổi nguồn thật <!-- [2026-11-29 11:35 PM Johnny Chu - Chu Hoàng Anh] S004 cổng ② -->

`--only tgz --tgz --chay-that`: bỏ ba gói nền khỏi workspace, cài lõi từ tgz (mã lõi 553f529), mỗi gói lõi đúng **1** bản.

| | Tệp qua / hỏng | Test qua / hỏng / bỏ qua |
|---|---|---|
| nền riêng (mốc) | 379 / 15 | 3122 / 21 / 12 |
| lõi tgz + codemod | 378 / 16 | **3116 / 22 / 12** |

- **Tệp hỏng MỚI = 1:** `phan-quyen-tgs` khớp nguồn (G-6). Kiểu: 3 lỗi = đúng 3 lỗi có sẵn của nền riêng (rootDir, `unknown`).
- Hai lỗi tìm ra trước khi đạt (đã sửa ở PR này):
  1. **0.7.0 đã phát hành hỏng với open-ketoan:** `exports` còn `"development": "./src/*.ts"` ⇒ 362 / 396 tệp hỏng lúc nạp ("Stripping types is currently unsupported for files under node_modules"). `dong-goi` bỏ điều kiện `development` khỏi gói phát hành ⇒ **phải phát hành 0.7.1** trước khi open-ketoan đổi nguồn.
  2. **Khoá npm:** không bỏ mục gói lõi trong `package-lock.json` ⇒ 10+ bản `@bizcity/platform` (mỗi workspace một bản). Bước 3 của quy trình (10 §7.1).
- ⇒ **Cổng ② đạt** (trên bản đóng từ mã lõi; nhắc lại trên tgz 0.7.1 thật sau khi phát hành).

### G-12 — nền riêng của open-ketoan còn TRÔI sau khi tách · nghiêm trọng (đã xử lý) <!-- [2026-11-30 05:24 PM Johnny Chu - Chu Hoàng Anh] S004-W1-13 -->

- Đo trên open-ketoan `origin/main` c60e027 (đi trước 25149f9 **146 commit**): 2 tệp nền riêng đổi — `contracts/src/vouchers.ts` (NT-DM-020 thời hạn sử dụng) và `platform/src/db/types.ts` (5 interface đổi, 2 bảng mới hợp đồng 0188 / 0193, cột thời hạn 0194). Từ điểm tách 4e5cbc8 tới 25149f9 chưa có trôi nên các lần đo trước không thấy.
- Không bắt ⇒ ngày đổi nguồn **mất** các thay đổi đó (kiểu bảng mới thiếu ⇒ lỗi kiểu; nội dung phiếu khác).
- **Xử lý:** `tools/doi-nguon/bat-troi.mjs` — `--do` liệt kê tệp nền riêng đổi + nơi tương ứng ở lõi; `--kieu-bang --ghi` so **từng interface** của `db/types.ts` và thay đúng chỗ ở lõi (lõi hoặc khu cách ly), interface + dòng bảng mới vào khu cách ly. Đã bắt tới c60e027: `vouchers.ts` của gói kế toán **trùng từng byte** open-ketoan; 7 interface. Ma trận: dòng **"trôi nền riêng sau <commit>"** (đọc `docs/scoreboard/troi-ketoan.json`), `--strict` ⇒ không đạt khi còn trôi.
- Đo sau khi bắt: ma trận open-ketoan c60e027 — 656 import, thiếu 0, kiểu MỚI 0.

### Việc kế tiếp

| Mã việc | Khoảng trống | Làm gì | Bằng chứng xong |
|---|---|---|---|
| **S004-W1-12** | G-10, G-11 | G-10: `DATA_DIR` riêng mỗi lần chạy (ma trận). G-11: `KETOAN_PERMISSIONS` + codemod đổi import <!-- [2026-11-29 08:14 PM Johnny Chu - Chu Hoàng Anh] S004-W1-12 — đã làm, xem nguyên nhân ở trên --> | làn chạy thật: tệp hỏng MỚI chỉ còn phần G-6 (`phan-quyen-tgs` khớp nguồn) |

## 5. Bài học (đưa vào cách làm)

- **Lỗi kiểu là tín hiệu, không phải mục tiêu.** Bịt lỗi kiểu bằng cách nới API lõi (W1-7a) có thể giấu lỗi lúc chạy. Trước khi nới, đọc lời gọi để biết nó cần gì.
- **"Biên dịch qua" không phải "tương thích".** Ma trận phải có làn chạy thật cho mọi app đổi nguồn, như open-cake đã có.
- **Rút lên lõi phải đọc mã lõi có sẵn trước.** ML-2 viết lại cơ chế mà `module-db.ts` đã có.
