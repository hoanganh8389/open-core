# Màn Chủ dữ liệu — chuyển chủ một trục danh mục

<!-- [2026-12-01 02:51 PM Johnny Chu - Chu Hoàng Anh] S007-I-6 — mockup màn chuyển chủ dữ liệu (chủ 2026-12-01: "Màn chuyển chủ dữ liệu cần làm mockup"). Chờ chủ duyệt. -->

**Mockup (chờ chủ duyệt):** [`mockup-src/chu-du-lieu.html`](mockup-src/chu-du-lieu.html) — mở `#c1` … `#c8` để xem từng khung (1800 × 1100).
Ảnh: [c1](mockup-shots/c1-chu-du-lieu-danh-sach.png) · [c2](mockup-shots/c2-chuyen-chu-dong-bang.png) · [c3](mockup-shots/c3-chuyen-chu-ben-nhan.png) · [c4](mockup-shots/c4-chuyen-chu-anh-xa.png) · [c5](mockup-shots/c5-chuyen-chu-kich-hoat.png) · [c6](mockup-shots/c6-theo-chu-moi.png) · [c7](mockup-shots/c7-chu-du-lieu-bon-trang-thai.png) · [c8](mockup-shots/c8-chu-du-lieu-dien-thoai.png).
Mọi tên, mã, số liệu trong mockup là minh hoạ. Cùng khuôn và lớp với [`ket-noi.html`](mockup-src/ket-noi.html) (k1…k5, đã duyệt).

## 1. Vì sao

Mỗi trục danh mục (mặt hàng, đơn vị tính, khách, nhà cung cấp…) có **đúng một chủ**: chỉ bản cài chủ được sửa, các bản cài khác là **bản chiếu** — nhận bản sao qua kết nối và gửi đề xuất. Lõi đã có đủ action để chuyển chủ (0.7.4 và L-98), nhưng chưa có màn nào: người quản trị không có chỗ để đóng băng, theo dõi bên nhận, duyệt ghép mã, kích hoạt — hay để một bản chiếu bị cách ly biết mà theo chủ mới.

## 2. Tám khung

| Khung | Màn | Action của lõi | Lớp cài đặt |
|---|---|---|---|
| c1 | **Kết nối › Chủ dữ liệu**: mỗi trục một dòng (chủ · đang chuyển · bản chiếu), epoch, từ lúc, ghi được ở đây hay không; lịch sử trục; băng cảnh báo khi bản chiếu bị cách ly | `core.authority.get` (`documents:read`) | 3 |
| c2 | Bước 1 — **Đóng băng**: chọn bản cài nhận (chỉ ứng dụng đang nối), lý do, kiểm trước, "điều gì sẽ xảy ra" trước → sau; hộp xác nhận gõ lại mã trục | `core.authority.freeze { axis, to, reason }` | 3 |
| c3 | Bước 2 — **Bên kia nhận chủ**: màn chờ, đọc `meta.owner` của gói từ bên nhận; bên phải là màn ở bản cài nhận ("Nhận chủ…") | `core.authority.accept { axis, from, fromEpoch }` (ở bên nhận) | 3 |
| c4 | Bước 3 — **Duyệt ánh xạ**: bốn nhóm của `proposeMapping` (khớp mã · trùng mã · chỉ ở đây · chỉ ở bên kia); chỗ trùng người chọn, máy không gộp; nút bước 4 khoá tới khi chọn hết | `proposeMapping` (`@bizcity/contracts`, hàm thuần) | 3 |
| c5 | Bước 4 — **Kích hoạt**: tóm tắt trước → sau, cảnh báo không quay lại bằng một nút; hộp xác nhận gõ lại mã trục; lỗi hiện trong hộp | `core.authority.activate { axis, to, ownerEpoch, eventPrefix, entityType, pairs }` | 3 |
| c6 | **Theo chủ mới** (bản chiếu thứ ba, L-98): danh sách thay đổi bị cách ly vì chủ khác; sheet trước → sau, cảnh báo gói của chủ cũ sẽ bị cách ly, lý do | `core.authority.follow { axis, to, ownerEpoch, reason }` | 3 |
| c7 | Bốn trạng thái (đang tải · trống · lỗi · không có quyền), nút khoá nói vì sao, bảng lý do CONFLICT → câu cho người + cách sửa | — | — |
| c8 | Điện thoại 390 px: mỗi trục một thẻ; sheet đáy, nút cao 44 px | — | — |

Luật áp dụng: R-UX-5 (bốn trạng thái), R-UX-6 (lỗi có câu + cách sửa + mã), R-UX-7 (xác nhận nói hậu quả, gõ lại khi rủi ro cao), R-UX-8 (nút khoá nói vì sao), R-LEAN-4 (chuyển chủ đúng **bốn bước**). Ba action ghi là `ai: 'deny'`: trợ lý không làm thay.

## 3. Cần chủ quyết

1. **Duyệt mockup c1…c8?**
2. **Chỗ đặt trong menu:** mục **Kết nối › Chủ dữ liệu** (cạnh Liên kết ứng dụng, Hộp thư kết nối) — mockup đặt vậy. Hay để trong Cài đặt hệ thống?
3. **Chữ phải gõ lại khi xác nhận:** mockup dùng mã trục (`item`). Hay dùng tên trục người đọc được ("Mặt hàng")?
4. **Không nhận chủ** ở bản cài nhận (c3, bên phải): lõi chưa có action từ chối; bên giao vẫn phải "Huỷ chuyển". Có cần action từ chối riêng, hay bỏ nút này?

## 4. Dữ liệu màn cần mà lõi chưa có (nhờ lane T)

| Màn | Cần | Hiện có | Đề xuất |
|---|---|---|---|
| c1, c6 | Danh sách dòng bị cách ly của một trục, kèm `reason` và `pageOwner { instance, epoch }` | `syncReceiver.quarantine(...)` trong lõi, chưa có route | `core.sync.quarantine` (đọc, `documents:read`) — lane T đã đề nghị làm |
| c1 | Danh sách mọi trục của tenant (màn liệt kê) | `core.authority.get` đọc **một** trục | thêm `core.authority.list`, hoặc `get` nhận nhiều trục |
| c3 | Epoch bên nhận vừa công bố (đọc `meta.owner` của gói gần nhất từ bản cài đó) | chưa có action đọc | trường trong `core.sync` / hộp thư, hoặc trả kèm ở `core.authority.get` |
| c4 | Danh sách bản ghi **bên kia** (mã, id) để chạy `proposeMapping` | chưa có | đọc qua kết nối (gói danh mục) hoặc tải tệp từ bên kia — cần lane T chọn |
| c2, c5 | Số gói của trục còn chờ gửi (để báo trước `OUTBOX_NOT_DRAINED`) | lõi chỉ báo lúc kích hoạt | trả kèm ở `core.authority.get` |

## Checklist A — giao diện theo mockup

| Mục | Khung | Lớp | Trạng thái |
|---|---|---|---|
| Danh sách trục + lịch sử + băng cảnh báo cách ly | c1 | 3 | ☐ chờ duyệt mockup |
| Bước 1 đóng băng + hộp xác nhận gõ lại | c2 | 3 | ☐ |
| Bước 2 chờ bên nhận; màn "Nhận chủ" ở bên nhận | c3 | 3 | ☐ |
| Bước 3 duyệt ánh xạ (bốn nhóm, chọn chỗ trùng, nút khoá) | c4 | 3 | ☐ |
| Bước 4 kích hoạt + lỗi trong hộp | c5 | 3 | ☐ |
| Theo chủ mới (sheet trước → sau) | c6 | 3 | ☐ |
| Bốn trạng thái, nút khoá, câu cho từng lý do CONFLICT | c7 | — | ☐ |
| Điện thoại | c8 | — | ☐ |

## Checklist B — mã

| Mục | Ai | Trạng thái |
|---|---|---|
| Action đọc thiếu ở §4 | lane T | ☐ chưa yêu cầu chính thức (chờ duyệt mockup) |
| `DataAuthorityScreen` trong `@bizcity/web-shell` dùng `ui-kit` (Sheet, Confirm, State, Locked) | lane I | ☐ |
| Self-check trình duyệt đọc `core.authority.get` (chỉ đọc) | lane I | ☐ |
| Test HTTP: bốn bước trên hai bản cài thật + theo chủ mới trên bản thứ ba | lane I + T | ☐ |

## Bằng chứng

Chưa có — mới là mockup.
