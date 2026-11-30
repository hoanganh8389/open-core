# Định danh và chủ dữ liệu — ma trận + vector hợp đồng

<!-- [2026-11-30 06:02 PM Johnny Chu - Chu Hoàng Anh] S007-T-6 — ma trận trục × ai ghi × ID nào đi trên dây; vector chung chạy TRƯỚC sổ nhận / feed / chuyển chủ -->

Tài liệu này gom về một chỗ: **mỗi trục dữ liệu, ai được ghi, ID nào ở trong một bản cài, cái gì đi trên dây, và tra ngược bằng gì**. Luật gốc nằm ở:
- [ADR-0002](adr/ADR-0002-ba-lop-danh-muc.md): ba lớp danh mục, chủ dữ liệu;
- [ADR-0008](adr/ADR-0008-dinh-danh-on-dinh.md): định danh ổn định;
- [PHASE-005 · 36](phases/PHASE-005-KHUNG-UNG-DUNG-KHAI-BAO/36-DINH-DANH-ON-DINH.md): khuôn spine từng trục.

Ở đây không đặt luật mới. Phần chạy được là **vector chung** (§3): mọi hiện thực (TS, PHP, SQL) chạy cùng một tệp và phải ra cùng kết quả.

## 1. Ma trận

| Trục | ID trong một bản cài | Đi trên dây (spine 1.2) | Chủ khi app đứng riêng | Chủ khi nối kế toán | Bản chiếu muốn sửa thì | Tra ngược |
|---|---|---|---|---|---|---|
| **Mặt hàng** | `item_id` ULID | `{id}` · `{code, as_of}` · `{local, code}` | app bật `@bizcity/catalog` (`local`) | open-ketoan | gửi `catalog.proposal` | `catalog.item.resolve({code, as_of})` |
| **ĐVT** | tên | chuỗi tên (`^[^\s]{1,20}$`) | app bật module `uom` | open-ketoan | đề xuất | — |
| **Đối tác** | `uid` (catalog) · `partner_id` bigint (kế toán) | `{code, as_of}` — **cấm `id`** | app bật module `partner` | open-ketoan | đề xuất | `catalog.partner.resolve` |
| **Chi nhánh / đơn vị** | `uid` · bigint (kế toán) | `{code, as_of}` — mã chi nhánh hoa, ≤ 20 | app bật module `organization` | open-ketoan | đề xuất | `catalog.org-unit.resolve` |
| **Kho** | `uid` · bigint (kế toán) | `{code, as_of}` | app bật module `warehouse` | open-ketoan | đề xuất | `catalog.warehouse.resolve` |
| **Khách** | `contact_id` ULID | `{id}` · `{identity}` có bằng chứng — **không gọi bằng mã** | app CRM sinh `contact_id` | chưa chốt — xem §4 | — | — |
| **Chứng từ** | `doc_ref` | `<module>.<loại>:<id>` | app lập chứng từ | app lập giữ; kế toán **phản chiếu** | không sửa — lập chứng từ điều chỉnh | `document_links` hai chiều |
| **Sự kiện** | UUID v7 | `event_id` | bên phát | bên phát | — | bên nhận khử lặp theo `(consumer, event_id)` |

**Đọc bảng:**
- **Chủ** là bản cài ghi trong `data_authority` của trục (`ownerInstance`, `epoch`, `state`). Ghi qua service của module; không có CRUD tự sinh.
- **`uid` và bigint không bao giờ ra khỏi bản cài** (ADR-0008 D3). Trục khoá bằng mã chỉ đi bằng `{code, as_of}`.
- **Đổi chủ** (đứng riêng ⇒ nối kế toán) giữ nguyên ID và mã của app. Chỉ `state` và `epoch` đổi (ADR-0002 §5, ADR-0008 D5.5).

## 2. Ba luật quyết định, mỗi luật một hàm thuần

Ba hàm ở `@bizcity/contracts` (`identity-authority.ts`), không chạm CSDL:

| Hàm | Câu hỏi | Kết quả |
|---|---|---|
| `resolveCodeAt(ranges, day)` | mã này, vào ngày này, là bản ghi nào? | `current` · `superseded` (khoảng **đã qua** gần nhất) · `not_yet` · `not_found` · `conflict` (hai bản ghi cùng ngày — mã bị cấp lại, trái D4) |
| `decideLocalWrite(authority, instance)` | bản cài này có được ghi trục không? | được · `AXIS_TRANSFERRING` (đang chuyển, tạm dừng) · `AXIS_READ_ONLY` (bản chiếu ⇒ gửi đề xuất) |
| `decideIncomingChange(authority, {fromInstance, epoch})` | bản chiếu có nhận thay đổi này không? | nhận · `NOT_REPLICA` (mình là chủ ⇒ đó là đề xuất) · `NOT_OWNER` (đẩy trái phép) · `STALE_EPOCH` (chủ cũ sau khi chuyển ⇒ bỏ) · `EPOCH_AHEAD` (chưa biết lần chuyển ⇒ cách ly, **không tự nâng epoch**) |

Đang dùng ở:
- `dataAuthority.assertWritable` của lõi dùng `decideLocalWrite`.
- `resolve` của Common Catalog (mặt hàng, đơn vị, kho, đối tác) dùng `resolveCodeAt`.
- `decideIncomingChange` là hợp đồng cho sổ nhận (S007-T-10) và chuyển chủ (S007-T-11). Hai việc đó dùng hàm này, không viết luật thứ hai.

## 2b. Chuyển chủ (S004-DB-4) <!-- [2026-11-30 09:34 PM Johnny Chu - Chu Hoàng Anh] S007-T-11 — chuyển chủ dữ liệu (S004-DB-4) -->

| Bước | Ở đâu | Luật |
|---|---|---|
| ① Đóng băng | `dataAuthority.freeze(tx, tenant, axis, { instance, to, actor, reason? })` | chỉ chủ hiện tại, `local ⇒ transferring`; ghi trục bị chặn (`AXIS_TRANSFERRING`) |
| ② Đề xuất ánh xạ | `proposeMapping(local, remote)` (thuần) | chỉ `(kind, code)` khớp chính xác; trùng ⇒ mơ hồ, người duyệt chọn; **không** ghép theo tên / mã số thuế / barcode |
| ②b Chủ mới nhận chủ <!-- [2026-11-30 11:25 PM Johnny Chu - Chu Hoàng Anh] R-PLAT-6 — mô hình trạng thái + L-96 (epoch chuyển chủ) --> | ở **bản cài chủ mới**: `dataAuthority.acceptOwnership(tx, …, { from, fromEpoch })` / action `core.authority.accept` | chủ mới còn `local`; `epoch = max(epoch mình, fromEpoch) + 1` — công bố epoch này (feed `meta.owner.epoch`) |
| ③ Kích hoạt | `dataAuthority.activate(tx, …, { to, ownerEpoch, eventPrefix, mapping })` | outbox của trục phải giao hết (`OUTBOX_NOT_DRAINED`); ghi `entity_links` canonical; `transferring ⇒ replica`, chủ = `to` (phải đúng chủ đã ghi lúc đóng băng), **epoch = `ownerEpoch` chủ mới công bố**, phải lớn hơn epoch mình (`EPOCH_NOT_AHEAD`) — một giao dịch. Không tự cộng epoch (L-96) |
| ✕ Huỷ | `dataAuthority.cancel` | `transferring ⇒ local`, epoch giữ |
| Sau đó | `decideLocalWrite` / `decideIncomingChange` | chủ cũ ghi ⇒ `AXIS_READ_ONLY`; thay đổi mang epoch cũ ⇒ `STALE_EPOCH`; `replica` không quay lại (`REPLICA_FINAL`) |

**Action** <!-- [2026-11-30 10:59 PM Johnny Chu - Chu Hoàng Anh] S007-T-11 — action chuyển chủ + chốt trợ lý ở runAction -->: `core.authority.get` (đọc, `documents:read`, `GET /api/v1/authority/:axis` — chủ, epoch, trạng thái, mã bản cài của mình, 20 mục lịch sử gần nhất) · `core.authority.freeze` / `cancel` / `activate` (ghi, `settings:write`, bắt buộc `Idempotency-Key`, `POST /api/v1/authority/:axis/<bước>`). Chủ hiện tại = mã bản cài (`selfInstance`). Ba action ghi **không** mở cho trợ lý AI (`mcp: false`, `ai: 'deny'`) — chặn ngay ở `runAction`. Màn duyệt ánh xạ: lane I.

**Mô hình** <!-- [2026-11-30 11:25 PM Johnny Chu - Chu Hoàng Anh] R-PLAT-6 — mô hình trạng thái + L-96 (epoch chuyển chủ) -->: `docs/models/chu-du-lieu.model.mjs` + `ChuDuLieu.tla` — duyệt mọi trạng thái tới được của hai bản cài (đóng băng / huỷ / nhận chủ / kích hoạt / phát / nhận lặp, sai thứ tự); chạy trong `pnpm test` (`tools/kiem-mo-hinh.mjs`).

Mỗi bước thêm một mục vào `data_authority.history` (ai, lúc nào, từ chủ / trạng thái / epoch nào, tới đâu). Luật bước đi là `decideTransition` (vector `transition`); trigger 0007 là lưới cuối.

## 3. Vector chung

- **Tệp:** [`packages/contracts/vectors/identity-authority.vectors.json`](../packages/contracts/vectors/identity-authority.vectors.json) (`bizcity_identity_vectors@1`), đặt cạnh `ulid.vectors.json`.
- **Sáu phần:**
  - `wireRef`: tham chiếu nào hợp lệ trên dây, trường nào bị báo;
  - `codeAt`;
  - `localWrite`;
  - `incoming`;
  - `transition`: chuyển chủ đi một chiều;
  - `mapping`: đề xuất ánh xạ theo `(kind, code)`.
- **Chạy ở lõi:** `packages/platform/test/identity-vectors.test.mjs`.
- **App PHP / SQL:** đọc cùng tệp, chạy cùng các ca. Thêm ca mới thì sửa tệp này, **không** viết vector riêng ở app.

## 4. Chỗ còn trống (đã biết, chưa làm)

| # | Chỗ | Việc |
|---|---|---|
| 1 | Kho và nút tổ chức không phải chi nhánh chưa có khuôn spine riêng (đang dùng khuôn mã của catalog) | thêm `WarehouseRef` / `OrgUnitRef` vào spine khi có app đầu tiên gửi kho qua dây |
| 2 | Khách: chủ khi nối nhiều app (CRM ↔ kế toán) chưa có ADR | ADR mới trước khi đồng bộ khách |
| 3 | `decideIncomingChange` chưa có nơi gọi ở sổ nhận — luật phía nhận đã có (`decideApply` gọi nó, [DONG-BO-PHIA-NHAN.md](DONG-BO-PHIA-NHAN.md)) <!-- [2026-11-30 07:18 PM Johnny Chu - Chu Hoàng Anh] S007-T-10 phần 1 — hợp đồng phía nhận bizcity_sync@1 + vector --> | S007-T-10 phần 2 (sổ nhận) |
| 4 | ~~Chưa có hàm chuyển chủ~~ — **có** <!-- [2026-11-30 09:34 PM Johnny Chu - Chu Hoàng Anh] S007-T-11 — chuyển chủ dữ liệu (S004-DB-4) -->: `decideTransition` + `proposeMapping` (hàm thuần, vector), `dataAuthority.freeze / cancel / activate` (lõi) và action `core.authority.*` <!-- [2026-11-30 10:59 PM Johnny Chu - Chu Hoàng Anh] S007-T-11 — action chuyển chủ + chốt trợ lý ở runAction -->. Còn: màn duyệt ánh xạ (lane I) | S007-T-11 xong phần lõi |
| 5 | Bộ sinh ULID của app chưa chạy vector chung (PHASE-005 · 36 §1) | bàn giao cho repo app |
