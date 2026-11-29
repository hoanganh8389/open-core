# PHASE-007 · Giao việc — Lane V (Khung màn hình) — lane mới

<!-- [2026-11-29 08:51 PM Johnny Chu - Chu Hoàng Anh] PHASE-007 — giao việc lane V (mới, chờ Q-P7-1) -->

> **Session nào đọc tệp này:** session mang tên **Lane V**. Đọc [README của phase](README.md) §4 (luật) và [LANES](../LANES.md) §4, §5, §10 trước.
> **Thư mục:** worktree riêng `D:/projects/oc-v-*`; không checkout trong `D:/projects/open-core` hay worktree của lane khác.
> **Lane này mở khi chủ trả lời Q-P7-1.** Chưa có session ⇒ việc dưới đây ở lại lane T.

## Mục tiêu của lane trong phase này

Hai app nhỏ **khác ngành** (sổ tài sản, đơn xin nghỉ) dùng chung một bộ vẽ danh sách / form / chi tiết, **không chép CRUD React**. Giao diện ẩn nút không phải là phân quyền: máy chủ vẫn chặn.

## Tệp của lane

| Tệp | Quyền |
|---|---|
| `packages/web-shell/**` | lane V là chủ (nhận từ lane T) |
| `packages/action-client/**`, `packages/ui-kit/**` (mới, theo PHASE-005 · 10) | lane V là chủ; thêm gói = báo lane R (phát hành) ở LANES §6 |
| `packages/platform/src/entity/screen.ts`, `document-screen.ts` | **lane T là chủ**; lane V đề xuất thay đổi qua LANES §6 hoặc PR có lane T duyệt |
| `docs/ui/**`, `examples/**` (mới) | lane V là chủ |

## Việc

| Thứ tự | Mã | Việc | Nghiệm thu |
|---|---|---|---|
| 1 | S007-G0-3 | Xác nhận các dòng OM05, 06, 12, 19 ở [10](10-BAN-DO-OM-LANE.md) | mỗi ô có tệp + test đã chạy |
| 2 | S007-V-1 | **OM05, OM06** — đối chiếu form / sổ kiểu trường / bảng dữ liệu (sau khi lane A ghim nguồn) | phần OM05–06 của bảng thiếu hụt, so với API **đã phát hành** của web-shell, không so với mã giả trong thiết kế |
| 3 | S007-V-2 | Đường vàng: `action-client` (S005-F3-4) + hoàn thiện renderer + sổ kiểu trường (chữ, enum, tham chiếu, số / tiền, ngày, tệp) + ô chọn tham chiếu **có phân trang, theo quyền** | hai app mẫu chạy; form kiểm giống REST / MCP; trường che ở danh sách / chi tiết / lọc / xuất; ô tham chiếu không tải cả danh mục; test âm: metadata độc hại, tham chiếu vượt đơn vị, action đã tắt |
| 4 | S007-V-6 | Khe mở rộng công khai ở web-shell (gồm khe cho Bàn soi, S006-I5-2) | mã khe ổn định qua phiên bản; thứ tự ưu tiên xác định; xung đột báo lỗi; không chèn HTML thô; nâng bản khe vẫn còn |
| 5 | S007-V-3 | Saved views + thao tác hàng loạt + màn Cài đặt sinh từ registry | view theo người / tổ chức / đơn vị, không lộ chéo; thao tác hàng loạt đi qua action |
| 6 | S007-V-4 | **OM12** — đối chiếu lớp phủ / chèn khối | phần OM12; lớp phủ không thay được bất biến hay cổng kiểm |
| — | S007-V-5 | **OM19** tìm kiếm, nhập nền, báo cáo | **hoãn sau G2** |

## Không làm

- Không dựng bộ vẽ thứ hai cạnh `web-shell`; không đổi sang framework giao diện khác.
- Metadata từ máy chủ chỉ là khai báo: không `eval`, không nhận đoạn mã.
- Màu: giữ `--primary` xanh; `--brand` chỉ theo [BRAND §2](../../BRAND.md).

## Phối hợp

- **Cần từ lane R:** app khung chạy riêng (S007-R-2) để chạy hai app mẫu. Chưa có ⇒ chạy tạm trên khung test của lõi, ghi rõ.
- **Cần từ lane T:** quyền theo trường, danh sách có kiểu. Thiếu gì ghi yêu cầu ở LANES §6.
- **Lane I cần từ V:** khe gắn khối (V-6).
- **So sánh số dòng / thời gian** (có khung so với không): lane A đo (S007-A-8), lane V cung cấp hai app mẫu.

## Báo cáo mỗi vòng

Theo khuôn LANES §5 + đề bài §9.
