# Open Silk — chuẩn thương hiệu

<!-- [2026-11-29 08:14 PM Johnny Chu - Chu Hoàng Anh] BRAND — chủ chốt: tên sản phẩm của open-core là Open Silk; câu chuyện sợi chỉ đỏ; giữ tên repo, tên gói, BizCity là công ty. -->

> **Chốt 2026-11-29.** Tài liệu này là nguồn duy nhất cho tên gọi. Khi một tài liệu khác viết khác, sửa tài liệu đó theo đây.

## 1. Tên

| Dùng ở đâu | Viết | Ví dụ |
|---|---|---|
| Tên sản phẩm, trong câu văn, tiêu đề, giao diện | **Open Silk** | "Open Silk lo phần app nào cũng cần." |
| Kèm đơn vị làm ra | **Open Silk — by BizCity** | chân trang, trang giới thiệu |
| Tên repo, đường dẫn, URL, mã định danh app | `open-core` (giữ nguyên) | `hoanganh8389/open-core`, `"id": "open-core"`, `requires: { "open-core": "^1.0" }` |
| Tên gói npm | `@bizcity/*` (giữ nguyên) | `@bizcity/platform`, `@bizcity/module-sdk` |
| Công ty, nhãn hiệu, bản quyền | **BizCity** | `Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity` |

- **Không viết:** "Open-Silk", "OpenSilk", "open silk" trong câu văn; "Open-Core" hay "Bizcity Core" để chỉ sản phẩm.
- **Vì sao giữ `open-core` và `@bizcity/*`:** đổi tên repo hoặc gói làm mọi app đang cài lõi (open-cake, open-ketoan, open-kiot…) phải đổi đường cài và đường import. Việc đó nếu làm sẽ có lộ trình riêng, đi cùng một bản phát hành.
- **Tên app trong hệ sinh thái giữ nguyên:** open-cake, open-ketoan, open-kiot, open-pos… Mỗi app là một hạt; Open Silk là sợi chỉ.

## 2. Câu chuyện: sợi chỉ đỏ

Doanh nghiệp không dùng một phần mềm. Họ dùng hàng chục: bán hàng, kho, khách hàng, nhân sự, kế toán. Mỗi phần mềm một repo, một nhóm làm, một cơ sở dữ liệu. Vấn đề không nằm ở từng phần mềm, mà ở **khoảng trống giữa chúng**: món hàng bên bán một mã, bên kho một mã, sang kế toán gõ lại; cuối tháng đối chiếu bằng Excel.

**Open Silk là sợi chỉ đỏ đi qua khoảng trống ấy.**

- **Sợi chỉ, không phải tấm vải.** Open Silk không gộp các app thành một khối. Mỗi repo vẫn độc lập: chạy riêng được, phát hành riêng, tắt đi thì phần còn lại không sập.
- **Một sợi, xuyên suốt.** Cùng một mã cho một món hàng, một khách, một kho, ở mọi app. Cùng một chuỗi chứng từ từ đơn đặt tới bút toán. Cùng một kiểu sự kiện để các app nói chuyện.
- **Màu đỏ: nhìn thấy được.** Cầm một mã bất kỳ, lần theo sợi chỉ ra cả câu chuyện: ai lập, ai duyệt, sinh ra từ đâu, đang ở bước nào. Minh bạch là mặc định, không phải tính năng thêm.
- **Lụa: bền và mảnh.** Hợp đồng dữ liệu nhỏ, rõ, có phiên bản, có bộ kiểm. Thêm một app không phải viết lại cơ chế tích hợp.

Một câu: **Hàng chục repo độc lập, một luồng dữ liệu thống nhất, xuyên suốt, minh bạch.**

## 3. Khẩu hiệu

| Dùng | Câu |
|---|---|
| Chính | **Open Silk — sợi chỉ đỏ của dữ liệu doanh nghiệp.** |
| Phụ | Hàng chục repo độc lập. Một luồng dữ liệu xuyên suốt. |
| Tiếng Anh | *The red thread through your business data.* · *Standalone by default. Connected by design.* |

## 4. Từ vựng theo câu chuyện

| Khái niệm kỹ thuật | Cách nói theo câu chuyện | Giữ tên kỹ thuật ở mã |
|---|---|---|
| ba trụ cột Danh mục · Chứng từ · Đồng bộ | ba lớp của sợi chỉ | `master-data`, `document-spine`, `events` / `sync` |
| Business Continuity Spine | sợi chỉ xuyên suốt | `bizcity_spine@1` |
| app (open-cake, open-ketoan…) | hạt xâu trên sợi chỉ | khoá app trong `bizcity.app.json`, `scoreboard.json` |
| chuỗi chứng từ, lưu vết | lần theo sợi chỉ | `document_links`, `audit_logs` |

## 5. Phạm vi lần đổi này và việc còn lại

- **Đã đổi:** README, AGENTS, ARCHITECTURE, ECOSYSTEM, FOUNDATION (phần mở đầu), mục lục phase, mô tả trong `package.json` của các gói, `name` hiển thị trong `bizcity.app.json`.
- **Không đổi, có chủ ý:**
  - nhật ký và tài liệu phase đã ghi (LANES, CLAIMS, CHANGELOG cũ, PHASE-001…006): là lịch sử, ghi đúng tên lúc đó;
  - khoá `open-core` trong bảng điểm (`scoreboard.json`, `dx.json`) và trong công cụ: là mã định danh, công cụ đọc theo khoá.
- **Chưa làm, cần chủ quyết:**
  - đăng ký nhãn hiệu "Open Silk" và thêm vào `TRADEMARK.md`;
  - logo, màu đỏ chủ đạo (mã màu) cho giao diện và mockup;
  - đổi tên repo / gói npm (lộ trình riêng, xem §1).
  - Mockup `docs/ui/mockup-src/web-shell.html` và ảnh chụp còn chữ "open-core": đổi cùng lúc chụp lại ảnh.
