# ADR-0012 — Universal App Runner: `@bizcity/server` lắp từ mảnh có sẵn, lockfile, facade registry chỉ đọc

<!-- [2026-12-05 03:25 PM Johnny Chu - Chu Hoàng Anh] ADR-0012 — UAR-00: app nghiệp vụ chạy trên lõi đã phát hành, không chép lõi, không tự viết bootstrap. ĐỀ XUẤT -->

**Trạng thái:** Đề xuất. Q-UAR-1 đã chốt; chờ Q-UAR-2…6 (§4).
**Chuẩn phải khớp:** `bizcity_app@1` (bizcity-platform `schema/spine/app-manifest.schema.json`, `additionalProperties: false`). Muốn thêm khối `runner` thì phải có PR chuẩn ở bizcity-platform **trước**.
**Liên quan:** [docs/uar/](../uar/README.md) · PHASE-004 W3-1…4 · PHASE-005 · 50 (ML-1…4), · 90 (UC) · open-cake PHASE-019 · TE-0 (TE0-6, TE0-7) · R-CORE-2, R-CORE-10, R-PLAT-3, R-PLAT-5, R-PLAT-6.

## 1. Bối cảnh

- Lõi chưa có lối vào chạy app. open-cake (≈1.120 LOC) và open-ketoan (≈1.100 LOC) mỗi app tự lắp Fastify, health, worker, shutdown, nạp module; template lõi tự lắp ≈306 LOC và dò checkout lõi thay vì cài gói ([00](../uar/00-AUDIT-GAP.md)).
- Các mảnh cần cho việc lắp phần lớn đã RELEASED: `runMigrations` (lock + checksum), `planModules`, `installModules`, `assertModuleEnabled`, `decideLoad`, `moduleGate`, `core.meta.*`, L1 diagnostics.
- `installModules` có ba lỗi: ghi sổ trước hook, không chặn module phụ thuộc khi module gốc lỗi, tự rehash ([30 §3](../uar/30-TUONG-THICH-CHUYEN-DOI.md#3-lỗ-hổng-vòng-đời-module-đã-tái-hiện-từ-mã)).
- `config/env.ts` và `db/client.ts` tạo env / pool ngay lúc import, nên app phải đặt `process.env` trước mọi import (open-ketoan dựa vào thứ tự import `ketoan-legacy-nap`).

## 2. Quyết định (đề xuất)

1. **D1 — Không có gói `runner`.** Runner = `@bizcity/server` (S004-W3-1), là lớp lắp ráp phụ thuộc `platform` + `module-sdk`. CLI (`@bizcity/cli`, bin `bizcity`, alias `opensilk`) gọi cùng API. `@bizcity/testing` chỉ dành cho dev. Không thêm gói nào khác.
2. **D2 — Lắp, không viết lại.** Server dùng lại các mảnh RELEASED và **rút lên** từ app (R-CORE-10 đường A) những gì app đã chạy tốt: nạp module có kiểm băm, health, event runtime, thứ tự shutdown (open-ketoan); observability (cả hai app); `freshDb` (open-cake).
3. **D3 — Manifest một nguồn.** Mở rộng `bizcity_app@1` bằng khối tuỳ chọn `runner` (`core`, `distribution`, `modules`, `migrations`, `capabilities`, `profile`). Không có manifest thứ hai.
4. **D4 — Lockfile sinh ra.** `bizcity.lock.json` (`bizcity_app_lock@1`): lõi + integrity, module + `hashModuleDir`, checksum migration, toolchain, băm schema config, băm snapshot registry, digest canonical. Ở production, lệch bất kỳ mục nào thì không ready.
5. **D5 — Start không migrate, không cài.** Migration và cài module là thao tác riêng (`opensilk migrate apply`, `opensilk module install`) chạy bằng vai migration. Start chỉ kiểm (`pendingMigrations`, checksum, `decideLoad`).
6. **D6 — Config trước import.** Tách schema env thuần sang `config/schema.ts`; server kiểm env rồi mới `import()` các phần có side effect. `env` / `pool` cũ giữ nguyên (R-CORE-2).
7. **D7 — Điểm đăng ký Distribution tường minh.** `distribution = { env, migrations.hooks, onRegister }` trong `modules.mjs` thay cho import có side effect. `onRegister` không ghi DB, không gọi mạng, chạy lại được.
8. **D8 — Framework Registry là facade chỉ đọc.** Đặt ở `platform/src/core/registry-index.ts`: adapter đọc các registry sẵn có, snapshot + digest, `freezeRegistry` sau bước đăng ký, `assertNoCollision`, action `core.meta.registry` theo quyền. Không thêm bảng DB, không có registry engine thứ hai.
9. **D9 — Vòng đời module tường minh.** Luật chuyển `decideModuleOp` là hàm thuần có vector. Cột trạng thái trên `module_registry` cần migration lõi (giữ số 0021). Module phụ thuộc vào module lỗi sẽ thành `blocked`. Ở production, cùng phiên bản mà khác băm thì bị từ chối.
10. **D10 — API công khai: đo trước, siết sau 1.0.** Giữ `"./*"` (R-CORE-2). `api-surface.json` sinh từ import thật của hai app; chụp `.d.ts` nhóm `stable` + `sdk`, diff ở cổng phát hành.

## 3. Hệ quả

- App Distribution còn `main.ts` ≤ 30 dòng cộng mã nghiệp vụ. Route ngoài action (HMAC ingress, octet-stream, phân hệ cũ) đi qua `createServer({ extend })`, vẫn qua context, error và `moduleGate`.
- open-ketoan phải đổi tên các gói cục bộ đang dùng scope `@bizcity/` (`cli`, `kernel`, `ui-kit`, `vn-rulepacks`) trước khi lõi phát hành `@bizcity/cli`.
- `ketoanLegacyHooks` về lại open-ketoan, khai qua `distribution.migrations.hooks`.
- Kế hoạch 0.8.0 chuyển `fastify` / `kysely` / `zod` / `pg` thành peerDependencies (PHASE-004 · 50 §4). Việc này **cùng chiều** với UAR: lockfile ghi bản do app cấp, và server kiểm một bản duy nhất trong tiến trình.
- Không phụ thuộc mới ngoài những thứ lõi đã có (fastify, pg, zod, kysely, OpenTelemetry). Nếu cần `@fastify/cors` / swagger trong server thì ghi lý do ở đây trước (R-PLAT-5). open-ketoan đang dùng cả hai.

## 4. Câu hỏi cho chủ

| Mã | Câu hỏi | Đề xuất |
|---|---|---|
| Q-UAR-1 | Tài liệu UAR viết tiếng Việt hay tiếng Anh? | **Chủ chốt 2026-12-05** <!-- [2026-12-05 03:50 PM Johnny Chu - Chu Hoàng Anh] Q-UAR-1 — chủ chốt --> : tài liệu (audit, kế hoạch, hợp đồng, ADR) **tiếng Việt**; chữ phát hành (CHANGELOG, release note, README gói, hướng dẫn công khai, thông báo lỗi người dùng) **tiếng Anh** theo chuẩn i18n đã có |
| Q-UAR-2 | Thêm cột trạng thái vào `module_registry` (migration 0021) hay chỉ dùng `history` jsonb? | thêm cột — truy vấn được, khớp R-PLAT-6 |
| Q-UAR-3 | Khối `runner` ở `bizcity_app@1` (minor) hay chuẩn mới `bizcity_runner@1`? | minor `bizcity_app@1` — một manifest |
| Q-UAR-4 | `@bizcity/server` phát hành trong dãy 0.8 beta (experimental) hay mở 0.9 alpha song song? | 0.9 alpha — giữ 0.8 cho việc xoá legacy như PHASE-004 · 50 đã định |
| Q-UAR-5 | Tên bin: `bizcity` chính + `opensilk` alias, hay ngược lại? | `bizcity` chính (đã có trong PHASE-005 · 50 §5), `opensilk` alias cho thương hiệu |
| Q-UAR-6 | Mảnh nào của open-ketoan rút lên lõi ở R1 (nạp module có băm, health, event runtime)? | cả ba; open-ketoan giữ bản của mình tới R3 rồi xoá |
