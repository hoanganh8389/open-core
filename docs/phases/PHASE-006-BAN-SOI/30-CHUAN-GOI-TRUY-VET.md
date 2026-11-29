# `bizcity_trace_pack@1` — Gói truy vết (bản nháp chuẩn)

<!-- [2026-11-29 07:59 PM Johnny Chu - Chu Hoàng Anh] S006-I3-1 -->
> **Trạng thái:** **Đề xuất** — bản nháp để chuyển sang `bizcity-platform/docs/standard/BIZCITY-TRACE-PACK-v1.md` (kèm vector) sau khi chủ duyệt. Chưa app nào được dựa vào. Bổ sung cho `bizcity_observability@1` (§2: một lỗi truy được bằng `traceId` mà không cần xem dữ liệu của khách).
> **Nguồn:** ADR-0006, [10-THIET-KE.md](10-THIET-KE.md) §8.

## 0. Một câu

**Một tệp JSON đủ để người khác tái hiện một lỗi mà không cần quyền vào hệ thống và không thấy dữ liệu của khách.**

## 1. Khi nào dùng

Người dùng / quản trị gặp lỗi ⇒ bấm "Xuất gói truy vết" (hoặc agent gọi `core.inspect.pack`) ⇒ gửi tệp cho người sửa. Người sửa đọc gói, không cần mở CSDL hay log.

## 2. Hình dạng (tối thiểu)

| Trường | Nội dung |
|---|---|
| `schema` | `"bizcity_trace_pack@1"` |
| `generatedAt` | thời điểm xuất (ISO 8601) |
| `traceId` | 32 hex |
| `core` | `{ version, modules: [{id, version}], lastMigration }` |
| `spans` | cây span: `name`, `kind`, `startMs`, `durationMs`, `status`, `attributes` (**chỉ thuộc tính trong danh sách cho phép**) |
| `sql` | `fingerprint`, `op`, `table`, `text` (đã chuẩn hoá, **không tham số**), `caller` (đường dẫn **tương đối** trong repo), `count`, `totalMs` |
| `errors` | `code`, `remedy` (theo danh mục lỗi `bizcity_errors@1`), `details` đã lọc |
| `events` | từ `core.inspect.links`: `type`, `subject`, `deliveries[{consumer,status,attempts}]` — **không** `data` |

## 3. Luật (mỗi luật có một ca kiểm trong vector)

| Mã | Luật |
|---|---|
| TP-1 | **Không có dữ liệu khách:** không tham số SQL, không nội dung chứng từ, tên, số điện thoại, email, token, header, biến môi trường. |
| TP-2 | Đường dẫn **tương đối** so với gốc repo; không có đường dẫn tuyệt đối của máy. |
| TP-3 | Thuộc tính span qua **danh sách cho phép**; thuộc tính lạ bị bỏ, không bị che. |
| TP-4 | Trần **512 KB**; vượt ⇒ cắt `spans` sâu nhất trước, ghi `truncated: true` + số phần bị cắt. |
| TP-5 | Chỉ xuất trace của **đơn vị người gọi**; cần quyền `devtools:read`; ghi một dòng bằng chứng "đã xuất gói". |
| TP-6 | Xuất tắt khi Bàn soi tắt (`NOT_READY`); gói **không lưu ra đĩa** ở phía lõi — chỉ trả cho người gọi. |
| TP-7 | Gói tự kiểm: bộ quét (số điện thoại, email, token, đường dẫn tuyệt đối) chạy **trên chính gói** trước khi trả; trúng ⇒ từ chối xuất (`INTERNAL`), không xuất kèm cảnh báo. |

## 4. Vector kiểm (cho app khác)

Bộ tệp JSON đầu vào ⇒ gói mong đợi, gồm tối thiểu: (a) SQL có số điện thoại / email / token trong tham số ⇒ không lộ; (b) `caller` tuyệt đối ⇒ cắt về tương đối; (c) thuộc tính lạ ⇒ bị bỏ; (d) trace quá 512 KB ⇒ `truncated`; (e) đơn vị khác ⇒ rỗng. Bản đầu của lane I: `packages/platform/test/inspect/sql-vectors.json` (phần SQL) — mở rộng thành vector gói ở S006-I3-2.

## 5. Việc tiếp

1. Chủ duyệt bản nháp ⇒ chuyển vào `bizcity-platform` (chuẩn + vector + `standard-check`), theo quy trình chuẩn của repo đó.
2. S006-I3-2: `core.inspect.pack` + test TP-1…7 (mã chỉ viết sau bước 1).
