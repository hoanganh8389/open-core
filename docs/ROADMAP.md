# Lộ trình Open Silk

<!-- [2026-11-29 04:41 PM Johnny Chu - Chu Hoàng Anh] TAM-NHIN — sứ mệnh, sáu thước đo thành công (kèm số đo hôm nay hoặc ghi "chưa đo"), bảy cột mốc tới 1.0 gắn vào phase / lane có sẵn. Cột mốc là ĐỀ XUẤT thứ tự, không đổi mã việc, không mở phase mới. -->

> **Đọc kèm:** [README](../README.md) · [FOUNDATION](FOUNDATION.md) · [PROGRESS](PROGRESS.md) (đang ở đâu) · [KERNEL](KERNEL.md) (làm bằng cách nào).
> **Trạng thái:** đề xuất của lane I theo chỉ đạo của chủ (2026-11-29). Thứ tự cột mốc do chủ chốt; mã việc và người làm vẫn theo checklist từng phase và [LANES](phases/LANES.md).

## 1. Sứ mệnh

**Open Silk hướng tới dân chủ hoá việc xây dựng và làm chủ phần mềm quản trị doanh nghiệp.**

Một doanh nghiệp nhỏ phải có được phần mềm của riêng mình, dữ liệu của riêng mình, mà không cần một đội IT lớn. Một người biết nghiệp vụ, có AI hỗ trợ, phải dựng được một module chạy thật. Và khi doanh nghiệp lớn lên, các phần mềm đó phải **nối được vào nhau** mà không viết lại.

**One Core — Thousands of Business Applications.**

## 2. Sáu thước đo thành công

Không đo bằng số tính năng. Đo bằng sáu con số dưới đây. Con số nào hôm nay chưa đo được thì ghi rõ "chưa đo" và cách sẽ đo.

| # | Thước đo | Hôm nay (2026-11-29) | Cách đo | Ai giữ |
|---|---|---|---|---|
| 1 | Số developer dùng Core | **chưa đo.** Người có dấu sửa trong mã lõi: 5 | lượt tải bản phát hành trên GitHub; số repo ngoài có `@bizcity/platform` trong `package.json` | chủ dự án |
| 2 | Số ứng dụng cộng đồng phát triển độc lập | **0** ngoài nhóm sáng lập. Trong nhóm: 1 app chạy trên bản phát hành (open-cake), 1 đang chuyển (open-ketoan) | danh sách ở [ECOSYSTEM](ECOSYSTEM.md); app tự khai `bizcity_app_build@1` (đề xuất) | lane R |
| 3 | Số dòng code developer không còn phải viết | module mẫu: máy chủ **177 ⇒ 78 dòng**; một màn danh mục **≈ 110 ⇒ 8 dòng**; một màn chứng từ **≈ 175 ⇒ 3 dòng** (số ước ghi rõ ở nguồn). Nợ viết tay ở app: open-cake 17 route + 8 bảng tự vẽ; open-ketoan 211 route + 108 bảng | [Scoreboard DX](scoreboard/DX.md), có bánh cóc: không được tăng | lane T |
| 4 | Số ứng dụng liên thông không phải xây lại cơ chế tích hợp | **0** qua đường chung của lõi. open-pos ⇄ open-ketoan đang nối bằng cầu riêng (open-ketoan-bridge) | số cặp app trao đổi qua feed / sổ nhận của lõi và qua được đối soát | lane T |
| 5 | Số cải tiến từ cộng đồng đưa ngược về Core | **chưa đo có hệ thống.** CHANGELOG có 1 mục ghi nguồn đóng góp; mã lõi có dấu của 4 người ngoài chủ dự án | mục "Đến từ app" trong CHANGELOG; PR nhãn `rut-len-loi` | lane R (R-CORE-10) |
| 6 | Mức tự chủ công nghệ và dữ liệu của doanh nghiệp | định tính: mã nguồn mở GPL; mỗi bản cài một CSDL riêng trên máy chủ của doanh nghiệp; nhân không phụ thuộc dịch vụ ngoài để chạy | **đề xuất** bảng kiểm 5 câu: tự cài được? tự sao lưu / khôi phục được? xuất hết dữ liệu được? đổi nhà cung cấp hạ tầng được? chạy không Internet được? | chủ dự án |

## 3. Cột mốc

Mỗi cột mốc kết thúc bằng **một thứ nhìn thấy được và kiểm được**, không phải một danh sách tính năng.

| Mốc | Tên | Thấy được gì khi xong | Việc chính (mã có sẵn) | Lane | Trạng thái |
|---|---|---|---|---|---|
| **M1** | **Nhân tách khỏi kế toán** | Lõi phát hành riêng; open-cake chạy trên bản phát hành | PHASE-004 W1–W2, 0.7.0 | R | ☑ 0.7.0 (2026-11-29) |
| **M2** | **Khai báo là có màn** | Một danh mục + một chứng từ: khai xong có API, danh sách, form, chi tiết, nhập / xuất, hoạt động — không viết React | S005-F1…F3, F7 | T | ◐ module mẫu chạy; còn `ui-kit`, `action-client`, open-cake chuyển một màn thật (F5-1) |
| **M3** | **Một lệnh là có app** | `bizcity create-app` ⇒ app chạy, đăng nhập được, có module mẫu | S004-W3-1 (`@bizcity/server`), S005-ML-2…4 (CLI, testing) | R | ☐ |
| **M4** | **App đứng riêng có danh mục** | open-cake chạy không cần kế toán mà vẫn có hàng, ĐVT, kho, đối tác từ `@bizcity/catalog`; tiền / số lượng không sai số | S005-CC-1…3, trường `decimal` / `qty` | T | ◐ PR #63 |
| **M5** | **Sợi chỉ chạy thật** | Đơn từ Cake ⇒ phiếu bán ở POS ⇒ sổ ở Kế toán, trên các CSDL riêng; tắt một app rồi bật lại không nhân đôi; bấm một mã ra cả chuỗi | PHASE-002 (S002-4a…e, ADR-0003 <!-- [2026-11-30 07:15 PM Johnny Chu - Chu Hoàng Anh] S002-4 — ADR-0003 -->), S004-W5, S004-DB, S004-CT, S005-CC-4 | T | ☐ |
| **M6** | **Mọi app trên cùng một nhân** | open-ketoan chạy trên bản phát hành của lõi, sổ không đổi một dòng; khu cách ly kế toán rời khỏi nhân | PHASE-001, 0.8 | R | ◐ phía lõi xong phần lớn |
| **M7** | **1.0 — lời hứa ổn định** | API công khai đóng băng; báo cáo tương thích máy đọc kèm mỗi bản; tài liệu "bắt đầu trong 15 phút"; Bàn soi có giao diện | S005-UC-1…2, PHASE-006 I-3…I-6, tài liệu developer | R, T, I | ☐ |

**Thứ tự đề xuất:** M2 và M4 đi song song (cùng lane T, đang chạy) → M3 (lane R, mở đường cho người ngoài dùng thử) → M5 (điểm khác biệt chính, cần M4) → M6 → M7. Bàn soi và lớp đệm (lane I) đi cạnh, không chặn mốc nào.

### Vì sao M5 là mốc quan trọng nhất

M1–M4 làm cho **một app** dựng nhanh — nhiều framework khác cũng làm được. M5 là thứ chứng minh điều Open Silk nói ở trang đầu: dữ liệu doanh nghiệp chạy xuyên suốt giữa các app mà không gộp cơ sở dữ liệu. Trước M5, đó là thiết kế. Sau M5, đó là sự thật kiểm được bằng kịch bản:

1. Cake chạy riêng, có danh mục của mình.
2. Cắm POS: đơn của Cake thành phiếu bán, có liên kết nguồn.
3. Cắm Kế toán: danh mục chuyển chủ sang kế toán, Cake và POS giữ bản chiếu.
4. Rút POS hai giờ: Cake vẫn chạy, sự kiện chờ ở outbox.
5. Cắm lại: bắt kịp, không nhân đôi, đối soát khớp.

## 4. Sau 1.0 (hướng, chưa lập kế hoạch)

- App ngành dọc do cộng đồng viết: HRM, MRP, WMS, Dashboard.
- Kho module và mẫu dựng sẵn.
- Bản hỗ trợ dài hạn.
- Bản PHP SDK cho app WordPress (open-kiot, open-pos) nói cùng hợp đồng.

## 5. Luật của lộ trình

- Cột mốc không tạo mã việc mới. Việc nào chưa có mã thì chủ lane mở trong checklist của phase.
- Một mốc chỉ "xong" khi kịch bản của nó chạy thật và có bằng chứng trong [PROGRESS](PROGRESS.md).
- Số ở §2 cập nhật mỗi lần phát hành. Không tô đẹp: chưa đo thì ghi chưa đo.
