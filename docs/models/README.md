# Mô hình trạng thái (R-PLAT-6)

<!-- [2026-11-30 11:25 PM Johnny Chu - Chu Hoàng Anh] R-PLAT-6 — mô hình trạng thái + L-96 (epoch chuyển chủ) -->

Mỗi trục nhiều bên cùng ghi có **một mô hình**: đặc tả TLA+ (`*.tla` + `*.cfg`) và bản chạy được bằng Node (`*.model.mjs`) cùng ngữ nghĩa.
Bản Node gọi **đúng hàm luật thật** của `@bizcity/contracts` (`decideTransition`, `decideIncomingChange`, `decideLocalWrite`, `decideApply`), nên kiểm chính mã đang chạy.

| Mô hình | Trục | Bất biến | Kết quả |
|---|---|---|---|
| [chu-du-lieu](chu-du-lieu.model.mjs) · [ChuDuLieu.tla](ChuDuLieu.tla) | chuyển chủ qua **ba** bản cài (A giao, K nhận, R bản chiếu không tham gia) + nhận feed | bản chiếu không ghi · theo đúng chủ đã đóng băng · **nhận được thay đổi mới của chủ** · **bản chiếu thứ ba không bao giờ kẹt** · epoch trong khoảng | đạt (38 trạng thái); biến thể `giao_thuc_cu` tái hiện **L-96**, `ban_chieu_thu_ba_cu` tái hiện **L-98**. <!-- [2026-12-01 02:05 PM Johnny Chu - Chu Hoàng Anh] L-98 --> `ChuDuLieu.tla` chưa có R và bước follow |
| [nhan-feed](nhan-feed.model.mjs) · [NhanFeed.tla](NhanFeed.tla) | phía nhận feed (lặp, sai thứ tự, xoá, khôi phục) | version không lùi · bản chiếu là đúng một dòng chủ đã phát · đã xoá thì chỉ bản mới hơn hồi sinh | đạt (15 trạng thái) |
| [bat-tay-chuyen-chu](bat-tay-chuyen-chu.model.mjs) <!-- [2026-12-01 05:52 PM Johnny Chu - Chu Hoàng Anh] S007-I-6 lát 2 --> | chuyển chủ như ghép đôi hai thiết bị: mời → đồng ý kèm mã 4 số → bên mời xác nhận → nhận chủ → kích hoạt; từ chối, huỷ, mời lại, cấp mã mới, hết hạn | nhận chủ chỉ sau khi bên mời xác nhận mã · xác nhận cần mã đúng · kích hoạt khớp bên nhận (đúng lời mời, đúng epoch) · bản chiếu nhận được thay đổi của chủ mới · mã sai ≤ 5 · đã rút thì không kích hoạt | đạt: `mac_dinh` 31 913 trạng thái (kênh giao lặp + sai thứ tự, hai lời mời), `khoa_ma` 127 687 (năm lần sai, kênh đúng thứ tự); `bo_qua_ma` (kiểm ngược) bị bắt; tìm ra **L-100**. Chưa có đặc tả TLA+ |

**Chạy**
- `node tools/kiem-mo-hinh.mjs` (trong `pnpm test`) — vi phạm ⇒ in vết từ trạng thái đầu, thoát 1. `--mo-hinh <tên> --bien-the <tên>` để chạy riêng.
- TLC (khi máy có Java): `java -cp tla2tools.jar tlc2.TLC -config ChuDuLieu.cfg ChuDuLieu.tla`. **Chưa chạy TLC trên máy dev (không có Java)** — kết quả ở bảng là của bộ duyệt Node.

**Thêm mô hình mới** khi gặp một state machine nhiều bên ghi: tập trạng thái + bước + bất biến; bất biến nào bị vi phạm ⇒ một dòng ở [LOI-DA-GAP](../LOI-DA-GAP.md) + test.
Ứng viên kế tiếp: giao nhận `event_deliveries` (giữ chỗ / gửi / chốt, S002-4b), sổ nhận `event_inbox` (S002-4c), workflow chứng từ.
