# ADR-0002 — Ba lớp danh mục và Common Catalog dưới dạng module tuỳ chọn

<!-- [2026-11-29 01:27 AM Johnny Chu - Chu Hoàng Anh] ADR-0002 — chủ chốt 2026-11-29 (YC-P5-16): Master Data Engine bắt buộc · Common Catalog Modules tuỳ chọn · Domain Extensions của app; Kế toán giữ quyền sở hữu dữ liệu khi nối. Lane T. -->

**Trạng thái:** Chấp nhận — chủ chốt 2026-11-29.
**Bổ sung cho:** [ADR-0001](ADR-0001-ranh-gioi-master-data.md) D2 (không thay, không sửa ADR-0001).
**Liên quan:**
- [PHASE-005 · 35](../phases/PHASE-005-KHUNG-UNG-DUNG-KHAI-BAO/35-BA-LOP-DANH-MUC.md);
- NC-008 ADR-P2, P3, P6;
- R-CHAIN-0;
- R-CORE-8.

## 1. Bối cảnh

- ADR-0001 D2 chốt: "lõi không tạo bảng danh mục", để lõi phát hành độc lập với lược đồ kế toán.
- Nhưng app chạy **không có kế toán** (Cake, Kiot, HRM, MRP đứng riêng) vẫn cần mặt hàng, ĐVT, kho, đối tác. Không có bản dùng chung thì mỗi app tự dựng một bản, đúng điều PHASE-005 muốn tránh.

## 2. Quyết định

1. **Ba lớp:**
   - **Master Data Engine** — bắt buộc, trong `@bizcity/platform`: định danh, phiên bản, chủ dữ liệu, kiểm, ánh xạ.
   - **Common Catalog Modules** — tuỳ chọn, gói `@bizcity/catalog`: Item, UOM, Category, Organization, Warehouse, Location, Partner, mỗi cái có schema, migration, repository, service.
   - **Domain Extensions** — của app.
2. **Ba trách nhiệm tách nhau:**
   - **Core sở hữu mã nguồn Framework.**
   - **Instance sở hữu dữ liệu.**
   - **Authority Registry** (`data_authority`) **xác định ai được ghi.**
3. **ADR-0001 D2 giữ nguyên cho migration bắt buộc của Platform.**
   - Bảng Common Catalog nằm ở **nguồn migration riêng của từng module**, chỉ chạy khi instance bật module.
   - Kế toán không cài các module này.
4. **Chế độ độc lập:** app bật module ⇒ chủ `local`, ghi qua service của module (lớp `master`, không có CRUD tự sinh).
5. **Chế độ nối open-ketoan:**
   - **open-ketoan là nguồn sự thật**, giữ bảng, migration, luật danh mục.
   - **Core** bảo đảm hợp đồng, định danh, cổng (`MASTERDATA`), cơ chế đồng bộ.
   - **Cake / Kiot** giữ bản chiếu: module chuyển `replica` qua giao thức chuyển chủ có epoch. Sửa = `catalog.proposal`.
6. **Luật trong module Common Catalog chỉ trung lập ngành.**
   - Không có tài khoản, thuế, giá vốn, tồn kho, giá bán.
   - Hợp đồng trường lõi khớp feed kế toán (kiểm bằng vector chung).

## 3. Hệ quả

- **Được:**
  - app đứng riêng có danh mục dùng ngay, không viết bảng / service danh mục;
  - đổi sang nối kế toán không đổi ID, không đổi mã app.
- **Phải trả:**
  - open-core giữ thêm một gói (7 module) cùng migration của chúng;
  - phải giữ hợp đồng khớp kế toán bằng vector, nếu không thì chế độ B cần lớp chuyển đổi.
- **Việc:** S005-CC-1…5 (PHASE-005 CHECKLIST).

## 4. Phương án đã loại

| Phương án | Lý do loại |
|---|---|
| Bảng danh mục vào migration bắt buộc của Platform | Mọi instance, kể cả kế toán, phải mang bảng không dùng; lõi dính lược đồ danh mục (trái ADR-0001 D2) |
| Mỗi app tự giữ danh mục riêng khi đứng riêng | Lặp ở mọi app; mỗi app một khuôn, khó chuyển sang nối kế toán |
| Kế toán dùng luôn module Common Catalog | Kế toán có luật SKU / nhóm hạch toán / thuế riêng và dữ liệu thật; chuyển lược đồ là rủi ro lịch sử sổ (chủ: Kế toán giữ quyền sở hữu dữ liệu) |
