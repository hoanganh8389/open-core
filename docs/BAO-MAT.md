# Quét bảo mật — khi nào, quét gì

<!-- [2026-12-01 12:07 AM Johnny Chu - Chu Hoàng Anh] SEC-1 — chủ hỏi 2026-11-30 "quét bảo mật khi nào, lúc release?"; chủ duyệt máy kiểm 2026-12-01 -->

Trước ngày này, CI (`ci.yml`) và phát hành (`release.yml`) **không có bước quét bảo mật nào**.

## 1. Mỗi PR — trong `pnpm test`

| Bước | Công cụ | Chặn khi |
|---|---|---|
| Bảo mật tĩnh | `node tools/kiem-bao-mat.mjs --check` | có phát hiện **mới** so với sổ nợ [`docs/scoreboard/bao-mat.json`](scoreboard/bao-mat.json) |
| Bộ test âm | `action-negative.test.mjs`, `authority-actions.test.mjs` … | một ca hỏng |
| Mô hình trạng thái | `node tools/kiem-mo-hinh.mjs` | vi phạm bất biến ([models](models/README.md)) |
| Tiền / số | `node tools/kiem-tien.mjs --check` | chỗ mới tính tiền bằng số thực |

**Luật của `kiem-bao-mat`:**
- **SEC-1** — `sql.raw`: mảnh SQL thô, chỉ ghép định danh hoặc biểu thức đã khai.
- **SEC-2** — `eval` / `new Function` / `node:vm`: luôn chặn.
- **SEC-3** — `dangerouslySetInnerHTML`.
- **SEC-4** — chuỗi giống bí mật trong mọi tệp git theo dõi. Luôn chặn, không bỏ qua được; khi in ra đã được che.
- **SEC-5** — `.query()` ghép chuỗi: luôn chặn.
- **SEC-6** — action ghi mở cho MCP mà chưa khai `ai`.

Muốn bỏ qua có chủ ý thì ghi `kiem-bao-mat: bỏ qua — <lý do>` trên đúng dòng đó.

**Mốc đầu (2026-12-01): 48 mục trong sổ nợ, không mục nào là lỗ hổng đã biết.**
- **SEC-1:** 11 chỗ ở `core/list.ts`. Chỉ ghép biểu thức cột đã khai; định danh đã kiểm khuôn lúc khai.
- **SEC-3:** 1 chỗ, chèn hằng CSS.
- **SEC-6:** 36 action ghi chưa khai `ai`. Ghi qua MCP vẫn qua bước xác nhận, và `runAction` chặn `ai: 'deny'`.

Sổ nợ **chỉ được giảm**.

## 2. Lúc phát hành — thêm (lane R)

| Bước | Lệnh | Ghi chú |
|---|---|---|
| Thư viện phụ thuộc | `node tools/kiem-bao-mat.mjs --check --phu-thuoc` | `pnpm audit --prod --audit-level=high`, cần mạng |
| Danh mục thành phần (SBOM) | chưa có | đề xuất: sinh kèm mỗi bản phát hành |
| Giấy phép phụ thuộc | chưa có | đề xuất: liệt kê, chặn giấy phép không tương thích GPL |
| Chuỗi bằng chứng | bộ đo bất biến khi diễn tập nâng cấp | đã có (lane R) |

## 3. Khi CI mở lại

Chạy y hệt `pnpm test` trong `ci.yml`. Thêm bước `--phu-thuoc` vào `release.yml`. Hiện CI đang khoá vì vướng thanh toán, nên mọi kết quả trên mới chỉ là chạy trên máy dev.
