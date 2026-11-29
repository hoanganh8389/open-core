# Open Silk — logo và màu

<!-- [2026-11-29 08:29 PM Johnny Chu - Chu Hoàng Anh] BRAND — logo do chủ dự án gửi 2026-11-29; màu đo từ chính tệp ảnh, không ước lượng -->

> Bổ sung cho [BRAND.md](../BRAND.md) §5 ("logo, màu đỏ chủ đạo — cần chủ quyết"). Tên gọi theo BRAND.md: **Open Silk** trong câu văn; chữ trong logo viết liền chữ thường `opensilk` là hình, không phải cách viết tên.

![Open Silk](opensilk-logo.png)

## Tệp

| Tệp | Mô tả |
|---|---|
| [`opensilk-logo.png`](opensilk-logo.png) | Bản gốc chủ dự án gửi, PNG 2172 × 724, nền trắng |

Chưa có: bản vector (SVG), bản nền tối, biểu tượng vuông (favicon / ảnh đại diện). Cần chủ dự án cung cấp hoặc duyệt trước khi dùng ở giao diện.

## Màu

Đo bằng cách giải nén ảnh và lấy trung bình các điểm cùng nhóm (đỏ: R > 180, G < 60, B < 60 · đen: cả ba < 60 · nền: cả ba > 235).

| Vai | Mã | Ở logo |
|---|---|---|
| Đỏ thương hiệu — "sợi chỉ đỏ" | **`#EB0710`** | đường chỉ lượn và chấm trên chữ i |
| Chữ | **`#14171A`** | chữ `opensilk` |
| Nền | `#FEFEFE` (coi như trắng) | nền |

- Đỏ `#EB0710` dùng cho điểm nhấn thương hiệu (logo, đường chỉ, chấm), **không** thay màu báo lỗi của giao diện: lỗi vẫn dùng token `--destructive` để người dùng không lẫn "thương hiệu" với "có lỗi".
- Đưa màu vào token giao diện (`docs/ui/mockup-src/tokens.css`, gói ui-kit) là việc của chủ web-shell (lane T), sau khi chủ dự án duyệt.
