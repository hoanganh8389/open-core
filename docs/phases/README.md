# Phase của Open Silk (repo `open-core`)

<!-- [2026-11-29 08:14 PM Johnny Chu - Chu Hoàng Anh] BRAND — Open Silk: sợi chỉ đỏ của dữ liệu doanh nghiệp (docs/BRAND.md) -->

<!-- [2026-11-28 04:40 PM Johnny Chu - Chu Hoàng Anh] PHASE-001 — mục lục phase. -->

> <!-- [2026-11-29 04:45 PM Johnny Chu - Chu Hoàng Anh] TAM-NHIN --> **Bức tranh chung:** [lộ trình + cột mốc](../ROADMAP.md) · [tiến độ kỹ thuật theo lớp / phase / lane](../PROGRESS.md) · [phương án kỹ thuật của nhân](../KERNEL.md) · [hệ sinh thái](../ECOSYSTEM.md).
>
> <!-- [2026-11-29 12:29 AM Johnny Chu - Chu Hoàng Anh] LANES --> **Ai làm việc nào:** [LANES.md](LANES.md) (lane R ranh giới / lane T ba trụ cột, luật sửa tệp chung, bàn giao) · **giữ chỗ:** [CLAIMS.md](CLAIMS.md).

| Phase | Mục tiêu | Trạng thái |
|---|---|---|
| [PHASE-001](PHASE-001-OPEN-KETOAN-TREN-OPEN-CORE/README.md) | open-ketoan chạy trên open-core (bỏ bản `packages/platform` riêng), ma trận open-ketoan × open-cake | ◐ phân tích xong |
| [PHASE-002](PHASE-002-DONG-DU-LIEU-XUYEN-APP/README.md) | dòng dữ liệu xuyên app: bảng chứng từ ở lõi, gửi / nhận chứng từ chung, changefeed chung, truy nguồn liên app <!-- [2026-11-28 05:18 PM Johnny Chu - Chu Hoàng Anh] PHASE-002 --> | ☐ kế hoạch |
| [PHASE-004](PHASE-004-CORE-DOC-LAP/README.md) | Core độc lập: open-ketoan lên Core release (bản đồ tương thích + diễn tập trên bản sao CSDL), ranh giới sạch (R-CORE-8), Server / Module SDK, Document Kernel, Event / Sync <!-- [2026-11-28 09:21 PM Johnny Chu - Chu Hoàng Anh] PHASE-004 — R-CORE-8 (chủ 2026-11-28) --> | ◐ tài liệu xong |
| [PHASE-003](PHASE-003-KHUNG-QUAN-TRI-CHUNG/README.md) | khung quản trị chung: `user_meta`, màn × thao tác, menu, hook, danh sách / lọc / xuất (`bizcity_list@1`), web-shell <!-- [2026-11-28 06:33 PM Johnny Chu - Chu Hoàng Anh] PHASE-003 --> | ☐ kế hoạch |
| [PHASE-005](PHASE-005-KHUNG-UNG-DUNG-KHAI-BAO/README.md) | khung ứng dụng khai báo: Entity Registry (`defineEntity` / `extendEntity`), View Framework (`defineScreen`), Module Lifecycle, Scoreboard DX — developer chỉ viết nghiệp vụ <!-- [2026-11-29 12:53 AM Johnny Chu - Chu Hoàng Anh] PHASE-005 --> | ◐ thiết kế đã chốt (Q-P5-1…14, 2026-11-29); việc kế tiếp S005-F0 |
| [PHASE-007](PHASE-007-DOI-CHIEU-OPEN-MERCATO/README.md) | đối chiếu Open Mercato có bằng chứng (OM01–22), hoàn thiện đường vàng (app nhỏ từ gói đã phát hành), chứng minh sợi tơ (3 app / 3 CSDL); cổng G0–G6; năm lane R · T · V · I · A <!-- [2026-11-29 08:51 PM Johnny Chu - Chu Hoàng Anh] PHASE-007 — đối chiếu Open Mercato, đường vàng, sợi tơ: lập phase + năm lane --> | ☐ mới lập, G0 chưa bắt đầu |
| [PHASE-006](PHASE-006-BAN-SOI/README.md) | Bàn soi (Inspector): soi một yêu cầu trong tiến trình — action, bước, câu SQL theo nơi gọi, câu trùng / nghi N+1, lỗi, sự kiện; nghe span có sẵn, không bảng, không phụ thuộc mới — lane I <!-- [2026-11-29 02:21 PM Johnny Chu - Chu Hoàng Anh] PHASE-006 --> | ◐ I-0, I-1, I-2, I-7 + lớp cache chung C0…C2-2 đã merge (#49…#69); còn giao diện, gói truy vết, khớp chuẩn `bizcity_cache@1` <!-- [2026-11-29 04:45 PM Johnny Chu - Chu Hoàng Anh] TAM-NHIN --> |
