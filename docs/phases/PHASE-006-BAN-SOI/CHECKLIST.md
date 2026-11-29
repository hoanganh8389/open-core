# PHASE-006 — checklist

<!-- [2026-11-29 02:21 PM Johnny Chu - Chu Hoàng Anh] PHASE-006 — nguồn trạng thái từng việc của lane I. Mỗi đợt ≤ 4 bước, ra một thứ thấy được. -->

> Ký hiệu: ☐ chưa làm · ◐ đang / có một phần · ☑ xong (có mã + test chạy thật + bằng chứng) · ⛔ bị chặn. Tài liệu không phải "xong".
> Mã `INS-n` là mã ở bản thiết kế 2026-11-29; cột "Gốc" chỉ chỗ.

| Mã | Việc | Lane | Gốc | Trạng thái |
|---|---|---|---|---|
| **I-0** | **Hợp đồng** | | | |
| S006-I0-1 | Khảo sát mã lõi + thiết kế + lane I ở LANES §9 + giữ chỗ CLAIMS | I | INS-0 | ☑ tài liệu + lane mở + chủ chốt Q-P6-1…5 (2026-11-29); PR #49 |
| S006-I0-2 | ADR-0006 chuyển "Đề xuất" ⇒ "Chấp nhận" (dòng ở `docs/adr/README.md` đã có, ghi "Đề xuất") | I | INS-0 | ☑ chấp nhận 2026-11-29 |
| S006-I0-3 | Vector che dữ liệu: bộ câu SQL có số điện thoại / email / token ⇒ câu chuẩn hoá mong đợi (tệp JSON trong `packages/platform/test/inspect/`) | I | INS-0 | ☐ |
| **I-1** | **Bộ thu + SQL** | | | |
| S006-I1-1 | `addLocalSpanSink` ở `core/tracing.ts` + khoá `INSPECTOR` ở `config/env.ts`; từ chối `dev` khi `NODE_ENV=production` | I | INS-1 | ☐ |
| S006-I1-2 | `inspect/sql.ts`: chuẩn hoá, `fingerprint`, nơi gọi; một dòng ở `db/client.ts` | I | INS-1 | ☐ |
| S006-I1-3 | `inspect/collector.ts`: bộ đệm vòng có trần, gom trùng / nghi N+1 / chậm, đếm bỏ | I | INS-1 | ☐ |
| S006-I1-4 | Test trên module `golden` (4 câu trùng + 1 lỗi kiểm dữ liệu) + đo mốc chi phí ba chế độ | I | INS-1 | ☐ |
| **I-2** | **Đọc ra** | | | |
| S006-I2-1 | `core.inspect.traces`, `core.inspect.trace`; quyền `devtools:read`; lý do lỗi `INSPECTOR_OFF` | I | INS-2 | ☐ |
| S006-I2-2 | Test cô lập: đơn vị A không đọc được trace của đơn vị B; không quyền ⇒ từ chối; lời gọi `core.inspect.*` không bị thu | I | INS-2 | ☐ |
| S006-I2-3 | Khối action / quyền trên cây span: quyết định quyền, trạng thái chống gửi trùng (đọc thuộc tính span đã có; thiếu thuộc tính nào thì ghi yêu cầu, không tự thêm vào `actions.ts`) | I | INS-2 | ☐ |
| **I-3** | **Gói truy vết** | | | |
| S006-I3-1 | Đề xuất `bizcity_trace_pack@1` ở bizcity-platform (chuẩn + vector) | I | INS-3 | ☐ |
| S006-I3-2 | `core.inspect.pack` + test "không có dữ liệu": quét gói bằng mẫu số điện thoại / email / token / đường dẫn tuyệt đối | I | INS-3 | ☐ |
| **I-4** | **Chứng từ + sự kiện** | | | |
| S006-I4-1 | Trace ⇒ `event_outbox` (theo `trace_parent`) + `audit_logs` (theo `trace_id`): loại sự kiện, lần giao, lỗi cuối | I | INS-3 | ☐ |
| S006-I4-2 | `doc_ref` ⇒ phiên bản + `document_links` trong cùng CSDL; link sang `core.trace.lookup` | I | INS-3 · S004-W4-4 (lane T) | ⛔ chờ S004-W4-4 |
| S006-I4-3 | Sổ nhận, feed, đối soát, epoch chủ dữ liệu | I | INS-3 · S004-W5, S004-DB (lane T) | ⛔ chờ lane T |
| **I-5** | **Khối giao diện** | | | |
| S006-I5-1 | Mockup HTML thanh + bảng Bàn soi (bốn trạng thái, máy bàn + điện thoại), chủ duyệt | I | INS-1 | ☐ |
| S006-I5-2 | Khe gắn khối ở web-shell (bản #47 chưa có khe nào) | **T** (theo yêu cầu LANES §9.4) | S005-F3-2 | ⛔ chờ lane T nhận |
| S006-I5-3 | Khối Bàn soi vẽ từ `core.inspect.*` | I | INS-1, INS-2 | ⛔ chờ I5-2 |
| **I-7** | **Khối Cache** (tuyên ngôn §3, FND-11) <!-- [2026-11-29 03:11 PM Johnny Chu - Chu Hoàng Anh] FOUNDATION --> | | | |
| S006-I7-1 | Khối Cache trên Bàn soi: nơi gọi, khoá đã che, trúng / trượt, lý do huỷ, thời gian | I | FND-11, FND-12 | ⛔ chờ lớp cache chung của lõi (chưa lane nào giữ — Q-FND-1) |
| **I-6** | **Chế độ an toàn cho bản chạy thật** | | | |
| S006-I6-1 | Chế độ `sampled`: tỷ lệ, không câu, không nơi gọi; cờ theo instance có hạn giờ; ghi bằng chứng mỗi lần bật / tắt | I | INS-4 | ☐ |
| S006-I6-2 | Ngưỡng chi phí chặn trong `pnpm test`, đặt từ mốc đo S006-I1-4 | I | INS-4 | ☐ |
| S006-I6-3 | Span yêu cầu HTTP ở máy chủ lõi (hiện `startServerSpan` do app gọi) | **R** | S004-W3-1 | ⛔ chờ `@bizcity/server` |

## Cổng trước khi merge (mọi PR có mã của lane I)

```bash
git merge origin/main
pnpm test                                                      # có TEST_DATABASE_URL, 0 bỏ qua; gồm kiem-ranh-gioi --strict
node ../bizcity-platform/tools/standard-check.mjs --repo .
pnpm run ma-tran -- --ketoan ../open-ketoan --cake ../open-cake   # --strict phải ĐẠT (MỚI 0)
git diff --name-only origin/main                               # chỉ có tệp trong LANES §9.2
```

Thêm cho lane I: test `inspect-tat.test.mjs` — `INSPECTOR` tắt ⇒ kết quả bộ `golden` giống hệt từng byte so với khi không nạp mã Bàn soi.

## Bằng chứng

| Việc | Ngày | Lệnh | Kết quả |
|---|---|---|---|
| S006-I0-1 | 2026-11-29 | đọc `origin/main` @ `2e49b2b`, bắt kịp `408b5a0`; `git diff --name-only origin/main...origin/<nhánh>` của #45, #48; `git merge-tree origin/main origin/<nhánh>` | bảng ở README §2, §5; #45, #48 không chạm tệp lane I; xung đột của chúng với `main` có từ trước lane I |
| S006-I0-1 | 2026-11-29 | `node tools/kiem-khung.mjs` | ĐẠT — 0 chặn, 17 cảnh báo (có sẵn). **Chưa chạy** `pnpm test` có CSDL, `standard-check`, `ma-tran` (chỉ tài liệu) |
