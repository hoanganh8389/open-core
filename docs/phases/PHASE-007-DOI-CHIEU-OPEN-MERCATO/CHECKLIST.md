# PHASE-007 — Checklist

<!-- [2026-11-29 08:51 PM Johnny Chu - Chu Hoàng Anh] PHASE-007 — checklist theo cổng G0–G6 và theo lane; việc đã có mã ở phase khác chỉ dẫn chiếu, không chép trạng thái. -->

> Ký hiệu: ☐ chưa làm · ◐ đang làm · ☑ xong có bằng chứng · ⛔ bị chặn. Chỉ đánh ☑ khi có lệnh + kết quả thật ở mục Bằng chứng.
> Cột **Dựa trên** là mã việc ở phase khác: trạng thái của nó xem ở checklist phase đó. Việc S007 xong **không** tự đóng việc gốc.
> Mỗi lane chỉ sửa dòng của mình.

## G0 — Mốc (chưa đổi mã)

| Mã | Việc | Lane | Dựa trên | Trạng thái |
|---|---|---|---|---|
| S007-G0-1 | Ghim Open Mercato: remote chính thức, SHA, tag bản ổn định + SHA `main`, ngày, giấy phép tại commit; phạm vi sẽ đọc. Ra `docs/research/open-mercato/source-map.md` (khung) | A | đề bài §3.1 | ☐ |
| S007-G0-1b | Soát giấy phép + ranh giới Enterprise của Open Mercato: gói nào giấy phép gì, nhóm nào chỉ học nguyên lý / được chuyển thể / được dùng lại | A | đề bài §3.1 mục 4 | ☐ |
| S007-G0-2 | Chạy lại bộ kiểm của lõi ở HEAD, lưu log: `pnpm test` có CSDL, `standard-check`, `ma-tran --strict`; ghi số vào Bằng chứng | R | đề bài §8 G0 | ☐ |
| S007-G0-3 | Mỗi lane xác nhận cột "Lõi đã có" của mình ở [10](10-BAN-DO-OM-LANE.md): đổi `C/T` thành `R` (đã chạy) hoặc sửa cho đúng | R · T · V · I · A | — | ☐ |

## G1 — Nghiên cứu + thiết kế (mỗi mục: nguồn, vòng đời, thiếu hụt + quyết định, PR / spec + test)

| Mã | Việc | Lane | OM | Dựa trên | Trạng thái |
|---|---|---|---|---|---|
| S007-R-1 | Vòng đời một module: khai → sinh sổ → nạp → gắn API → quyền → migration → bật → nâng cấp / tắt. Cái gì lúc build, cái gì lúc chạy; DAG phụ thuộc, trùng mã, thiếu phụ thuộc | R | OM01 | S005-ML-1, ML-2 | ☐ |
| S007-T-1 | Thực thể + trường tuỳ biến + cửa CRUD: cách lưu thật của OM theo từng thực thể; đối chiếu `defineEntity` / `extendEntity` / ghi sinh | T | OM03, OM04 | S005-F1-2…4, F2-1…3 | ☐ |
| S007-T-2 | Một lệnh đi tới giao dịch + sự kiện; hoàn tác khác đảo bút toán; quyền theo trường / truy vấn; chuyển trạng thái | T | OM07, OM08, OM17 | — | ☐ |
| S007-T-6 | Khoảng trống liên tục: OM thật sự hỗ trợ gì về định danh / chủ dữ liệu / vòng đời xuyên app; ma trận định danh + chủ; vector hợp đồng | T | OM22 | NC-008, ADR-0002, ADR-0008 | ☐ |
| S007-V-1 | Form, sổ kiểu trường, bảng dữ liệu, saved views: đối chiếu với `defineScreen` + web-shell bản đã phát hành | V | OM05, OM06 | S005-F3-1…3 | ☐ |
| S007-A-3 | Bộ định tuyến việc: AGENTS gốc gọn + AGENTS theo thư mục; ví dụ tra được; tra API công khai | A | OM09 | S005-BX-3 | ☐ |
| S007-A-4 | Skill + quy trình kiểm: danh sách skill (đề bài §5.7), cổng người duyệt cho quyết định được bảo vệ | A | OM10 | — | ☐ |
| S007-T-4 | Truy vấn lai: bảng vật lý / JSONB / giá trị trường / phép chiếu; **kế hoạch đo trước**, chưa thêm chỉ mục | T | OM11 | S005-F1-3 | ☐ |
| S007-V-4 | Lớp phủ / chèn khối: mã khe, thứ tự ưu tiên, xung đột; không thay cổng kiểm | V | OM12 | S006-I5-2 | ☐ |
| S007-I-2 | Cache, cài đặt, lưu trữ: vùng tên, huỷ sau commit, phạm vi quyền | I | OM13 | S006-C*, ADR-0007 | ☐ |
| S007-T-5 | Sự kiện, hàng đợi, tích hợp: bền, thử lại, ranh giới giao dịch; phân biệt bộ nối nhà cung cấp với giao thức chủ dữ liệu | T | OM14, OM15 | S004-W5-1…4, DB-1…3 | ☐ |
| S007-I-1 | Chẩn đoán / sức khoẻ runtime: chỉ dev, che dữ liệu, phân loại sự cố | I | OM16 | S006-I* | ☐ |
| S007-R-3 | Gói, SemVer, ma trận tương thích, diễn tập migration + quay lui | R | OM18 | S005-UC-1, UC-2, S004-W1-10 | ☐ |
| S007-A-6 | Điều phối agent (Cezar): chỉ đánh giá khả năng nối với công cụ đang có; không dựng bộ điều phối mới | A | OM21 | — | ☐ |
| S007-A-7 | Ghép `gap-matrix.md` (đủ OM01–22, không còn `...`) + `implementation-plan.md` từ phần của các lane | A | tất cả | — | ☐ |

## G2 — Đường vàng

| Mã | Việc | Lane | Dựa trên | Trạng thái |
|---|---|---|---|---|
| S007-R-2 | App khung chạy riêng: ghim bản lõi, CSDL cục bộ, module tối thiểu, một trang bắt đầu nhanh; **cài từ gói đã phát hành**, không symlink workspace | R | S004-W3-1, S005-ML-3, ML-4 | ☐ |
| S007-V-2 | `action-client` + hoàn thiện renderer danh sách / form / chi tiết + sổ kiểu trường + ô chọn tham chiếu có phân trang; hai app mẫu khác ngành (sổ tài sản, đơn xin nghỉ) không chép CRUD | V | S005-F3-2…4, S003-12 | ☐ |
| S007-T-3 | Tiền / số lượng chính xác: soát `field.money` đọc ra `Number`; đề xuất hợp đồng thập phân + vector. **Đổi schema công khai cần chủ duyệt** | T | R-MONEY, đề bài §5.2 | ☐ |
| S007-T-8 | Bộ test âm một đường action: huỷ giao dịch ⇒ không có outbox; chuyển trạng thái đồng thời; lệnh trùng; thu quyền; vượt đơn vị; gọi qua MCP để lách | T | đề bài §5.4 | ☐ |

## G3 — Bộ máy ứng dụng

| Mã | Việc | Lane | Dựa trên | Trạng thái |
|---|---|---|---|---|
| S007-T-9 | Lọc / sắp / xuất trên trường mở rộng bằng biểu thức Kysely có kiểu; đo 10k / 100k / 1m theo kế hoạch T-4; chỉ thêm phép chiếu khi số đo đòi | T | S005-F1-3 | ☐ |
| S007-V-3 | Saved views theo người / tổ chức / đơn vị + thao tác hàng loạt qua action; màn Cài đặt sinh từ registry | V | S005-F8-2, F6-1 | ☐ |
| S007-V-6 | Khe mở rộng công khai ở web-shell (gồm khe cho Bàn soi) + test "nâng cấp vẫn còn, không lách cổng kiểm" | V | S006-I5-2 | ☐ |
| S007-I-3 | Cô lập cache + trace giữa đơn vị / instance (phép thử 6, phần của lane I) | I | S006-I2-2, C1-* | ☐ |

## G4 — Sợi tơ

| Mã | Việc | Lane | Dựa trên | Trạng thái |
|---|---|---|---|---|
| S007-T-10 | Sổ nhận + feed + con trỏ + đối soát theo hợp đồng `bizcity_sync@1` | T | S004-W5-1…4, DB-1…3 | ☐ |
| S007-T-11 | Chuyển chủ dữ liệu: đóng băng, rút, ánh xạ, duyệt, epoch, kích hoạt | T | S004-DB-4, ADR-0002 | ☐ |
| S007-T-7 | E2E ba tiến trình, ba CSDL (ghi rõ *fixture*): tạo hàng + chứng từ cục bộ → nối kế toán → đổi mã → đồng bộ → bán → sự kiện kế toán; ngắt mạng, trùng, sai thứ tự, epoch cũ, lệch phiên bản schema, sập sau commit | T | S005-CC-4, S004-W4-4 | ☐ |

## G5 — Bàn soi + AI DX

| Mã | Việc | Lane | Dựa trên | Trạng thái |
|---|---|---|---|---|
| S007-I-4 | Khối Bàn soi trên web-shell + bơm lỗi (câu trùng, từ chối quyền, thử lại, trễ, epoch cũ): soi được, che được, trần bộ nhớ, tắt ở production | I | S006-I5, I6 | ☐ |
| S007-I-5 | Khối Chứng từ / Đồng bộ & chủ dữ liệu / Soi xuyên app | I | S006-I4-2, I4-3 (chờ T-10) | ⛔ chờ T-10 |
| S007-A-8 | Đánh giá: cùng một bài (module đơn xin nghỉ) có / không skill + khung; ghi tỷ lệ đạt, vi phạm, số dòng app viết, lần can thiệp tay | A | S005-F0 (Scoreboard DX) | ☐ |

## G6 — Phát hành + cộng đồng

| Mã | Việc | Lane | Dựa trên | Trạng thái |
|---|---|---|---|---|
| S007-R-4 | Ma trận phiên bản được hỗ trợ + manifest (dải tương thích khác bản đã cài) + diễn tập nâng cấp / quay lui trong CI | R | S005-UC-1, S004-W1-10 | ☐ |
| S007-A-9 | Tài liệu developer (bắt đầu nhanh module, thực thể / màn / action, nối app, Bàn soi, nâng bản, đóng góp) + demo có số đo thật | A | đề bài §6 | ☐ |

## Việc tài liệu / thương hiệu (không gắn cổng)

| Mã | Việc | Lane | Trạng thái |
|---|---|---|---|
| S007-A-1 | (= S007-G0-1) | A | ☐ |
| S007-A-2 | BRAND.md + tài liệu cửa trước theo đề bài: tên **OpenSilk**, *One Thread. Infinite Apps.*, khung cửi / sợi tơ / Silk Thread; sơ đồ North Star (đề bài §2) vào README + ARCHITECTURE. Không đổi tên gói / repo / ID trên dây | A | ☐ chờ Q-P7-2 |
| S007-A-5 | Sửa 3 link chết có từ trước trong README của gói; đưa bộ kiểm liên kết tương đối vào `tools/` + `pnpm test` | A | ☐ |

## Hoãn có chủ ý

| Việc | OM | Mở lại khi |
|---|---|---|
| Tìm kiếm đa thực thể, báo cáo, nhập nền (S007-V-5) | OM19 | sau G2 |
| Chợ module | OM20 | SDK + conformance ổn (sau G6) |

## Bằng chứng

| Mã | Ngày | Lệnh | Kết quả |
|---|---|---|---|
| lập phase | 2026-11-29 | `TEST_DATABASE_URL=… pnpm test` trên nhánh `docs/phase-007-opensilk` | xem PR |
