# CLAIMS — giữ chỗ việc trên open-core (R-FLOW)

<!-- [2026-11-29 12:29 AM Johnny Chu - Chu Hoàng Anh] LANES — bảng giữ chỗ: mỗi việc một dòng trước khi code; lane theo LANES.md. -->

> Nhận việc = thêm một dòng (PR chỉ-tài-liệu hoặc ngay trong PR đầu của việc). Xong / bỏ ⇒ đổi trạng thái, không xoá dòng.
> Lane và luật sửa tệp chung: [LANES.md](LANES.md). Trùng phạm vi với dòng đang mở ⇒ dừng, ghi yêu cầu ở LANES §6.

## Việc

| Lane | Việc | Phạm vi (tệp / bảng chính) | Nhánh / PR | Trạng thái | Từ ngày |
|---|---|---|---|---|---|
| T | S005-CC-3 cây đơn vị, kho, đối tác <!-- [2026-11-29 03:53 PM Johnny Chu - Chu Hoàng Anh] S005-CC-3 — cây đơn vị, kho, đối tác (khoá uid + mã có phiên bản, MD-4, ADR-P2 §8) --> | `packages/catalog/src/{ma,organization,warehouse,partner}.ts`, migration gói 0900, 0931, 0941, 0951 | `feat/s005-cc-3-don-vi-kho-doi-tac` (chồng #60) | mở PR | 2026-11-29 |
| T | S005-CC-2 mặt hàng + ĐVT quy đổi <!-- [2026-11-29 03:44 PM Johnny Chu - Chu Hoàng Anh] S005-CC-2 — module con mặt hàng + ĐVT quy đổi (MD-1…MD-3, MD-5) --> | `packages/catalog/src/{item,uom}.ts`, migration gói 0911, 0921 | `feat/s005-cc-2-mat-hang-dvt` (chồng #58) | mở PR | 2026-11-29 |
| T | S005-CC-1 gói `@bizcity/catalog` + khung module con + Phân loại <!-- [2026-11-29 03:35 PM Johnny Chu - Chu Hoàng Anh] S005-CC-1 — gói @bizcity/catalog + khung module con + module con Phân loại --> | `packages/catalog/**`, `package.json` (build + test: chỉ thêm) | `feat/s005-cc-1-khung-danh-muc` | mở PR | 2026-11-29 |
| I | TAM-NHIN — README (sứ mệnh, điểm khác biệt), lộ trình, tiến độ kỹ thuật, phương án kỹ thuật của nhân, hệ sinh thái (chủ giao 2026-11-29) <!-- [2026-11-29 04:45 PM Johnny Chu - Chu Hoàng Anh] TAM-NHIN --> | `README.md` (phần đầu), `docs/{ROADMAP,PROGRESS,KERNEL,ECOSYSTEM}.md` (mới) | `docs/tam-nhin-lo-trinh` | mở PR | 2026-11-29 |
| I | S006-C0…C2 lớp cache chung (FND-11, chủ chốt Q-FND-1) <!-- [2026-11-29 03:45 PM Johnny Chu - Chu Hoàng Anh] S006-C0-1 --> | `packages/platform/src/cache/**` (mới), PHASE-006 · 20, ADR-0007; dời bộ đệm cũ mỗi bộ một PR | #61 · `feat/s006-c1-define-cache` · `feat/s006-c2-1-role-cache` | C0 #61, C1 #64, C2-1 #65, C2-2 + C1-2 #68 đã merge; C1-3 mở PR (`feat/s006-c1-3-chuan-cache`) |  2026-11-29 |
| I | S006-C0-2 HOTFIX khoá đệm vai trò kèm site | `core/security/role-assignments.ts`, `test/role-cache-site.test.mjs` | #59 | đã merge `06d5698` (chủ duyệt) <!-- [2026-11-29 03:50 PM Johnny Chu - Chu Hoàng Anh] S006-C0-2 — chủ: "merge luôn 59, 61 và tiếp" --> | 2026-11-29 |
| I | FOUNDATION — tuyên ngôn của chủ vào repo + đối chiếu mã + giao FND-01…14 theo lane <!-- [2026-11-29 03:11 PM Johnny Chu - Chu Hoàng Anh] FOUNDATION --> | `docs/FOUNDATION.md` (mới), đoạn định vị `README.md`, `docs/ARCHITECTURE.md` §6 | #49 | mở PR | 2026-11-29 |
| I | S006-I0…I6 Bàn soi (Inspector) — PHASE-006, lane I (LANES §9) <!-- [2026-11-29 02:21 PM Johnny Chu - Chu Hoàng Anh] PHASE-006 — lane I: Bàn soi --> | `packages/platform/src/inspect/**` (mới), `test/inspect*`, `docs/phases/PHASE-006-*`, ADR-0006; chỉ thêm ở `core/tracing.ts`, `db/client.ts`, `config/env.ts` | `docs/lane-i-inspector` · #49 · #53 `feat/s006-i1-bo-thu` · `feat/s006-i2-doc-ra` | thiết kế chốt (Q-P6-1…5); S006-I1 ở #53; S006-I2 mở PR (chồng #53) | 2026-11-29 |
| R | S004-W1-3b / 3c / 5a bộ đo bất biến bản 2 + dò API + diễn tập chạy lại / quay lui | `tools/dien-tap/*`, `test/dien-tap*.test.mjs` | `feat/s004-w1-3b-do-bat-bien-v2` · #32 (chồng #30) | mở PR | 2026-11-29 |
| R | ADR-0001 ranh giới Master Data + R-CORE-9 | `docs/adr/ADR-0001-*`, `AGENTS.md` | #30 | mở PR | 2026-11-29 |
| R | S004-W1-7a E-1…E-7 + R-1 về 0 từ phía lõi (tương thích `pendingMigrations` + codemod đổi nguồn) | `db/migrate.ts`, `ketoan-legacy/*`, `tools/doi-nguon/*` | `feat/s004-w1-2b-loi-kieu-ketoan` | mở PR | 2026-11-29 |
| R | S004-W2-6 phát hành 0.7.0 <!-- [2026-11-29 03:15 PM Johnny Chu - Chu Hoàng Anh] S004-W2-6 — phát hành --> (5 gói, `dong-goi` theo thứ tự phụ thuộc, bộ đo W-6 / W-7 cho 0008 / 0009) | `package.json` các gói, `bizcity.app.json`, `CHANGELOG.md`, `tools/dong-goi.mjs`, `tools/dien-tap/do-bat-bien.mjs` | `release/0.7.0` | mở PR | 2026-11-29 |
| R | S004-W2-8 phần 1: gói `@bizcity/accounting-contracts` + sổ đăng ký phát hiện / luật nhắc / căn cứ ở contracts (Q-P4-7, Q-P4-8 chốt) | `packages/accounting-contracts/**`, `contracts/src/{catalog-hint,findings,legal-basis,index}.ts`, `tools/{dong-goi,ma-tran-app,kiem-ranh-gioi}.mjs`, codemod | `feat/s004-w2-8-accounting-contracts` (chồng W2-6b) | mở PR | 2026-11-29 |
| R | S004-W2-8 phần 1: gói `@bizcity/accounting-contracts` + sổ đăng ký phát hiện / luật nhắc / căn cứ ở contracts (Q-P4-7, Q-P4-8 chốt) | `packages/accounting-contracts/**`, `contracts/src/{catalog-hint,findings,legal-basis,index}.ts`, `tools/{dong-goi,ma-tran-app,kiem-ranh-gioi}.mjs`, codemod | `feat/s004-w2-8-accounting-contracts` (chồng W2-6b) | mở PR | 2026-11-29 |
| R | S004-W2-6b ADR-0001 "xem ADR-0002" + kiểm ranh giới hiểu gói `@bizcity/catalog` (yêu cầu lane T) | `docs/adr/ADR-0001-*`, `tools/kiem-ranh-gioi.mjs` | `feat/s004-ranh-gioi-catalog` | mở PR | 2026-11-29 |
| R | S004-W2-4c + S004-W2-6 `extendEnv` / BOOK_MODE, `registerAppScopes`, alias bậc cài đặt; kiểm ranh giới `--strict` + danh sách chuyển tiếp | `config/env.ts`, `core/apps.ts`, `core/settings.ts`, `system/diagnostics.ts`, `ketoan-legacy/*`, `tools/kiem-ranh-gioi.mjs`, `docs/scoreboard/ranh-gioi.json` | `feat/s004-w2-6-chan` (chồng W2-10) | mở PR | 2026-11-29 |
| R | S004-W2-10 B-15 phần SQL còn lại (cài đặt, sao lưu) qua móc app | `core/settings.ts`, `db/site-backup.ts`, `ketoan-legacy/index.ts`, `tools/kiem-ranh-gioi.mjs` | `feat/s004-b15-sql-tho` (chồng W2-9) | mở PR | 2026-11-29 |
| R | S004-W2-9 cổng `MASTERDATA` + phạm vi vai qua cổng | `core/ports.ts` (dùng), `core/authz/scope.ts`, `store.ts` | `feat/s004-w2-9-cong-masterdata` (chồng W1-7a) | mở PR | 2026-11-29 |
| T | S004-DM-1…3 `newId`, `entity_links`, `data_authority` | `contracts/master-data-core.ts`, `core/master-data.ts`, migration 0007 | #29 | đã merge `9fcd67d` | 2026-11-28 |
| T | LANES + CLAIMS (tài liệu này) | `docs/phases/LANES.md`, `CLAIMS.md` | #31 | đã merge `fb0e3c8`; §7 bắt kịp: `docs/lanes-bat-kip` | 2026-11-29 |
| T | S004-DM-4 `defineAxis` + bảng bản sao | `core/master-data.ts`, migration (giữ số khi bắt đầu) | — | giữ chỗ (#29 đã merge, bắt đầu được) | 2026-11-29 |
| T | S004-W5-1…4 + S004-DB-1…4 đồng bộ | `core/events.ts`, `core/sync/*` (mới), migration (giữ số khi bắt đầu) | — | giữ chỗ, chờ `bizcity_sync@1` 0.1 | 2026-11-29 |
| T | S004-CT-1…5 chứng từ | `core/document-spine.ts`, `core/documents.ts` | — | giữ chỗ | 2026-11-29 |
| T | S005-F7-1 hoạt động trên mọi thực thể <!-- [2026-11-29 02:48 PM Johnny Chu - Chu Hoàng Anh] S005-F7-1 — hoạt động trên mọi thực thể, migration 0009 --> | `src/entity/entity.ts`, migration 0009, web-shell `EntityActivities` | `feat/s005-f7-1-hoat-dong` (chồng trên #51) | đã merge (#52) | 2026-11-29 |
| T | PHASE-007 lập phase + năm lane <!-- [2026-11-29 08:51 PM Johnny Chu - Chu Hoàng Anh] PHASE-007 — đối chiếu Open Mercato, đường vàng, sợi tơ: lập phase + năm lane --> | `docs/phases/PHASE-007-DOI-CHIEU-OPEN-MERCATO/**`, LANES §10 | `docs/phase-007-opensilk` | PR mở | 2026-11-29 |
| R | PHASE-007 phần lane R: S007-G0-2, R-1…R-4 ([giao việc](PHASE-007-DOI-CHIEU-OPEN-MERCATO/LANE-R.md)) | `packages/{server, cli, testing, module-sdk}`, `tools/*` | — | **đề xuất, chờ lane R nhận** | 2026-11-29 |
| T | PHASE-007 phần lane T: S007-T-1…T-11 ([giao việc](PHASE-007-DOI-CHIEU-OPEN-MERCATO/LANE-T.md)) | `platform/src/{entity, core}`, `packages/catalog`, migration (giữ số khi bắt đầu) | — | giữ chỗ; bắt đầu sau khi PR lập phase merge | 2026-11-29 |
| V | PHASE-007 phần lane V: S007-V-1…V-6 ([giao việc](PHASE-007-DOI-CHIEU-OPEN-MERCATO/LANE-V.md)) | `packages/{web-shell, action-client, ui-kit}`, `examples/**`, `docs/ui/**` | — | **lane mới, chờ Q-P7-1**; chưa có session ⇒ lane T giữ | 2026-11-29 |
| I | PHASE-007 phần lane I: S007-I-1…I-5 ([giao việc](PHASE-007-DOI-CHIEU-OPEN-MERCATO/LANE-I.md)) | `platform/src/{inspect, cache}` | — | **đề xuất, chờ lane I nhận** | 2026-11-29 |
| A | PHASE-007 phần lane A: S007-G0-1, A-2…A-9 ([giao việc](PHASE-007-DOI-CHIEU-OPEN-MERCATO/LANE-A.md)) | `docs/research/open-mercato/**`, AGENTS theo thư mục, skill, `docs/BRAND.md` | — | **lane mới, chờ Q-P7-1**; chưa có session ⇒ G0-1 + A-7 về lane R | 2026-11-29 |
| T | S005-F4-2 che `sensitive` của phần mở rộng <!-- [2026-11-29 08:01 PM Johnny Chu - Chu Hoàng Anh] S005-F4-2 — che trường sensitive của phần mở rộng (TP-17) --> | `src/entity/entity.ts`, `test/entity-ext-sensitive.test.mjs` | `feat/s005-f4-2-che-mo-rong` | PR mở | 2026-11-29 |
| T | S005-F4-1 che trường `sensitive` <!-- [2026-11-29 06:54 PM Johnny Chu - Chu Hoàng Anh] S005-F4-1 — che trường sensitive (TP-17) --> | `src/entity/entity.ts`, `test/entity-sensitive.test.mjs` | `feat/s005-f4-che-nhay-cam` | PR mở | 2026-11-29 |
| T | S005-F7-3 quy tắc thông báo + kênh + chuông <!-- [2026-11-29 06:36 PM Johnny Chu - Chu Hoàng Anh] S005-F7-3 — defineNotificationRule + kênh ngoài + chuông, migration 0011 --> | `src/core/notify-rules.ts` (mới), migration 0011, `module-sdk/src/index.ts` (thêm xuất), web-shell `NotificationBell` | `feat/s005-f7-3-quy-tac-thong-bao` | PR mở | 2026-11-29 |
| T | S005-F7-2 việc có hạn + @nhắc + Việc của tôi <!-- [2026-11-29 03:13 PM Johnny Chu - Chu Hoàng Anh] S005-F7-2 — việc có hạn + @nhắc ⇒ thông báo + Việc của tôi, migration 0010 --> | `src/entity/collab.ts`, `src/entity/mentions.ts`, migration 0010, web-shell `MyTasks` | `feat/s005-f7-2-viec-thong-bao` | đã merge (#54) | 2026-11-29 |
| T | S005-F3-3 màn chứng từ <!-- [2026-11-29 02:43 PM Johnny Chu - Chu Hoàng Anh] S005-F3-3 — màn chứng từ: Hoạt động, Chuỗi chứng từ, nút workflow --> | `src/entity/document-screen.ts`, `src/entity/screen.ts`, web-shell `DocumentDetail`, golden `man-hinh.mjs` | `feat/s005-f3-3-man-chung-tu` | mở PR | 2026-11-29 |
| T | S005-F3-2 `@bizcity/web-shell` (ADR-0005) <!-- [2026-11-29 02:12 PM Johnny Chu - Chu Hoàng Anh] S005-F3-2 — @bizcity/web-shell --> | `packages/web-shell/*`, `docs/adr/ADR-0005-*`, golden `man-hinh.mjs`, `package.json` (build + test: chỉ thêm) | #47 | đã merge `408b5a0` | 2026-11-29 |
| T | S005-F3-1 `defineScreen` phía máy chủ <!-- [2026-11-29 02:01 PM Johnny Chu - Chu Hoàng Anh] S005-F3-1 — defineScreen phía máy chủ --> | `src/entity/screen.ts`, `test/screen.test.mjs` | #46 | đã merge `2e49b2b` | 2026-11-29 |
| T | S005-F1-3 giá trị trường mở rộng <!-- [2026-11-29 10:14 AM Johnny Chu - Chu Hoàng Anh] S005-F1-3 — giá trị trường mở rộng, migration 0008 --> | `src/entity/entity.ts`, migration 0008, `test/entity-values.test.mjs` | #44 | đã merge `c808112` | 2026-11-29 |
| T | S005-F1-2 mở rộng thực thể <!-- [2026-11-29 10:00 AM Johnny Chu - Chu Hoàng Anh] S005-F1-2 — mở rộng thực thể --> | `packages/platform/src/entity/entity.ts`, `test/entity-extend.test.mjs` | #42 | đã merge `fa77f04` | 2026-11-29 |
| T | S005-F1 Entity Registry bản đầu (F1-1, một phần F1-4, F2-1…3) <!-- [2026-11-29 01:17 AM Johnny Chu - Chu Hoàng Anh] S005-F1 — Entity Registry bản đầu --> | `packages/platform/src/entity/*`, `test/entity.test.mjs`, golden | #40 | đã merge `80c0345` | 2026-11-29 |
| T | S005-F0 mốc đo (`tools/scoreboard-dx.mjs`, `docs/scoreboard/dx.json`, module mẫu golden) <!-- [2026-11-29 01:14 AM Johnny Chu - Chu Hoàng Anh] S005-F0 — số đo thật --> | `tools/scoreboard-dx.mjs`, `docs/scoreboard/{dx.json,DX.md}`, `packages/platform/test/golden*`, một bước trong `package.json` `test` | #37 | đã merge `30a1039` | 2026-11-29 |
| T | PHASE-005 thiết kế + S005-F0…F3, F5-1 | `docs/phases/PHASE-005-*`; sau này `platform/src/entity/*`, `packages/{web-shell, ui-kit, action-client}` | #35 | thiết kế đã chốt; kế tiếp S005-F0 | 2026-11-29 |
| R | S005-UC-1…2 Upgrade & Conformance + S005-BX-2 core-dev / doctor (đặc tả PHASE-005 · 90, · 95) <!-- [2026-11-29 01:00 AM Johnny Chu - Chu Hoàng Anh] PHASE-005 — YC-P5-10…15 --> | `tools/*`, `packages/cli` | — | đề xuất, chờ lane R nhận | 2026-11-29 |
| R | S005-ML-1…4 Module Lifecycle (theo đặc tả PHASE-005 · 50) | `packages/{server, module-sdk, cli, testing}` | `feat/s005-ml-1-module-sdk` (ML-1) <!-- [2026-11-29 02:28 PM Johnny Chu - Chu Hoàng Anh] S005-ML-1 — lane R nhận --> | ML-1 mở PR; ML-2…4 giữ chỗ | 2026-11-29 |
| R | S005-BX-3 R-CORE-10 "Lõi trước" + chuẩn `bizcity_core_first@1` / SC-STD-4 (bizcity-platform #45) + khối AGENTS / mẫu PR ở open-core, open-cake; bàn giao open-ketoan (R-FLOW) <!-- [2026-11-29 01:19 AM Johnny Chu - Chu Hoàng Anh] S005-BX-3 — chủ giao trực tiếp cho lane R --> | `AGENTS.md`, `.github/pull_request_template.md` | `docs/s005-bx3-loi-truoc` | mở PR | 2026-11-29 |
| R | S004-W1-8…11 xử lý khoảng trống đổi nguồn ([PHASE-004 · 40](PHASE-004-CORE-DOC-LAP/40-KHOANG-TRONG-DOI-NGUON.md)) <!-- [2026-11-29 03:49 PM Johnny Chu - Chu Hoàng Anh] S004-W1-8…11 --> | `db/migrate.ts`, `ketoan-legacy/index.ts`, `tools/doi-nguon/*`, `tools/ma-tran-app.mjs` | #62 (tài liệu) → W1-8/9 `feat/s004-w1-8-migration-mac-dinh` mở PR <!-- [2026-11-29 04:05 PM Johnny Chu - Chu Hoàng Anh] S004-W1-8/9 --> | đang làm | 2026-11-29 |

## Số đã giữ

| Loại | Số | Lane | Việc | Trạng thái |
|---|---|---|---|---|
| migration lõi | 0006 | R | S004-W2-4a | đã merge (#26) |
| migration lõi | 0007 | T | S004-DM-2/3 | đã merge (#29) |
| migration lõi | 0008 | T | S005-F1-3 `entity_field_values` <!-- [2026-11-29 10:14 AM Johnny Chu - Chu Hoàng Anh] S005-F1-3 — giá trị trường mở rộng, migration 0008 --> | đã merge (#44) |
| migration lõi | 0009 | T | S005-F7-1 `entity_activities` <!-- [2026-11-29 02:48 PM Johnny Chu - Chu Hoàng Anh] S005-F7-1 — hoạt động trên mọi thực thể, migration 0009 --> | đã merge (#52) |
| migration lõi | 0010 | T | S005-F7-2 `entity_tasks` <!-- [2026-11-29 03:13 PM Johnny Chu - Chu Hoàng Anh] S005-F7-2 — việc có hạn + @nhắc ⇒ thông báo + Việc của tôi, migration 0010 --> | đã merge (#54) |
| migration lõi | 0011 | T | S005-F7-3 `notification_deliveries` + `notification_prefs` <!-- [2026-11-29 06:36 PM Johnny Chu - Chu Hoàng Anh] S005-F7-3 — defineNotificationRule + kênh ngoài + chuông, migration 0011 --> | PR mở |
| migration lõi | 0012 | — | — | **trống** — giữ ở đây trước khi viết |
| migration gói catalog | dải 09xx (0901 `cc_categories` · 0911 `cc_items` + `cc_item_codes` · 0921 `cc_item_units` · 0900 `cc_code_history` · 0931 `cc_org_units` · 0941 `cc_warehouses` · 0951 `cc_partners`) | T | S005-CC-1 — nguồn `catalog-<tên>`, chỉ chạy ở instance bật module con <!-- [2026-11-29 03:35 PM Johnny Chu - Chu Hoàng Anh] S005-CC-1 — gói @bizcity/catalog + khung module con + module con Phân loại --> | PR mở |
| ADR | 0001 | R | ranh giới Master Data | PR #30 |
| ADR | 0002 | T | ba lớp danh mục + Common Catalog Modules (gồm chủ dữ liệu theo trục) <!-- [2026-11-29 01:27 AM Johnny Chu - Chu Hoàng Anh] YC-P5-16 — ba lớp danh mục, ADR-0002 --> | viết, chấp nhận 2026-11-29 |
| ADR | 0003 | T | đồng bộ (feed, con trỏ, sổ nhận, đối soát) | giữ, chưa viết |
| ADR | 0004 | T | chứng từ quản / phản chiếu | giữ, chưa viết |
| ADR | 0008 | T | định danh ổn định qua nhiều nền tảng <!-- [2026-11-29 04:08 PM Johnny Chu - Chu Hoàng Anh] ADR-0008 — chủ chốt định danh ổn định --> | viết, chấp nhận 2026-11-29 |
| ADR | 0005 | T | `@bizcity/web-shell`: React 18.3.1 peer, không bundler <!-- [2026-11-29 02:12 PM Johnny Chu - Chu Hoàng Anh] S005-F3-2 — @bizcity/web-shell --> | viết, chấp nhận 2026-11-29 |
| R-CORE | 9 | R | danh mục: lõi giữ khung | PR #30 |
| R-CORE | 10 | R | Lõi trước — bánh xe đóng góp (S005-BX-3, chủ giao lane R 2026-11-29) | PR `docs/s005-bx3-loi-truoc` |
| R-CORE | 11 | — | — | **trống** |
| ADR | 0006 | I | Bàn soi: nghe span tại chỗ, không đường ống chẩn đoán thứ hai <!-- [2026-11-29 02:21 PM Johnny Chu - Chu Hoàng Anh] PHASE-006 --> | viết, chấp nhận 2026-11-29 |
| ADR | 0007 | I | lớp cache chung: lõi ghép phạm vi vào khoá, có trần, có số đo <!-- [2026-11-29 03:45 PM Johnny Chu - Chu Hoàng Anh] S006-C0-1 --> | viết, **đề xuất** — chờ Q-C-1…4 |
