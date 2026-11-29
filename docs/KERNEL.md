# Open-Core Kernel — phương án kỹ thuật của nhân

<!-- [2026-11-29 04:41 PM Johnny Chu - Chu Hoàng Anh] TAM-NHIN — phương án kỹ thuật của nhân: năm lớp + sợi chỉ xuyên suốt, mười nguyên tắc nhân (bài học Linux / Android / WordPress) gắn vào luật R-CORE có sẵn, mục lục hợp đồng, chính sách ổn định. Phần đề xuất ghi rõ "đề xuất". -->

> **Đọc kèm:** [README](../README.md) · [FOUNDATION](FOUNDATION.md) (tuyên ngôn) · [ARCHITECTURE](ARCHITECTURE.md) (vị trí, luồng một yêu cầu) · [ROADMAP](ROADMAP.md) · [PROGRESS](PROGRESS.md).
> **Luật gốc:** [AGENTS.md](../AGENTS.md) (R-PLAT-1…5, R-CORE-1…10) và canon open-hub. Tệp này **không đặt luật mới**: mã `K-n` dưới đây là tên gọi để giải thích, mỗi cái trỏ về luật đã có hoặc ghi "đề xuất".

## 1. Nhân là gì, không là gì

Một cái nhân tốt làm **ít việc nhưng làm chắc**, và giữ lời hứa với những gì chạy trên nó.

| Nhân làm | Nhân không làm |
|---|---|
| giữ dữ liệu đúng, đủ, có vết | hạch toán, tính giá vốn, tính lương, tính thuế |
| chặn quyền ở máy chủ, cô lập từng đơn vị | quyết quy trình duyệt của một ngành |
| cho app một cách chung để khai thực thể, màn, chứng từ, sự kiện | vẽ màn bán hàng, sổ cái, BOM |
| giữ hợp đồng giữa các app ổn định qua từng bản | đọc cơ sở dữ liệu của app khác |

Open-Core là **nhân của phần mềm quản trị**: thứ nó quản lý không phải tiến trình và bộ nhớ, mà là **định danh, chứng từ, quyền và dòng dữ liệu của doanh nghiệp**.

## 2. Năm lớp và sợi chỉ xuyên suốt

```text
      App: Open-Kế Toán · Open-Kiot · Open-Cake · Open-HRM · Open-MRP · Open-CRM · Open-WMS · Open-Dashboard · app của bạn
 ══════ SỢI CHỈ XUYÊN SUỐT: Định danh · API · Sự kiện · Hợp đồng · Chủ dữ liệu · Đồng bộ ══════
 L5  Developer & AI Experience     SDK · CLI · Bàn soi · Skills · Testing · Scaffold
 L4  Application Framework         Form · List · View · Dashboard · Report · Import / Export
 L3  Business Continuity Framework Danh mục · Chứng từ · Đồng bộ
 L2  Business Application Engine   Entity · Metadata · Workflow · Action · Permission · Module
 L1  OPEN-CORE KERNEL              Identity · Database · Cache · Storage · Transaction · Audit · Event · Security
```

| Lớp | Việc của lớp | Nằm ở đâu trong repo |
|---|---|---|
| **L1 Kernel** | kết nối CSDL + RLS theo đơn vị, nhiều site, giao dịch, migration theo nguồn, đệm, tệp, bí mật, bằng chứng chuỗi băm, outbox, truy vết | `packages/platform/src/{db,core,cache,config}` |
| **L2 Engine** | `defineAction` (REST + MCP, chống gửi trùng, bằng chứng), quyền + phạm vi, `defineEntity` / `extendEntity`, workflow YAML, module + cổng (`definePort`) | `packages/platform/src/{core,entity}`, `packages/module-sdk` |
| **L3 Continuity** | định danh bất biến + chủ dữ liệu + ánh xạ (`newId`, `data_authority`, `entity_links`); trục chứng từ (phiên bản, liên kết, hoạt động); sự kiện, feed, sổ nhận, đối soát | `packages/platform/src/core/{master-data,document-spine,documents,events}.ts`, `packages/contracts` |
| **L4 Application** | màn sinh từ khai báo (`defineScreen`, `defineDocumentScreen`), danh sách / lọc / xuất, nhập, hoạt động, việc; sau này báo cáo, dashboard | `packages/platform/src/entity`, `packages/web-shell` |
| **L5 DX + AI** | SDK module, CLI, scaffold, bộ test, Bàn soi, scoreboard, luật cho AI agent | `packages/module-sdk`, `packages/platform/src/inspect`, `tools/`, `AGENTS.md` |
| **Sợi chỉ** | không phải một lớp mã mà là **bộ hợp đồng** mọi lớp và mọi app phải giữ | [bizcity-platform](https://github.com/hoanganh8389/bizcity-platform) `docs/standard` + `packages/contracts` |

Tên lớp theo sơ đồ của chủ (2026-11-29). Tài liệu cũ gọi L1 là "Runtime", L2 là "Platform": cùng một thứ.

## 3. Mười nguyên tắc của nhân

Rút từ ba cái nhân đã sống lâu: Linux (không phá phần mềm chạy trên nó), Android (một bộ kiểm tương thích cho mọi nhà sản xuất), WordPress (ai cũng mở rộng được, và trả giá vì hook thiếu kiểm soát).

| # | Nguyên tắc | Bài học từ | Luật / cơ chế đang có | Kiểm bằng |
|---|---|---|---|---|
| K-1 | **Không phá app đang chạy.** Đường công khai app đang dùng giữ nguyên; đổi thì có tệp chuyển tiếp một bản + codemod. | Linux "don't break userspace" | R-CORE-2 | `pnpm run ma-tran --strict` (app thật biên dịch trên lõi đang sửa) |
| K-2 | **Một số phiên bản cho cả nhân.** | Linux / Android phát hành theo bản | R-CORE-1 | `tools/kiem-khung.mjs` |
| K-3 | **Một bộ kiểm tương thích chung.** App và lõi cùng qua một bộ kiểm do bên giữ chuẩn phát. | Android CTS / CDD | open-platform quy định, open-core phải qua | `standard-check`, vector ở `bizcity-platform` |
| K-4 | **Cơ chế ở nhân, chính sách ở app.** Nhân có trục chứng từ; loại chứng từ và luật ghi sổ là của app. | Linux "mechanism, not policy" | R-CORE-8, R-CORE-9, R-PLAT-1 | `tools/kiem-ranh-gioi.mjs --strict` |
| K-5 | **Một cửa gọi vào nhân.** Mọi thao tác ghi đi qua `defineAction`: kiểm dữ liệu, kiểm quyền, chống gửi trùng, bằng chứng, sự kiện — như lời gọi hệ thống. | Linux syscall | R-CORE-7 | test `actions-runtime`, `authz-manifest` |
| K-6 | **Mở rộng có khai báo, có kiểu, có thứ tự.** Không hook toàn cục vô chủ. | WordPress (học cái hay, tránh cái dở) | R-PLAT-2: `register*`, `definePort`, `defineModule`, `extendEntity` | test `ports`, `hooks-w24`, `entity-extend` |
| K-7 | **Cô lập mặc định.** Thiếu site hoặc thiếu đơn vị thì không chạy truy vấn; đệm tự gắn phạm vi. | Android sandbox mỗi app | RLS lõi, `currentSiteId()` đóng an toàn, ADR-0007 | test `role-cache-site`, `cache` |
| K-8 | **Dữ liệu có chủ, định danh bất biến.** Một trục một chủ ghi; mã hiển thị đổi được, ID thì không. | — (bài học nghiệp vụ) | R-CORE-9, ADR-0001, ADR-0002 | test `master-data` |
| K-9 | **Nhìn thấy được.** Mọi yêu cầu có trace; lỗi có mã + cách sửa; quan sát không bao giờ làm hỏng nghiệp vụ. | Linux tracing / WordPress Query Monitor | ADR-0006 (Bàn soi), danh mục lỗi | test `inspect*` |
| K-10 | **Lõi trước.** App cần thứ phổ thông thì tra nhân trước; chưa có thì đưa vào nhân, app xoá bản riêng. | Linux upstream-first | R-CORE-10, R-PLAT-3 | mục "Lõi hay app?" của PR, Scoreboard DX |

## 4. Bề mặt của nhân — app chạm vào nhân ở đâu

| Bề mặt | Dùng để | Ổn định tới 1.0? |
|---|---|---|
| `defineAction` / `defineListAction` | thao tác nghiệp vụ, danh sách + xuất | có (R-CORE-2) |
| `defineEntity` / `extendEntity` / `defineScreen` / `defineDocumentScreen` | khai thực thể, mở rộng, màn | đang hình thành — có thể đổi trước 1.0, đổi phải ghi CHANGELOG |
| `documentSpine`, workflow YAML | chứng từ, phiên bản, chuỗi, duyệt | có |
| `definePort` / `providePort` / `ctx.port` | gọi nghiệp vụ của miền khác mà không import nó | có |
| `defineModule` (`@bizcity/module-sdk`) | đóng gói module, phụ thuộc, vòng đời | đang hình thành |
| `defineCache` | đệm có phạm vi | mới (0.7.x) |
| `register*` (vai, quyền, bậc cài đặt, phạm vi app, nguồn migration…) | app khai phần của mình vào nhân | có |
| `core.inspect.*` | Bàn soi | chỉ ở máy phát triển |

Nhân **không** có bề mặt nào cho app đọc bảng của nhân bằng SQL tự do, hay đọc CSDL của app khác.

## 5. Mục lục hợp đồng

Hợp đồng do [bizcity-platform](https://github.com/hoanganh8389/bizcity-platform/tree/main/docs/standard) giữ (44 chuẩn `BIZCITY-*-v1` tại `6df9730`, 2026-11-29). Open-core hiện thực; đổi hợp đồng thì PR ở đó trước.

| Nhóm | Chuẩn | Lớp |
|---|---|---|
| **Định danh và danh mục** | IDENTITY · SPINE · MASTER-DATA · ITEM-MASTER · USERS-ROLES · AUTHORIZATION | L1, L3 |
| **Chứng từ** | DOCUMENT · LINEAGE · WORKFLOW · ORDER-FLOW · EVIDENCE | L3 |
| **Sự kiện và đồng bộ** | EVENT · DELIVERY · DATA | L3 |
| **Gọi vào nhân** | ACTION · API · API-PROFILE · LIST · ERRORS · REMEDY · MCP | L2 |
| **Module và mở rộng** | MODULE · EXTENSION · APP-SKELETON · CORE-FIRST | L2, L5 |
| **Vận hành** | MULTISITE · SITE-PROVISIONING · SETTINGS-MATRIX · SECRETS · CACHE · SECURITY · POLICY · OBSERVABILITY · FINDINGS · FAILURE-MAP | L1 |
| **Giao diện** | UX · WEB | L4 |
| **Phát hành và kiểm** | RELEASE · TESTING · CONFORMANCE-REPORT · FEEDBACK-LOOP | L5 |
| **Kết nối hệ** | HUB · HUB-SETUP · KNOWLEDGE | sợi chỉ |

Hợp đồng lane đang đề xuất, **chưa là chuẩn**: `bizcity_sync@1` (feed, con trỏ — lane T), `bizcity_app_build@1` (app công bố bản lõi thật đang chạy — lane R), `bizcity_trace_pack@1` (gói truy vết đã che dữ liệu — lane I).

## 6. Chính sách ổn định

| Việc | Luật | Trạng thái |
|---|---|---|
| Đánh số | một số chung cho mọi gói `@bizcity/*`; `1.0` khi API ổn định | đang ở 0.7.0 |
| Phát hành | tag `vX.Y.Z` + tệp `.tgz` trên GitHub Release; app ghim bằng URL | có |
| Trước mỗi bản | `pnpm test` trên Postgres thật, `ma-tran` với open-ketoan và open-cake, diễn tập nâng cấp trên bản sao CSDL | có (lane R) |
| Đổi phá vỡ | tệp chuyển tiếp một bản + codemod `tools/doi-nguon/` + mục "Lưu ý khi nâng" trong CHANGELOG | có |
| Migration của nhân | chỉ thêm; CSDL app đang chạy không tự bị đổi khi nâng nhân (`coveredBy`) | có |
| Bản hỗ trợ dài hạn (LTS) | **đề xuất:** từ 1.0, mỗi bản lớn nhận vá lỗi bảo mật 12 tháng | chưa quyết |
| Báo cáo tương thích máy đọc | **đề xuất:** `release-report.json` kèm mỗi bản (S005-UC-1) | chưa có |

## 7. Bốn việc kỹ thuật nhân phải làm xong trước 1.0

1. **Nhân sạch nghiệp vụ.** Khu cách ly `ketoan-legacy` rời khỏi nhân (0.8); `kiem-ranh-gioi --strict` về 0 mục chuyển tiếp.
2. **Sợi chỉ chạy thật qua nhiều CSDL.** Sổ nhận sự kiện, feed + con trỏ, đối soát có băm, chuyển chủ dữ liệu có epoch; kịch bản Cake → POS → Kế toán chạy trên bốn CSDL.
3. **Số chính xác.** Trường `decimal` / `qty` giữ chuỗi cho tiền và số lượng (hiện `money` / `number` của `defineEntity` dùng số thực JS).
4. **Một app mới dựng từ dòng lệnh.** `@bizcity/server` + CLI scaffold: tạo module, chạy, mở màn, không viết mã khung.
