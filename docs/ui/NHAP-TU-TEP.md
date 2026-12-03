# Nhập từ tệp: chọn tệp, ghép cột, chạy thử, ghi (S005-F8-3 giao diện)

<!-- [2026-12-03 10:41 PM Johnny Chu - Chu Hoàng Anh] S005-F8-3 giao diện — tài liệu giao diện trước: mockup n1…n6 chờ chủ duyệt; lõi nhập đã merge ở #278 -->

**Mockup (chờ chủ duyệt):** [`mockup-src/nhap-tu-tep.html`](mockup-src/nhap-tu-tep.html). Mở `#n1` … `#n6` để xem từng khung.
Ảnh: [n1 chọn tệp](mockup-shots/n1-nhap-chon-tep.png) · [n2 ghép cột](mockup-shots/n2-nhap-ghep-cot.png) · [n3 chạy thử](mockup-shots/n3-nhap-chay-thu.png) · [n4 kết quả](mockup-shots/n4-nhap-ket-qua.png) · [n5 bốn trạng thái](mockup-shots/n5-nhap-bon-trang-thai.png) · [n6 điện thoại](mockup-shots/n6-nhap-dien-thoai.png).

**Người đọc:** chủ (duyệt mockup, trả lời Q-N-1 … Q-N-4) và lane I (làm màn sau khi duyệt).

## 1. Vì sao

Lõi nhập đã xong ở #278 nhưng web-shell chưa có màn: người dùng chỉ nhập được qua API. Khung f4 (mockup web-shell, duyệt 2026-11-28) mới vẽ bước chạy thử, chưa vẽ chọn tệp, ghép cột và các trạng thái. Lõi đã có đủ đường:

- `<entity>.import` (POST `<path>/import`): nhận `rows` **hoặc** `file` (`{ format: csv | xlsx, content }`, xlsx dạng base64), `mapping` (trường ⇒ tiêu đề trong tệp, `""` = bỏ trường), `dryRun` (mặc định `true`). Trả `ok` (số dòng hợp lệ), `errors` (`row`, `field`, `message`), `written`, `columns` (`field`, `label`, `header`, `source`: `mapping` · `auto` · `none`, `required`), `unmatched` (tiêu đề không dùng), `preview` (20 dòng đầu hợp lệ).
- Có lỗi ⇒ **không ghi dòng nào**. Thiếu cột bắt buộc ⇒ `VALIDATION_ERROR` "Tệp thiếu cột: … — đổi tiêu đề cột trong tệp hoặc ghép cột tay" (`details.missing`). Tệp hỏng ⇒ `VALIDATION_ERROR` có `details.reason`: `not_zip`, `encrypted`, `too_large`, `too_many_rows`, `too_many_cols`, `no_sheet`, `bad_xml`.
- Trần: 5 000 dòng, 200 cột, 8 MB. Quyền: quyền ghi của thực thể; cột nhạy cảm cần thêm quyền xem cột đó.
- `<entity>.import-template` (GET): tệp mẫu `.xlsx`, tiêu đề là nhãn trường, cột bắt buộc có `*` (dấu `*` được bỏ khi nhập lại).
- Nhập **chỉ thêm mới**: dòng trùng mã với bản ghi đã có ⇒ lỗi của dòng đó (không cập nhật).

## 2. Các khung

Luồng có đúng **bốn bước** (R-LEAN-4): ① Chọn tệp · ② Ghép cột · ③ Xem trước + chạy thử · ④ Ghi. Một thanh bước ở đầu sheet; bước chưa tới bị khoá.

| Khung | Nội dung |
|---|---|
| n1 | Danh sách có nút **"Nhập…"** (chỉ khi thực thể có `<entity>.import`). Sheet "Nhập <thực thể> từ tệp", bước ①: nêu rõ **nhập vào sổ nào**, vùng kéo thả + "Chọn tệp…" (.xlsx, .csv), ba ô giới hạn (5 000 dòng · 200 cột · 8 MB), liên kết **"Tải tệp mẫu"**, nhắc Excel có mật khẩu và số không đoán định dạng. |
| n2 | Bước ②: bảng **trường của sổ ⇒ cột trong tệp**. Mỗi dòng một ô chọn liệt kê tiêu đề của tệp; nhãn cách ghép: **tự khớp** · **ghép tay** · **bỏ qua** (chỉ trường không bắt buộc) · **thiếu** (bắt buộc, chưa có cột). Cột bắt buộc có `*`, không có "Bỏ qua". Khung bên: **"Cột trong tệp không dùng"** (`unmatched`). Thiếu cột bắt buộc ⇒ lỗi trong sheet (câu của lõi + cách sửa + mã), nút "Tiếp" khoá. |
| n3 | Bước ③ (`dryRun: true`): ba số (dòng hợp lệ · dòng lỗi · đã ghi = 0), **bảng lỗi theo dòng + trường + câu**, tải danh sách lỗi `.csv`, **xem trước 20 dòng đầu** (`preview`). Còn lỗi ⇒ nút "Ghi N dòng — sửa M lỗi trước" khoá và câu **"Có lỗi thì không ghi dòng nào"**. Không lỗi ⇒ nút "Ghi N dòng". |
| n4 | Bước ④ (`dryRun: false`): "Đã ghi N <thực thể>." Danh sách phía sau **tải lại**, lọc các dòng vừa tạo (Q-N-4); nút "Xem N dòng vừa nhập" · "Nhập tệp khác". |
| n5 | Bốn trạng thái: **đang đọc tệp** (thanh tiến độ, "chưa ghi gì", Huỷ) · **tệp hỏng** (câu của lõi theo `reason` + cách sửa + mã) · **không có quyền** (nút "Nhập…" khoá, rê chuột thấy quyền cần; cột nhạy cảm) · **tệp rỗng** (không có dòng dưới tiêu đề; dòng trống giữa tệp không tính lỗi). |
| n6 | Điện thoại 390 px: mỗi bước một sheet đáy, thanh bốn vạch; ghép cột thành thẻ xếp dọc; lỗi thành thẻ; nút chính ở trên, cao 44 px. |

## 3. Câu chờ chủ

| Mã | Câu | Đề xuất |
|---|---|---|
| Q-N-1 | Có nhớ cách ghép cột cho lần nhập sau không? | **Có, theo người + thực thể**, trong user meta (bảng `user_meta_values` sẵn có): khoá lõi mới `bizcity.import.mappings` kiểu json, đăng ký như `bizcity.list.saved_views`, giá trị `{ "<entity>": { "<trường>": "<tiêu đề>" } }`. Lần sau tệp có cùng tiêu đề thì ghép sẵn (nhãn "ghép tay"); tiêu đề không còn trong tệp thì bỏ, quay về tự khớp. Không dùng chung cho đơn vị (tránh một người ghép sai làm hỏng của người khác). |
| Q-N-2 | Có cho ghi phần dòng đúng và bỏ dòng lỗi không? | **Không** — giữ đúng hợp đồng lõi "có lỗi thì không ghi dòng nào". Ghi một nửa tệp dễ làm sổ lệch mà không ai biết dòng nào thiếu. Người dùng sửa trong tệp, chạy thử lại (cách ghép được giữ). |
| Q-N-3 | Tệp trên 5 000 dòng? | **Báo giới hạn ngay ở bước ①** (lỗi `too_many_rows` + cách sửa: chia tệp). Nhập lớn bằng việc nền (`defineJob`) làm sau, mục riêng của S005-F8-3. |
| Q-N-4 | f4 (2026-11-28) vẽ "cập nhật theo mã"; lõi hiện **chỉ thêm mới** (trùng mã ⇒ lỗi). Và sau khi ghi, danh sách lọc "các dòng vừa nhập" bằng gì? | **Đợt này chỉ thêm mới**, đúng lõi; cập nhật theo mã là quyết định riêng sau (cần quy tắc trường nào được ghi đè). Lọc sau khi ghi bằng **"tạo từ <thời điểm ghi> · bởi tôi"** trên cột sẵn có của danh sách, không thêm cột "lô nhập". |

## Checklist A — giao diện theo mockup

| Mục | Khung | Lớp cài đặt | Trạng thái |
|---|---|---|---|
| Nút "Nhập…" trên danh sách (có `<entity>.import`; thiếu quyền ghi ⇒ khoá + quyền cần) | n1, n5 | 1 | ☐ |
| Sheet + thanh bốn bước (bước chưa tới khoá) | n1…n4 | 1 | ☐ |
| Bước ①: kéo thả / chọn tệp .xlsx .csv · giới hạn · "Tải tệp mẫu" (`<entity>.import-template`) | n1 | 1 | ☐ |
| Bước ②: bảng trường ⇒ cột, nhãn tự khớp / ghép tay / bỏ qua / thiếu, `*` bắt buộc, "Cột trong tệp không dùng" | n2 | 1 | ☐ |
| Bước ②: lỗi thiếu cột trong sheet (câu + cách sửa + mã), nút "Tiếp" khoá | n2 | 1 | ☐ |
| Bước ③: ba số · bảng lỗi theo dòng + trường · tải lỗi .csv · xem trước 20 dòng · nút ghi khoá khi còn lỗi | n3 | 1 | ☐ |
| Bước ④: "Đã ghi N", danh sách tải lại + lọc dòng vừa tạo, "Nhập tệp khác" | n4 | 1 | ☐ |
| Bốn trạng thái: đang đọc · tệp hỏng theo `reason` · không có quyền · tệp rỗng | n5 | 1 | ☐ |
| Điện thoại: sheet đáy từng bước, thẻ ghép cột / lỗi, nút 44 px | n6 | 1 | ☐ |

## Checklist B — mã

| Mục | Trạng thái |
|---|---|
| Phần thuần (`import-model.ts` ở web-shell): đọc tệp thành base64 + `format` theo đuôi, dựng `mapping` từ bảng ghép, trạng thái bước, câu lỗi theo `reason` / mã lõi | ☐ |
| Ghép cột khi lõi báo thiếu cột: lõi trả thêm tiêu đề của tệp trong `details` (hiện chỉ có `details.missing`) để màn dựng ô chọn mà không tự đọc xlsx ở trình duyệt | ☐ (lane T, nhỏ) |
| Gọi `<entity>.import` với `dryRun: true` ở bước ②③, `dryRun: false` ở bước ④ (cùng `Idempotency-Key` cho một lần ghi); `<entity>.import-template` cho tệp mẫu | ☐ |
| Q-N-1: khoá `bizcity.import.mappings` (đăng ký lõi) + đọc / ghi qua `core.me.meta.*` | ☐ (chờ chủ) |
| Test HTTP trên app mẫu: tệp đúng ⇒ ghi N; tệp thiếu cột ⇒ lỗi + ghép tay qua; dòng lỗi ⇒ không ghi; tệp hỏng / rỗng / thiếu quyền ⇒ trạng thái đúng | ☐ |
| `docs/tools/nhap-tu-tep.selfcheck.js` (chỉ đọc): nút "Nhập…" khớp quyền ghi, tệp mẫu tải được, thanh bước đủ bốn; SKIP khi thực thể không có import | ☐ |

## Bằng chứng

- Lõi: #278 — `entity-import-file.test.mjs` 5 / 5 trên Postgres thật; đọc tệp do Excel thật lưu.
- Mockup n1…n6: chụp bằng Edge headless từ `mockup-src/nhap-tu-tep.html` (`?one#nX`, khung 1400 × 900; n6 vẽ ba điện thoại 390 px trong khung).
