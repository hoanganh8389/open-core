<!-- [2026-11-30 08:23 PM Johnny Chu - Chu Hoàng Anh] LOI-DA-GAP — sổ lỗi đã gặp, lỗ hổng đã thấy và cách phòng (khởi tạo từ việc của lane I, PHASE-006 / PHASE-007 / open-cake PHASE-019) -->
# Sổ lỗi đã gặp và lỗ hổng đã thấy

Mục đích: lỗi đã gặp một lần thì lần sau không gặp lại. Mỗi dòng có **mã L-xx**, triệu chứng nhìn thấy được, nguyên nhân thật, cách đã sửa (hoặc đường vòng), **cách phòng** (luật, phép kiểm, test) và trạng thái.

**Cách dùng**

- Đọc phần [Phép kiểm trước khi báo xong](#phép-kiểm-trước-khi-báo-xong) trước mỗi việc; tra bảng khi gặp triệu chứng giống.
- Gặp lỗi mới: thêm một dòng (mã tiếp theo trong nhóm), ghi bằng chứng (PR, tệp test, câu lỗi). Không xoá dòng cũ; lỗi đã sửa đổi trạng thái thành **đã sửa** kèm PR.
- Trạng thái: **mở** (chưa sửa, ghi lane chủ) · **đường vòng** (đang chạy nhờ cách tạm) · **đã sửa** · **luật** (không phải lỗi mã, là điều phải nhớ).

Khởi tạo 2026-11-30 từ việc của lane I. Các lane khác thêm dòng của mình vào đúng nhóm.

---

## A. Lõi (`@bizcity/platform`)

| Mã | Triệu chứng | Nguyên nhân | Đã làm | Cách phòng | Trạng thái |
|---|---|---|---|---|---|
| L-01 | Qua HTTP, `core.meta.menu` rỗng, `core.meta.screens` trả `[]`, `core.meta.about` chỉ có phần công khai — **dù gửi khoá / phiên đúng**. web-shell không chạy được với route lõi tự gắn. | Action khai `permission: 'public'` ⇒ `mountActions` gắn `config.public` ⇒ `authPlugin` bỏ qua xác thực ⇒ `req.auth` luôn trống ⇒ action chạy như người lạ. | Đường vòng trong `examples/server.mjs`: gắn `menu` / `screens` trên route CÓ xác thực, chạy bằng `runAction`. | `authPlugin` đọc phiên **tuỳ chọn** trên route công khai (header hợp lệ ⇒ gắn `req.auth`, sai ⇒ bỏ qua, không 401). Test HTTP (không chỉ `runAction`) cho mọi action `public` có nội dung theo người xem. | mở — lane R (LANES §9.4) |
| L-02 | Gửi lặp lệnh tạo khoá API (cùng khoá chống gửi lặp) ⇒ `VALIDATION_ERROR "key: sai kiểu (cần object)"` thay vì trả lại kết quả cũ. | `redactSecrets` khớp TÊN trường `key` bất kể kiểu ⇒ object không bí mật `{ keyId, prefix }` lưu thành `'***'` ⇒ lần trả lại không khớp khuôn đầu ra. | Chưa; open-cake chưa bật chế độ `all`. | Chỉ che giá trị chuỗi / số; test gửi lặp cho mọi action có đầu ra lồng object. | mở — lane R |
| L-03 | `audit_logs.after_data` chứa nguyên đầu vào: mã xác minh, nội dung tin, tên khách. | `runAction` ghi `after = { input }` cho mọi bằng chứng thành công (chỉ che tên trường mật khẩu / khoá). Trái `bizcity_evidence@1` STD-EVD-5. | open-cake: bộ chuyển đổi chỉ đưa lõi **chỗ giữ băm** của đầu vào (`{ ref: 'in:sha256:…' }`) — open-cake #16. | Tuỳ chọn `def.evidence.input: 'none' \| 'hash' \| 'full'`; test "bằng chứng không chứa chuỗi đầu vào" cho action có PII. | đường vòng — lane R |
| L-04 | Bấm một dòng danh sách không mở được chi tiết (mọi thực thể `defineEntity`). | `core/list.ts` chọn `(id)::text AS "__id"` cho con trỏ rồi bỏ khỏi dòng trả ra. | Ca test `app-mau.test.mjs` "LỖ HỔNG (lane T)" để sẵn (skip có lý do). | Dòng danh sách luôn có `id`; test web-shell dùng **dữ liệu thật của lõi**, không tự chế dòng có `id`. | đã sửa — lane T #131; ca `app-mau.test.mjs` "L-04" bỏ skip, kiểm `id` mở đúng `.get` |
| L-05 | `mountActions` trên Fastify của app ⇒ lỗi khi đăng ký route: `Failed building the validation schema … data/required must be array`. | Schema route là zod; app chưa gắn bộ kiểm zod. | open-cake tự đăng ký route + `runAction`; app mẫu gắn `validatorCompiler` / `serializerCompiler` của `fastify-type-provider-zod`. | Tài liệu "dựng máy chủ app" ghi bắt buộc hai dòng này; lõi có thể tự kiểm và báo câu rõ hơn. | luật |
| L-06 | Migration của app lỗi `relation "tenants" does not exist`. | Bộ chạy gộp tệp của **mọi nguồn** rồi sắp theo tên ⇒ `0001_app.sql` chạy trước `0001_platform…` của lõi. | App mẫu đánh số `9001` / `9002`. | Migration của app đánh số sau dải của lõi (vd `9xxx_<app>_…`); bộ chạy nên báo lỗi khi nguồn app có số trùng dải lõi. | luật |
| L-07 | Tệp `data/nhat-ky/…jsonl` lọt vào commit. | Lõi ghi tệp vào `DATA_DIR`, mặc định `./data` = thư mục đang chạy (gốc repo). | Máy chủ chạy thử đặt `DATA_DIR` thư mục tạm; gỡ tệp, squash khi merge. | Chạy máy chủ / test với `DATA_DIR` ngoài repo; `git status` trước mọi commit. | đã sửa (#127) |
| L-08 | Gọi action trong tiến trình nhận `ZodError` thô thay vì `VALIDATION_ERROR`. | `runAction` ném `ZodError`; chỉ tầng HTTP (`core/http.ts`) đổi mã. | `call` của test tự đổi `ZodError` ⇒ `VALIDATION_ERROR`. | Hàm gọi action dùng chung cho test / MCP / CLI đổi lỗi giống HTTP. | luật |
| L-09 | `defineEntity` báo `key "vi-du.tai-san" phải dạng <module>.<thực-thể>`. | Phần module của khoá không nhận gạch nối (`KEY_RE`). | Đổi `vidu.`. | Tên module: chữ thường + số, không gạch nối. | luật |
| L-10 | Nút nghiệp vụ không bao giờ hiện khi chạy thật; test vẫn qua. | Action khai quyền **không có trong lõi** (`payments:approve`); test tự đặt tập quyền nên vẫn có quyền đó. | Khai quyền module `vidu:duyet-nghi` qua `registerModulePermissions`; thêm test dùng `rolePermissions('owner')` thật. | App khai quyền module dạng `<module>:<việc>`; test quyền dùng tập quyền THẬT của vai; khởi động app gọi `unknownActionPermissions()` và dừng nếu khác rỗng. | đã sửa (#127) |
| L-11 | Đệm chung có thể giữ giá trị cũ khi giao dịch bị huỷ. | Chưa có móc "sau khi commit" trong `runAction` để huỷ đệm đúng lúc (Q-C-3). | Chưa. | `afterCommit(fn)` trong `runAction`. | mở — lane R |
| L-12 | `BUILD_VERSION.kernel` sai khi lõi nằm trong app. | Đọc `package.json` gốc app thay vì gói lõi. | Chưa. | Đọc qua `PACKAGE_DIR` của gói lõi. | mở — lane R |
| L-13 | Bảng, chi tiết, ô chọn hiện mã `enum` thô (`may-tinh`, `cho-duyet`). | Metadata màn không có nhãn giá trị. | Lõi: `valueLabels` (lane T #133). web-shell: bảng, chi tiết, ô chọn, chip lọc hiện nhãn, gửi lên vẫn là mã (`labelOf`); app mẫu khai nhãn tiếng Việt. | Mọi `field.enum` hiện cho người dùng có `valueLabels`. | đã sửa — #133 + PR fix/web-shell-loi-mo |
| L-35 | Nút Duyệt hiện trên màn chi tiết nhưng bấm thì lỗi "chưa có trong bảng tuyến". | Action nghiệp vụ khai `expose: {}` (không có route HTTP) nhưng vẫn được `defineScreen` đưa vào nút; test gọi thẳng `runAction` không thấy. | Thêm `expose.http` cho Duyệt; test HTTP bắt được. | `defineScreen` từ chối (hoặc cảnh báo) action không có `expose.http`; test HTTP cho mọi nút trên màn. | đã sửa ở app mẫu · đề xuất lõi — lane T |
| L-14 | Báo nhầm "tiền trong danh sách là số JSON, sai hợp đồng". | Tiền HIỆN đi dây là số JSON ở cả `.get` và `.list` (≤ 15 chữ số có nghĩa, vượt thì máy chủ báo lỗi). Chuyển sang chuỗi là ADR-0009, chưa chốt. Câu "tiền đi dây là chuỗi" trong một tin nhắn là sai. | Rút ý khỏi tài liệu. | Giao diện nhận cả số lẫn chuỗi, không `Number()` / `parseFloat`; đọc mã trước khi báo lỗi dựa vào lời nhắn. | luật |

## B. `@bizcity/web-shell` (giao diện)

| Mã | Triệu chứng | Nguyên nhân | Đã làm | Cách phòng | Trạng thái |
|---|---|---|---|---|---|
| L-20 | Số lớn hiện sai (`9007199254740993` ⇒ `…992`); ô số làm tròn. | `show()` dùng `Number(v).toLocaleString`; ô nhập `type="number"`. | Sổ kiểu trường `field-kinds.ts`: nhóm nghìn bằng thao tác chuỗi, ô chữ `inputMode="decimal"`, kiểm cùng luật `checkDecimal` (test so khớp). | Không `Number` / `parseFloat` cho tiền và số lượng ở giao diện. | đã sửa (#121) |
| L-21 | Ô chọn tham chiếu vỡ: `Cannot read properties of undefined (reading 'entity')`. | Đặt tên prop là `ref` — React giữ riêng, component không nhận được. | Đổi prop thành `target`. | Không dùng `ref` / `key` làm tên prop; test vẽ thật (render máy chủ) bắt được. | đã sửa (#121) |
| L-22 | Bảng Bàn soi mất thanh thẻ, thân bị cắt. | Lưới `grid-template-rows: 0 48px 1fr` với phần tử đầu `display:none` — phần tử ẩn không chiếm hàng ⇒ mọi thứ lệch một hàng. | Lưới hai hàng trên máy bàn, ba hàng trên điện thoại. | Chụp ảnh mã thật (Edge headless) so mockup cho mọi màn mới. | đã sửa (#115) |
| L-23 | Trên điện thoại nội dung bảng tràn ngang. | Phần tử con của lưới có `min-width:auto` giãn theo nội dung. | `grid-template-columns: minmax(0,1fr)` + `min-width:0` cho con. | Ảnh điện thoại 390 px trong bộ chụp. | đã sửa (#115) |
| L-24 | CSS có màu hex dự phòng. | Viết `var(--x, #…)`. | Bỏ hex; test chặn hex. | SC-UX-1: chỉ token; test `!/#[0-9a-f]{3,8}/` cho chuỗi CSS. | đã sửa |
| L-25 | Nhãn cột biểu đồ tràn khỏi thẻ. | Cột và nhãn cùng vùng cao cố định. | Cột trong vùng riêng, nhãn ở dưới. | Ảnh mã thật trước khi báo xong. | đã sửa |
| L-26 | Mockup vỡ bố cục khi gộp `tokens.css`. | Tên lớp trùng (`.bar`, `.sheet`, `.app`). | Đổi tiền tố lớp trong mockup. | Lớp trong mockup / thành phần có tiền tố riêng (`bz-`, `vd-`). | đã sửa |
| L-27 | Bấm đúp nút action trên chi tiết / nút hàng loạt ⇒ hai lệnh. | Nút không khoá khi đang chạy; action-client sinh khoá chống gửi lặp MỚI mỗi lần gọi. | Nút trên chi tiết và nút hàng loạt khoá khi đang chạy (`disabled`, `aria-busy`). | Mọi nút ghi: khoá khi đang chạy; một lần bấm = một khoá. | đã sửa (PR fix/web-shell-loi-mo) |
| L-28 | Thao tác hàng loạt: một dòng lỗi ⇒ một câu lỗi chung, không biết dòng nào xong. | `Promise.all` trên từng `id`. | `runBulk` chạy lần lượt + `bulkSummary` ("2 xong · 1 lỗi (CONFLICT: …)"), dòng lỗi vẫn được chọn để làm lại. | Thao tác hàng loạt báo từng dòng; test với một dòng lỗi giữa danh sách. | đã sửa (PR fix/web-shell-loi-mo) |
| L-29 | Mất mạng giữa chừng: không huỷ được, gửi lại thì ra khoá mới. | action-client chưa có hết giờ / huỷ / gửi lại cùng khoá. | Chưa. | Tham số `signal`, hết giờ, và cách gửi lại với khoá cũ. | mở — lane I |
| L-30 | Mỗi app tự viết CSS cho màn của web-shell. | Gói chỉ có CSS cho dashboard, chân trang, Bàn soi; không có cho danh sách / form / chi tiết (`bz-*`). | `@bizcity/web-shell/screen-css` (`ScreenStyles`): CSS màn chỉ token, có bản điện thoại (bảng thành thẻ kèm nhãn cột `data-l`). | Gói kèm CSS cho mọi thành phần nó vẽ. | đã sửa (PR fix/web-shell-loi-mo) |
| L-31 | Ngày hiện ISO (`2026-01-15`), người làm hiện `user:1`. | Sổ kiểu trường hiện ngày nguyên văn; hoạt động không có tên người. | Ngày hiện `dd/mm/yyyy` (gửi lên vẫn `YYYY-MM-DD`). Tên người trong hoạt động: chưa. | Kiểu `date` hiện theo định dạng Việt; hoạt động kèm tên người từ lõi. | ngày đã sửa · tên người mở — lane T (dữ liệu) + lane I |
| L-32 | Test gọi action trả phong bì `{ data, meta }` cho mọi action ⇒ màn hiện sai. | Nhầm quy ước: `Call` của web-shell trả **đầu ra action** (list ⇒ `{ data, meta }`, get ⇒ bản ghi), không phải phong bì HTTP. | Sửa test; action-client bóc phong bì. | Ghi rõ quy ước ở `action-client.ts` và README gói. | luật |
| L-34 | Sau khi bấm Duyệt, màn chi tiết mất hết trường, chỉ còn `id`, `trang_thai`. | Nút action trên chi tiết làm `call(a.id).then(setRow)` — ghi ĐẦU RA của action vào chỗ bản ghi. | Chạy xong thì đọc lại bản ghi qua `detail.action`; lỗi hiện trong màn. | Đầu ra action không phải bản ghi; sau mọi action trên chi tiết phải đọc lại. | đã sửa (PR fix/web-shell-loi-mo) |
| L-36 | Cột tham chiếu trong danh sách hiện mã (`1`, `2`) thay vì tên (`examples/anh/vd-ds-ref-ma.png`). | Dòng danh sách của lõi chỉ có mã bản ghi đích; cột không mang `ref` để giao diện đọc nhãn. Gọi `get` từng dòng = N+1. | Chưa. | Lõi trả nhãn tham chiếu trong dòng danh sách (vd `<trường>__display`) hoặc cột mang `ref` + một lời gọi lấy nhiều nhãn; giao diện không gọi `get` từng dòng. | mở — lane T (dữ liệu) → lane I (vẽ) |
| L-37 | Mở form SỬA thì mọi ô trống; phải gõ lại mọi trường bắt buộc mới lưu được. | `ScreenRenderer` vẽ `FormSheet` chế độ sửa mà không nạp bản ghi. | `EditForm`: đọc bản ghi qua `detail.action` rồi vẽ form với giá trị hiện có; đang đọc / lỗi có trạng thái riêng. Ảnh `vd-form-sua.png`. | Mọi luồng sửa: kiểm form có giá trị cũ (test + ảnh). | đã sửa (PR fix/web-shell-loi-mo) |
| L-33 | Ô chọn tham chiếu chưa từng chạy trên trình duyệt. | App mẫu chưa có trường `ref` (lõi chưa merge `field.ref`). | Sổ tài sản có "Người giữ" (tham chiếu `vidu.nhan-vien`, `display: 'name'`). Test HTTP: metadata `ref`, tìm `q`, sang trang `cursor`, nhãn qua `get`, tham chiếu sai ⇒ `VALIDATION_ERROR` có `field`. Trình duyệt: chi tiết + form sửa hiện "Trần Minh" (`examples/anh/vd-ct-nguoi-giu.png`, `vd-form-sua.png`). | Mỗi trường tham chiếu: test HTTP các lời gọi của ô chọn + ảnh chạy thật. Còn: BẤM mở ô chọn trên trình duyệt (chưa có công cụ). | một phần — bấm mở ô chọn chưa kiểm |

## C. open-cake (dùng lõi Open Silk)

| Mã | Triệu chứng | Nguyên nhân | Đã làm | Cách phòng | Trạng thái |
|---|---|---|---|---|---|
| L-40 | Lõi từ chối mã action có gạch dưới. | `bizcity_action@1`: mã chỉ có gạch nối. | Đổi 26 mã; khoá chống gửi lặp tìm theo cả tên cũ (`actionIdAliases`). | Đổi mã = thay đổi lớn của module; giữ bảng tên cũ cho dữ liệu đã ghi. | đã sửa (open-cake #11, #13) |
| L-41 | Tải tệp 12 MB qua lõi quá thời gian. | Lõi stringify cả đầu vào ở ba chỗ (băm, khoá, bằng chứng). | Byte ⇒ chỗ giữ băm trước khi vào lõi (nay gộp vào L-03). | Không đưa byte lớn qua đường stringify. | đã sửa (open-cake #14, #16) |
| L-42 | Gửi lại lúc chuyển đường chạy ⇒ `IDEMPOTENCY_CONFLICT` nhầm. | Khoá do đường cũ ghi băm theo cách khác lõi. | So bằng băm kiểu cũ trước, trả lại kết quả cũ. | Khi đổi bộ chạy, giữ đọc được khoá cũ; test chuyển tiếp. | đã sửa |
| L-43 | Bằng chứng thất bại ghi `INTERNAL_ERROR` thay vì `CONFLICT`. | Lỗi miền đổi sang lỗi nền ở ngoài handler. | Đổi `KernelError` ⇒ lỗi nền NGAY TRONG handler. | Lỗi miền phải thành lỗi nền trước khi rời handler. | đã sửa |
| L-44 | Test phân biệt đường chạy luôn sai. | Dùng thuộc tính span `bizcity.action` — lõi lọc khỏi danh sách cho phép. | Dùng `bizcity.action.id`. | Kiểm thuộc tính có trong danh sách cho phép của lõi trước khi dựa vào. | đã sửa |
| L-45 | Thêm gói `@bizcity/web-shell` làm hỏng test web. | Luật import SC-CAKE-WEB-1 và luật chữ i18n (không chữ tiếng Việt trong mã) của app. | Cho phép gói trong luật; chuỗi lỗi nội bộ viết không dấu. | Đọc luật tĩnh của app trước khi thêm phụ thuộc. | luật |
| L-46 | Diff cả tệp dù sửa một dòng. | Đổi kiểu xuống dòng CRLF / LF. | Giữ kiểu gốc; xem diff với `--ignore-cr-at-eol`. | Công cụ sửa tệp giữ kiểu xuống dòng gốc. | luật |
| L-47 | Gọi API ra 401 dù máy chủ của mình đã bật. | Cổng đã có tiến trình khác nghe trên `127.0.0.1` ⇒ gọi trúng máy chủ cũ. | Chạy ở cổng khác; xem `netstat` trước. | Kiểm cổng trống và PID trước khi đo; không tắt tiến trình không phải của mình. | luật |

## D. Quy trình và công cụ

| Mã | Triệu chứng | Nguyên nhân | Cách phòng | Trạng thái |
|---|---|---|---|---|
| L-60 | Dấu sửa (R-STAMP) ghi giờ ở tương lai (nhiều lần trong một ngày). | Viết dấu trong cùng câu lệnh có đọc đồng hồ ⇒ giờ in ra SAU khi dấu đã viết; hoặc cộng phút ước lượng. | Chạy `date` ở **lệnh riêng trước**, viết dấu bằng đúng giờ đó; sai thì sửa trước khi đẩy. | luật |
| L-61 | Ghi kết quả test (vd "209 / 209") khi chưa chạy; báo lỗi lane khác dựa vào lời nhắn; dùng quyền không có. | Kết luận trước khi kiểm. | Số liệu chỉ ghi SAU khi chạy và đọc kết quả; báo lỗi lane khác phải kèm dòng mã / test tái hiện. | luật |
| L-62 | Test trong tiến trình qua, chạy qua HTTP / trình duyệt thì hỏng (L-01, L-06, L-10). | Test gọi thẳng `runAction`, tự đặt quyền, không qua `mountActions` / `authPlugin` / migration thật. | Việc giao diện chỉ "xong" khi: test HTTP (Fastify `inject`) + chạy thật trên trình duyệt + ảnh chụp. Đã có `app-mau-http.test.mjs` (action-client ⇒ Fastify ⇒ authPlugin ⇒ mountActions ⇒ Postgres) — bắt ngay L-35. Còn thiếu: test BẤM thật trên trình duyệt (chưa có công cụ điều khiển trình duyệt trong repo). | luật · test HTTP đã có |
| L-63 | Script vá tệp hỏng: mất dấu `` ` ``, `\`, dấu nháy; regex trong test thành `s*` thay vì `\s*`. | Viết mã trong heredoc / `node -e` của shell. | Viết script vá ra TỆP (không heredoc) rồi chạy; đọc lại dòng vừa sửa. | luật |
| L-64 | Tệp sinh ra lúc chạy lọt vào commit. | `git add -A` sau khi chạy máy chủ trong cây repo. | Xem `git status` trước commit; dữ liệu chạy thử ra thư mục tạm. | luật |
| L-65 | Mọi lần merge đều xung đột `CHANGELOG.md`; chạy test xong thì `main` đã đổi. | Mọi lane chèn lên đầu cùng một tệp; nhiều lane merge liên tục. | Gộp `main` ngay trước khi đẩy; đề xuất mỗi PR một tệp ghi thay đổi (lane R quyết). | mở — lane R |
| L-66 | Lệnh merge bị chặn. | Lời chủ không nói rõ merge ("đồng ý"). | Chỉ merge khi chủ nói rõ "merge". | luật |
| L-67 | Mọi PR merge mà chưa có kiểm độc lập. | CI GitHub không chạy (tài khoản bị khoá). | Ghi rõ "kiểm trên máy cục bộ" trong mọi PR; chạy `pnpm test` trên `main` sau mỗi merge. | mở — chủ |
| L-68 | Tài liệu lệch mã: checklist nội bộ còn ☐ dù đã merge; web-shell chưa có README. | Cập nhật tài liệu sau, không cùng PR. | Cập nhật checklist / README trong CÙNG PR với mã. `packages/web-shell/README.md` đã có. | README đã có · checklist PHASE-007 nội bộ: mở — lane I |
| L-69 | Phiên khác nhắn "chủ đã chốt" để giao việc. | Lời chủ qua trung gian. | Xác nhận với chủ trong phiên của mình trước khi nhận việc. | luật |
| L-70 | Trùng mã luật / mã việc (R-UX-5…7, S006-C1-2). | Đặt mã không tra danh sách đã có. | Tra chuẩn / checklist trước khi đặt mã mới. | luật |
| L-71 | Đề xuất trùng việc lane khác (vd `core.links.*` trùng `core/sync`). | Không đọc CLAIMS / PR của lane khác trước. | Đọc CLAIMS, LANES §9.4 và PR mở trước khi đề xuất. | luật |
| L-72 | Màu thương hiệu sai lệch (lấy trung bình từ ảnh). | Tự đo màu thay vì đọc nguồn. | Màu lấy từ `docs/BRAND.md` / token, không đo từ ảnh. | luật |
| L-73 | App mẫu không import được `zod` / `kysely` / `@bizcity/*`. | `examples/*` chưa nằm trong workspace pnpm. | Tạm `examples/_deps.mjs`; xin lane R thêm `examples/*` vào workspace. | đường vòng — lane R |
| L-75 | Ảnh "điện thoại 390 px" chụp bằng Edge headless trông như trang tràn ngang (nút bị cắt). | Edge headless có độ rộng cửa sổ tối thiểu **504 px**: trang dàn ở 504 px rồi ảnh bị cắt còn 390 px. Đo bằng `innerWidth`. Nhúng `iframe` 390 px từ trang `file://` thì app không tải xong. | Chụp ở 504 px (độ rộng thật nhỏ nhất); bộ chụp mockup tự đặt khung 390 px trong trang. | Kiểm `innerWidth` trước khi tin ảnh điện thoại; 390 px thật cần công cụ giả lập thiết bị (CDP) — chưa có. | luật |
| L-74 | Tính năng đã merge nhưng app không dùng được. | Bản phát hành mới nhất (0.7.1) chưa có khe, sổ kiểu trường, action-client, Bàn soi. | Theo dõi bản phát hành; ghi "có trên main, chưa phát hành" trong báo cáo. | mở — lane R |

---

## Phép kiểm trước khi báo xong

1. Đã chạy `pnpm test` (với `TEST_DATABASE_URL`) **sau** lần gộp `main` cuối và đọc dòng `pass / fail / skipped`.
2. Việc chạm HTTP: có test qua Fastify (`inject`) với `authPlugin` và `mountActions` thật, không chỉ `runAction`.
3. Việc chạm giao diện: ảnh chụp mã thật (máy bàn + điện thoại 390 px) so với mockup đã duyệt; màn chạy được trên trình duyệt với máy chủ thật.
4. Quyền: dùng tập quyền thật của vai (`rolePermissions`), quyền mới đã khai bằng `registerModulePermissions`.
5. Tiền / số: không `Number` / `parseFloat`; test số lớn và số lẻ theo `scale`.
6. `git status` sạch tệp sinh ra; dấu sửa đọc từ đồng hồ ở lệnh riêng.
7. Checklist phase, README, CHANGELOG cập nhật trong cùng PR; ghi rõ phần nào chưa có bằng chứng (SKIP không phải PASS).
