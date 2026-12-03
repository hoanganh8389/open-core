<!-- [2026-12-03 08:20 PM Johnny Chu - Chu Hoàng Anh] DX-P0 — bản tiếng Việt của README.md (đổi cùng nhau) -->
# personal-assets: một yêu cầu → mockup → duyệt → app chạy thật

[English](README.md)

App mẫu đi trọn đường "app đầu tiên" trên OpenSilk: **một yêu cầu, một mockup bấm được, một lần duyệt, một app chạy trên PostgreSQL, rồi sửa tiếp mà không mất dữ liệu.**

- Yêu cầu: [request.md](request.md), một câu.
- Phần đã hiểu, giả định và câu hỏi còn mở: [scope.json](scope.json).
- Toàn bộ phần máy chủ: [module.mjs](module.mjs), gồm một `defineEntity` và một `defineScreen`.
- Bảng: [migrations/](migrations/), gồm `9101` (bản đầu) và `9102` (thay đổi sau, chỉ thêm).
- Bản ghi duyệt (ai duyệt, duyệt cái gì, kèm mã băm của thứ đã xem): [approval.json](approval.json).
- Số đo và kết quả test: [EVIDENCE.md](EVIDENCE.md).

## Chạy thử

Cần Node ≥ 22.12, pnpm 9 và PostgreSQL 16 (Docker cũng được). Chạy ở gốc repo:

```bash
pnpm install && pnpm run build

node examples/personal-assets/run.mjs preview                     # mockup, không cần CSDL → http://127.0.0.1:8140/
node examples/personal-assets/run.mjs approve --by "<tên bạn>"    # người duyệt, công cụ không tự duyệt
DATABASE_URL=postgres://postgres:dev@127.0.0.1:55600/personal_assets_dev \
  node examples/personal-assets/run.mjs dev --create-db           # app thật → http://127.0.0.1:8141/
```

## Mỗi chặng là gì, chưa là gì

| Chặng | Có | Chưa chứng minh |
|---|---|---|
| **Mockup** | Màn thật: cùng bộ vẽ web-shell, cùng metadata màn với app. Có tìm, lọc, kiểm form, chi tiết. Dữ liệu giả lấy từ `fixtures.json`, chỉ nằm trong bộ nhớ. Băng vàng ghi MOCKUP. | Không CSDL, không kiểm quyền, không tách workspace, không lưu gì. |
| **Demo chạy thật** | PostgreSQL, action REST của lõi, RLS theo workspace (vai không phải superuser), chống gửi lặp, nhật ký, tổng cộng chính xác ở CSDL. | Chưa phải bản vận hành: đăng nhập bằng một khoá dev, trang chỉ nghe 127.0.0.1. Chưa có sao lưu, triển khai, diễn tập nâng cấp. |

`dev` từ chối chạy khi:

- mockup chưa được duyệt;
- mockup đã đổi sau lần duyệt cuối (công cụ in ra phần thay đổi);
- tên CSDL không có `_dev`, `_demo` hoặc `_test`;
- `NODE_ENV=production`.

`dev` báo *chưa sẵn sàng* nếu phiên CSDL vượt được RLS.

## Vòng sửa tiếp

Yêu cầu 2: *"Thêm ngày hết hạn bảo hành và bộ lọc tài sản sắp hết bảo hành."* Thay đổi gồm:

- một trường ngày tuỳ chọn và bộ lọc trên trường đó;
- migration `9102` chỉ `ADD COLUMN … NULL`;
- một thẻ "Sắp hết bảo hành" (hết hạn trong 30 ngày tới);
- `scope.json` lên revision 2.

Mockup đổi nên phải duyệt lại. Khởi động lại thì `9102` được áp, còn dữ liệu cũ, tổng tiền và test cũ giữ nguyên.

Test và bảng đối chiếu với lộ trình: xem [README.md](README.md#tests).
