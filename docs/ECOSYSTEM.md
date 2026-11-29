# Hệ sinh thái Open Silk

<!-- [2026-11-29 04:41 PM Johnny Chu - Chu Hoàng Anh] TAM-NHIN — danh sách repo quanh Open-Core: ba repo nền, app đang dùng nhân, app nối qua hợp đồng, app trong kế hoạch. Phiên bản lõi ghi theo package.json đo được, không theo lời kể. -->

> **Đo lúc:** 2026-11-29 04:41 PM. Bản lõi mới nhất: **0.7.0**.
> Cột "Bản lõi" lấy từ `package.json` của app tại commit ghi bên cạnh. App chưa có cách tự công bố bản lõi đang chạy thật — hợp đồng `bizcity_app_build@1` đang được đề xuất (lane R).

## 1. Ba repo nền

| Repo | Vai | Giữ gì |
|---|---|---|
| [bizcity-platform](https://github.com/hoanganh8389/bizcity-platform) | **luật** (open-platform) | 44 chuẩn `BIZCITY-*`, schema, vector, bộ kiểm `standard-check` |
| [Open Silk](https://github.com/hoanganh8389/open-silk) (repo `open-silk`, mã app `open-core`) | **nhân** — sợi chỉ | mã `@bizcity/*`, migration của nhân, bản phát hành |
| [bizcity-open-setup](https://github.com/hoanganh8389/bizcity-open-setup) | **cấp bản cài** | tạo và quản lý site: mỗi site một CSDL PostgreSQL |

Luật cấp hệ nằm ở canon của open-hub.

## 2. App chạy trên nhân (TypeScript)

| Repo | Là gì | Bản lõi | Đo tại | Ghi chú |
|---|---|---|---|---|
| [open-cake](https://github.com/hoanganh8389/open-cake) | Open Customer Framework: CRM / chăm sóc khách đa kênh, `contact_id` là trục | **0.7.0** (tgz từ GitHub Release) | `627d8cd`, 2026-11-29 | app đầu tiên chạy trên bản phát hành của nhân. Còn 17 route và 8 bảng viết tay cần chuyển sang khai báo |
| [open-ketoan](https://github.com/hoanganh8389/open-ketoan) | Kế toán + ERP nội bộ; nơi nhân được tách ra | **chưa ghim bản phát hành** — `apps/api/package.json` ghi `@bizcity/platform` 0.1.0 (gói riêng trong repo) | nhánh `dev` @ `58c54a4`, 2026-11-29 (đọc qua GitHub) | đang chuyển theo [PHASE-001](phases/PHASE-001-OPEN-KETOAN-TREN-OPEN-CORE/README.md); ma trận tương thích với lõi: 647 import khớp, 0 lỗi kiểu mới |

## 3. App nối qua hợp đồng (chưa dùng mã nhân)

| Repo | Là gì | Tình trạng |
|---|---|---|
| open-kiot (`bizcity-open-kiot`, riêng tư) | Open Retail Transaction Framework: lõi giao dịch bán lẻ, plugin WordPress (PHP + MySQL) | **chưa khởi tạo trên Open Silk.** Nói chuyện với hệ qua hợp đồng chung; bản TypeScript trên nhân để sau |
| open-pos · open-pos-backend (riêng tư) | POS WordPress nhiều cửa hàng, mỗi cửa hàng một đơn vị kế toán | đi cùng open-ketoan qua cầu nối |
| [open-ketoan-bridge](https://github.com/hoanganh8389/open-ketoan-bridge) | Cầu nối open-pos ⇄ open-ketoan: đẩy chứng từ, nhận sự kiện | cầu riêng — sẽ thay bằng đường đồng bộ chung của nhân khi PHASE-002 xong |
| [open-crm](https://github.com/hoanganh8389/open-crm) | CRM dạng plugin PHP; open-cake là bản web của nó | chưa dùng nhân |

## 4. Trong kế hoạch — chưa có repo

open-hrm (nhân sự, chấm công, lương) · open-mrp (sản xuất) · open-wms (kho) · open-dashboard (bảng điều hành).

Các app này là hướng đi, **chưa có mã**. Chúng cần mốc M3 và M5 của [lộ trình](ROADMAP.md) để dựng nhanh và nối được.

## 5. Đưa app của bạn vào danh sách

1. Cài nhân bằng URL bản phát hành ([README › Cài](../README.md#cài)).
2. Ghim đúng một bản; ghi bản đó vào README của app.
3. Mở PR thêm một dòng vào bảng §2, kèm commit đo.

App WordPress / PHP không cần đổi ngôn ngữ: giữ đúng hợp đồng ở [bizcity-platform](https://github.com/hoanganh8389/bizcity-platform/tree/main/docs/standard) là nối được.
