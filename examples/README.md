<!-- [2026-11-30 07:44 PM Johnny Chu - Chu Hoàng Anh] S007-V-2 — hai app mẫu của đường vàng (PHASE-007, chủ chốt: sổ tài sản + đơn xin nghỉ) -->
# App mẫu — đường vàng của OpenSilk

Hai app nhỏ viết bằng khung khai báo của lõi, để thấy "khai thực thể + màn ⇒ có app" và để đo (lane A, S007-A-8) số dòng / thời gian có khung so với tự viết.

| App | Tệp máy chủ | Dòng mã | Bảng | Lõi sinh ra |
|---|---|---|---|---|
| [so-tai-san](so-tai-san/) | `module.mjs` | 23 | `migrations/0001_tai_san.sql` (20 dòng) | thêm · sửa · lưu trữ · đọc · danh sách (tìm, lọc, sắp, con trỏ) · xuất · nhập chạy thử · hoạt động / ghi chú · màn danh sách / form / chi tiết |
| [don-xin-nghi](don-xin-nghi/) | `module.mjs` | 44 | `migrations/0001_don_nghi.sql` (23 dòng) | như trên + action nghiệp vụ **Duyệt** (quyền riêng, chống gửi lặp, bằng chứng; nút trên chi tiết + thao tác hàng loạt, chỉ hiện cho người có quyền) |

Dòng mã đếm không tính dòng trống và chú thích.

## Mỗi app có gì

- `module.mjs` — `defineEntity` (trường, kiểm dữ liệu, quyền) + `defineScreen` (cột, tìm, lọc, nút, menu); đơn xin nghỉ thêm một `defineAction`.
- `migrations/0001_*.sql` — bảng của app; lõi không tạo bảng (ADR-0001 D2). Cột bắt buộc: `id`, `tenant_id`, `created_by`, `updated_at`, `archived_at`; bật RLS theo đơn vị.
- Giao diện: không viết màn. `@bizcity/web-shell` vẽ danh sách / form / chi tiết từ `core.meta.screens` (đã lọc theo quyền ở máy chủ).

## Kiểm

`packages/web-shell/test/app-mau.test.mjs` chạy cả hai app trên Postgres thật qua action của lõi và vẽ màn bằng web-shell từ metadata + dữ liệu thật (`pnpm test` với `TEST_DATABASE_URL`).

## Còn thiếu

- `examples/*` chưa nằm trong workspace pnpm ⇒ app import lõi theo đường dẫn `../../packages/…/dist` và lấy `zod` / `kysely` qua `examples/_deps.mjs`. Khi lane R thêm vào workspace: import `@bizcity/platform/…`, xoá `_deps.mjs`.
- Chưa có máy chủ chạy thử + trang web cho từng app (bước kế tiếp của V-2).
- Người duyệt là tham chiếu nhân viên khi lõi có `field.ref` (lane T, PR #122).
