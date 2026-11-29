# PHASE-007 — Đối chiếu Open Mercato, hoàn thiện đường vàng, chứng minh sợi tơ

<!-- [2026-11-29 08:51 PM Johnny Chu - Chu Hoàng Anh] PHASE-007 — chủ giao đề bài "OpenSilk — Architecture Canon & Open Mercato Engineering Brief" (2026-11-29): lập phase, chia năm lane, giao việc theo lane. Chỉ tài liệu. -->

> **Trạng thái:** ☐ mới lập — cổng **G0** chưa bắt đầu. Chưa có dòng mã nào của phase này.
> **Đề bài (nguyên văn của chủ):** [00-DE-BAI.md](00-DE-BAI.md) — 325 dòng, SHA-256 `1b304c646989c3562b1c6304c2a4b1529f54da3072566057ffd54cde763e9918`. Không sửa tệp này; chỗ cần đổi ghi ở §5 dưới đây.
> **Tài liệu:** [10 · Bản đồ OM01–22 → lane → mã việc đã có](10-BAN-DO-OM-LANE.md) · [CHECKLIST](CHECKLIST.md) · giao việc: [Lane R](LANE-R.md) · [Lane T](LANE-T.md) · [Lane V](LANE-V.md) · [Lane I](LANE-I.md) · [Lane A](LANE-A.md)
> **Lane:** năm lane, xem [LANES §10](../LANES.md). **Giữ chỗ:** [CLAIMS](../CLAIMS.md).

## 1. Phase này để làm gì

Đề bài yêu cầu ba việc, theo thứ tự:

1. **Đối chiếu có bằng chứng** với [Open Mercato](https://github.com/open-mercato/open-mercato): đọc mã thật ở một commit đã ghim, lập bảng thiếu hụt OM01–OM22, quyết từng mục *dùng cái đã có / chuyển thể / làm mới / hoãn / bỏ*.
2. **Hoàn thiện đường vàng** của lõi: một app nhỏ dựng từ gói đã phát hành, có menu, danh sách, form, action, quyền, migration, test — developer chỉ viết nghiệp vụ.
3. **Chứng minh điểm khác biệt**: ba app, ba cơ sở dữ liệu, nối bằng sợi tơ (định danh, chủ dữ liệu, chứng từ, sự kiện, đồng bộ) — có test lỗi mạng, trùng lặp, chuyển chủ.

**Phase này không thay phase nào.** Việc đã có mã ở PHASE-002…006 giữ nguyên mã và nguyên checklist ở phase đó. PHASE-007 chỉ thêm ba thứ: việc nghiên cứu, việc chưa phase nào có, và **thứ tự + cổng nghiệm thu** xuyên các phase. Bản đồ ở [10](10-BAN-DO-OM-LANE.md).

## 2. Cổng G0–G6 (đề bài §8)

| Cổng | Việc | Ra khỏi cổng khi | Lane chính |
|---|---|---|---|
| **G0** Mốc | ghim SHA Open Mercato + giấy phép; chạy lại bộ kiểm của lõi ở HEAD; ghi mốc | có `source-map.md` (ghim, phạm vi đã đọc), log test thật, **chưa đổi mã** | A (ghim) · mọi lane (mốc của mình) |
| **G1** Nghiên cứu + thiết kế | OM01–10 + OM22 trước; còn lại song song nếu an toàn | `gap-matrix.md` đủ dòng, không còn `...`; ứng viên ADR; việc xếp hạng gắn mã đã có | mỗi lane phần của mình, A ghép |
| **G2** Đường vàng | renderer / action-client / module SDK / CLI theo phase hiện hành | app mẫu chạy riêng từ gói đã ghim; thêm / xem / sửa được, sai / thiếu quyền bị chặn; test đạt | V · R · T |
| **G3** Bộ máy ứng dụng | truy vấn có kiểu, khe mở rộng, cài đặt / cache, saved views | báo cáo đo; test nâng cấp; hai app dùng lại không chép CRUD | T · V · I |
| **G4** Sợi tơ | danh mục + chủ dữ liệu + chứng từ + đồng bộ; vector hợp đồng trước | E2E 3 app / 3 CSDL; phát lại, đối soát, chuyển chủ; không truy cập chéo CSDL | T |
| **G5** Bàn soi + AI DX | khối Bàn soi; bộ định tuyến việc, skill, đánh giá | soi được lỗi có che dữ liệu, chỉ bật ở dev; scaffold tái lập; báo cáo đánh giá | I · A |
| **G6** Phát hành + cộng đồng | ma trận phiên bản, manifest, tài liệu, demo thật | app ghim bản nâng cấp được; bằng chứng tương thích; phát hành duyệt riêng | R · A |

- **G4 không chờ G3.** Việc hợp đồng và vector của sợi tơ chạy từ G0 (đề bài §8).
- **G5 phần gắn đo** bắt đầu được ngay sau G0.
- Không ước lượng lịch trước khi có mốc G0.

## 3. Năm lane

| Lane | Tên | Lớp | OM | Giao việc |
|---|---|---|---|---|
| **R** | Module & phát hành | L1, L5 (SDK, CLI) | OM01, OM02, OM18, OM20 | [LANE-R.md](LANE-R.md) |
| **T** | Dữ liệu & sợi tơ | L2, L3 | OM03, OM04, OM07, OM08, OM11, OM14, OM15, OM17, OM22 | [LANE-T.md](LANE-T.md) |
| **V** *(mới)* | Khung màn hình | L4 | OM05, OM06, OM12, OM19 | [LANE-V.md](LANE-V.md) |
| **I** | Bàn soi & cache | L1 (quan sát), L5 | OM13, OM16 | [LANE-I.md](LANE-I.md) |
| **A** *(mới)* | AI DX, nghiên cứu, tài liệu | L5 | OM09, OM10, OM21 + ghim nguồn, ghép bảng | [LANE-A.md](LANE-A.md) |

- **Vì sao thêm V và A:** theo cách chia cũ, lane T sẽ nhận 13 / 22 mục OM, còn OM09, OM10, OM21 không lane nào nhận. Tách phần màn hình (V) và phần AI + nghiên cứu (A) để T dồn vào sợi tơ — thứ đề bài gọi là điểm khác biệt.
- **Nếu chưa có session cho lane mới:** việc của **V** ở lại lane **T** (chủ cũ của `web-shell`); việc của **A** chia: ghim nguồn + ghép bảng về lane **R**, mỗi lane tự viết phần skill của mình. Ghi rõ ở [LANES §10](../LANES.md).
- Mỗi session **tự nhận lane theo tên của mình**, đọc đúng một tệp `LANE-<tên>.md`, giữ chỗ ở CLAIMS rồi mới làm.

## 4. Luật của phase (rút từ đề bài §0, §3, §9)

1. **Lõi trước, không dựng song song.** Trước khi làm một mục OM: tìm trong lõi xem đã có chưa ([10](10-BAN-DO-OM-LANE.md) là điểm bắt đầu, không phải kết luận). Có rồi ⇒ hoàn thiện cái đó.
2. **Năm trạng thái, không gộp:** `D` chỉ tài liệu · `C` có mã · `T` có test · `R` test chạy thật có kết quả · `U` chưa xác minh. Test tồn tại không có nghĩa là đạt.
3. **Bằng chứng có địa chỉ:** mỗi nhận định về Open Mercato ghi `SHA:đường-dẫn:dòng`; về lõi ghi tệp + test. Không tìm thấy ⇒ ghi `not found in inspected scope` kèm phạm vi đã tìm.
4. **Học nguyên lý là mặc định.** Dùng lại mã chỉ khi đã soát giấy phép + ghi nguồn gốc (SPDX, tệp, commit, thông báo). Không chép mã Enterprise. Không thêm gói Open Mercato vào runtime.
5. **Việc cần chủ duyệt trước** (không tự làm): đổi hợp đồng trên dây, chủ dữ liệu, khoá chính, migration phá huỷ, giấy phép, đổi tên gói / repo, triển khai thật, phát hành. Gặp mâu thuẫn với canon / ADR ⇒ mở ADR nêu phương án.
6. **Không bịa số đo.** Chưa đo cùng phạm vi thì không nói "tiết kiệm N %". Hạ tầng không chạy được ⇒ ghi rõ chưa chạy + lệnh tái lập.
7. **Mỗi PR nhỏ, một trách nhiệm**, theo khuôn báo cáo đề bài §9: mã yêu cầu · đã tìm gì trong lõi · quyết định · tệp đổi · nguồn trích · ảnh hưởng tương thích · test âm · lệnh + mã thoát · việc còn lại.
8. Luật lane cũ vẫn nguyên: [LANES §4](../LANES.md) (tệp chung), §5 (bàn giao), giữ số migration / ADR ở CLAIMS, lane R là người phát hành duy nhất.

## 5. Chỗ đề bài khác với repo ở HEAD — đã ghi, chưa tự sửa

| # | Đề bài viết | Repo ở `main` @ `d5d2f90` | Xử lý |
|---|---|---|---|
| 1 | Tên **OpenSilk** (một từ); khẩu hiệu *One Thread. Infinite Apps.*; ẩn dụ khung cửi, sợi tơ, **Silk Thread** | [BRAND.md](../../BRAND.md) (#81, #85): **Open Silk** (hai từ) trong câu văn, "sợi chỉ đỏ", cấm viết "OpenSilk" | Đề bài ghi sau và ghi là "đã chốt" ⇒ việc **S007-A-2**: sửa BRAND.md + tài liệu cửa trước theo đề bài. Tới khi PR đó merge, tài liệu phase này dùng tên theo BRAND hiện hành. |
| 2 | Mốc khảo sát **0.6.0**, `defineEntity` bản đầu | **0.7.0**; đã có thêm `extendEntity`, giá trị mở rộng, hoạt động, việc, quy tắc thông báo, che trường nhạy cảm, `@bizcity/catalog`, cache chung, Bàn soi | Đề bài tự dặn "không dùng làm trạng thái HEAD". Mốc thật lấy ở G0 từ checklist các phase. |
| 3 | "Giữ 11 gói + 4 subpath theo PHASE-005" | hiện có 6 gói: `platform`, `contracts`, `accounting-contracts`, `module-sdk`, `web-shell`, `catalog`; chưa có `server`, `cli`, `testing`, `ui-kit`, `action-client`, `reporting` | Không thêm gói ngoài danh sách PHASE-005 · 10. Gói còn thiếu là việc đã có mã việc (S004-W3-1, S005-ML-3/4, F3-4, F9-1). |
| 4 | Đường dẫn `docs/research/open-mercato/*` | lõi chưa có `docs/research/` (nghiên cứu NC-00x nằm ở bizcity-platform) | Tạo `docs/research/open-mercato/` ở **open-core** vì đây là đối chiếu mã của lõi; lane A tạo khi có nội dung, không tạo tệp rỗng. |
| 5 | Tiền / số lượng "không âm thầm thành số thực"; soát `z.coerce.number()` | `field.money` của `defineEntity` đọc ra `Number` | Việc **S007-T-3** (nghiên cứu + vector trước); đổi schema công khai cần chủ duyệt. |
| 6 | Ba link chết có từ trước trong README của gói (`packages/contracts`, `packages/platform`) | trỏ tới `docs/standard/*` và `module-sdk/README.md` không có ở repo này | Việc **S007-A-5**; chưa sửa trong PR lập phase. |

## 6. Câu hỏi cần chủ quyết

| Mã | Câu hỏi | Đề xuất |
|---|---|---|
| Q-P7-1 | Mở hai lane mới **V** và **A** (cần thêm hai session), hay giữ ba lane? | Mở cả hai. Chưa có session thì theo phương án dự phòng ở §3. |
| Q-P7-2 | Tên trong câu văn: **OpenSilk** (đề bài, logo) hay **Open Silk** (BRAND.md đã merge)? | Theo đề bài: **OpenSilk**; lane A sửa một lần (S007-A-2). |
| Q-P7-3 | Chạy app mẫu Open Mercato ở máy dev (container cô lập, không khoá thật) để đối chiếu hành vi? | Có, sau khi lane A đọc xong kịch bản cài; không chạy được thì ghi vướng mắc. |
| Q-P7-4 | Ba app cho test sợi tơ (G4): app thật (open-kiot / open-ketoan / open-cake) hay bản dựng nhỏ? | Bản dựng nhỏ trước, ghi rõ là *fixture*; nối app thật là việc của repo app. |
| Q-P7-5 | Hai app mẫu cho đường vàng (G2)? | Theo đề bài: sổ tài sản + đơn xin nghỉ, đặt ở `examples/` của lõi. |

## 7. Nhật ký

- 2026-11-29 08:51 PM — lập phase từ đề bài của chủ; chia năm lane; chỉ tài liệu. <!-- [2026-11-29 08:51 PM Johnny Chu - Chu Hoàng Anh] PHASE-007 -->
