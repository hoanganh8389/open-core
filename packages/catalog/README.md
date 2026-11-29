# @bizcity/catalog — Common Catalog Modules

<!-- [2026-11-29 03:35 PM Johnny Chu - Chu Hoàng Anh] S005-CC-1 — gói Common Catalog (ADR-0002, PHASE-005 · 35) -->

Danh mục **trung lập ngành** dùng chung cho app chạy độc lập (Cake, Kiot, HRM, MRP), để app không phải tự dựng bảng phân loại / ĐVT / mặt hàng / kho / đối tác.
Quyết định: [ADR-0002](../../docs/adr/ADR-0002-ba-lop-danh-muc.md). Đặc tả: [PHASE-005 · 35](../../docs/phases/PHASE-005-KHUNG-UNG-DUNG-KHAI-BAO/35-BA-LOP-DANH-MUC.md).

**open-ketoan không cài gói này.** Khi nối kế toán, kế toán là nguồn sự thật; module con của app chuyển sang bản chiếu (`data_authority.state = replica`).

## Dùng

```ts
import { catalogModule } from '@bizcity/catalog';

const catalog = catalogModule({ instance: 'open-cake', parts: ['category', 'item', 'uom'] });
await runMigrations(log, { sources: [lõi, ...catalog.sources, app] });  // nguồn catalog-category → catalog-item → catalog-uom (dải 09xx)
// đưa catalog.module (ModuleDef của @bizcity/module-sdk) vào danh sách module; catalog.module.actions vào mountActions
```

## Cách tổ chức

- **Một module `catalog`** (khoá thực thể `catalog.<tên>`, quyền `catalog:read` / `catalog:write`) gồm **module con**. Mỗi module con có:
  - nguồn migration riêng `catalog-<tên>` (thư mục `migrations/<tên>/`, dải số 09xx), chỉ chạy khi instance chọn;
  - khoá bật / tắt theo đơn vị `catalog-<tên>` trong `tenant_modules` (không có dòng = bật);
  - trục chủ dữ liệu (`data_authority.axis`) cùng tên với trục của feed kế toán.
- **Ghi** qua action của module con (lớp `master`). Mỗi lần ghi:
  - qua cổng: module con được chọn và đang bật; ghi nhận chủ `local` nếu trục chưa có chủ; trục là bản chiếu / chủ khác / đang chuyển ⇒ `CONFLICT`;
  - chạy validator của Domain Extension (`registerValidator`);
  - có sự kiện `catalog.<tên>.changed`, dòng Hoạt động và tăng phiên bản.
- **Bảng** mang tiền tố `cc_` (open-cake đã có bảng `catalog_*`).
- **Khoá:** mặt hàng `item_id` ULID; nút tổ chức, kho, đối tác `uid` ULID + mã có phiên bản (nguồn nền `catalog-core`, luôn đi kèm). Phân loại, ĐVT quy đổi dùng số nội bộ.

| Module con | Trạng thái | Cần |
|---|---|---|
| `category` — phân loại cây: nhóm, nhãn, ngành, thương hiệu | **có** (S005-CC-1) | — |
| `item` — mặt hàng: bảy trường lõi, mã có phiên bản, biến thể một tầng, draft → active → retired | **có** (S005-CC-2) | `category` |
| `uom` — ĐVT quy đổi theo mặt hàng (khuôn `product_units` của kế toán) | **có** (S005-CC-2) | `item` |
| `organization` — cây đơn vị pháp nhân → chi nhánh → phòng ban (`catalog.org-unit`) | **có** (S005-CC-3) | — |
| `warehouse` — kho thuộc chi nhánh, kho con một tầng | **có** (S005-CC-3) | `organization` |
| `partner` — đối tác theo mã; không gộp theo mã số thuế | **có** (S005-CC-3) | — |
| `location` | chưa (S005-CC-5) | `warehouse` |

**Ra khỏi bản cài (ADR-0008 D2 / D3):** đơn vị, kho, đối tác chỉ đi bằng `{code, as_of}` — `catalog.<trục>.resolve` trả sẵn `ref` dạng đó; `uid` chỉ dùng trong bản cài.

**Truy nguồn gốc (ADR-0008 D5):** `catalog.item.resolve({ kind, code, as_of })` trả đúng một mặt hàng kể cả mã đã thôi dùng (mã không cấp lại — D4), kèm `ref` dạng ItemRef để gửi app khác và chủ dữ liệu (instance, epoch).

Luật trong gói chỉ trung lập ngành: không có tài khoản, thuế, giá vốn, tồn kho, giá bán.
