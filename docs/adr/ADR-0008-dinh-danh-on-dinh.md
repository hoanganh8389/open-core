# ADR-0008 — Định danh ổn định qua nhiều nền tảng

<!-- [2026-11-29 04:08 PM Johnny Chu - Chu Hoàng Anh] ADR-0008 — chủ chốt 2026-11-29: "Mặt hàng, khách, chứng từ: dùng ULID. Một thuật toán và chốt vào open-core. Đối tác, chi nhánh, kho, đơn vị: gửi qua lại giữa các nền tảng bằng mã + ngày hiệu lực, không bằng ID. Đảm bảo truy xuất được nguồn gốc ổn định. Mã định danh ổn định (uid) chỉ dùng nội bộ trong một bản cài. Đồng ý theo phương án." Lane T. -->

**Trạng thái:** Chấp nhận — chủ chốt 2026-11-29 (Q-ID-1…6 theo đề xuất của lane T).
**Phân tích:** [PHASE-005 · 36](../phases/PHASE-005-KHUNG-UNG-DUNG-KHAI-BAO/36-DINH-DANH-ON-DINH.md).
**Liên quan:** ADR-0001 (MD-1…MD-5) · ADR-0002 · NC-008 ADR-P2 §1, §2, §8, §9, §10 · ADR-P3 · spine 1.2 (`refs.schema.json`).

## 1. Bối cảnh

Đo ngày 2026-11-29:
- **Năm bộ sinh ULID** (open-core ×2, open-cake, open-kiot PHP, open-ketoan SQL), dùng ba cách lấy bit ngẫu nhiên. Kế toán dùng `random()` của Postgres. Chỉ bản TS có vector.
- **Khuôn kiểm ULID** ở mọi nơi nhận cả ký tự đầu `8`–`Z`, tức tràn 48 bit thời gian.
- **Khuôn mã (code)** lệch giữa spine, kế toán và Common Catalog.
- **MD-2** ("mã không cấp lại") chặt hơn bất biến ở CSDL kế toán ("không chồng khoảng hiệu lực").

## 2. Quyết định

### D1 — Trục khoá bằng ID: ULID, một thuật toán ở open-core

- **Áp cho:** mặt hàng (`item_id`), khách (`contact_id`), chứng từ, sự kiện nghiệp vụ cần ID (`ID_KINDS`).
- **Thuật toán chuẩn** là `ulidFrom(ms, random)` của `@bizcity/contracts`:
  - 10 ký tự thời gian (48 bit ms);
  - 16 ký tự từ **80 bit đầu** của 10 byte ngẫu nhiên, đọc theo nhóm 5 bit từ bit cao;
  - bảng chữ Crockford base32, viết hoa.
- **Ngẫu nhiên** lấy từ nguồn mật mã: `crypto.getRandomValues` (TS), `random_bytes` (PHP), `gen_random_bytes` (SQL).
- **Khuôn chung duy nhất:** `ULID_RE = /^[0-7][0-9A-HJKMNP-TV-Z]{25}$/` (`@bizcity/contracts`). Chuỗi viết thường, có `I L O U`, hoặc ký tự đầu > `7` đều **sai** trên dây.
- **Vector chung:** `packages/contracts/vectors/ulid.vectors.json` (`bizcity_ulid_vectors@1`). Mọi hiện thực — TS, PHP (open-kiot, WordPress), SQL (open-ketoan) — chạy tệp này và phải ra đúng chuỗi. Bản riêng (`newSiteId`, `newUlid` của Cake, `BizCity_Kiot_Ulid`, `bizcity_ulid()`) đổi sang thuật toán chuẩn.
- **ID đã cấp giữ nguyên.** Chúng đều qua khuôn chung, vì các bộ sinh cũ không tạo ký tự đầu > `7`.
- **UUID v7 của sự kiện** (`bizcity_event@1`) giữ nguyên (Q-ID-6). Không có yêu cầu đơn điệu trong một mili-giây (Q-ID-5); con trỏ dùng `(updated_at, id)`.

### D2 — Trục khoá bằng mã: lên dây bằng mã + ngày hiệu lực

- **Áp cho:** đối tác, chi nhánh, kho, nút tổ chức (`CODE_KEYED_AXES`).
- **Trên dây:** `{ code, as_of }` (spine 1.2 `PartnerRef`, `BranchRef`). **Không bao giờ gửi ID** — cả `bigint` lẫn `uid`.
- **Hiệu lực mã tính theo ngày** (`date`), như kế toán và `as_of` của spine (Q-ID-4). Thời điểm ghi giữ riêng (`created_at`).
- **Mã giữ nguyên chữ người dùng nhập, khớp chính xác** (Q-ID-1). Khuôn theo spine:
  - `partner_code`: `^[A-Za-z0-9_.-]{1,40}$`;
  - `branch_code`: `^[A-Z0-9_.-]{1,20}$`;
  - mã mặt hàng: `^[A-Za-z0-9_.\-/]{1,64}$`;
  - ĐVT: `^[^\s]{1,20}$`.

  Hai mã chỉ khác chữ hoa / thường thì báo khi tạo, không chặn.

### D3 — `uid`: khoá nội bộ của một bản cài

- Bảng của trục khoá bằng mã có `uid` (định dạng ULID, sinh bằng thuật toán D1) để bảng con nối vào, không vỡ khi đổi mã.
- `uid` **chỉ dùng trong một bản cài** (Q-ID-2). Trong bản cài thì được: API, màn, tệp xuất cho người dùng của chính bản cài đó. **Ra khỏi bản cài** (feed, đồng bộ, sự kiện gửi app khác, tham chiếu trong chứng từ của app khác) thì không bao giờ mang — chỉ `{code, as_of}`.
- Kế toán giữ `bigint` cho vai trò này. Hai bên không cần cùng định dạng.

### D4 — Mã không cấp lại (giữ MD-2)

- Trong một đơn vị, **một mã của một loại** (`kind`: `sku` · `barcode` · `alias` · `external:*` cho mặt hàng; mã chính cho trục khoá bằng mã) **chỉ từng thuộc một bản ghi** (Q-ID-3).
- Bản ghi đó lấy lại mã cũ của chính nó thì được.
- Kế toán siết bất biến `item_codes` (0065) từ "không chồng khoảng" lên luật này, theo R-FLOW (lane R).

### D5 — Truy xuất nguồn gốc ổn định

Mọi tham chiếu giữa các nền tảng phải **tra ngược được về đúng một bản ghi, tại đúng một ngày, ở đúng một chủ**:
1. **Lịch sử mã chỉ thêm.** `(đơn vị, trục / loại, mã, valid_from, valid_to) → bản ghi`. Đổi mã chỉ đóng khoảng cũ, mở khoảng mới; không xoá, không sửa lùi. Nhờ D4, một `(mã, ngày)` tra ra **đúng một** bản ghi, kể cả mã đã thôi dùng.
2. **Tra theo mã + ngày** là một action của chủ dữ liệu: `{code, as_of}` ⇒ bản ghi, mã đang dùng hôm nay, khoảng hiệu lực của mã được hỏi, chủ (`data_authority`: instance, epoch).
3. **Ánh xạ giữa bản cài** ghi vào `entity_links` (chỉ thêm, ADR-P6):
   - `canonical` = ID / mã của chủ;
   - `alias` = mã cũ;
   - `merged_from` = bản ghi đã gộp.

   Gộp là thao tác có duyệt, **không tự gộp** theo tên / mã số thuế / barcode (ADR-P2 §8).
4. **Chứng từ chụp lại** `{id hoặc code, code_at, name_at, uom, ratio, version}` lúc lập (ADR-P2 §10). Danh mục đổi sau không làm sai chứng từ cũ.
5. **Chuyển chủ** (A → B, ADR-P3) giữ `epoch`. Mỗi thay đổi danh mục mang `version` + `epoch`, nên bên nhận biết bản nào mới, từ chủ nào.

## 3. Hệ quả

- **Được:**
  - một thuật toán, kiểm chéo được ở mọi ngôn ngữ;
  - tham chiếu không lộ ID vật lý;
  - đổi mã không làm mất dấu;
  - nối A → B không viết lại ID.
- **Phải trả:**
  - Common Catalog sửa khuôn mã trước khi merge (#58 / #60 / #63, việc S005-ID-2);
  - bốn bộ sinh riêng đổi sang thuật toán chuẩn (S005-ID-3, lane R và bàn giao);
  - open-platform siết `item_id` của `refs.schema.json` theo `ULID_RE` mới;
  - kế toán siết bất biến 0065 (D4).
- **Không làm:**
  - không đổi `bigint` của kế toán sang ULID;
  - không đổi UUID v7 của sự kiện;
  - không viết lại ID đã cấp.

## 4. Phương án đã loại

| Phương án | Lý do loại |
|---|---|
| Gửi `uid` của đối tác / kho lên dây | Spine 1.2 cấm `id` cho các trục này; mỗi bản cài một `uid` nên vô nghĩa ở bên kia |
| Đổi mọi khoá `bigint` của kế toán sang ULID | Viết lại lịch sử sổ; không cần vì trục khoá bằng mã đi trên dây bằng mã |
| ULID đơn điệu trong cùng mili-giây | Không có ca cần; con trỏ `(updated_at, id)` đã đủ |
| Ép mã viết hoa | Kế toán và spine giữ nguyên chữ; ép hoa làm lệch khi nhận feed |
| Cho cấp lại mã sau khi hết hiệu lực | Mã cũ còn trên chứng từ, tem in, báo cáo — tra ngược ra hai bản ghi (trái D5) |
