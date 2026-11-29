# Open Silk — chuẩn thương hiệu

<!-- [2026-11-29 08:14 PM Johnny Chu - Chu Hoàng Anh] BRAND — chủ chốt: tên sản phẩm của open-core là Open Silk; câu chuyện sợi chỉ đỏ; giữ tên repo, tên gói, BizCity là công ty. -->
<!-- [2026-11-29 09:48 PM Johnny Chu - Chu Hoàng Anh] BRAND — chủ chốt 2026-11-29: "Giữ tên open-silk", "chấp nhận tên mới, sửa brand" (repo GitHub đã đổi open-core → open-silk) -->

> **Chốt 2026-11-29.** Tài liệu này là nguồn duy nhất cho tên gọi. Khi một tài liệu khác viết khác, sửa tài liệu đó theo đây.

## 1. Tên

| Dùng ở đâu | Viết | Ví dụ |
|---|---|---|
| Tên sản phẩm, trong câu văn, tiêu đề, giao diện | **Open Silk** | "Open Silk lo phần app nào cũng cần." |
| Kèm đơn vị làm ra | **Open Silk — by BizCity** | chân trang, trang giới thiệu |
| Tên repo, URL, đường tải bản phát hành <!-- [2026-11-29 09:48 PM Johnny Chu - Chu Hoàng Anh] BRAND — chủ chốt 2026-11-29: "Giữ tên open-silk", "chấp nhận tên mới, sửa brand" (repo GitHub đã đổi open-core → open-silk) --> | **`open-silk`** | `hoanganh8389/open-silk`, `https://github.com/hoanganh8389/open-silk/releases/download/v0.7.0/…` |
| Mã định danh máy của nhân (giữ nguyên) | `open-core` | `"id": "open-core"` trong `bizcity.app.json`, `requires: { "open-core": "^1.0" }` của app, khoá trong `scoreboard.json` |
| Tên gói npm | `@bizcity/*` (giữ nguyên) | `@bizcity/platform`, `@bizcity/module-sdk` |
| Công ty, nhãn hiệu, bản quyền | **BizCity** | `Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity` |

- **Không viết:** "Open-Silk", "OpenSilk", "open silk" trong câu văn; "Open-Core" hay "Bizcity Core" để chỉ sản phẩm.
- **Repo đã đổi tên thành `open-silk` (2026-11-29, chủ chấp nhận).** GitHub chuyển hướng tên cũ `open-core` sang tên mới — kể cả đường tải bản phát hành — **chỉ khi không có repo nào khác tên `open-core`**. Luật: **không bao giờ tạo lại repo `hoanganh8389/open-core`**; tài liệu và đường cài mới viết `open-silk`; app đang ghim đường cũ chuyển sang đường mới ở lần nâng lõi kế tiếp. <!-- [2026-11-29 09:48 PM Johnny Chu - Chu Hoàng Anh] BRAND — chủ chốt 2026-11-29: "Giữ tên open-silk", "chấp nhận tên mới, sửa brand" (repo GitHub đã đổi open-core → open-silk) -->
- **Vì sao giữ mã `open-core` và gói `@bizcity/*`:** đó là mã máy đọc (manifest, `requires`, bảng điểm, đường import). Đổi làm mọi app đang cài lõi (open-cake, open-ketoan, open-kiot…) gãy. Nếu đổi thì có lộ trình riêng, đi cùng một bản phát hành.
- **Tên app trong hệ sinh thái giữ nguyên:** open-cake, open-ketoan, open-kiot, open-pos… Mỗi app là một hạt; Open Silk là sợi chỉ.

## 2. Logo và màu

<!-- [2026-11-29 08:27 PM Johnny Chu - Chu Hoàng Anh] BRAND — chủ duyệt logo opensilk (chữ đen, chấm đỏ trên chữ i, sợi chỉ đỏ đi qua chữ o); màu đo từ ảnh gốc -->

![opensilk](brand/opensilk-logo.png)

- **Nhãn chữ:** `opensilk` — một từ, chữ thường, đen. Chỉ dùng trong logo; trong câu văn vẫn viết **Open Silk** (§1).
- **Hai chi tiết đỏ, cùng một ý:** chấm trên chữ **i** là một điểm dữ liệu (một mã, một chứng từ); **sợi chỉ đỏ** luồn qua chữ **o** rồi chạy dài dưới cả chữ là luồng dữ liệu nối mọi app.
- **Tệp gốc:** [`docs/brand/opensilk-logo.png`](brand/opensilk-logo.png) (2172 × 724, nền trắng). Bản SVG và bản nền tối: chưa có.

| Màu | Mã | Dùng cho | Đo từ |
|---|---|---|---|
| **Đỏ sợi chỉ** | `#E6040E` | điểm nhấn duy nhất: chấm, sợi chỉ, nút chính, trạng thái "đang chạy qua" | trung bình 13 × 13 điểm ảnh giữa chấm đỏ (sợi chỉ đo được `#E60003`, cùng màu, lệch do khử răng cưa) |
| **Mực** | `#13171A` | chữ logo, tiêu đề | trung bình 13 × 13 điểm ảnh trên nét chữ **l** |
| **Nền** | `#FFFFFF` | nền logo | góc ảnh (`#FEFEFE`) |

**Token giao diện** (`bizcity_ux@1`, chủ chốt 08:44 PM 29/11): <!-- [2026-11-29 08:44 PM Johnny Chu - Chu Hoàng Anh] BRAND — thêm --brand / --brand-ink, giữ --primary xanh -->
- **Thêm** `--brand: #E6040E` và `--brand-ink: #13171A`. **Giữ** `--primary: #1f6bf2` (xanh) cho nút chính, chip, dòng đang chọn — mockup f1–f20 đã duyệt không đổi.
- Đã có ở bản chép token của open-core (`docs/ui/mockup-src/tokens.css`). Token gốc ở `packages/ui-kit` của open-cake: thêm khi open-cake lên bản lõi kế tiếp (ghi ở LANES), lõi không sửa repo khác.
- `--destructive` (`#c92222`) cũng là đỏ, gần `--brand` ⇒ không đặt điểm nhấn thương hiệu cạnh thông báo lỗi.

**Luật dùng:**
- Đỏ là điểm nhấn, không làm nền lớn; mỗi màn tối đa một vùng đỏ nổi bật, đúng như logo chỉ có một chấm và một sợi chỉ.
- Không đổi màu, không kéo méo, không tách sợi chỉ khỏi chữ; chừa khoảng trống quanh logo ít nhất bằng chiều cao chữ **o**.
- Không dùng đỏ cho lỗi trong giao diện quản trị nếu cùng màn đã có đỏ thương hiệu — lỗi dùng màu lỗi của bộ token (`bizcity_ux@1`), để "đỏ = sợi chỉ" không bị hiểu nhầm là "đỏ = hỏng".

## 3. Câu chuyện: sợi chỉ đỏ

Doanh nghiệp không dùng một phần mềm. Họ dùng hàng chục: bán hàng, kho, khách hàng, nhân sự, kế toán. Mỗi phần mềm một repo, một nhóm làm, một cơ sở dữ liệu. Vấn đề không nằm ở từng phần mềm, mà ở **khoảng trống giữa chúng**: món hàng bên bán một mã, bên kho một mã, sang kế toán gõ lại; cuối tháng đối chiếu bằng Excel.

**Open Silk là sợi chỉ đỏ đi qua khoảng trống ấy.**

- **Sợi chỉ, không phải tấm vải.** Open Silk không gộp các app thành một khối. Mỗi repo vẫn độc lập: chạy riêng được, phát hành riêng, tắt đi thì phần còn lại không sập.
- **Một sợi, xuyên suốt.** Cùng một mã cho một món hàng, một khách, một kho, ở mọi app. Cùng một chuỗi chứng từ từ đơn đặt tới bút toán. Cùng một kiểu sự kiện để các app nói chuyện.
- **Màu đỏ: nhìn thấy được.** Cầm một mã bất kỳ, lần theo sợi chỉ ra cả câu chuyện: ai lập, ai duyệt, sinh ra từ đâu, đang ở bước nào. Minh bạch là mặc định, không phải tính năng thêm.
- **Lụa: bền và mảnh.** Hợp đồng dữ liệu nhỏ, rõ, có phiên bản, có bộ kiểm. Thêm một app không phải viết lại cơ chế tích hợp.

Một câu: **Hàng chục repo độc lập, một luồng dữ liệu thống nhất, xuyên suốt, minh bạch.**

## 4. Khẩu hiệu

| Dùng | Câu |
|---|---|
| Chính | **Open Silk — sợi chỉ đỏ của dữ liệu doanh nghiệp.** |
| Phụ | Hàng chục repo độc lập. Một luồng dữ liệu xuyên suốt. |
| Tiếng Anh | *The red thread through your business data.* · *Standalone by default. Connected by design.* |

## 5. Từ vựng theo câu chuyện

| Khái niệm kỹ thuật | Cách nói theo câu chuyện | Giữ tên kỹ thuật ở mã |
|---|---|---|
| ba trụ cột Danh mục · Chứng từ · Đồng bộ | ba lớp của sợi chỉ | `master-data`, `document-spine`, `events` / `sync` |
| Business Continuity Spine | sợi chỉ xuyên suốt | `bizcity_spine@1` |
| app (open-cake, open-ketoan…) | hạt xâu trên sợi chỉ | khoá app trong `bizcity.app.json`, `scoreboard.json` |
| chuỗi chứng từ, lưu vết | lần theo sợi chỉ | `document_links`, `audit_logs` |

## 6. Phạm vi lần đổi này và việc còn lại

- **Đã đổi:** README, AGENTS, ARCHITECTURE, ECOSYSTEM, FOUNDATION (phần mở đầu), mục lục phase, mô tả trong `package.json` của các gói, `name` hiển thị trong `bizcity.app.json`.
- **Không đổi, có chủ ý:**
  - nhật ký và tài liệu phase đã ghi (LANES, CLAIMS, CHANGELOG cũ, PHASE-001…006): là lịch sử, ghi đúng tên lúc đó;
  - khoá `open-core` trong bảng điểm (`scoreboard.json`, `dx.json`) và trong công cụ: là mã định danh, công cụ đọc theo khoá.
- **Chưa làm, cần chủ quyết:**
  - đăng ký nhãn hiệu "Open Silk" và thêm vào `TRADEMARK.md`;
  - logo bản SVG + bản nền tối; dùng `--brand` trong mockup (khi chụp lại ảnh) và thêm token ở ui-kit của open-cake;
  - đổi tên gói npm (lộ trình riêng, xem §1); tên repo đã đổi sang `open-silk`;
  - Mockup `docs/ui/mockup-src/web-shell.html` và ảnh chụp còn chữ "open-core": đổi cùng lúc chụp lại ảnh.
