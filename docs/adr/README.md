# ADR

<!-- [2026-11-27 11:20 PM Johnny Chu - Chu Hoàng Anh] C1 -->
Quyết định kiến trúc của open-core: `ADR-NNNN-<mo-ta>.md`. Thêm phụ thuộc mới cần ADR (R-PLAT-5).

| ADR | Quyết định | Trạng thái |
|---|---|---|
| [ADR-0001](ADR-0001-ranh-gioi-master-data.md) <!-- [2026-11-29 12:26 AM Johnny Chu - Chu Hoàng Anh] ADR-0001 --> | Ranh giới Master Data Framework: lõi giữ hợp đồng + bất biến + cổng `masterdata`; open-ketoan là chủ dữ liệu (bảng, luật SKU, cây đơn vị, kho); app khác giữ bản chiếu | Chấp nhận 2026-11-29 |
| [ADR-0005](ADR-0005-web-shell-react.md) <!-- [2026-11-29 02:12 PM Johnny Chu - Chu Hoàng Anh] S005-F3-2 — @bizcity/web-shell --> | `@bizcity/web-shell`: React 18.3.1 là phụ thuộc ngang hàng (dev: react, react-dom, @types để test bằng react-dom/server); không bundler trong lõi; không bắt buộc thư viện lấy dữ liệu (props `call`); không import platform | Chấp nhận 2026-11-29 |
| [ADR-0002](ADR-0002-ba-lop-danh-muc.md) <!-- [2026-11-29 01:27 AM Johnny Chu - Chu Hoàng Anh] YC-P5-16 — ba lớp danh mục, ADR-0002 --> | Ba lớp danh mục: Master Data Engine (bắt buộc) · Common Catalog Modules (tuỳ chọn, gói `@bizcity/catalog`, migration riêng từng module) · Domain Extensions (app); Core giữ mã, instance giữ dữ liệu, `data_authority` quyết ai ghi; nối open-ketoan thì Kế toán là nguồn sự thật. Bổ sung ADR-0001 D2 | Chấp nhận 2026-11-29 |
| [ADR-0008](ADR-0008-dinh-danh-on-dinh.md) <!-- [2026-11-29 04:08 PM Johnny Chu - Chu Hoàng Anh] ADR-0008 — chủ chốt định danh ổn định --> | Định danh ổn định: mặt hàng / khách / chứng từ dùng ULID, một thuật toán + một vector ở `@bizcity/contracts`, khuôn `^[0-7]…{25}# ADR

<!-- [2026-11-27 11:20 PM Johnny Chu - Chu Hoàng Anh] C1 -->
Quyết định kiến trúc của open-core: `ADR-NNNN-<mo-ta>.md`. Thêm phụ thuộc mới cần ADR (R-PLAT-5).

| ADR | Quyết định | Trạng thái |
|---|---|---|
| [ADR-0001](ADR-0001-ranh-gioi-master-data.md) <!-- [2026-11-29 12:26 AM Johnny Chu - Chu Hoàng Anh] ADR-0001 --> | Ranh giới Master Data Framework: lõi giữ hợp đồng + bất biến + cổng `masterdata`; open-ketoan là chủ dữ liệu (bảng, luật SKU, cây đơn vị, kho); app khác giữ bản chiếu | Chấp nhận 2026-11-29 |
| [ADR-0005](ADR-0005-web-shell-react.md) <!-- [2026-11-29 02:12 PM Johnny Chu - Chu Hoàng Anh] S005-F3-2 — @bizcity/web-shell --> | `@bizcity/web-shell`: React 18.3.1 là phụ thuộc ngang hàng (dev: react, react-dom, @types để test bằng react-dom/server); không bundler trong lõi; không bắt buộc thư viện lấy dữ liệu (props `call`); không import platform | Chấp nhận 2026-11-29 |
| [ADR-0002](ADR-0002-ba-lop-danh-muc.md) <!-- [2026-11-29 01:27 AM Johnny Chu - Chu Hoàng Anh] YC-P5-16 — ba lớp danh mục, ADR-0002 --> | Ba lớp danh mục: Master Data Engine (bắt buộc) · Common Catalog Modules (tuỳ chọn, gói `@bizcity/catalog`, migration riêng từng module) · Domain Extensions (app); Core giữ mã, instance giữ dữ liệu, `data_authority` quyết ai ghi; nối open-ketoan thì Kế toán là nguồn sự thật. Bổ sung ADR-0001 D2 | Chấp nhận 2026-11-29 |
; đối tác / chi nhánh / kho / đơn vị lên dây bằng mã + ngày hiệu lực; `uid` chỉ nội bộ một bản cài; mã không cấp lại; truy nguồn gốc qua lịch sử mã + `entity_links` + chụp lại trên chứng từ | Chấp nhận 2026-11-29 |
| [ADR-0006](ADR-0006-ban-soi.md) <!-- [2026-11-29 02:29 PM Johnny Chu - Chu Hoàng Anh] PHASE-006 — lane I: Bàn soi --> | Bàn soi (Inspector): nghe span OpenTelemetry có sẵn (`addLocalSpanSink`) + kênh chi tiết SQL chỉ trong bộ nhớ; không đường ống chẩn đoán thứ hai, không bảng, không phụ thuộc mới; mặc định tắt | Chấp nhận 2026-11-29 |
| [ADR-0007](ADR-0007-cache-chung.md) <!-- [2026-11-29 03:45 PM Johnny Chu - Chu Hoàng Anh] S006-C0-1 --> | Lớp cache chung `defineCache`: lõi tự ghép site / đơn vị vào khoá (không thể quên phạm vi), hạn + phiên bản, LRU, chống dồn nạp, số đo theo vùng tên; chỉ L1, không Redis, không phụ thuộc mới | **Đề xuất** — chờ chủ chốt Q-C-1…4 |
