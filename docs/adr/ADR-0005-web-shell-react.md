# ADR-0005 — `@bizcity/web-shell`: React 18 làm phụ thuộc ngang hàng, lõi không đóng gói bundler

<!-- [2026-11-29 02:12 PM Johnny Chu - Chu Hoàng Anh] ADR-0005 — S005-F3-2 (lane T): gói giao diện đầu tiên của lõi; R-PLAT-5 (thêm phụ thuộc cần ADR). -->

**Trạng thái:** Chấp nhận — 2026-11-29. Theo Q-P5-5 (màn khai ở máy chủ, web-shell chỉ vẽ) và PHASE-005 · 40.
**Liên quan:** PHASE-005 · 10 (gói `web-shell`, lý do G-1), · 40 (View Framework); `bizcity_ux@1`; mockup f1–f4.

## 1. Bối cảnh

- `defineScreen` (S005-F3-1) đã sinh metadata màn ở máy chủ. Cần một gói **vẽ** metadata đó, để app không viết React cho màn danh sách / form / chi tiết.
- open-cake đã chạy React 18.3.1. Gói `@open-cake/ui-kit` và `@open-cake/action-client` khai React ở `peerDependencies`, chỉ có mã nguồn, không có bundler.
- open-ketoan cũng dùng React.

## 2. Quyết định

1. **Gói `@bizcity/web-shell`**, phiên bản chung của lõi (R-CORE-1). Dựng bằng `tsc` ra `dist/` như các gói khác.
2. **React `18.3.1` là `peerDependencies`**, không phải `dependencies`: app mang React của mình, lõi không đóng gói React.
   - `react` / `react-dom` ở `devDependencies` chỉ để test (`react-dom/server`, không cần trình duyệt).
3. **Không bundler trong lõi** (không Vite / webpack). App tự bundle như hiện nay.
4. **Không thư viện lấy dữ liệu bắt buộc.** Màn nhận hàm `call(actionId, input)` qua props; app nối vào fetch / react-query / action-client của mình.
5. **Hai lớp trong gói:**
   - **`model`** — thuần, không React: URL ↔ truy vấn `bizcity_list@1`, chip lọc, kiểm form theo metadata (cùng luật với máy chủ). Test được bằng node.
   - **`components`** — React, chỉ hiện; mọi ghi gọi action qua `call`.
6. **`web-shell` không import `@bizcity/platform`** (PHASE-005 · 10 §3): chỉ đọc metadata qua HTTP và gọi action.

## 3. Hệ quả

- **Được:** Cake / Kiot / HRM có màn danh sách / form / chi tiết từ một `defineScreen`; test hiển thị chạy trong `pnpm test`.
- **Phải trả:**
  - thêm `react` / `react-dom` (dev) vào lockfile;
  - giữ một mốc phiên bản React chung cho mọi app; đổi bản lớn cần ADR mới.
- **Chưa có ở bản đầu:** token / CSS của `bizcity_ux@1` (dùng `className` để app gắn CSS), palette ⌘K, khối Hoạt động đầy đủ (F3-3), xlsx.

## 4. Phương án đã loại

| Phương án | Lý do loại |
|---|---|
| React ở `dependencies` | Hai bản React trong một app ⇒ lỗi hook; app phải theo đúng bản của lõi |
| Kèm Vite / bundler trong gói | App đã có bundler riêng; thêm cấu hình và phụ thuộc không cần (R-PLAT-5) |
| Bắt buộc `@tanstack/react-query` | open-ketoan / app khác không dùng; lõi không chọn thay app cách lấy dữ liệu |
| Vẽ ở máy chủ (HTML) | Trái mockup tương tác (chip lọc, tấm trượt, cuộn con trỏ); app hiện đều là SPA |
