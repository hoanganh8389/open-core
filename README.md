# open-core — lõi chạy của Bizcity Open

<!-- [2026-11-27 11:20 PM Johnny Chu - Chu Hoàng Anh] C1 — chủ chốt Q-CORE-1…7 (bizcity-platform NC-003): repo mã lõi riêng, mọi gói @bizcity/* chung một số phiên bản. -->

> **Trạng thái:** 🟢 **0.7.0** <!-- [2026-11-29 03:15 PM Johnny Chu - Chu Hoàng Anh] S004-W2-6 — phát hành 0.7.0 --> — **lõi tách khỏi kế toán** (kiểm ranh giới chặn theo danh sách chuyển tiếp, khu cách ly `ketoan-legacy`, gói `@bizcity/accounting-contracts`, cổng `MASTERDATA`), `@bizcity/module-sdk` (rút từ open-ketoan, `defineModule` có phụ thuộc + vòng đời), Entity Registry + màn khai báo + `@bizcity/web-shell` (lane T), cơ chế danh mục 0007 / trường mở rộng 0008 / hoạt động 0009; diễn tập nâng cấp (bộ đo bất biến bản 2, chạy lại, quay lui); open-ketoan biên dịch trên lõi với 0 lỗi kiểu mới (sau codemod đổi nguồn). **Mức đáp ứng tài liệu:** open-core 55 % · open-cake 51 % · open-ketoan 65 % ([scoreboard](docs/scoreboard/SCOREBOARD.md), đo 2026-11-28). <!-- [2026-11-28 06:57 PM Johnny Chu - Chu Hoàng Anh] PHASE-003 S003-13 -->

| Theo dõi | Ở đâu |
|---|---|
| **Scoreboard** ERP-12 × app (mức 0–4, bằng chứng) | [docs/scoreboard/SCOREBOARD.md](docs/scoreboard/SCOREBOARD.md) · máy đọc [scoreboard.json](docs/scoreboard/scoreboard.json) |
| **Kiến trúc** | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) |
| **Mockup giao diện** (`bizcity_ux@1` — f1–f20 đã duyệt) | [docs/ui/mockup-shots/](docs/ui/mockup-shots/) · nguồn [web-shell.html](docs/ui/mockup-src/web-shell.html) |
| **Phase** | [docs/phases/](docs/phases/README.md) |
| Trong app | **Cài đặt hệ thống › Tình trạng nền tảng** (màn `PlatformStatus` của web-shell — [mockup](docs/ui/mockup-shots/f5-tinh-trang-nen-tang.png)) |

<!-- [2026-11-29 03:11 PM Johnny Chu - Chu Hoàng Anh] FOUNDATION — định vị mới theo tuyên ngôn của chủ; nguồn đầy đủ docs/FOUNDATION.md -->
**Open-Core is an open-source, AI-ready TypeScript Business Application Framework. Build business modules, not boilerplate.**

> **Standalone by default. Connected by design.** WordPress giúp developer phát triển plugin nhanh; Open-Core giúp developer phát triển nghiệp vụ nhanh.

Developer, chuyên gia nghiệp vụ và AI coding agent dựng phần mềm quản trị doanh nghiệp (sản xuất, thương mại, dịch vụ, bán lẻ, phân phối, ngành đặc thù) bằng module khai báo, thay vì viết lại CSDL, form, danh sách, quyền, chứng từ, danh mục, API, sự kiện, đồng bộ và chẩn đoán. Mỗi app nghiệp vụ = open-core + module — open-cake (+crm, +catalog), open-ketoan (+ketoan), open-pos, open-hrm, open-mrp… — là một khối LEGO có repo, bản phát hành, dữ liệu riêng; nối lại thành một hệ thống liền mạch nhờ định danh bất biến, danh mục có chủ, chuỗi chứng từ và hợp đồng sự kiện chung (một chiếc vòng cổ: mỗi repo một hạt, hợp đồng là sợi chỉ).

Tuyên ngôn, mười giá trị cốt lõi, khác WordPress thế nào, yêu cầu FND-01…14 và đối chiếu với mã: **[docs/FOUNDATION.md](docs/FOUNDATION.md)**.

## Ba vai nền (canon R-CANON-17)

| Vai | Repo | Giữ |
|---|---|---|
| open-platform (luật) | [bizcity-platform](https://github.com/hoanganh8389/bizcity-platform) | chuẩn `BIZCITY-*`, schema hợp đồng nền, bộ kiểm |
| **open-core (lõi)** | **repo này** | mã lõi `@bizcity/*`, migration lõi, bản phát hành |
| open-setup (cấp instance) | [bizcity-open-setup](https://github.com/hoanganh8389/bizcity-open-setup) | registry Workspace × app, ghi `core_version` |

Luật cấp hệ: [canon open-hub §2.2](https://github.com/hoanganh8389/open-hub/blob/main/docs/canon/BIZCITY-OPEN-CANON-v1.md).

## Gói (đích)

| Gói | Chứa | Từ bước |
|---|---|---|
| `@bizcity/platform` | kernel: Workspace / Instance / Tenant, Identity + Authz, Settings, Meta + Records, Storage, Cache, khung Documents, Secrets, Event / Outbox, Audit, Migration, Database Router, log / metric / trace | C2 (từ bizcity-platform), C3 (bản mới của open-ketoan), C5 (từ open-cake) |
| `@bizcity/contracts` | hợp đồng nền: phong bì API, mã lỗi chung, khuôn sự kiện, bằng chứng, authz, settings, module, MCP | C2, tách phần kế toán ở C4 |
| `@bizcity/server` | Fastify: site theo `Host`, `ctx`, nạp module, action → REST + MCP, `/_sites/v1` khung | C5 |
| `@bizcity/web-shell` · `ui-kit` · `action-client` | giao diện khung, thành phần chung, `useAction` | C5 |
| `@bizcity/module-sdk` · `cli` | `defineModule`, manifest; `bizcity site …`, `create-app` | C5, C8 |

## Phiên bản

- **Một số chung** cho mọi gói (`open-core 0.3.0` = `@bizcity/platform@0.3.0` = `@bizcity/contracts@0.3.0`…), nối tiếp dòng 0.2.0 của bizcity-platform; **1.0** ở bước C8. Kiểm: `pnpm test` (`tools/kiem-khung.mjs`).
- Phát hành: tag `vX.Y.Z` ⇒ tệp `.tgz` đính kèm GitHub Release (Q-CORE-7); app cài bằng URL.
- App ghim `^MAJOR.MINOR`; module khai `requires: { "open-core": "^1.0" }`.

## Cài

```json
"@bizcity/contracts": "https://github.com/hoanganh8389/open-core/releases/download/v0.3.0/bizcity-contracts-0.3.0.tgz",
"@bizcity/platform":  "https://github.com/hoanganh8389/open-core/releases/download/v0.3.0/bizcity-platform-0.3.0.tgz"
```

Test (Postgres 16 thật, `bizcity-platform` cạnh repo cho `users-check`): dựng máy chủ thử `docker run -d --name oc-test-pg -e POSTGRES_USER=octest -e POSTGRES_PASSWORD=octest -p 127.0.0.1:55499:5432 postgres:16-alpine` rồi `TEST_DATABASE_URL=postgres://octest:octest@127.0.0.1:55499/postgres pnpm test` — mỗi tệp test tạo CSDL riêng, áp migration lõi, chạy action / chứng từ / sự kiện / RLS thật (`packages/platform/test/_csdl.mjs`); không có `TEST_DATABASE_URL` thì các ca cần CSDL bỏ qua. Đóng gói: `pnpm run build && node tools/dong-goi.mjs 0.6.0`.

## Giấy phép

GPL-2.0-or-later ([LICENSE](LICENSE)). Nhãn hiệu BizCity: [TRADEMARK.md](TRADEMARK.md).
