# Khung dashboard chuẩn + chân trang phiên bản (FOOTER-1)

<!-- [2026-11-29 08:48 PM Johnny Chu - Chu Hoàng Anh] FOOTER-1 — chủ 2026-11-29: "open-cake, open-ketoan, các repo khác trong tương lai khi sử dụng open-silk sẽ có thông tin phiên bản ở footer và có mockup shots chuẩn hoá dashboard view framework" -->

> **Trạng thái:** **chủ đã duyệt** cả chân trang (2026-11-29: "chỉ cần ghi Open Silk phiên bản x, dưới cùng bên phải, nhỏ") và mockup dashboard d1 · d3 · d5 · d6 (2026-11-29: "Duyệt mockup dashboard") <!-- [2026-11-29 09:14 PM Johnny Chu - Chu Hoàng Anh] R-UX-14 — chủ duyệt mockup dashboard 2026-11-29 ("Duyệt mockup dashboard") -->. Mockup: [`mockup-src/dashboard.html`](mockup-src/dashboard.html) (#d1, #d3, #d4, #d5, #d6), ảnh [`mockup-shots/`](mockup-shots/).

## 1. Vì sao

Khi người dùng gọi hỗ trợ, câu đầu tiên là "bản nào?". Hôm nay mỗi app tự viết (hoặc không viết) phiên bản; còn lõi thì báo sai khi nằm trong app: `BUILD_VERSION.kernel` đọc `package.json` ở **gốc app**, nên trong open-cake nó ra phiên bản open-cake, không phải Open Silk.

## 2. Luật (mã theo `bizcity_ux@1`: R-UX-5…12 đã có chủ nên bắt đầu từ R-UX-13 <!-- [2026-11-29 09:09 PM Johnny Chu - Chu Hoàng Anh] FOOTER-1 — đổi mã R-UX-5/6/7 trùng thành 13/14/15 --> · chân trang chủ chốt 2026-11-29 <!-- [2026-11-29 08:58 PM Johnny Chu - Chu Hoàng Anh] FOOTER-1 -->)

| Mã | Luật |
|---|---|
| R-UX-13 | Mọi app dùng Open Silk có chân trang **một dòng**: "Open Silk phiên bản *x*", chữ nhỏ (12 px; điện thoại 11 px), **dưới cùng bên phải**. Không tên app, không phiên bản app, không chấm màu, không nút. |
| R-UX-13a | Vẽ bằng `OpenSilkFooter` (`@bizcity/web-shell/footer`); số **chỉ** lấy từ `core.meta.about`. App không tự vẽ, không tự ghép chuỗi. |
| R-UX-13b | Chưa có số ⇒ để trống, không báo lỗi ở chân trang. Chân trang hiện cả khi mọi thẻ trên trang lỗi. Bàn soi (`INSPECTOR=dev`) nằm ngay trên chân trang. |
| R-UX-14 | Màn `DashboardScreen`: hàng thẻ số (KPI) · biểu đồ · Việc của tôi · Hoạt động gần đây · Kết nối; mỗi thẻ tải riêng và có đủ bốn trạng thái (đang tải · rỗng · lỗi theo R-ERROR-UX · không có quyền); một thẻ lỗi không làm trắng cả trang. **Chủ duyệt 2026-11-29.** |
| R-UX-15 <!-- [2026-11-29 09:08 PM Johnny Chu - Chu Hoàng Anh] FOOTER-1 — chủ: d5 = cấu hình liên kết app bằng API theo sợi chỉ đỏ --> | Màn **Cài đặt hệ thống › Liên kết ứng dụng** (khung đồng bộ theo `bizcity_spine@1`): (1) **sợi chỉ** — mỗi app một hạt trên một đường đỏ, kèm trạng thái nối / gửi sau / chưa liên kết; (2) **ma trận trục × app** — ô = Chủ · Bản sao · Gửi sau · —, kèm lần đồng bộ cuối và kết quả đối chiếu `RC-SPINE-<trục>`; (3) **sheet một liên kết** — địa chỉ API, khoá app (che), phạm vi quyền, sự kiện webhook ký HMAC, bốn mặt kiểm (changefeed · digest · tra mã · `Idempotency-Key`), nút Thử kết nối / Đối chiếu ngay; (4) **Lần theo sợi chỉ** — nhập một `doc_ref`, hiện các bước qua mọi app (từ `document_links` + `audit_logs` qua API). Lệch ⇒ chỉ ra, không ghi đè (R-SPINE-8). **Chủ duyệt mockup 2026-11-29**; mã chờ nguồn dữ liệu (§5). |

## 3. Ai làm gì

| Phần | Lane | Trạng thái |
|---|---|---|
| `core.meta.about` + `readAbout()` (lõi, công khai, chỉ đọc) | I | ☑ PR này — `core/about.ts`, `about.test.mjs` 4 / 4 |
| Mockup + ảnh chụp chuẩn | I | ☑ chủ duyệt (chân trang, d1, d3, d5, d6) |
| `OpenSilkFooter` trong `@bizcity/web-shell/footer` (tệp mới, không sửa `index.ts`) | I | ☑ `footer.test.mjs` 3 / 3 |
| `DashboardScreen` trong `@bizcity/web-shell/dashboard` (tệp mới) <!-- [2026-11-29 09:14 PM Johnny Chu - Chu Hoàng Anh] R-UX-14 — chủ duyệt mockup dashboard 2026-11-29 ("Duyệt mockup dashboard") --> | I (chủ duyệt, lane T chưa nhận) | ☑ `dashboard.test.mjs` 3 / 3 |
| Ghi R-UX-13 (+ R-UX-14, 15, SC-UX-4) vào `bizcity_ux@1` | bizcity-platform | ☑ #47 đã merge (`0.2.0-draft`); ghi "chủ duyệt" cho R-UX-14 / 15 ở lần sửa chuẩn kế tiếp |
| open-cake, open-ketoan gắn `core.meta.about` và `<OpenSilkFooter call={call} />` | từng app | ☐ cần lệnh của chủ (repo khác) |

## 4. Bảo đảm app sau này cũng có

1. **Lõi có sẵn:** `core.meta.about` nằm trong gói, app chỉ cần `mountActions` như `core.meta.menu`.
2. **Khung có sẵn:** `<OpenSilkFooter call={call} />` từ `@bizcity/web-shell/footer` (R-UX-1: app không tự vẽ khung) — gắn một dòng ở cuối khung là có chân trang.
3. **Kiểm:** đề xuất thêm một mục vào `standard-check` của bizcity-platform: app khai `bizcity_ux@1` thì phải gắn `core.meta.about` (đọc từ đăng ký action). Làm sau khi luật vào chuẩn.

## 5. Liên kết ứng dụng (d5, d6) — kế hoạch bốn bước <!-- [2026-11-29 09:14 PM Johnny Chu - Chu Hoàng Anh] R-UX-14 — chủ duyệt mockup dashboard 2026-11-29 ("Duyệt mockup dashboard") -->

Giao diện d5 không vẽ trước khi có dữ liệu thật (vẽ màn rỗng là nợ). Lõi hôm nay có `app_installations` (app ngoài nối **vào** lõi, ADR-0011), chưa có sổ "app Open Silk khác mà đơn vị này nối **tới**" cùng trạng thái đồng bộ theo trục.

| Bước | Việc | Chủ |
|---|---|---|
| 1 · Hợp đồng | `core.links.list` / `core.links.status`: mỗi liên kết (app, địa chỉ API, phạm vi), mỗi trục (vai: chủ · bản sao · gửi sau; con trỏ changefeed, lần đồng bộ cuối, số chờ gửi sau, kết quả đối chiếu `RC-SPINE-*` mới nhất). Lưu theo R-DATA: cấu hình liên kết = cài đặt; trạng thái = đọc từ outbox + bản ghi đối chiếu sẵn có | I đề xuất, R duyệt (`bizcity_sync@1` ở bizcity-platform) |
| 2 · Mã | action đọc + một action ghi "Thử kết nối" (gọi `/resolve`, `/digest` của app kia qua khoá app; không lưu khoá thô) | I |
| 3 · Màn | `LinkedAppsScreen` trong web-shell vẽ từ hai action trên (tệp mới như `dashboard.tsx`) | I |
| 4 · Ghi | ảnh chụp màn thật so mockup d5 | I |

d6 (Lần theo sợi chỉ) dùng `core.trace.lookup` của lane T khi có; Bàn soi đã có `core.inspect.links` cho phần trong một app.

## Checklist A — giao diện theo mockup

| Mục | Khung | Lớp cài đặt | Trạng thái |
|---|---|---|---|
| Chân trang "Open Silk phiên bản x", nhỏ, góc dưới phải | d1 | 1 | ☑ `OpenSilkFooter` |
| Bốn trạng thái của thẻ dashboard; thẻ lỗi không kéo thẻ khác | d3 | 1 | ☑ `DashboardScreen` |
| Chân trang điện thoại (11 px) | d4 | 1 | ☑ `OpenSilkFooter` (app đặt cỡ chữ theo token) |
| Liên kết ứng dụng: sợi chỉ, ma trận trục × app, sheet liên kết | d5 | 3 | ☐ chờ nguồn dữ liệu ở lõi (§5) |
| Lần theo sợi chỉ theo `doc_ref` | d6 | 1 | ☐ cần `core.trace.lookup` của lane T (S004-W4-4) |

## Checklist B — mã

| Mục | Trạng thái |
|---|---|
| `readAbout()`: app từ `bizcity.app.json` (thiếu ⇒ `package.json`), Open Silk từ gói lõi, commit hex rút 12 ký tự | ☑ |
| `core.meta.about` công khai, chỉ đọc, REST + MCP, đọc một lần mỗi tiến trình | ☑ |
| Không trả đường dẫn máy / biến môi trường | ☑ test |
| `OpenSilkFooter` gọi `core.meta.about`, nhãn thuần `openSilkLabel()`, chưa có số ⇒ để trống | ☑ `footer.test.mjs` 3 / 3 |
| Mục kiểm trong `standard-check` | ☐ bizcity-platform |
