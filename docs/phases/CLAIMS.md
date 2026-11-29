# CLAIMS — giữ chỗ việc trên open-core (R-FLOW)

<!-- [2026-11-29 12:29 AM Johnny Chu - Chu Hoàng Anh] LANES — bảng giữ chỗ: mỗi việc một dòng trước khi code; lane theo LANES.md. -->

> Nhận việc = thêm một dòng (PR chỉ-tài-liệu hoặc ngay trong PR đầu của việc). Xong / bỏ ⇒ đổi trạng thái, không xoá dòng.
> Lane và luật sửa tệp chung: [LANES.md](LANES.md). Trùng phạm vi với dòng đang mở ⇒ dừng, ghi yêu cầu ở LANES §6.

## Việc

| Lane | Việc | Phạm vi (tệp / bảng chính) | Nhánh / PR | Trạng thái | Từ ngày |
|---|---|---|---|---|---|
| R | S004-W1-3b / 3c / 5a bộ đo bất biến bản 2 + dò API + diễn tập chạy lại / quay lui | `tools/dien-tap/*`, `test/dien-tap*.test.mjs` | `feat/s004-w1-3b-do-bat-bien-v2` · #32 (chồng #30) | mở PR | 2026-11-29 |
| R | ADR-0001 ranh giới Master Data + R-CORE-9 | `docs/adr/ADR-0001-*`, `AGENTS.md` | #30 | mở PR | 2026-11-29 |
| R | S004-W1-7a E-1…E-7 + R-1 về 0 từ phía lõi (tương thích `pendingMigrations` + codemod đổi nguồn) | `db/migrate.ts`, `ketoan-legacy/*`, `tools/doi-nguon/*` | `feat/s004-w1-2b-loi-kieu-ketoan` | mở PR | 2026-11-29 |
| R | S004-W2-4c + S004-W2-6 `extendEnv` / BOOK_MODE, `registerAppScopes`, alias bậc cài đặt; kiểm ranh giới `--strict` + danh sách chuyển tiếp | `config/env.ts`, `core/apps.ts`, `core/settings.ts`, `system/diagnostics.ts`, `ketoan-legacy/*`, `tools/kiem-ranh-gioi.mjs`, `docs/scoreboard/ranh-gioi.json` | `feat/s004-w2-6-chan` (chồng W2-10) | mở PR | 2026-11-29 |
| R | S004-W2-10 B-15 phần SQL còn lại (cài đặt, sao lưu) qua móc app | `core/settings.ts`, `db/site-backup.ts`, `ketoan-legacy/index.ts`, `tools/kiem-ranh-gioi.mjs` | `feat/s004-b15-sql-tho` (chồng W2-9) | mở PR | 2026-11-29 |
| R | S004-W2-9 cổng `MASTERDATA` + phạm vi vai qua cổng | `core/ports.ts` (dùng), `core/authz/scope.ts`, `store.ts` | `feat/s004-w2-9-cong-masterdata` (chồng W1-7a) | mở PR | 2026-11-29 |
| T | S004-DM-1…3 `newId`, `entity_links`, `data_authority` | `contracts/master-data-core.ts`, `core/master-data.ts`, migration 0007 | `feat/s004-md-danh-muc-loi` · #29 | mở PR | 2026-11-28 |
| T | LANES + CLAIMS (tài liệu này) | `docs/phases/LANES.md`, `CLAIMS.md` | `docs/lanes-ba-tru-cot` | mở PR | 2026-11-29 |
| T | S004-DM-4 `defineAxis` + bảng bản sao | `core/master-data.ts`, migration (giữ số khi bắt đầu) | — | giữ chỗ, chờ #29 | 2026-11-29 |
| T | S004-W5-1…4 + S004-DB-1…4 đồng bộ | `core/events.ts`, `core/sync/*` (mới), migration (giữ số khi bắt đầu) | — | giữ chỗ, chờ `bizcity_sync@1` 0.1 | 2026-11-29 |
| T | S004-CT-1…5 chứng từ | `core/document-spine.ts`, `core/documents.ts` | — | giữ chỗ | 2026-11-29 |

## Số đã giữ

| Loại | Số | Lane | Việc | Trạng thái |
|---|---|---|---|---|
| migration lõi | 0006 | R | S004-W2-4a | đã merge (#26) |
| migration lõi | 0007 | T | S004-DM-2/3 | PR #29 |
| migration lõi | 0008 | — | — | **trống** — giữ ở đây trước khi viết |
| ADR | 0001 | R | ranh giới Master Data | PR #30 |
| ADR | 0002 | T | ánh xạ + chủ dữ liệu theo trục | giữ, chưa viết |
| ADR | 0003 | T | đồng bộ (feed, con trỏ, sổ nhận, đối soát) | giữ, chưa viết |
| ADR | 0004 | T | chứng từ quản / phản chiếu | giữ, chưa viết |
| R-CORE | 9 | R | danh mục: lõi giữ khung | PR #30 |
| R-CORE | 10 | — | — | **trống** |
