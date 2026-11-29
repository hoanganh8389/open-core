# @bizcity/catalog — Common Catalog Modules

<!-- [2026-11-29 03:35 PM Johnny Chu - Chu Hoàng Anh] S005-CC-1 — gói Common Catalog (ADR-0002, PHASE-005 · 35) -->

Danh mục **trung lập ngành** dùng chung cho app chạy độc lập (Cake, Kiot, HRM, MRP), để app không phải tự dựng bảng phân loại / ĐVT / mặt hàng / kho / đối tác.
Quyết định: [ADR-0002](../../docs/adr/ADR-0002-ba-lop-danh-muc.md). Đặc tả: [PHASE-005 · 35](../../docs/phases/PHASE-005-KHUNG-UNG-DUNG-KHAI-BAO/35-BA-LOP-DANH-MUC.md).

**open-ketoan không cài gói này.** Khi nối kế toán, kế toán là nguồn sự thật; module con của app chuyển sang bản chiếu (`data_authority.state = replica`).

## Dùng

```ts
import { catalogModule } from '@bizcity/catalog';

const catalog = catalogModule({ instance: 'open-cake', parts: ['category'] });
await runMigrations(log, { sources: [lõi, ...catalog.sources, app] });  // nguồn `catalog-category`, dải 09xx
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

| Module con | Trạng thái | Cần |
|---|---|---|
| `category` — phân loại cây: nhóm, nhãn, ngành, thương hiệu | **có** (S005-CC-1) | — |
| `uom` · `item` | chưa (S005-CC-2) | `item` cần `uom` + `category` |
| `organization` · `warehouse` · `partner` | chưa (S005-CC-3) | `warehouse` cần `organization` |
| `location` | chưa (S005-CC-5) | `warehouse` |

Luật trong gói chỉ trung lập ngành: không có tài khoản, thuế, giá vốn, tồn kho, giá bán.
