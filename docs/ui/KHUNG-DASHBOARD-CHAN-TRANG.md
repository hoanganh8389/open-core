# Khung dashboard chuẩn + chân trang phiên bản (FOOTER-1)

<!-- [2026-11-29 08:48 PM Johnny Chu - Chu Hoàng Anh] FOOTER-1 — chủ 2026-11-29: "open-cake, open-ketoan, các repo khác trong tương lai khi sử dụng open-silk sẽ có thông tin phiên bản ở footer và có mockup shots chuẩn hoá dashboard view framework" -->

> **Trạng thái:** đề xuất — **mockup chờ chủ duyệt**. Mockup: [`mockup-src/dashboard.html`](mockup-src/dashboard.html) (#d1…#d5), ảnh [`mockup-shots/d1…d5-dashboard-*.png`](mockup-shots/). Đứng cạnh: `bizcity_ux@1` (bizcity-platform, bản nháp) §2 khung app — chuẩn đó **chưa có** chân trang và **chưa có** màn dashboard.

## 1. Vì sao

Khi người dùng gọi hỗ trợ, câu đầu tiên là "bản nào?". Hôm nay mỗi app tự viết (hoặc không viết) phiên bản; còn lõi thì báo sai khi nằm trong app: `BUILD_VERSION.kernel` đọc `package.json` ở **gốc app**, nên trong open-cake nó ra phiên bản open-cake, không phải Open Silk.

## 2. Luật đề xuất (để đưa vào `bizcity_ux@1`)

| Mã | Luật |
|---|---|
| R-UX-5 | Mọi app dùng Open Silk có **một** chân trang do web-shell vẽ (token `.statusbar`, 36 px; điện thoại 32 px). App không tự vẽ. |
| R-UX-5a | Trái: chấm đỏ Open Silk + "*Tên app* — chạy trên **Open Silk**". Phải: "Phiên bản *app* · Open Silk *lõi*" (BRAND.md §1: viết **Open Silk**). |
| R-UX-5b | Số **chỉ** lấy từ `GET /api/v1/meta/about` (`core.meta.about`). Không app nào tự ghép chuỗi phiên bản. |
| R-UX-5c | Bấm phiên bản ⇒ bảng thông tin (app, Open Silk, chuẩn, commit rút gọn) + nút "Chép thông tin phiên bản". |
| R-UX-5d | Chân trang hiện cả ở trang đăng nhập và khi mọi thẻ trên trang lỗi. Bàn soi (`INSPECTOR=dev`) nằm ngay trên chân trang. |
| R-UX-6 | Màn `DashboardScreen`: hàng thẻ số (KPI) · biểu đồ · Việc của tôi · Hoạt động gần đây · Kết nối; mỗi thẻ tải riêng và có đủ bốn trạng thái (đang tải · rỗng · lỗi theo R-ERROR-UX · không có quyền); một thẻ lỗi không làm trắng cả trang. |

## 3. Ai làm gì

| Phần | Lane | Trạng thái |
|---|---|---|
| `core.meta.about` + `readAbout()` (lõi, công khai, chỉ đọc) | I | ☑ PR này — `core/about.ts`, `about.test.mjs` 4 / 4 |
| Mockup + ảnh chụp chuẩn | I | ◐ PR này — chờ chủ duyệt |
| `<ShellFooter>` + `DashboardScreen` trong `@bizcity/web-shell` | **T** (chủ web-shell) | ☐ yêu cầu ở LANES §9.4 |
| Ghi R-UX-5 / R-UX-6 vào `bizcity_ux@1` + kiểm tự động | bizcity-platform | ☐ sau khi chủ duyệt mockup |
| open-cake, open-ketoan gắn `core.meta.about` và dùng `<ShellFooter>` | từng app | ☐ khi web-shell có thành phần |

## 4. Bảo đảm app sau này cũng có

1. **Lõi có sẵn:** `core.meta.about` nằm trong gói, app chỉ cần `mountActions` như `core.meta.menu`.
2. **Khung có sẵn:** `<ShellFooter>` là một phần của web-shell (R-UX-1: app không tự vẽ khung) — app dùng web-shell là có chân trang.
3. **Kiểm:** đề xuất thêm một mục vào `standard-check` của bizcity-platform: app khai `bizcity_ux@1` thì phải gắn `core.meta.about` (đọc từ đăng ký action). Làm sau khi luật vào chuẩn.

## Checklist A — giao diện theo mockup

| Mục | Khung | Lớp cài đặt | Trạng thái |
|---|---|---|---|
| Chân trang máy bàn: chấm đỏ, tên app, "chạy trên Open Silk", trạng thái kết nối, phiên bản | d1 | 1 | ☐ (lane T) |
| Bảng thông tin phiên bản + nút chép | d2 | 1 | ☐ (lane T) |
| Bốn trạng thái của thẻ dashboard | d3 | 1 | ☐ (lane T) |
| Chân trang điện thoại rút gọn | d4 | 1 | ☐ (lane T) |
| Cùng chân trang ở mọi app; Bàn soi xếp trên chân trang | d5 | — | ☐ (lane T + I5-3) |

## Checklist B — mã

| Mục | Trạng thái |
|---|---|
| `readAbout()`: app từ `bizcity.app.json` (thiếu ⇒ `package.json`), Open Silk từ gói lõi, commit hex rút 12 ký tự | ☑ |
| `core.meta.about` công khai, chỉ đọc, REST + MCP, đọc một lần mỗi tiến trình | ☑ |
| Không trả đường dẫn máy / biến môi trường | ☑ test |
| Thành phần web-shell gọi `core.meta.about` | ☐ lane T |
| Mục kiểm trong `standard-check` | ☐ bizcity-platform |
