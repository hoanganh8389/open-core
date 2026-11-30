# ADR-0003 — Đồng bộ và giao nhận giữa các app: outbox / sổ nhận trên Postgres, HTTP trực tiếp, hai loại biên nhận

<!-- [2026-11-30 07:15 PM Johnny Chu - Chu Hoàng Anh] ADR-0003 — lane T, PHASE-002 S002-4: chủ duyệt phương án 2026-11-30 (D-1…D-7 theo đề xuất). Một ADR cho cả giao nhận HTTP và feed / con trỏ / sổ nhận / đối soát (số đã giữ ở CLAIMS). Trạng thái: Đề xuất. -->

**Trạng thái:** **Đề xuất.** Hướng đi đã được chủ duyệt 2026-11-30 (§7). ADR chuyển sang *Chấp nhận* khi `bizcity_sync@1` 0.1 merge ở bizcity-platform và ca nghiệm thu của §6 có bằng chứng chạy.
**Chuẩn phải khớp:** `bizcity_sync@1` 0.1.0-draft (bizcity-platform #48, đã merge `d559874`) · [`bizcity_event@1`](https://github.com/hoanganh8389/bizcity-platform/blob/main/docs/standard/BIZCITY-EVENT-v1.md) 1.3 → 1.4 · [SPINE 1.2](https://github.com/hoanganh8389/bizcity-platform/blob/main/docs/standard/BIZCITY-SPINE-v1.md) §4.1.
**Đứng trên:** canon R-CANON-13 (mỗi app một CSDL) · [NC-008](https://github.com/hoanganh8389/bizcity-platform/blob/main/docs/research/NC-008-BA-TRU-COT-DU-LIEU/30-ADR-DE-XUAT.md) ADR-P5 (đã chốt ở mức nghiên cứu) · PHASE-002 Q-DD-1…4.
**Liên quan:** [ADR-0002](ADR-0002-ba-lop-danh-muc.md) (chủ dữ liệu theo trục) · [ADR-0008](ADR-0008-dinh-danh-on-dinh.md) (định danh, epoch) · [ADR-0006](ADR-0006-ban-soi.md) (Bàn soi đọc trạng thái) · R-PLAT-5 (không phụ thuộc mới).

## 1. Bối cảnh

- Lõi đã có nửa **gửi** tốt: `emitEvent` ghi `event_outbox` + một dòng `event_deliveries` cho mỗi người nhận trong giao dịch của người gọi; dispatcher khoá dòng giao, chạy handler và đánh dấu đã xử lý trong cùng một giao dịch; giãn nhịp, `dead`, phát lại có bằng chứng (`core/events.ts`). Bộ ca `event-engine-spec.test.mjs` (S002-4a) khoá các hành vi này.
- Nửa **nhận** chưa có: không sổ nhận, không điểm nhận, không biên nhận, không feed chung (PROGRESS: "Sợi chỉ xuyên suốt").
- Đọc mã và chạy thử ở `c8550a8` cho thấy bốn điểm phải đổi trước khi nối app qua mạng:
  1. webhook app ngoài gọi `fetch` **bên trong** giao dịch đang giữ khoá dòng giao (`core/apps.ts`, `webhookSubscriber`);
  2. vòng giao chạy tuần tự ⇒ một đích chậm làm chậm mọi đích trong cùng lượt;
  3. HTTP 2xx được coi là xong; không biên nhận khớp mã sự kiện, không tách lỗi tạm thời / vĩnh viễn, không đọc `Retry-After`;
  4. giãn nhịp tất định (không jitter); tiến trình chết giữa handler không làm tăng bộ đếm lần thử.

## 2. Quyết định

### 2.1. Kiến trúc mặc định

1. **Mỗi app một CSDL, nối bằng HTTPS trực tiếp giữa các bản cài đã được cấp quyền.** Không broker bắt buộc (NATS, RabbitMQ, Kafka, Redis), không dịch vụ trung chuyển, không đọc CSDL của app khác.
2. **Không dùng logical replication / WAL** trong đợt này. Mở lại chỉ khi số đo của cơ chế thăm dò (polling) cho thấy không đạt; khi đó cần ADR riêng.
3. **Ít nhất một lần + xử lý chống trùng.** Không hứa đúng-một-lần trên mạng, không hứa ACID xuyên CSDL, không thứ tự toàn cục.
4. **Một Event Engine.** Mọi phần dưới đây là thêm vào `core/events.ts` và bảng của nó; không hàng đợi thứ hai. Không thêm phụ thuộc.

### 2.2. Hai loại việc giao

| Loại | Cách chạy | Vì sao |
|---|---|---|
| **Subscriber nội bộ** (chỉ ghi CSDL) | giữ nguyên: khoá dòng giao → handler với `ctx.tx` → dấu đã xử lý, **một giao dịch** | đúng, có test; hiệu ứng và dấu cùng số phận |
| **Giao tới app khác** (gọi HTTP) | **nhận – gửi – chốt** (§2.3); không giao dịch nào mở khi gọi mạng | giữ giao dịch qua lời gọi mạng làm khoá dòng, giữ kết nối, và một đích chậm chặn đích khác |

Webhook app ngoài hiện có chuyển sang cách chạy thứ hai; chữ ký, `Idempotency-Key` và thân gửi **không đổi**.

### 2.3. Gửi: nhận – gửi – chốt

1. **Nhận** (giao dịch ngắn): chọn việc đến hạn của một app đích, `FOR UPDATE SKIP LOCKED`; đặt hạn giữ chỗ (`locked_until`), một mã giữ chỗ, tăng bộ đếm *bắt đầu*; commit.
2. **Gửi** (không giao dịch): HTTPS tới điểm nhận của app đích, ký bằng khoá của cặp bản cài; **cùng mã sự kiện cho mọi lần thử**; hạn gọi **nhỏ hơn** hạn giữ chỗ (bất biến kiểm lúc khởi động).
3. **Chốt** (giao dịch ngắn, chỉ khi mã giữ chỗ còn khớp):
   - biên nhận khớp (mã sự kiện, người nhận) ⇒ `done` + lưu biên nhận;
   - lỗi tạm thời (mạng, hết hạn, 5xx, 429) ⇒ hẹn lại theo giãn nhịp **có jitter**, tôn trọng `Retry-After` có trần;
   - lỗi vĩnh viễn (sai hợp đồng, sai quyền, cùng mã khác nội dung) ⇒ `dead` kèm lớp lỗi, không thử lại.
4. Tiến trình chết giữa 2 và 3 ⇒ hết hạn giữ chỗ ⇒ việc được nhận lại ⇒ gửi lại cùng mã ⇒ bên nhận trả biên nhận cũ.
5. **Làn theo app đích:** mỗi đích một hàng gửi, có trần song song; đích lỗi liên tiếp thì tạm ngắt, đích khác không bị ảnh hưởng.
6. **Thứ tự:** theo `seq` trong (đích, đơn vị, subject). **Việc đầu `dead` ⇒ chặn subject đó của đích đó**, hiện "bị chặn" ở bàn điều tra cho tới khi có người xử lý. Subscriber nội bộ giữ hành vi hiện tại (việc sau vẫn được giao) — không đổi ngầm.
7. **Hai bộ đếm** (*bắt đầu* tăng ở bước 1, *kết thúc* tăng ở bước 3): chênh nhau từ 2 trở lên là dấu hiệu tiến trình chết giữa chừng lặp lại ⇒ dừng và báo.

### 2.4. Nhận: sổ nhận giao dịch

1. **Một điểm nhận, một sổ nhận** cho sự kiện và chứng từ. `POST /api/v1/documents/inbound` của PHASE-002 G-2, nếu giữ, là bí danh gọi cùng mã — không có hai đường nhận cùng một nghiệp vụ. Tên route chốt ở `bizcity_sync@1`.
2. Thứ tự kiểm trước khi ghi: chữ ký + cửa sổ thời gian + đích (bản cài, đơn vị) + quyền của app gửi với loại sự kiện ⇒ phong bì + trần kích thước + phiên bản schema. Sai ⇒ từ chối, **không** ghi sổ nhận. Đơn vị suy từ khoá của app gửi và đặt vào ngữ cảnh **trước** mọi câu SQL (RLS rỗng là mở).
3. Khoá chống trùng **(bản cài nguồn, mã sự kiện, phạm vi đích)** + băm thân đã chuẩn hoá:
   - chèn mới ⇒ commit ⇒ trả biên nhận giao nhận;
   - đã có, cùng băm ⇒ trả **biên nhận đã lưu** kèm trạng thái xử lý hiện tại;
   - đã có, khác băm ⇒ 409, ghi một dòng cách ly, **không ghi đè**.
4. **Xử lý** bằng dispatcher hiện có (nguồn việc thứ hai), cùng mẫu với subscriber nội bộ: một giao dịch gồm khoá dòng sổ nhận → kiểm chủ dữ liệu / epoch / phiên bản (`decideIncomingChange`) → handler của app → dấu đã xử lý → phát biên nhận nghiệp vụ qua `emitEvent`.
5. **Trạng thái** (một bảng, cột trạng thái + lý do): *đã nhận* · *đã xử lý* · **đệm** (hợp lệ nhưng thiếu điều kiện: danh mục chưa tới, hổng phiên bản, chờ duyệt — có lý do, tham chiếu phụ thuộc, lần kiểm kế) · **cách ly** (đã xác thực nhưng sai chuẩn / xung đột: khác băm, epoch cũ, sai chủ) · *lỗi xử lý* (chuyện vận hành, khác cách ly). Không ai sửa nội dung gốc để qua cổng.
6. Sổ nhận giữ cột truy vết như `event_outbox` (`trace_parent`) để Bàn soi nối lần nhận với lần phát.

### 2.5. Biên nhận

| Loại | Ai phát | Khi nào | Nghĩa |
|---|---|---|---|
| **Giao nhận** | điểm nhận | sau commit sổ nhận | *đã nhận* — không hơn |
| **Nghiệp vụ** | handler của app nhận | cùng giao dịch với kết quả nghiệp vụ | đã xử lý / đang chờ duyệt / đã ghi sổ / từ chối + mã lý do + chứng từ tạo ra; về qua outbox (chiều ngược) và tra được bằng lời gọi trạng thái có xác thực |

HTTP 2xx chỉ nghĩa là *đã nhận*. Không bên nào được suy ra *đã ghi sổ* từ 2xx. Với kế toán: chỉ Accounting Kernel ghi sổ; biên nhận *đã ghi sổ* đi sau `bizcity.ledger.entry.posted`.

### 2.6. Feed, con trỏ, đối soát

Nhận nguyên NC-008 ADR-P5 §1–7, §10–11: một đường `GET /api/v1/sync/:axis` + `digest`; nhật ký thay đổi ở chủ ghi bằng trigger cùng giao dịch, có `xid`; con trỏ mang snapshot giao dịch (không mốc thời gian, không chỉ `seq`); con trỏ cũ hơn hạn giữ hoặc khác cụm Postgres ⇒ 410 ⇒ snapshot lại; phía nhận áp dữ liệu + ghi con trỏ cùng giao dịch, dòng lỗi vào cách ly và con trỏ dừng trước nó; đẩy chỉ là tín hiệu; đối soát có băm theo vùng. Feed đang chạy của open-ketoan phải đọc được trong thời gian chuyển (LANES T-4).

### 2.7. Giữ và dọn

- Sổ nhận giữ **khoá + băm** lâu hơn nội dung: nội dung tỉa được, khoá chống trùng thì không cho tới hết hạn giữ khoá.
- Đề xuất: khoá + băm **≥ 180 ngày**, nội dung tỉa sau 90 ngày (bằng hạn giữ outbox). **Con số chưa có số đo**; xem lại sau bài đo tải.
- Lớp chặn thứ hai không phụ thuộc hạn giữ: định danh nghiệp vụ (`doc_ref@version`, `document_links`, khoá nguồn của sự việc kế toán — open-ketoan đã có `UNIQUE (tenant_id, doc_key)`).

### 2.8. Tin cậy giữa các bản cài

Giữ Q-DD-1: HMAC bằng khoá máy-máy theo cặp bản cài, do open-setup cấp. Thêm: hai khoá song song trong lúc xoay; thu hồi có hiệu lực ngay; cửa sổ thời gian + mã sự kiện chống phát lại; không tự tin app lạ, không gọi URL lấy từ nội dung sự kiện. Trong lúc open-setup chưa có mã ghép cặp, khoá cấu hình tay ở `tenant_secrets`, ghi rõ là tạm; phần đọc khoá tách riêng để open-setup thay sau.

## 3. Phương án đã cân

| Phương án | Vì sao không chọn |
|---|---|
| Thêm một thư viện outbox / inbox có sẵn | tự mở pool `pg` riêng ⇒ bỏ qua RLS theo đơn vị và việc chọn CSDL theo site của lõi; hình bảng trùng nghĩa với `event_outbox`; không có HTTP; kéo thêm phụ thuộc (R-PLAT-5). Học nguyên lý, viết theo Event Engine rẻ hơn |
| Gửi HTTP ngay trong giao dịch của dispatcher (như hiện nay) | khoá dòng + giữ kết nối suốt lời gọi; một đích chậm chặn mọi đích |
| Broker (NATS / RabbitMQ / Kafka) | thêm hạ tầng doanh nghiệp nhỏ phải vận hành; không giải quyết chống trùng phía nhận |
| Logical replication | cần quyền cao, slot giữ WAL khi bên đọc chết, khó chạy trên hosting dùng chung; chưa có số đo cho thấy cần |
| Chống trùng phía nhận chỉ bằng mã sự kiện | không phát hiện được "cùng mã, khác nội dung" |
| Hai ADR (giao nhận / đồng bộ) | chồng phạm vi: cùng sổ nhận, cùng biên nhận, cùng luật giữ |

## 4. Hệ quả

- **Migration lõi 0012:** thêm cột vào `event_deliveries` (giữ chỗ, mã giữ chỗ, bộ đếm bắt đầu, lớp lỗi, biên nhận). Chỉ thêm, cho phép rỗng.
- **Migration lõi 0013:** bảng sổ nhận. Bộ so lược đồ với open-ketoan ghi "khác có chủ ý" cho tới khi kế toán lên lõi.
- Hàm công khai theo tên đã có ở PHASE-002 (`registerDocumentPeer`, `registerSyncFeed`); không đổi chữ ký hàm công khai đang có của `core/events.ts`.
- Bộ giao tới app khác bật theo cờ cho từng đích; tắt cờ ⇒ việc nằm lại ở `pending`, không mất.
- Bàn soi (lane I) có API đọc trạng thái gửi / nhận / đệm / cách ly sau S002-4e.

## 5. Không làm

Đúng-một-lần trên mạng · ACID xuyên CSDL · thứ tự toàn cục · mạng liên kết công khai hay tự tin app lạ · sửa nội dung gốc để qua cổng · tự ghi sổ thay Accounting Kernel · đổi tên gói, loại sự kiện, định dạng mã hay phiên bản API vì đổi thương hiệu.

## 6. Nghiệm thu

Ma trận T01–T23 ở [PHASE-002 CHECKLIST](../phases/PHASE-002-DONG-DU-LIEU-XUYEN-APP/CHECKLIST.md) (mục "Mã nghiệm thu"), nối với SYNC-01…08, E2E-01…03, MD-06, DOC-04, DOC-05 của NC-008. Số lượng trong ca (100 lần đồng thời, 10 000 chứng từ, 24 giờ mô phỏng) là **mục tiêu test**, không phải cam kết năng lực.

## 7. Quyết định của chủ (2026-11-30)

| Mã | Câu hỏi | Chốt |
|---|---|---|
| D-1 | Một ADR hay hai | một ADR-0003 |
| D-2 | Đường nhận | một đường xử lý, một sổ nhận; route chứng từ cũ (nếu giữ) là bí danh |
| D-3 | Việc đầu chết | giao tới app khác: chặn subject; subscriber nội bộ: giữ hành vi hiện tại |
| D-4 | Webhook app ngoài | chuyển sang nhận – gửi – chốt cùng PR S002-4b |
| D-6 | Hạn giữ khoá chống trùng | đề xuất ≥ 180 ngày khoá + băm, tỉa nội dung sau 90 ngày; xem lại khi có số đo |
