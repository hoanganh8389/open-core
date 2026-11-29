# PHASE-007 · Giao việc — Lane T (Dữ liệu & sợi tơ)

<!-- [2026-11-29 08:51 PM Johnny Chu - Chu Hoàng Anh] PHASE-007 — giao việc lane T -->

> **Session nào đọc tệp này:** session mang tên **Lane T**. Đọc [README của phase](README.md) §4 (luật) trước.
> **Thư mục:** chỉ worktree `D:/projects/oc-*`; không checkout trong `D:/projects/open-core`.
> **Đổi so với trước:** phần màn hình (`web-shell`, `action-client`, `ui-kit`) chuyển sang **lane V** khi lane V có session. Lane T giữ L2 (thực thể, action, quyền, truy vấn) và L3 (danh mục, chứng từ, đồng bộ).

## Mục tiêu của lane trong phase này

Chứng minh điểm khác biệt của lõi: **ba app, ba cơ sở dữ liệu, một sợi tơ** — có test cho trùng lặp, sai thứ tự, ngắt mạng, chuyển chủ. Song song: mọi đường vào (REST, MCP, nhập, giao diện) đi qua **một** cổng action với cùng quyền và cùng phép kiểm.

## Việc

| Thứ tự | Mã | Việc | Nghiệm thu |
|---|---|---|---|
| 1 | S007-G0-3 | Xác nhận các dòng OM03, 04, 07, 08, 11, 14, 15, 17, 22 ở [10](10-BAN-DO-OM-LANE.md) | mỗi ô có tệp + test đã chạy |
| 2 | S007-T-6 | **OM22** — ma trận định danh + chủ dữ liệu; vector hợp đồng **trước khi viết mã** (chạy từ G0, không chờ G3) | bảng: trục × app × ai ghi × ID nào đi trên dây; vector đặt cạnh `ulid.vectors.json`; phần OM22 của bảng thiếu hụt |
| 3 | S007-T-8 | Bộ test âm cho một đường action | huỷ giao dịch ⇒ không có dòng outbox; hai chuyển trạng thái đồng thời ⇒ một thắng; lệnh trùng khoá khác thân ⇒ từ chối; thu quyền có hiệu lực; vượt đơn vị bị chặn; gọi qua MCP không lách được |
| 4 | S007-T-1 | **OM03, OM04** — đối chiếu thực thể / trường tuỳ biến / cửa CRUD | phần OM03–04 của bảng thiếu hụt; việc còn lại gắn vào S005-F1-2…4, F2-1…3 |
| 5 | S007-T-2 | **OM07, OM08, OM17** — lệnh, quyền, workflow | phần OM07 / 08 / 17; nêu rõ *hoàn tác* khác *đảo bút toán*; không có hoàn tác cho sổ đã ghi |
| 6 | S007-T-3 | Tiền / số lượng chính xác | báo cáo `field.money` đọc ra `Number` ở đâu; đề xuất hợp đồng thập phân + vector. **Dừng ở đề xuất** — đổi schema công khai cần chủ duyệt |
| 7 | S007-T-10 | Sổ nhận + feed + con trỏ + đối soát (S004-W5-1…4, DB-1…3) | giữ số migration ở CLAIMS trước; mỗi mảnh một PR có test PG thật |
| 8 | S007-T-11 | Chuyển chủ dữ liệu (S004-DB-4) | đóng băng → rút → ánh xạ → duyệt → epoch → kích hoạt; ghi bằng epoch cũ bị từ chối |
| 9 | S007-T-7 | E2E ba tiến trình, ba CSDL | kịch bản đề bài §5.6 chạy được; **ghi rõ là fixture**; không truy cập chéo CSDL, không cần dịch vụ trung tâm |
| 10 | S007-T-4, T-9 | **OM11** — kế hoạch đo rồi mới làm lọc trên trường mở rộng | đo 10k / 100k / 1m, ghi p50 / p95 / p99 + `EXPLAIN (ANALYZE, BUFFERS)`; chỉ thêm phép chiếu khi số đo đòi |
| 11 | S007-T-5 | **OM14, OM15** — đối chiếu sự kiện / tích hợp | phần OM14–15; tách *bộ nối nhà cung cấp* khỏi *giao thức chủ dữ liệu* |

## Không làm

- Không tuyên bố "đúng một lần" trên toàn mạng, không ACID xuyên app.
- Không JOIN chéo CSDL, không ghi thẳng CSDL app khác, không ai tự giành quyền ghi khi bên kia ngắt mạng.
- Không tạo bảng `records` chung cho sổ / tồn kho khối lượng lớn.
- Không đổi định danh trên dây (ADR-0008) hay chủ dữ liệu (ADR-0002) khi chưa có ADR mới được duyệt.

## Phối hợp

- **Lane I chờ từ T:** T-10 (sổ nhận, feed) để làm khối Đồng bộ trên Bàn soi (S007-I-5).
- **Lane V cần từ T:** quyền theo trường + truy vấn có kiểu để form / danh sách dùng; lane V không tự viết phép kiểm quyền ở giao diện.
- **Lane R:** S005-CC-4 cần mẫu feed kế toán (đã ghi ở LANES §6).

## Báo cáo mỗi vòng

Theo khuôn LANES §5 + đề bài §9.
