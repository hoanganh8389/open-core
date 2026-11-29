# ADR-0007 — Lớp cache chung: lõi ghép phạm vi vào khoá, có trần, có số đo

<!-- [2026-11-29 03:45 PM Johnny Chu - Chu Hoàng Anh] ADR-0007 — lane I, FND-11 (chủ chốt Q-FND-1): một helper defineCache thay bảy Map rời rạc; khoá luôn kèm site / đơn vị; không Redis, không phụ thuộc mới. ĐỀ XUẤT, chờ chủ chốt Q-C-1…4. -->

**Trạng thái:** Đề xuất — chờ chủ chốt Q-C-1…4 ([PHASE-006 · 20 §6](../phases/PHASE-006-BAN-SOI/20-CACHE-CHUNG.md)).
**Chuẩn phải khớp:** [`bizcity_cache@1`](https://github.com/hoanganh8389/bizcity-platform/blob/main/docs/standard/BIZCITY-CACHE-v1.md) — đã duyệt 2026-11-25, **trước** ADR này. <!-- [2026-11-29 04:45 PM Johnny Chu - Chu Hoàng Anh] TAM-NHIN --> ADR này là cách hiện thực R-STD-CACHE-1 ở lõi, không thay chuẩn; chỗ lệch và việc sửa: PHASE-006 · 20 §7.
**Cập nhật S006-C1-3** <!-- [2026-11-29 05:07 PM Johnny Chu - Chu Hoàng Anh] S006-C1-3 -->: đã khớp R-CACHE-3 (trần 5 phút), R-STD-CACHE-1 (tên `get / set / del / wrap`), R-STD-CACHE-4 (`invalidatedBy` bắt buộc), SC-CACHE-P2 (`CACHE=off`). Quyết định 2.3 "độ tươi khai một lần" nay có trần 5 phút; không có mục "không hết hạn".
**Liên quan:** [FOUNDATION](../FOUNDATION.md) §3 và FND-11 · [ADR-0006](ADR-0006-ban-soi.md) (Bàn soi đọc số đo cache) · PR #59 (lỗi khoá đệm vai trò thiếu site) · R-OBS-4 (nhãn số đo tập nhỏ) · R-PLAT-5 (phụ thuộc mới cần ADR).

## 1. Bối cảnh

- Lõi có bảy bộ đệm trong bộ nhớ, mỗi cái tự viết `Map`, hạn, khoá và hàm xoá; không bộ nào có số đo hay trần kích thước.
- Ở chế độ nhiều site, khoá phải kèm site. Ba bộ đệm tự nhớ gọi `siteScopedKey`; một bộ quên (`role-assignments.ts`) ⇒ leo quyền giữa hai site, tái hiện được (PR #59).
- Tuyên ngôn §3 yêu cầu khoá có phạm vi, huỷ sau commit, thống kê trúng / trượt, không dùng cache làm nguồn sự thật.

## 2. Quyết định

1. **Một helper `defineCache`** ở `@bizcity/platform/cache` (đường con mới, không gói mới). Bộ đệm mới của lõi phải dùng nó; bộ đệm cũ dời dần (một PR mỗi bộ, chủ tệp duyệt).
2. **Lõi ghép phạm vi vào khoá.** `scope: 'site'` (mặc định) hoặc `'tenant'` lấy từ ngữ cảnh yêu cầu; `'tenant'` thiếu đơn vị ⇒ ném lỗi. `'global'` chỉ cho dữ liệu đọc từ tệp. Người gọi không tự ghép site.
3. **Độ tươi khai một lần:** hạn và / hoặc phiên bản truyền khi đọc.
4. **Có trần + LRU** mỗi vùng tên; **chống dồn nạp** cho lời gọi trượt đồng thời.
5. **Số đo theo vùng tên** qua `core/metrics.ts` (không khoá, không đơn vị); Bàn soi đọc chi tiết theo yêu cầu với khoá đã băm.
6. **Huỷ vì ghi chạy sau commit.**
7. **Không là nguồn sự thật:** không cache số dư sổ, không cho ghi dựa trên đệm.
8. **Chỉ L1 trong tiến trình.** L2 (Redis) cần ADR riêng; không thêm phụ thuộc.

## 3. Phương án đã cân

| Phương án | Vì sao không chọn |
|---|---|
| Giữ `Map` rời rạc + luật "nhớ gọi `siteScopedKey`" | đã quên một lần, hậu quả leo quyền; không đo được |
| Thư viện cache ngoài (lru-cache…) | phụ thuộc mới (R-PLAT-5) cho phần việc vài chục dòng |
| Redis ngay | app đứng riêng phải chạy không Redis (FOUNDATION §2); thêm hạ tầng trước khi có số đo cần |
| Cache quyết định quyền đã ghép | thu hồi quyền khó đúng; giữ cách hiện tại (cache dữ liệu đầu vào + version) |

## 4. Hệ quả

- Thêm một đường con công khai; các bộ đệm cũ giữ API ngoài (`forgetRoles`…) khi dời, để không vỡ chỗ gọi.
- Huỷ sau commit cần móc `afterCommit` ở `runAction` (tệp của lane R) hoặc đường sự kiện của lane T — quyết ở Q-C-3.
- Bàn soi có khối Cache (S006-I7-1) khi helper có.
