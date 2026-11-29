# PHASE-005 · 35 — Ba lớp danh mục: Master Data Engine · Common Catalog Modules · Domain Extensions

<!-- [2026-11-29 01:27 AM Johnny Chu - Chu Hoàng Anh] PHASE-005 — YC-P5-16 (chủ 2026-11-29): phân biệt rõ ba lớp; Common Catalog là module tuỳ chọn do open-core phát hành, dùng khi app chạy độc lập; khi nối open-ketoan thì Kế toán là nguồn sự thật. Chủ: "Mình đồng ý với việc Kế Toán giữ quyền sở hữu dữ liệu". Quyết định kiến trúc: ADR-0002. -->

> **Nguyên tắc (chủ):**
> - **Core sở hữu mã nguồn Framework.**
> - **Instance sở hữu dữ liệu.**
> - **Authority Registry xác định ai được ghi.**
>
> Ba trách nhiệm này tách được khỏi nhau. Không nhất thiết mọi bảng danh mục phải nằm trong migration bắt buộc của Platform. Common Catalog có thể là **module tuỳ chọn do open-core phát hành**.

## 1. Ba lớp

| Lớp | Bắt buộc? | Gồm | Ai giữ mã | Ai giữ dữ liệu | Đã có |
|---|---|---|---|---|---|
| **Master Data Engine** | **bắt buộc** (trong `@bizcity/platform`) | **Identity** (`newId`, `item_id` ULID, mã có phiên bản) · **Versioning** (`entity_version`, `content_hash`) · **Authority** (`data_authority`, `assertWritable`) · **Validation** (`registerValidator`, bất biến MD-1…MD-5) · **Mapping** (`entity_links`) | open-core | — (chỉ bảng cơ chế) | `newId`, `entity_links`, `data_authority` (0007), Entity Registry (F1) |
| **Common Catalog Modules** | **tuỳ chọn, bật theo nhu cầu** | Item · UOM · Category · Organization · Warehouse · Location · Partner — **schema, migration, repository, service dùng chung** | open-core (phát hành) | instance đã bật module | **chưa có** — cần bổ sung (§4) |
| **Domain Extensions** | của ứng dụng | Accounting · Retail · CRM · Inventory · HRM — trường / quan hệ / luật nghiệp vụ gắn vào danh mục (`extendEntity`, [30](30-ITEM-MASTER-MO-RONG.md)) | app | instance | `extendEntity` (F1-2) |

**Khác với bản trước:**
- Bản trước ([20](20-ENTITY-REGISTRY.md), ADR-0001 D2, NC-008 Q-NC8-2) nói "lõi không có bảng danh mục". Điều đó vẫn đúng cho **migration bắt buộc của Platform**.
- Cái mới: open-core **có thêm** một bộ module danh mục **tuỳ chọn**, có migration riêng theo nguồn, chỉ chạy ở instance bật module.
- Lý do: app đứng riêng (Cake, Kiot, HRM, MRP) không phải tự dựng bảng hàng / ĐVT / kho / đối tác. Đó chính là mục tiêu YC-P5 tổng.

## 2. Hai chế độ của một instance

### Chế độ A — chạy độc lập (không bật đồng bộ với open-ketoan)

- **Danh mục:** app bật module Common Catalog cần dùng (ví dụ `catalog.item`, `catalog.uom`, `catalog.warehouse`).
- **Chủ dữ liệu:** `data_authority(axis, tenant) = { owner: <instance này>, state: local, epoch: 1 }`. Instance là chủ.
- **Ghi:** qua **service + action của module Common Catalog**, không phải CRUD tự sinh. Đây là lớp `master` (SC-ENT-1).
  - Luật danh mục **tối thiểu, trung lập ngành**: mã duy nhất, ĐVT gốc tỷ lệ 1, cây không vòng, không xoá khi đã có tham chiếu.
  - Viết **một lần ở open-core**, mọi app dùng chung. Developer app không viết dòng nào cho phần này.
- **Thuộc tính riêng:** app thêm bằng `extendEntity` (Domain Extension).
- **ID và hợp đồng giống hệt khi nối kế toán.** `item_id` ULID, mã có phiên bản, `EntityRef` — cùng ADR-0001 D3. Nhờ vậy sau này chuyển chủ được mà không đổi ID.

### Chế độ B — nối và bật đồng bộ với open-ketoan

- **open-ketoan là nguồn sự thật** (R-CHAIN-0, chủ đồng ý). Kế toán giữ:
  - **bảng**, **migration** và **luật danh mục** của mình (luật SKU, Ngành → Nhãn → Nhóm, nhóm hạch toán, thuế);
  - **không** dùng module Common Catalog cho dữ liệu của mình.
- **Core bảo đảm** bốn thứ, không giữ dữ liệu:
  1. **hợp đồng** — kiểu `ItemRef` / `EntityRef`, khuôn feed;
  2. **định danh** — `newId`, mã có phiên bản, bất biến MD-1…MD-5;
  3. **cổng** — `MASTERDATA` trong tiến trình (ADR-0001 D5), API / changefeed ngoài tiến trình;
  4. **cơ chế đồng bộ** — feed + con trỏ snapshot, `event_inbox`, đối soát, chuyển chủ có epoch (NC-008 W4 / PHASE-004 W5).
- **Cake và Kiot** giữ **bản chiếu**:
  - module Common Catalog của họ chuyển sang `state = replica`;
  - bảng của module nhận dữ liệu từ feed kế toán;
  - sửa = chứng từ `catalog.proposal` gửi kế toán;
  - phần Domain Extension (`cake.*`, `kiot.*`) vẫn là của app, vẫn ghi được.

### Chuyển từ A sang B

- **Giao thức** S004-DB-4 (NC-008 ADR-P3 §3): đóng băng ghi → xả outbox → đối chiếu (đề xuất ánh xạ, người duyệt) → `entity_links(local → canonical)` → `epoch + 1`, `state = replica` → chặn chủ cũ.
- **Không đổi mã app:** cùng khai báo `defineEntity`, lớp ở runtime tự đổi `master → replica` theo `data_authority` ([20](20-ENTITY-REGISTRY.md) §4).
- **Không cho quay ngược** B → A trong đợt này (ADR-P3 §5).

## 3. Ai ghi được — Authority Registry quyết, không phải mã

| | Instance đứng riêng (A) | Instance nối kế toán (B) | open-ketoan |
|---|---|---|---|
| bảy trường lõi của mặt hàng | ghi (chủ `local`) qua service Common Catalog | **không** — đề xuất | ghi (chủ) bằng luật của kế toán |
| Domain Extension của app | ghi | ghi | — |
| trường kế toán | — | không thấy | ghi |

Cổng ghi là `dataAuthority.assertWritable(axis, instance)` (đã có, 0007). SC-ENT-2 chặn action ghi danh mục thiếu cổng.

## 4. Common Catalog Modules — cần bổ sung

| Module | Thực thể | Luật tối thiểu ở module (trung lập ngành) | Ghi chú |
|---|---|---|---|
| `catalog.item` | mặt hàng, biến thể (`parent_item_id`) | `item_id` ULID, mã có phiên bản (MD-1, MD-2), trạng thái `draft · active · retired` | không có `variant_id`, không có `brand_id` (NC-008 ADR-P2) |
| `catalog.uom` | ĐVT + quy đổi | đúng một ĐVT gốc tỷ lệ 1, tỷ lệ > 0, đổi tỷ lệ có phiên bản (MD-3) | |
| `catalog.category` | phân loại cây (`kind`: nhóm / nhãn / ngành) | cây không vòng | thương hiệu = `kind: 'brand'` |
| `catalog.organization` | cây đơn vị: pháp nhân → chi nhánh → phòng ban | cây không vòng; `org_unit_code` khớp NC-007 | |
| `catalog.warehouse` | kho, kho con | kho thuộc một đơn vị có thật (MD-4) | phân kho = kho con |
| `catalog.location` | vị trí / ô trong kho | thuộc một kho | **làm sau cùng** — NC-008 trước đây để "chưa làm"; chủ nay liệt kê |
| `catalog.partner` | đối tác (khách / NCC) theo `code` + `uid` | mã duy nhất, không ghép theo tên (ADR-P2 §8) | khách đa kênh vẫn là của open-cake (contact) |

**Cách phát hành** (khớp [10](10-GOI-VA-LOP.md), [50](50-MODULE-LIFECYCLE.md)):
- **Một gói `@bizcity/catalog`**, lý do G-2: app không dùng danh mục chung thì không kéo theo.
- Bảy module bên trong. Mỗi module có:
  - manifest `bizcity_module@1`;
  - **nguồn migration riêng** `catalog-<tên>` (R-CORE-3), chỉ chạy khi bật;
  - `defineEntity` lớp `master`;
  - service + action ghi viết một lần;
  - `defineScreen` mặc định.
- Bật theo instance (`module install`) và theo tenant (`tenant_modules`).
- Phụ thuộc: `catalog.item` cần `catalog.category`; `catalog.uom` cần `catalog.item` (đảo chiều khi code, xem dưới) <!-- [2026-11-29 03:44 PM Johnny Chu - Chu Hoàng Anh] S005-CC-2 — module con mặt hàng + ĐVT quy đổi (MD-1…MD-3, MD-5) -->; `catalog.warehouse` cần `catalog.organization`.
- **Không chạy trên CSDL open-ketoan:** kế toán không cài các module này. LANES §7 T-2 vẫn đúng.

**Cách làm đã chốt khi code (S005-CC-1, lane T)** <!-- [2026-11-29 03:35 PM Johnny Chu - Chu Hoàng Anh] S005-CC-1 — gói @bizcity/catalog + khung module con + module con Phân loại -->
- **Một module `catalog` gồm module con**, không phải bảy module có khoá riêng. Lý do: khoá thực thể phải dạng `catalog.<tên>` (CSDL lõi 0008 / 0009 chỉ nhận phần module không có gạch nối), còn `module-sdk` buộc thực thể / action mang tiền tố khoá module. Bảy khoá `catalog-<tên>` sẽ trái một trong hai.
- Mỗi module con vẫn **chọn được theo instance** (`catalogModule({ parts })`, nguồn migration `catalog-<tên>`) và **bật / tắt theo đơn vị** (`tenant_modules` khoá `catalog-<tên>`). Phụ thuộc giữa module con kiểm lúc nạp.
- **Tiền tố bảng `cc_`**, vì open-cake đã có `catalog_items`, `catalog_categories`, `catalog_item_units`. **Dải migration 09xx** cho cả gói (category 0900–0909, …).
- **Quyền** `catalog:read` / `catalog:write`: cùng tên với quyền danh mục của kế toán; hai bên không bao giờ nạp chung một tiến trình (kế toán không cài gói).
- **ĐVT của kế toán đi theo mặt hàng** (`product_units`: `sku`, `unit`, `ratio`, `is_default`), không phải một danh mục ĐVT riêng. Module con `uom` (CC-2) theo khuôn đó để chế độ B nhận feed không cần chuyển đổi.
- **Vì vậy `uom` cần `item`**, không ngược lại <!-- [2026-11-29 03:44 PM Johnny Chu - Chu Hoàng Anh] S005-CC-2 — module con mặt hàng + ĐVT quy đổi (MD-1…MD-3, MD-5) -->: mặt hàng giữ ĐVT gốc (cột `uom`, tỷ lệ 1); `uom` giữ ĐVT quy đổi (`cc_item_units`, tỷ lệ ≠ 1). Feed kế toán có dòng tỷ lệ 1 ⇒ đó là ĐVT gốc của mặt hàng; `catalog.uom.of` trả lại đúng khuôn ấy (dòng gốc trước).
- **Trục khoá bằng mã (S005-CC-3)** <!-- [2026-11-29 03:53 PM Johnny Chu - Chu Hoàng Anh] S005-CC-3 — cây đơn vị, kho, đối tác (khoá uid + mã có phiên bản, MD-4, ADR-P2 §8) -->: nút tổ chức, kho, đối tác dùng `uid` (ULID) làm khoá bảng và trên dây, không lộ số tự tăng (ADR-P2 §1). Mã có phiên bản nằm ở nguồn nền `catalog-core` (`cc_code_history`, migration 0900), luôn chạy cùng mọi lựa chọn module con. Khoá thực thể cây đơn vị: `catalog.org-unit` (module con `organization`, trục `org_unit`).
- **Dải migration theo module con:** category 0900–0909 · item 0910–0919 · uom 0920–0929 · organization 0930 · warehouse 0940 · partner 0950 · location 0960. Các nguồn gộp theo tên tệp, nên số phải tăng theo thứ tự phụ thuộc.

## 5. Ranh giới — để không thành ERP nguyên khối

- Module Common Catalog chỉ có **luật trung lập ngành**:
  - **không có** tài khoản kế toán, thuế suất, giá vốn, tồn kho;
  - **không có** giá bán (giá là dữ liệu có hiệu lực của Retail / Kiot — Domain Extension).
- Kế toán **không** dùng Common Catalog cho dữ liệu của mình. Nhưng **hợp đồng** của Common Catalog phải **khớp feed của kế toán**:
  - cùng tên trường lõi, cùng định danh;
  - nhờ vậy chế độ B nhận feed vào đúng bảng module, không cần lớp chuyển đổi.
  - Bộ kiểm: vector chung ở bizcity-platform (NC8-STD).
- Danh mục "chủ đặc thù" vẫn ở app chủ: khách đa kênh (open-cake contact), nhân viên (HRM). Common Catalog không làm thay.

## 6. Quyết định và việc

- **Quyết định kiến trúc:** [ADR-0002](../../adr/ADR-0002-ba-lop-danh-muc.md) (lane T). Bổ sung ADR-0001 D2, không sửa ADR-0001.
- **Việc:** S005-CC-1…5 trong [CHECKLIST](CHECKLIST.md). Gói `@bizcity/catalog` thêm vào bảng gói ở [10](10-GOI-VA-LOP.md).
