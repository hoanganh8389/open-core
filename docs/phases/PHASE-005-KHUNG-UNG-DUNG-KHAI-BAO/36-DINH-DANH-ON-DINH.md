# PHASE-005 · 36 — Định danh ổn định qua nhiều nền tảng: hiện trạng, chỗ lệch, phương án

<!-- [2026-11-29 04:03 PM Johnny Chu - Chu Hoàng Anh] PHASE-005 · 36 — chủ yêu cầu: "phân tích kỹ định dạng mã định danh hiện tại và định dạng mã ổn định trợ giúp bất biến nhiều nền tảng, gợi ý phương án migration nếu có". Lane T. -->

> **Đọc kèm:** ADR-0001 (MD-1…MD-5) · NC-008 ADR-P2 §1, §8, §9 · spine 1.2 (`bizcity-platform/schema/spine/refs.schema.json` + `vectors/refs.vectors.json`) · [35](35-BA-LOP-DANH-MUC.md).
> **Trạng thái:** **đã chốt** 2026-11-29 <!-- [2026-11-29 04:08 PM Johnny Chu - Chu Hoàng Anh] ADR-0008 — chủ chốt định danh ổn định --> — chủ đồng ý Q-ID-1…6 theo đề xuất; quyết định ghi ở [ADR-0008](../../adr/ADR-0008-dinh-danh-on-dinh.md) (thêm D5 truy xuất nguồn gốc). Phân tích dưới đây Đo trên mã thật ngày 2026-11-29 (open-core `main` 0.7.0, open-ketoan `origin/main`, open-cake, open-kiot, open-platform).

## 1. Kết luận ngắn

1. **ULID là định dạng đúng** cho mọi trục khoá bằng ID (`item_id`, `contact_id`, chứng từ). Năm nền tảng đều đã sinh ra chuỗi ULID hợp lệ, nên **không cần đổi dữ liệu đã có**.
2. **Bộ sinh thì chưa thống nhất:** bốn hiện thực, ba cách lấy bit ngẫu nhiên, một chỗ dùng nguồn ngẫu nhiên không an toàn (`random()` của Postgres ở kế toán). Mới chỉ TS có vector kiểm. Cần **một thuật toán, ba hiện thực (TS · PHP · SQL), một bộ vector**.
3. **Trục khoá bằng mã** (đối tác, chi nhánh, kho, nút tổ chức) **lên dây bằng `code` + `as_of`, không bằng ID**. Spine 1.2 coi `{ "id": … }` của `PartnerRef` / `BranchRef` là **sai**. `uid` chỉ là khoá nội bộ ổn định, không bao giờ lên dây.
4. **Khuôn mã (code) đang lệch** giữa spine, kế toán và các PR Common Catalog chưa merge (#58 / #60 / #63): chữ hoa / thường, độ dài, ký tự `/`, ĐVT có khoảng trắng, mã mặt hàng thiếu `kind`, hiệu lực theo giờ thay vì theo ngày. **Sửa ở các PR đó trước khi merge**; chưa có dữ liệu thật nên không cần migration.
5. **MD-2 mâu thuẫn với kế toán:** ADR-0001 MD-2 cấm cấp lại mã cho mặt hàng khác. CSDL kế toán (0065) chỉ cấm chồng khoảng hiệu lực, nên cho cấp lại sau khi khoảng cũ đóng. Cần chủ chốt một luật (Q-ID-3).

## 2. Hiện trạng: các bộ sinh định danh

| Nơi | Hàm | Định dạng | Ngẫu nhiên | Đơn điệu trong 1 ms | Vector kiểm |
|---|---|---|---|---|---|
| open-core `@bizcity/contracts` | `newId(kind)` / `ulidFrom(ms, bytes)` | ULID 26 ký tự Crockford, viết hoa | 80 bit **ghép bit** đúng đặc tả từ `crypto.getRandomValues` | không | **có** (`01ARYZ6S41000G40R40M30E209`, biên 0 và 2⁴⁸−1) |
| open-core `db/site-provisioner` | `newSiteId()` | ULID | 16 byte, mỗi byte `% 32` (bỏ 3 bit / byte, vẫn đều vì 256 / 32 = 8) | không | không |
| open-cake `apps/api/src/runtime.ts` | `newUlid()` | ULID | như `newSiteId` (`randomBytes` + `% 32`) | không | không |
| open-kiot `class-bizcity-kiot-ulid.php` | `BizCity_Kiot_Ulid::generate()` | ULID | `random_bytes(16)` + `% 32` | không | không |
| open-ketoan `bizcity_ulid()` (SQL, 0065) | `DEFAULT bizcity_ulid()` | ULID | **`random()` của Postgres** — không phải nguồn mật mã | không | không |
| open-core `core/events.ts` | `uuidv7()` | UUID v7 (RFC 9562), có gạch | `randomBytes` | không | không |
| open-core `core/authz/engine.ts` | `dz_` + `randomUUID()` | UUID v4 có tiền tố | CSPRNG | — | — |
| kế toán (đa số bảng), Kiot, WordPress | `bigint` tự tăng | số | — | — | — |

**Nhận xét:**
- Chuỗi đầu ra của cả năm bộ sinh ULID đều qua regex chung `^[0-9A-HJKMNP-TV-Z]{26}$`. **Dữ liệu đã cấp hợp lệ, giữ nguyên.**
- **Khuôn kiểm ULID nhận cả ký tự đầu `8`–`Z`** (tràn 48 bit thời gian) ở mọi nơi: `ULID_RE`, `ulidSchema`, CHECK của CSDL, `refs.schema.json`. Bộ sinh không tạo ra chuỗi như vậy, nên chỉ là lỗ ở khâu kiểm. ADR-0008 siết khuôn chung thành `^[0-7][0-9A-HJKMNP-TV-Z]{25}# PHASE-005 · 36 — Định danh ổn định qua nhiều nền tảng: hiện trạng, chỗ lệch, phương án

<!-- [2026-11-29 04:03 PM Johnny Chu - Chu Hoàng Anh] PHASE-005 · 36 — chủ yêu cầu: "phân tích kỹ định dạng mã định danh hiện tại và định dạng mã ổn định trợ giúp bất biến nhiều nền tảng, gợi ý phương án migration nếu có". Lane T. -->

> **Đọc kèm:** ADR-0001 (MD-1…MD-5) · NC-008 ADR-P2 §1, §8, §9 · spine 1.2 (`bizcity-platform/schema/spine/refs.schema.json` + `vectors/refs.vectors.json`) · [35](35-BA-LOP-DANH-MUC.md).
> **Trạng thái:** **đã chốt** 2026-11-29 <!-- [2026-11-29 04:08 PM Johnny Chu - Chu Hoàng Anh] ADR-0008 — chủ chốt định danh ổn định --> — chủ đồng ý Q-ID-1…6 theo đề xuất; quyết định ghi ở [ADR-0008](../../adr/ADR-0008-dinh-danh-on-dinh.md) (thêm D5 truy xuất nguồn gốc). Phân tích dưới đây Đo trên mã thật ngày 2026-11-29 (open-core `main` 0.7.0, open-ketoan `origin/main`, open-cake, open-kiot, open-platform).

## 1. Kết luận ngắn

1. **ULID là định dạng đúng** cho mọi trục khoá bằng ID (`item_id`, `contact_id`, chứng từ). Năm nền tảng đều đã sinh ra chuỗi ULID hợp lệ, nên **không cần đổi dữ liệu đã có**.
2. **Bộ sinh thì chưa thống nhất:** bốn hiện thực, ba cách lấy bit ngẫu nhiên, một chỗ dùng nguồn ngẫu nhiên không an toàn (`random()` của Postgres ở kế toán). Mới chỉ TS có vector kiểm. Cần **một thuật toán, ba hiện thực (TS · PHP · SQL), một bộ vector**.
3. **Trục khoá bằng mã** (đối tác, chi nhánh, kho, nút tổ chức) **lên dây bằng `code` + `as_of`, không bằng ID**. Spine 1.2 coi `{ "id": … }` của `PartnerRef` / `BranchRef` là **sai**. `uid` chỉ là khoá nội bộ ổn định, không bao giờ lên dây.
4. **Khuôn mã (code) đang lệch** giữa spine, kế toán và các PR Common Catalog chưa merge (#58 / #60 / #63): chữ hoa / thường, độ dài, ký tự `/`, ĐVT có khoảng trắng, mã mặt hàng thiếu `kind`, hiệu lực theo giờ thay vì theo ngày. **Sửa ở các PR đó trước khi merge**; chưa có dữ liệu thật nên không cần migration.
5. **MD-2 mâu thuẫn với kế toán:** ADR-0001 MD-2 cấm cấp lại mã cho mặt hàng khác. CSDL kế toán (0065) chỉ cấm chồng khoảng hiệu lực, nên cho cấp lại sau khi khoảng cũ đóng. Cần chủ chốt một luật (Q-ID-3).

## 2. Hiện trạng: các bộ sinh định danh

| Nơi | Hàm | Định dạng | Ngẫu nhiên | Đơn điệu trong 1 ms | Vector kiểm |
|---|---|---|---|---|---|
| open-core `@bizcity/contracts` | `newId(kind)` / `ulidFrom(ms, bytes)` | ULID 26 ký tự Crockford, viết hoa | 80 bit **ghép bit** đúng đặc tả từ `crypto.getRandomValues` | không | **có** (`01ARYZ6S41000G40R40M30E209`, biên 0 và 2⁴⁸−1) |
| open-core `db/site-provisioner` | `newSiteId()` | ULID | 16 byte, mỗi byte `% 32` (bỏ 3 bit / byte, vẫn đều vì 256 / 32 = 8) | không | không |
| open-cake `apps/api/src/runtime.ts` | `newUlid()` | ULID | như `newSiteId` (`randomBytes` + `% 32`) | không | không |
| open-kiot `class-bizcity-kiot-ulid.php` | `BizCity_Kiot_Ulid::generate()` | ULID | `random_bytes(16)` + `% 32` | không | không |
| open-ketoan `bizcity_ulid()` (SQL, 0065) | `DEFAULT bizcity_ulid()` | ULID | **`random()` của Postgres** — không phải nguồn mật mã | không | không |
| open-core `core/events.ts` | `uuidv7()` | UUID v7 (RFC 9562), có gạch | `randomBytes` | không | không |
| open-core `core/authz/engine.ts` | `dz_` + `randomUUID()` | UUID v4 có tiền tố | CSPRNG | — | — |
| kế toán (đa số bảng), Kiot, WordPress | `bigint` tự tăng | số | — | — | — |

**Nhận xét:**
- Chuỗi đầu ra của cả năm bộ sinh ULID đều qua regex chung `^[0-9A-HJKMNP-TV-Z]{26}$`. **Dữ liệu đã cấp hợp lệ, giữ nguyên.**
 <!-- [2026-11-29 04:08 PM Johnny Chu - Chu Hoàng Anh] ADR-0008 — chủ chốt định danh ổn định -->.
- Khác nhau ở cách lấy 80 bit ngẫu nhiên. Cách `% 32` vẫn đều (mỗi giá trị 0…31 đúng 8 lần trên 256 byte — đã chạy kiểm), nhưng **không làm vector được**. Đo ngày 2026-11-29 với `ms = 1469918176385`, byte `00 01 … 0F`: `ulidFrom` ra `01ARYZ6S41000G40R40M30E209`, cách `% 32` ra `01ARYZ6S410123456789ABCDEF`. Không chứng minh được TS, PHP, SQL "cùng một thuật toán".
- `random()` của Postgres là bộ sinh giả ngẫu nhiên theo phiên. Rủi ro trùng thấp, nhưng có thể đoán được. Nên đổi sang `gen_random_bytes` (pgcrypto) hoặc `gen_random_uuid()` lấy byte.
- Không bộ nào **đơn điệu trong cùng mili-giây**. Hai ID cấp cùng 1 ms sắp ngẫu nhiên. Dùng làm khoá thì không sao; **con trỏ phân trang phải là `(updated_at, id)`**, như `sync ChangePage` của spine đã làm.
- **UUID v7 cho sự kiện** (`bizcity_event@1 §3`) và ULID cho thực thể là hai khuôn khác nhau, nhưng cùng ý tưởng (48 bit ms + ngẫu nhiên). Đề xuất **giữ cả hai**, không đổi chéo: sự kiện là hợp đồng riêng, đã phát hành.

## 3. Hiện trạng: tham chiếu trên dây (spine 1.2)

| Trục | Lên dây bằng | Khuôn spine | Ghi chú |
|---|---|---|---|
| hàng | `ItemRef`: `{id}` · `{code, as_of}` · `{local, code}` · `{id, code}` | `item_id` ULID viết hoa; `code` `^[A-Za-z0-9_.\-/]{1,64}$` | `local` (`pos:item:8812`) cho nền tảng số tự tăng (Kiot) |
| đối tác | `PartnerRef` `{code, as_of?}` — **cấm `id`** | `^[A-Za-z0-9_.-]{1,40}$` (**có chữ thường**) | ví dụ mã do app sinh: `CAKE-01JD8K…` |
| chi nhánh | `BranchRef` `{code, as_of?}` — **cấm `id`** | `^[A-Z0-9_.-]{1,20}$` (**chỉ hoa, ≤ 20**) | |
| ĐVT | chuỗi tên | `^[^\s]{1,20}$` — Unicode có dấu, **không khoảng trắng** | `Thùng`, `Lốc_6` |
| khách | `ContactRef` `{id}` ULID hoặc `{identity}` có bằng chứng | | |
| chứng từ | `doc_ref` `<module>.<loại>:<id>` | | |

**Hệ quả cho `uid` của trục khoá bằng mã** (câu hỏi đã gửi lane R ở LANES §6):
- `uid` **không** phải định danh liên nền tảng. Liên nền tảng dùng `code` + `as_of` + lịch sử mã. Bên nhận nối mã cũ → mã mới bằng `entity_links` (vai `alias`).
- `uid` là **khoá nội bộ ổn định** trong một instance, để bảng con nối vào mà không vỡ khi đổi mã. Kế toán dùng `bigint` cho việc này; Common Catalog dùng ULID. Cả hai đều đúng, miễn **không lộ ra feed**.
- Mã do app tự sinh nên mang ULID trong thân, như spine đã làm ví dụ (`CAKE-01JD…`), để không trùng giữa các nền tảng.

## 4. Chỗ lệch cần sửa

### 4.1 Common Catalog (PR #58 / #60 / #63 — chưa merge, chưa có dữ liệu ⇒ sửa thẳng migration, không cần migration mới)

| # | Chỗ | Hiện tại | Spine / kế toán | Sửa |
|---|---|---|---|---|
| C1 | mã mặt hàng | `^[A-Z0-9][A-Z0-9_.-]{0,63}$`, ép viết hoa | spine `^[A-Za-z0-9_.\-/]{1,64}$`; kế toán `length 1…160`, giữ nguyên chữ | giữ chữ như người dùng nhập; nhận `/`; khớp chính xác (phân biệt hoa thường, như kế toán) |
| C2 | lịch sử mã mặt hàng `cc_item_codes` | không có `kind`; hiệu lực `timestamptz` | kế toán `item_codes(kind ∈ sku · barcode · alias · external:*, valid_from date, valid_to date)` | thêm `kind` (mặc định `sku`); hiệu lực theo `date`; mã đang dùng duy nhất theo `(đơn vị, kind, code)` |
| C3 | bảng `cc_items` có cột `code` | có | kế toán **không** có cột mã ở `items` | giữ cột `code` = mã `sku` đang hiệu lực (để danh sách / tìm), ghi rõ là bản sao của `cc_item_codes` |
| C4 | mã đối tác | ép viết hoa, `^[A-Z0-9]…{0,39}$` | spine có chữ thường | giữ chữ; theo đúng `partner_code` |
| C5 | mã chi nhánh / kho | ≤ 40 ký tự | spine `branch_code` ≤ 20, chỉ hoa | đơn vị loại `branch` và kho: `^[A-Z0-9_.-]{1,20}$`; pháp nhân / phòng ban giữ ≤ 40 |
| C6 | ĐVT | 1…40 ký tự, cho khoảng trắng | spine `^[^\s]{1,20}$` | theo spine |
| C7 | khoá REST của đơn vị / kho / đối tác | `uid` ở `id` | spine cấm `id` cho trục khoá bằng mã | giữ `uid` cho API **trong app**; feed / xuất / `catalog.*.ref` trả `{code, as_of}`; ghi luật này vào README gói |
| C8 | mã cấp lại | cấm vĩnh viễn (MD-2 bản ADR-0001) | kế toán: chỉ cấm chồng khoảng | theo kết quả Q-ID-3 |

### 4.2 Bộ sinh (không đổi dữ liệu)

| # | Chỗ | Sửa |
|---|---|---|
| G1 | `newSiteId` (open-core) | gọi `ulidFrom` của `@bizcity/contracts` (xoá bản riêng) |
| G2 | `newUlid` (open-cake) | gọi `newId('item' / 'contact' / 'document')` của `@bizcity/contracts` (NC-008 ADR-P2 §2 đã ghi "Cake bỏ `newUlid()` riêng") |
| G3 | `BizCity_Kiot_Ulid` (PHP) | ghép bit đúng đặc tả; thêm hàm thuần `from(int $ms, string $bytes)` để chạy vector |
| G4 | `bizcity_ulid()` (SQL kế toán) | lấy 10 byte từ `gen_random_bytes` (hoặc byte của `gen_random_uuid()`), ghép bit đúng đặc tả; thêm `bizcity_ulid_from(ms, bytea)` để chạy vector |
| G5 | vector chung | **xong** <!-- [2026-11-29 04:08 PM Johnny Chu - Chu Hoàng Anh] ADR-0008 — chủ chốt định danh ổn định -->: `packages/contracts/vectors/ulid.vectors.json` ở open-core (chủ: "chốt vào open-core"), 6 ca + 8 chuỗi sai + 3 đầu vào lỗi; TS chạy ở `platform/test/ulid-vectors.test.mjs`. PHP / SQL chạy cùng tệp (S005-ID-3) |

## 5. Phương án migration

### 5.1 Dữ liệu đã có — không viết lại ID

- **ID ULID đã cấp** (kế toán `items`, Cake, Kiot `install_id`, site): hợp lệ, giữ nguyên. Đổi bộ sinh chỉ ảnh hưởng ID cấp **sau** ngày đổi.
- **Bảng `bigint`** (kế toán: đối tác, chi nhánh, kho, phòng ban…): **không đổi sang ULID**. Các trục này khoá bằng mã trên dây, `bigint` là khoá nội bộ. Việc cần làm là feed kế toán **ngừng gửi ID vật lý** (NC-008 Q-NC8-7, việc của lane R).
- **Kiot / nền tảng số tự tăng:** không viết lại. Lên dây bằng `ItemRef {local: "pos:item:8812", code}`, bên nhận tra ra `item_id` qua `entity_links`.

### 5.2 Nối hai nền tảng đã có ID riêng (chế độ A → B, ADR-P3)

1. **Đóng băng ghi** trục đó ở app (`data_authority.state = transferring`).
2. **Đề xuất ánh xạ** theo `code` (+ `kind` cho mặt hàng) và `as_of`. **Không ghép theo tên / mã số thuế / barcode** (ADR-P2 §8). Ca mơ hồ ra danh sách để người duyệt.
3. **Ghi `entity_links(local → canonical, vai canonical)`**. ID cũ của app vẫn tra được, chứng từ cũ giữ ID cũ (ADR-P2 §10: snapshot trên dòng chứng từ).
4. `epoch + 1`, `state = replica` (trigger 0007 đã bắt đúng thứ tự). Từ đây bảng Common Catalog nhận feed kế toán.

Khi hai bên đã dùng chung ULID cho cùng một mặt hàng (ví dụ app nhận `item_id` từ kế toán ngay lúc tạo), bước 2 thành khớp thẳng theo `id`.

### 5.3 Thứ tự làm (mỗi bước nhỏ, không chặn nhau)

| Bước | Việc | Lane | Phụ thuộc |
|---|---|---|---|
| ID-1 | `ulid.vectors.json` ở open-platform + TS chạy vector (đã có ca) | T (đề xuất) → chủ open-platform | — |
| ID-2 | sửa C1…C7 trong #58 / #60 / #63 **trước khi merge** | T | Q-ID-1, Q-ID-2, Q-ID-4 |
| ID-3 | G1 (`newSiteId` → `ulidFrom`) | R (tệp `db/*` của lane R) | ID-1 |
| ID-4 | G3 PHP Kiot + G4 SQL kế toán, chạy cùng vector | R (bàn giao open-kiot / open-ketoan theo R-FLOW) | ID-1 |
| ID-5 | G2 Cake dùng `newId` | handoff open-cake | ID-1 |
| ID-6 | feed kế toán ngừng gửi `bigint` cho trục khoá bằng mã | R | Q-NC8-7 |

## 6. Câu cần chủ chốt

| # | Câu | Đề xuất của lane T |
|---|---|---|
**Chủ chốt 2026-11-29: đồng ý cả sáu đề xuất** <!-- [2026-11-29 04:08 PM Johnny Chu - Chu Hoàng Anh] ADR-0008 — chủ chốt định danh ổn định -->.

| Q-ID-1 | Mã có phân biệt chữ hoa / thường không? | **Giữ nguyên chữ người dùng nhập, khớp chính xác** (như kế toán và spine). Báo trùng "khác hoa thường" khi tạo, không chặn. |
| Q-ID-2 | `uid` của trục khoá bằng mã có lên dây không? | **Không.** Dây dùng `{code, as_of}` như spine 1.2. `uid` (ULID) chỉ là khoá nội bộ. |
| Q-ID-3 | Mã đã cấp có được cấp lại cho mặt hàng / đối tác khác sau khi khoảng hiệu lực cũ đóng không? (ADR-0001 MD-2 nói không; CSDL kế toán cho phép) | **Không cấp lại trong cùng `kind`** — giữ MD-2, vì mã cũ còn nằm trên chứng từ, in tem, báo cáo. Kế toán siết bất biến 0065 theo (lane R, R-FLOW). Nếu chủ chọn cho phép thì Common Catalog đổi theo kế toán. |
| Q-ID-4 | Hiệu lực mã tính theo ngày hay theo thời điểm? | **Theo ngày** (`date`, như kế toán và `as_of` của spine). Thời điểm ghi giữ riêng ở `created_at` (ADR-P2 §9). |
| Q-ID-5 | Có cần ULID đơn điệu trong cùng mili-giây không? | **Không** ở đợt này. Con trỏ dùng `(updated_at, id)`. |
| Q-ID-6 | Sự kiện có đổi từ UUID v7 sang ULID cho đồng bộ không? | **Không.** `bizcity_event@1` đã phát hành; hai khuôn cùng sắp theo thời gian. |
