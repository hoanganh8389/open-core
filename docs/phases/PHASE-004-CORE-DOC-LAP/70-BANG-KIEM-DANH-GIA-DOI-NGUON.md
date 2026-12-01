# 70 — Bảng kiểm đánh giá đổi nguồn open-ketoan lên lõi open-silk 0.7.7

<!-- [2026-12-01 10:25 PM Johnny Chu - Chu Hoàng Anh] S004-DG-2 — bảng kiểm đánh giá: phù hợp, dữ liệu chạy chuẩn, xung đột, gãy, hợp lệ kế toán, cân đối, đồng bộ; đếm lỗi / xung đột / khoảng trống của lõi open-silk và phần nghiệp vụ open-ketoan (chủ giao 2026-12-01) -->

> **Đo ngày 2026-12-01.** Lõi: open-silk **0.7.7** (nhánh `release/0.7`). App: open-ketoan `dev` **ba9b560**, bản đổi nguồn = PR nháp open-ketoan #831. Mốc so: cùng commit ba9b560 trên **nền riêng** (`packages/{platform, contracts, module-sdk}`).
> Đọc cùng: [60 — đánh giá tiến độ](60-DANH-GIA-TIEN-DO-TACH.md) (khoảng trống K-1…K-15) · [20 — diễn tập](20-DIEN-TAP-NANG-CAP.md) · [LOI-DA-GAP](../../LOI-DA-GAP.md) nhóm E.

## 1. Kết luận

- **Không có dữ liệu sai, không có gãy do đổi nguồn.** Sổ cân (Nợ = Có), số dư khớp dòng sổ, báo cáo dựng lại bằng nhau trước / sau nâng cấp; mọi tệp test hỏng trên lõi 0.7.7 cũng hỏng y hệt trên nền riêng.
- **Lõi open-silk: 7 lỗi · 5 xung đột · 4 khoảng trống** tìm ra trong đợt đổi nguồn — **đã xử lý cả 16** (5 lỗi đã phát hành / merge, 2 lỗi chờ merge PR; xung đột và khoảng trống xử lý ở lõi hoặc ở PR đổi nguồn).
- **open-ketoan (nghiệp vụ): 4 nhóm lỗi có sẵn · 1 xung đột · 5 khoảng trống** — lỗi có sẵn **không do đổi nguồn** (cùng xuất hiện trên nền riêng), giữ ở đợt 2 / 3 của PHAT-HANH-0.2.0; 1 phát hiện mới (danh mục MD-2 / MD-3, §4.2).
- **Còn chặn merge #831:** dòng CLAIMS NT-MH-032 (chờ dấu duyệt migration 0195) và diễn tập trên **bản sao CSDL thật** (cổng ③ — ở đây đo trên dữ liệu sinh bằng test).

## 2. Dữ liệu và cách đo

| Bộ | Nguồn | Cỡ |
|---|---|---|
| **A — trước nâng cấp** | nền riêng ba9b560, 50 tệp test ghi sổ (sổ cái, khoá sổ, giá vốn, mua hàng, hợp đồng mua, bán hàng NT-BH-0xx) trên PostgreSQL 16 riêng | 53 đơn vị · 994 bút toán · 5 031 dòng sổ · 1 665 chứng từ · 798 nhập xuất kho · 1 187 việc giao sự kiện |
| **B — chạy trên lõi** | bản đổi nguồn 0.7.7, **toàn bộ** `npm test` (427 tệp) trên PostgreSQL 16 riêng | 444 đơn vị · 3 202 bút toán · 17 724 dòng sổ · 6 430 chứng từ · 3 395 nhập xuất kho · 3 427 việc giao |

Công cụ: `tools/dien-tap/dien-tap.mjs` (diễn tập B1–B4) và `tools/dien-tap/do-bat-bien.mjs` (80 mục: L sổ cái · D chứng từ · M danh mục · R báo cáo · H sự kiện / nhật ký · S lược đồ · W bảng mới), chỉ đọc. Lệnh ở §6.

## 3. Bảng kiểm

| # | Tiêu chí | Cách kiểm | Kết quả | Đạt |
|---|---|---|---|---|
| 1 | **Phù hợp** (app chạy trên gói lõi phát hành) | cài từ tgz Release v0.7.7; mỗi gói lõi một bản; ma trận `--strict`; build, typecheck; ảnh Docker | mỗi gói lõi **1 bản**; tên 656 / 0 thiếu; kiểu MỚI 0; build + typecheck 0 lỗi; ảnh api + web dựng được, đăng nhập được; chân trang "Open Silk phiên bản 0.7.7" | ✅ |
| 2 | **Dữ liệu chạy chuẩn** | diễn tập B1 nâng cấp A: so 80 mục trước ↔ sau | **78 / 80 giống hệt**; khác chỉ S-1 lược đồ, S-2 sổ migration (đúng — nâng cấp thêm migration lõi 0012 và migration app) | ✅ |
| 3 | **Xung đột** | so test, bộ kiểm chuẩn, CLAIMS | test: **cùng 16 tệp hỏng** ở nền riêng và lõi (không tệp mới); `selfcheck --strict`: **cùng 23 kiểm** hỏng, số phát hiện không tăng; CLAIMS: 1 dòng chồng (NT-MH-032) | ✅ (trừ CLAIMS) |
| 4 | **Gãy** | diễn tập B2 chạy lại, B3 quay lui, B4 nâng cấp lại; CSDL mới; việc nền | B2 giống hệt · B3 khôi phục giống hệt · B4 tái lập (lược đồ bằng nhau); CSDL **mới** migrate + seed đạt (0.7.7); ảnh Docker chạy ≥ 30 giây: **0** lỗi mức ≥ 50 | ✅ (0.7.5 / 0.7.6 gãy — đã sửa, §4.1) |
| 5 | **Hợp lệ kế toán** | L-6 bút toán đảo mồ côi; R-1 bảng cân đối số phát sinh; R-2 công nợ; R-3 kho; R-4 bảng kê thuế; H-1 chuỗi băm nhật ký | A và B: L-6 = **0**, H-1.chuoi = **0**; R-1…R-4 **giống hệt** trước / sau nâng cấp | ✅ |
| 6 | **Cân đối** | L-2 bút toán Nợ ≠ Có; L-4 số dư ngày = tổng dòng sổ | A và B: L-2 = **0**, L-4 = **0** (sau khi sửa bộ đo — §4.1 #7) | ✅ |
| 7 | **Đồng bộ** | H-2 việc giao sự kiện theo trạng thái; webhook app; việc nền giao bản cài khác | H-2 giống hệt trước / sau; `apps.test` (webhook ký HMAC, thử lại, rejected) **17 / 17** trên lõi; `peer-delivery` không lỗi (0.7.7) | ✅ |
| 8 | **Danh mục (MD-1…MD-5)** | M-1…M-5 | A: tất cả 0. B: **M-2.tai = 4**, **M-3.goc = 1** — tái hiện y hệt trên nền riêng ⇒ có sẵn ở nghiệp vụ (§4.2) | ⚠️ nghiệp vụ |

## 4. Lỗi · xung đột · khoảng trống

### 4.1 Lõi open-silk

| # | Loại | Mã | Nội dung | Xử lý |
|---|---|---|---|---|
| 1 | lỗi | K-12 | migration 0012 hoãn cho CSDL kế toán nhưng `peer-delivery` cần ⇒ việc nền lỗi mỗi giây | ✅ 0.7.6 (#181, #182) |
| 2 | lỗi | K-12b | 0.7.6: CSDL **mới** dừng ở 0012 (bảng app chưa có) | ✅ 0.7.7 `runLast` (#184, #185) |
| 3 | lỗi | K-14 | codemod chèn import trên nhãn lớp dòng đầu | ✅ #193, #194 |
| 4 | lỗi | K-14b | tệp nạp do codemod tạo thiếu nhãn lớp + dấu chủ | ⏳ #197, #198 |
| 5 | lỗi | K-4 | `bat-troi --do` hỏng trên Windows | ✅ #175 |
| 6 | lỗi | K-5 | ma trận dựng lõi bằng `node_modules` cũ ⇒ lỗi kiểu giả | ✅ #175 |
| 7 | lỗi | — | bộ đo L-4 so kèm đối tượng ⇒ báo 1 527 lệch giả (dữ liệu đúng) | ⏳ #200, #201 |
| 8 | xung đột | K-1 | `main` lên zod 4 / kysely 0.28 trước khi app đổi nguồn | ✅ dòng bảo trì `release/0.7` (zod 3) |
| 9–12 | xung đột | K-13 a–d | hành vi app thấy được: `dispatchOnce` bỏ consumer external · chuỗi lỗi giao · `kernel` ở health · quyền kế toán dời `authz-ketoan-legacy.ts` | ✅ test app sửa ở #831; ghi 60 K-13 |
| 13 | khoảng trống | K-2 | trôi `supplier_products.tax_code` | ✅ 0.7.5 |
| 14 | khoảng trống | K-15 | `module-sdk` không có `API.md` / `README.md` | ⏳ #197, #198 |
| 15 | khoảng trống | — | 14 reason mới của lõi (`SYNC_*`, `AXIS_*`) chưa có ở tài liệu lỗi của app | ✅ #831 |
| 16 | khoảng trống | — | biến môi trường mới `INSPECTOR`, `BIZCITY_INSTANCE` chưa khai cho app | ✅ #831 |

**Tổng lõi: 7 lỗi · 5 xung đột · 4 khoảng trống = 16; đã xong 13, chờ merge 3 PR (#197/#198, #200/#201).**

### 4.2 open-ketoan (nghiệp vụ)

| # | Loại | Nội dung | Do đổi nguồn? | Xử lý |
|---|---|---|---|---|
| 1 | lỗi có sẵn | 22 ca / 16 tệp test hỏng (site-backup ×5 `pg_dump` sai host / cổng — **lỗi thật**; site-lifecycle; site-provisioning ×3; vai-tro-don-vi; phu-luc-hop-dong; sinh-ma-hang; authz-manifest; module-manifests; phan-quyen-dang-ky; findings; gates; db-rules; mat-khau ×2; costing; nt-bh-035) | không — y hệt nền riêng | #804 (PHAT-HANH-0.2.0 đợt 2) |
| 2 | lỗi có sẵn | 23 kiểm `selfcheck --strict` | không — y hệt dev sạch | #807 (đợt 3) |
| 3 | lỗi có sẵn (**mới thấy**) | danh mục: **4** mã đã cấp dùng lại cho mặt hàng khác (MD-2: `alias` XC-M1, IM-A-CU; `external:woocommerce` wc-101; `sku` B2-XOA) — test `item-master`, `item-id-so-kho`, `xuong-ca-dinh-danh` | không — y hệt nền riêng | cần issue: luật MD-2 (ADR-0001) hay ca test cố ý — người giữ danh mục chốt |
| 4 | lỗi có sẵn (**mới thấy**) | danh mục: **1** mặt hàng có hai đơn vị tỷ lệ 1 (MD-3: DCDVT01 "Cái = 1, Chiếc = 1") — test `doi-chieu-tu-dong` | không — y hệt nền riêng | như #3 |
| 5 | xung đột | dòng CLAIMS NT-MH-032 chồng `packages/platform/src/db/types.ts` | — | chủ đóng dấu migration 0195 |
| 6 | khoảng trống | 5 reason `SECRETS_*` chưa có ở BIZCITY-ERRORS §4c | không (nợ có sẵn) | ✅ #831 |
| 7 | khoảng trống | 3 tệp test dựa vào hành vi trong lõi (K-13) | có | ✅ #831 |
| 8 | khoảng trống | bộ kiểm chuẩn đọc văn bản nguồn lõi theo đường (hàng trăm phát hiện giả) | có | ✅ #831 (`lib/core-data.mjs`) |
| 9 | khoảng trống | 25 liên kết tài liệu tới `packages/module-sdk/API.md` | có | ✅ #831 (trỏ open-silk) |
| 10 | khoảng trống | chân trang không ghi phiên bản lõi (K-10) | có | ✅ #831 |

**Tổng open-ketoan: 4 nhóm lỗi có sẵn · 1 xung đột · 5 khoảng trống; khoảng trống đã xử lý 5 / 5 ở #831; lỗi có sẵn theo PHAT-HANH-0.2.0.**

## 5. Còn lại trước khi merge #831

| Việc | Ai |
|---|---|
| Dấu duyệt migration 0195; đóng dòng NT-MH-032; merge #830 | chủ |
| Diễn tập B1–B4 trên **bản sao CSDL thật** (ẩn danh) — cổng ③ | chủ cấp bản sao · lane R chạy |
| Merge #197 / #198 (K-15, K-14b), #200 / #201 (L-4) | chủ |
| Issue danh mục MD-2 / MD-3 (§4.2 #3, #4) | người giữ danh mục |

## 6. Chạy lại

```bash
# diễn tập B1–B4 (CSDL nguồn KHÔNG bị đụng: làm trên bản chép)
node tools/dien-tap/dien-tap.mjs --server <url …/postgres> --nguon <CSDL có dữ liệu> \
  --lenh-migrate "cd <open-ketoan đã đổi nguồn>/apps/api && node dist/db/migrate.js" --ho-so open-ketoan --sao-luu template --out <thư mục>
# đo 80 mục trên một CSDL (chỉ đọc)
node tools/dien-tap/do-bat-bien.mjs --db <url> --ho-so open-ketoan --out <tệp.json>
node tools/dien-tap/do-bat-bien.mjs --db <url> --chi-tiet M-2.tai
```
