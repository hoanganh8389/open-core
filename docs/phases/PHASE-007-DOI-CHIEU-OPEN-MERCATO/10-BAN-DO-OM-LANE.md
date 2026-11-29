# PHASE-007 · 10 — Bản đồ OM01–OM22 → lane → thứ lõi đã có

<!-- [2026-11-29 08:51 PM Johnny Chu - Chu Hoàng Anh] PHASE-007 — bản đồ khởi đầu: mỗi mục OM của đề bài thuộc lane nào, lõi đã có gì ở main @ d5d2f90, mã việc nào đang mở. -->

> **Cách đọc.** Đây là **điểm bắt đầu để tìm**, chưa phải bảng thiếu hụt. Bảng thiếu hụt thật (`docs/research/open-mercato/gap-matrix.md`) lập ở cổng G1, có `SHA:đường-dẫn:dòng` cho cả hai phía.
> **Cột "Lõi đã có"** ghi theo checklist các phase ở `main` @ `d5d2f90` (2026-11-29). Ký hiệu: `R` test đã chạy thật trong phiên lập bảng này · `C/T` có mã + test theo checklist của lane chủ, **chưa chạy lại** ở phase này · `D` chỉ tài liệu · `—` chưa có. Mỗi lane xác nhận lại phần của mình ở G0.
> **Phía Open Mercato: toàn bộ là `U` (chưa xác minh)** cho tới khi lane A ghim nguồn (S007-G0-1).

## 1. Bản đồ

| OM | Ưu tiên | Học gì | Lane | Lõi đã có | Mã việc đang mở (không đổi chủ phase) | Việc mới ở PHASE-007 |
|---|---|---|---|---|---|---|
| OM01 | P0 | phát hiện module, sinh sổ đăng ký | **R** | `defineModule` có phụ thuộc + vòng đời ở `@bizcity/module-sdk` (`C/T`); `planModules`; `module_registry`, `tenant_modules` | S005-ML-1 ◐, ML-2 ☐ | S007-R-1 |
| OM02 | P0 | dựng app chạy riêng, đóng gói | **R** | bản phát hành `.tgz` qua GitHub Release (0.7.0); `tools/dong-goi.mjs`; chưa có `create-app`, chưa có `@bizcity/server`, `cli` | S004-W3-1 ☐, S005-ML-3 ☐ | S007-R-2 |
| OM03 | P0 | thực thể, trường tuỳ biến | **T** | `defineEntity`, `extendEntity`, `registerField` (`meta` / `extension`), `entity_field_values` (0008), che `sensitive` (`R`) | S005-F1-2 ◐, F1-3 ◐, F1-4 ◐ | S007-T-1 |
| OM04 | P0 | bộ sinh CRUD, cửa dữ liệu | **T** | `defineAction`, `defineListAction`, ghi sinh cho `config` / `record`, nhập chạy thử (`R`); REST + MCP chung một đường | S005-F2-1…3 ◐ | S007-T-1 |
| OM05 | P0 | form, sổ kiểu trường | **V** | `defineScreen` phía máy chủ (`R`), `@bizcity/web-shell`: `ListScreen`, `FormSheet`, `DetailScreen`, `MyTasks`, `NotificationBell` (`R`); chưa có `action-client`, `ui-kit` | S005-F3-2 ◐, F3-3 ◐, F3-4 ☐, S003-12 ◐ | S007-V-1, V-2 |
| OM06 | P0 | bảng dữ liệu, saved views | **V** | `bizcity_list@1`: lọc / sắp / con trỏ / xuất (`R`); chưa có saved views, thao tác hàng loạt | S005-F8-2 ☐, S003-6 ☐, S003-15 ☐ | S007-V-3 |
| OM07 | P0 | action / command / DI | **T** | `runAction`: giao dịch, idempotency, audit, sự kiện sau commit; `definePort` / `ctx.port` (`C/T`, cổng của lane R) | — | S007-T-2 |
| OM08 | P0 | quyền, đơn vị, tổ chức | **T** | authz theo vai + vai của đơn vị + phạm vi vai, RLS theo tenant, quyền theo cột + trường `sensitive` (`R`), tắt phân hệ | S006-C2-3…4 ☐ (bóng quyền) | S007-T-2 |
| OM09 | P0 | bộ định tuyến việc, tài liệu theo thư mục | **A** | `AGENTS.md` gốc (R-CORE-1…10); chưa có AGENTS theo thư mục, chưa có skill | S005-BX-3 ◐ | S007-A-3 |
| OM10 | P0 | skill AI, quy trình kiểm | **A** | — | — | S007-A-4 |
| OM11 | P1 | bộ truy vấn lai | **T** | `listEngine` trên Kysely + SQL khai sẵn; lọc trường mở rộng: chưa có; chưa có phép chiếu | S005-F1-3 ◐ | S007-T-4 |
| OM12 | P1 | lớp phủ, chèn giao diện | **V** | chưa có khe nào ở web-shell (ghi ở S006-I5-2) | S006-I5-2 ⛔ (chờ nhận) | S007-V-4 |
| OM13 | P1 | cache, cài đặt, lưu trữ | **I** | `defineCache` (ADR-0007, `C/T`), `settings` có bậc, `secrets`; `media` chưa có | S006-C2-3…4 ☐, S005-F6-1 ☐ (lane V), S003-17 ☐ | S007-I-2 |
| OM14 | P1 | sự kiện, hàng đợi, subscriber | **T** | outbox giao dịch, `defineSubscriber`, thử lại / dead, phát lại, `defineNotificationRule` (`R`); chưa có `event_inbox`, việc nền | S004-W5-1 ☐, W5-2 ☐, S003-11 ☐ | S007-T-5 |
| OM15 | P1 | tích hợp, đồng bộ dữ liệu | **T** | webhook app ngoài (ký HMAC); chưa có feed, con trỏ, đối soát | S004-W5-3 ☐, W5-4 ☐, DB-1…4 ☐, S002-3/4 | S007-T-5 |
| OM16 | P1 | chẩn đoán, sức khoẻ runtime | **I** | Bàn soi: bộ gom, dấu vân SQL, nơi gọi, nghi N+1, gói truy vết (`C/T`) | S006-I4-2/3 ⛔, I5 ◐, I6 ☐ | S007-I-1 |
| OM17 | P1 | workflow, luật nghiệp vụ | **T** | `loadWorkflow` (YAML), `workflow.plan`, quyền từng bước, tách nhiệm, lý do (`C/T`) | S004-DM-5 ☐ | S007-T-2 |
| OM18 | P1 | gói, phát hành, tương thích | **R** | một số phiên bản chung, `tools/kiem-khung.mjs`, `ma-tran-app.mjs`, diễn tập nâng cấp (`C/T`) | S005-UC-1 ☐, UC-2 ☐, S004-W1-10 ☐ | S007-R-3 |
| OM19 | P2 | tìm kiếm, nhập / xuất, báo cáo | **V** | tìm chứng từ `core.document.list`; nhập chạy thử, xuất csv / json / ndjson (`R`) | S005-F8-1 ☐, F8-3 ☐, F9-1 ☐ | S007-V-5 (hoãn sau G2) |
| OM20 | P2 | chợ module | **R** | — | — | **hoãn** (sau SDK + conformance ổn) |
| OM21 | P2 | điều phối agent | **A** | — | — | S007-A-6: chỉ đánh giá, không dựng mới |
| OM22 | P0 | khoảng trống liên tục so với sợi tơ | **T** | `newId` / ULID + vector (ADR-0008), `entity_links`, `data_authority` (chỉ `local`), trục chứng từ + `document_links`, `@bizcity/catalog` có `resolve({code, as_of})` (`R`) | S004-DM-4 ☐, W4-4 ☐, S005-CC-4 ☐, ID-2 ☐ | S007-T-6, T-7 |

## 2. Mười hai phép thử hệ thống (đề bài §9) → lane

| # | Phép thử | Lane viết | Cổng |
|---|---|---|---|
| 1 | app chạy riêng chỉ với CSDL của nó | R | G2 |
| 2 | hai module khác ngành dùng chung form / danh sách / action | V | G2 |
| 3 | REST / MCP / nhập / giao diện: cùng quyền, cùng kiểm | T | G2 |
| 4 | lọc + xuất trên trường tuỳ biến, không lộ trường ẩn | T | G3 |
| 5 | lớp phủ module + nâng cấp: khe còn, cổng kiểm không đổi | V | G3 |
| 6 | cô lập nhiều instance / đơn vị: không lộ bản ghi, cache, trace | T (bản ghi) · I (cache, trace) | G3 |
| 7 | sự kiện trùng + sập / thử lại: không nhân đôi | T | G4 |
| 8 | chuyển chủ + bên kia ngắt mạng: không hai chủ, không ghi epoch cũ | T | G4 |
| 9 | chuỗi chứng từ → sổ: đúng phiên bản, không ghi đè | T (fixture; sổ thật là của open-ketoan) | G4 |
| 10 | Bàn soi: soi lỗi, che dữ liệu, trần bộ nhớ, chỉ ở dev | I | G5 |
| 11 | tương thích phiên bản + diễn tập quay lui | R | G6 |
| 12 | vòng Lõi trước: app nâng bản, bỏ mã trùng | A (đo) · R (bản phát hành) | G6 |

## 3. Giả thuyết ban đầu của đề bài (§7) — chưa phải ADR

| Hướng | Nội dung | Ghi chú của lõi |
|---|---|---|
| Nhận nguyên lý | quy ước module, sổ sinh tự động, CRUD khai báo, bộ định tuyến việc, skill, spec, scaffold tái lập | phần lớn đã có mã việc ở PHASE-005 |
| Chuyển thể | truy vấn lai, cửa dữ liệu, lớp phủ, chèn khối, cache, chẩn đoán | theo Kysely + ranh giới của lõi |
| Riêng của sợi tơ | chuyển chủ, định danh + chuỗi chứng từ xuyên app, snapshot / feed / đối soát, soi xuyên app, conformance | NC-008, ADR-0002, ADR-0008 |
| Hoãn | chợ module, tìm kiếm đầy đủ, điều phối phức tạp, nhiều module ngành mặc định | OM19, OM20, OM21 |
| Bỏ, trừ khi có ADR | đổi sang MikroORM / Prisma / Next nguyên khối; bắt buộc chung CSDL / Redis / broker; chép mã Enterprise; metadata động không an toàn; hoàn tác sổ; viết lại ID | trùng luật R-CORE và ADR-0008 |
