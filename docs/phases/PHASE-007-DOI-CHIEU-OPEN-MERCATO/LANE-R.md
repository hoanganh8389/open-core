# PHASE-007 · Giao việc — Lane R (Module & phát hành)

<!-- [2026-11-29 08:51 PM Johnny Chu - Chu Hoàng Anh] PHASE-007 — giao việc lane R -->

> **Session nào đọc tệp này:** session mang tên **Lane R**. Đọc xong [README của phase](README.md) §4 (luật) rồi mới làm.
> **Thư mục:** `D:/projects/open-core` (như cũ). **Phát hành:** lane R vẫn là người phát hành duy nhất.

## Mục tiêu của lane trong phase này

Một developer cài lõi **từ gói đã phát hành**, dựng được app chạy riêng, thêm một module mà sổ đăng ký sinh ra giống hệt nhau ở mọi lần chạy; nâng bản không mất dữ liệu.

## Việc

| Thứ tự | Mã | Việc | Nghiệm thu |
|---|---|---|---|
| 1 | S007-G0-2 | Chạy lại bộ kiểm của lõi ở HEAD, lưu log | số test, số chặn / cảnh báo của `kiem-khung`, `standard-check`, `ma-tran --strict` ghi vào CHECKLIST · Bằng chứng |
| 2 | S007-G0-3 | Xác nhận các dòng OM01, OM02, OM18 ở [10](10-BAN-DO-OM-LANE.md) | mỗi ô có tệp + test đã chạy, hoặc sửa lại cho đúng |
| 3 | S007-R-1 | **OM01** — vòng đời module ở Open Mercato (sau khi lane A ghim nguồn) so với `defineModule` / `planModules` | phần OM01 của bảng thiếu hụt; quyết định cái gì lúc build / lúc chạy; test: sinh sổ hai lần ra **cùng kết quả**, trùng mã / vòng phụ thuộc báo lỗi có cách sửa, tắt module ⇒ route + action bị chặn ở máy chủ |
| 4 | S007-R-2 | **OM02** — app khung chạy riêng (`@bizcity/server`, `cli` theo S004-W3-1, S005-ML-3/4) | app mẫu cài bằng URL `.tgz` (không symlink), chỉ cần CSDL của nó, một trang bắt đầu nhanh, test khói trong CI |
| 5 | S007-R-3 | **OM18** — gói, SemVer, ma trận tương thích | phần OM18 của bảng thiếu hụt; đề xuất manifest tách *dải tương thích* với *bản đã cài* |
| 6 | S007-R-4 | Ma trận phiên bản + diễn tập nâng cấp / quay lui trong CI (G6) | phép thử 11 đạt; ghi rõ cái gì quay lui được, cái gì phải sửa tiến |

## Không làm

- Không dựng chợ module (OM20 hoãn).
- Không đổi tên gói `@bizcity/*`, repo, hay ID trên dây.
- Không phát hành khi chủ chưa duyệt riêng lần đó.

## Phối hợp

- **Chờ lane A:** S007-G0-1 (ghim nguồn Open Mercato) trước khi viết phần đối chiếu của R-1, R-3. Phần kiểm kê phía lõi làm được ngay.
- **Lane V cần từ R:** app khung (R-2) để chạy hai app mẫu của đường vàng. Báo ở LANES §8 khi có bản đầu.
- **Lane I cần từ R:** span yêu cầu HTTP ở `@bizcity/server` (S006-I6-3).

## Báo cáo mỗi vòng

Theo khuôn LANES §5 + đề bài §9: tệp đổi · lệnh + mã thoát · kết quả thật · thiếu sót · rủi ro · việc kế tiếp.
