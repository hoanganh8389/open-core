<p align="center"><img src="docs/brand/opensilk-logo.png" alt="opensilk" width="520"></p>

# Open Silk — sợi chỉ đỏ của dữ liệu doanh nghiệp

<!-- [2026-11-29 08:14 PM Johnny Chu - Chu Hoàng Anh] BRAND — Open Silk: sợi chỉ đỏ của dữ liệu doanh nghiệp (docs/BRAND.md) -->

> Repo `open-silk` (trước 29/11/2026 là `open-core`; link cũ tự chuyển hướng) · gói `@bizcity/*` · **by BizCity**. Chuẩn tên gọi: [docs/BRAND.md](docs/BRAND.md).

<!-- [2026-11-27 11:20 PM Johnny Chu - Chu Hoàng Anh] C1 — chủ chốt Q-CORE-1…7 (bizcity-platform NC-003): repo mã lõi riêng, mọi gói @bizcity/* chung một số phiên bản. -->

> **Trạng thái:** 🟢 **0.7.3** <!-- [2026-11-30 11:13 PM Johnny Chu - Chu Hoàng Anh] PHÁT HÀNH 0.7.3 --> — bản bảo mật: `fastify` 5.12.8 (app nâng cùng bản), sổ nhận đồng bộ 0013–0015. Trước đó **0.7.2** <!-- [2026-11-30 08:26 PM Johnny Chu - Chu Hoàng Anh] PHÁT HÀNH 0.7.2 --> — sửa đua vai module khi nhiều site cùng máy chủ cài một lúc, kiểu bảng bắt kịp open-ketoan, giao tới bản cài khác (0012). Trước đó **0.7.1** <!-- [2026-11-29 11:39 PM Johnny Chu - Chu Hoàng Anh] PHÁT HÀNH 0.7.1 --> — **bản đầu tiên open-ketoan đổi nguồn được** (chạy thật trên gói tgz: 3116 / 22 so với nền riêng 3122 / 21), gói `@bizcity/catalog`, vòng đời module, vai / phương án khắc phục kế toán rời `@bizcity/contracts` (ranh giới 69). Trước đó **0.7.0** <!-- [2026-11-29 03:15 PM Johnny Chu - Chu Hoàng Anh] S004-W2-6 — phát hành 0.7.0 --> — **lõi tách khỏi kế toán** (kiểm ranh giới chặn theo danh sách chuyển tiếp, khu cách ly `ketoan-legacy`, gói `@bizcity/accounting-contracts`, cổng `MASTERDATA`), `@bizcity/module-sdk` (rút từ open-ketoan, `defineModule` có phụ thuộc + vòng đời), Entity Registry + màn khai báo + `@bizcity/web-shell` (lane T), cơ chế danh mục 0007 / trường mở rộng 0008 / hoạt động 0009; diễn tập nâng cấp (bộ đo bất biến bản 2, chạy lại, quay lui); open-ketoan biên dịch trên lõi với 0 lỗi kiểu mới (sau codemod đổi nguồn). **Mức đáp ứng tài liệu:** open-core 55 % · open-cake 51 % · open-ketoan 65 % ([scoreboard](docs/scoreboard/SCOREBOARD.md), đo 2026-11-28). <!-- [2026-11-28 06:57 PM Johnny Chu - Chu Hoàng Anh] PHASE-003 S003-13 -->

<!-- [2026-11-29 04:40 PM Johnny Chu - Chu Hoàng Anh] TAM-NHIN — README viết lại phần đầu theo chỉ đạo của chủ: sứ mệnh, tầm nhìn, điểm khác biệt (dữ liệu doanh nghiệp chạy xuyên suốt), hệ sinh thái, thước đo; giọng dễ hiểu cho vibe coder và chủ doanh nghiệp. Dòng trạng thái phía trên là của lane phát hành, không đổi. -->

**Business Application Kernel for the AI Era.**
**One Core — Thousands of Business Applications.**
*The red thread through your business data.*

> **Standalone by default. Connected by design.** — Chạy riêng được ngay. Nối lại thì thành một hệ thống.

<!-- [2026-11-30 06:53 PM Johnny Chu - Chu Hoàng Anh] BRAND — sơ đồ ba trụ cột → OpenSilk (chủ duyệt ảnh 2026-11-30) -->
<p align="center"><img src="docs/brand/opensilk-ba-tru-cot.svg" alt="Ba trụ cột: Vibe nhanh (Build Fast) — ít code, ít token, tập trung nghiệp vụ; Tin cậy (Trust) — toàn vẹn, kiểm chuẩn, truy vết được; Kết nối (Connect) — ứng dụng độc lập, nghiệp vụ xuyên suốt. Sợi chỉ đỏ nối cả ba về OpenSilk: Business Continuity by Design — One Thread. Infinite Apps." width="760"></p>

## Open Silk là gì — nói cho dễ hiểu

Bạn muốn có phần mềm quản lý cho công ty mình: bán hàng, kho, khách hàng, nhân sự, kế toán.
Trước đây có hai đường: **mua** một bộ ERP to (đắt, khó sửa, dữ liệu nằm ở người ta), hoặc **tự viết** (mỗi app lại làm lại từ đầu: đăng nhập, phân quyền, form, danh sách, nhập / xuất Excel, lưu vết…).

Open Silk là đường thứ ba: **cái nhân dùng chung** lo hết phần "app nào cũng cần". Bạn — hoặc AI viết code cho bạn — chỉ viết phần **nghiệp vụ riêng** của mình.

- WordPress giúp làm **website** nhanh. Open Silk giúp làm **phần mềm quản trị** nhanh.
- Mã nguồn mở. Dữ liệu nằm trên máy chủ của bạn. Không ai khoá bạn lại.

## Điểm khác biệt: dữ liệu doanh nghiệp chạy xuyên suốt

Phần mềm rời rạc làm doanh nghiệp khổ ở đúng một chỗ: **mỗi phần mềm nói một kiểu**. Món hàng bên bán hàng mã này, bên kho mã khác, sang kế toán lại gõ lại. Cuối tháng ngồi đối chiếu bằng Excel.

Open Silk được viết bởi người làm nghiệp vụ, nên nó xử lý chuyện này **ngay từ trong nhân**, bằng ba trụ cột:

| Trụ cột | Nói dân dã | Bạn được gì |
|---|---|---|
| **Danh mục** (Master Data) | Một món hàng, một khách hàng, một kho — **một mã suốt đời**, ở app nào cũng là nó. Mỗi loại dữ liệu có **một chủ** được sửa; app khác chỉ đọc hoặc gửi đề xuất. | Không còn "hai nơi sửa hai kiểu". Đổi tên, đổi mã hiển thị vẫn không lạc dữ liệu cũ. |
| **Chứng từ** (Document) | Đơn đặt → phiếu bán → phiếu xuất kho → hoá đơn → bút toán: **nối thành một chuỗi**, có phiên bản, có người duyệt, có lưu vết. | Cầm một mã bất kỳ, **lần ngược ra cả câu chuyện**: ai lập, ai duyệt, sinh ra từ đâu, đã ghi sổ chưa. |
| **Đồng bộ** (Sync) | Các app nói chuyện bằng **sự kiện có hợp đồng**, không chọc thẳng vào dữ liệu của nhau. App kia tắt thì app này vẫn chạy; bật lại thì **tự bắt kịp, không nhân đôi**. | Thêm app mới không phải viết lại cơ chế tích hợp. Rút một app ra, phần còn lại không sập. |

**Ví dụ một ngày:** nhân viên chốt đơn trên CRM → quầy bán in phiếu → kho xuất hàng → kế toán ghi sổ. Bốn app, bốn cơ sở dữ liệu riêng, **một sợi chỉ xuyên suốt**. Sếp hỏi "đơn này sao chưa có tiền?" — bấm một mã là thấy nó đang nằm ở bước nào.

Mỗi app là một hạt, hợp đồng dữ liệu là sợi chỉ: xâu lại thành **một chiếc vòng**, không cần trộn mã nguồn hay gộp cơ sở dữ liệu.

### Vì sao tên là Open Silk

Doanh nghiệp dùng hàng chục phần mềm, mỗi phần mềm một repo, một nhóm làm, một cơ sở dữ liệu. Chỗ khổ nằm ở **khoảng trống giữa chúng**. Open Silk là **sợi chỉ đỏ** đi qua khoảng trống ấy:

- **sợi chỉ, không phải tấm vải:** mỗi repo vẫn độc lập, chạy riêng, phát hành riêng; tắt một app, phần còn lại không sập;
- **một sợi, xuyên suốt:** một mã cho một món hàng ở mọi app, một chuỗi chứng từ từ đơn đặt tới bút toán, một kiểu sự kiện để các app nói chuyện;
- **màu đỏ, nhìn thấy được:** cầm một mã bất kỳ, lần theo ra cả câu chuyện — minh bạch là mặc định;
- **lụa, bền và mảnh:** hợp đồng dữ liệu nhỏ, có phiên bản, có bộ kiểm.

**Hàng chục repo độc lập, một luồng dữ liệu thống nhất, xuyên suốt, minh bạch.** Hôm nay sợi chỉ đã đi qua open-ketoan và open-cake; các hạt khác đang xâu tiếp ([hệ sinh thái](docs/ECOSYSTEM.md)).

> **Nói thật về tiến độ:** phần *một app chạy riêng* (danh mục, chứng từ có chuỗi và phiên bản, lưu vết, phân quyền, form / danh sách tự sinh) đã có mã và test. Phần *nối nhiều app* (sổ nhận sự kiện, feed đồng bộ, đối soát, chuyển chủ dữ liệu) đang làm. Bảng từng hạng mục: [docs/PROGRESS.md](docs/PROGRESS.md).

## Bạn viết gì, Open Silk lo gì

Đây là **toàn bộ** mã cho một danh mục "Nhóm khách" trong module mẫu của repo (chạy thật, có test):

```js
export const NhomKhach = defineEntity({
  key: 'golden.nhom-khach', label: 'Nhóm khách', class: 'config',
  storage: { table: 'golden_nhom_khach' }, lifecycle: 'archive',
  permissions: { read: 'documents:read', write: 'documents:write' },
  fields: {
    code: field.code('Mã nhóm', { upper: true, unique: true }),
    name: field.text('Tên nhóm', { max: 120, search: true }),
    discount: field.number('Chiết khấu %', { min: 0, max: 100, default: 0 }),
  },
});

export const NhomKhachScreen = defineScreen({
  entity: 'golden.nhom-khach', views: ['list', 'form', 'detail'],
  actions: ['create', 'update', 'archive'], import: true, export: true, activities: true,
  menu: { group: 'ban-hang', label: 'Nhóm khách', order: 20 },
});
```

Từ hai khai báo đó, Open Silk tự lo: API thêm / sửa / lưu trữ / đọc, chống trùng mã, danh sách có lọc – tìm – sắp, xuất CSV / JSON, nhập có chạy thử báo lỗi từng dòng, màn danh sách + form + chi tiết, menu, phân quyền (không quyền thì không thấy nút), lưu vết ai làm gì, công cụ cho AI agent (MCP).

**Đo thật trên module mẫu:** phần máy chủ từ 177 dòng viết tay còn 78; một màn giao diện từ khoảng 110 dòng React còn 8 ([Scoreboard DX](docs/scoreboard/DX.md)).

## Kiến trúc một trang

```text
┌──────────────────────────── HỆ SINH THÁI OPEN SILK ────────────────────────────┐
│  Open-Kế Toán   Open-Kiot   Open-Cake   Open-HRM   Open-MRP   Open-CRM         │
│  Open-WMS   Open-Dashboard   …   App của bạn                                   │
├──────────────── SỢI CHỈ XUYÊN SUỐT (Business Continuity Spine) ────────────────┤
│  Định danh · API · Sự kiện · Hợp đồng · Chủ dữ liệu · Đồng bộ                  │
├────────────────────────────────────────────────────────────────────────────────┤
│ L5  Developer & AI Experience    SDK · CLI · Bàn soi (Inspector) · Skills ·    │
│                                  Testing · Scaffold                            │
│ L4  Application Framework        Form · List · View · Dashboard · Report ·     │
│                                  Import / Export                               │
│ L3  Business Continuity          Danh mục · Chứng từ · Đồng bộ                 │
│ L2  Business Application Engine  Entity · Metadata · Workflow · Action ·       │
│                                  Permission · Module                           │
│ L1  OPEN SILK KERNEL             Identity · Database · Cache · Storage ·       │
│                                  Transaction · Audit · Event · Security        │
└──────────────  TypeScript · PostgreSQL · Kysely · Fastify · React  ────────────┘
```

Chi tiết từng lớp, luật của nhân và mục lục hợp đồng: [docs/KERNEL.md](docs/KERNEL.md) · [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Dành cho ai

| Bạn là | Open Silk giúp gì |
|---|---|
| **Chủ doanh nghiệp** | Phần mềm của mình, dữ liệu của mình. Dùng trước một app, cần thì cắm thêm; không phải mua cả bộ. |
| **Vibe coder** | Tả nghiệp vụ, AI viết module theo khuôn có sẵn; nhân lo phần khó (quyền, lưu vết, đồng bộ). |
| **Developer** | Khai báo thay vì lặp lại; test chạy trên Postgres thật; có Bàn soi để biết câu SQL nào chậm, ai gọi. |
| **AI agent** | Đọc schema, registry, hợp đồng thay vì đoán; mọi thao tác ghi đều qua cổng có kiểm quyền. |
| **Chuyên gia nghiệp vụ** | Quy trình, chứng từ, luật duyệt nằm ở khai báo đọc được, không chìm trong mã. |
| **Startup · đối tác · cộng đồng** | Làm app ngành dọc trên một nhân chung; cải tiến tốt được rút ngược về nhân cho mọi người. |

## Hệ sinh thái — ai đang dùng Open Silk

| Repo | Là gì | Tình trạng với Open Silk |
|---|---|---|
| [open-cake](https://github.com/hoanganh8389/open-cake) | Open Customer Framework — CRM / chăm sóc khách đa kênh | đang chạy trên **Open Silk 0.7.0** |
| [open-ketoan](https://github.com/hoanganh8389/open-ketoan) | Kế toán + ERP nội bộ; nơi nhân này sinh ra | đang chuyển sang dùng bản phát hành của Open Silk ([PHASE-001](docs/phases/PHASE-001-OPEN-KETOAN-TREN-OPEN-CORE/README.md)) |
| open-kiot | Lõi giao dịch bán lẻ (hiện là plugin WordPress / PHP) | **chưa khởi tạo trên Open Silk**; nối qua hợp đồng chung, bản TypeScript để sau |
| open-pos · [open-ketoan-bridge](https://github.com/hoanganh8389/open-ketoan-bridge) | POS WordPress + cầu nối sang kế toán | nối qua hợp đồng, không dùng mã lõi |
| open-hrm · open-mrp · open-wms · open-dashboard | nhân sự · sản xuất · kho · bảng điều hành | kế hoạch — chưa có repo |
| **App của bạn** | — | [bắt đầu ở đây](#cài) |

Ba repo nền đi cùng: [bizcity-platform](https://github.com/hoanganh8389/bizcity-platform) (chuẩn + bộ kiểm) · **Open Silk** (repo `open-silk`, repo này) · [bizcity-open-setup](https://github.com/hoanganh8389/bizcity-open-setup) (cấp và quản lý bản cài). Bảng đầy đủ kèm phiên bản: [docs/ECOSYSTEM.md](docs/ECOSYSTEM.md).

## Sứ mệnh và thước đo

**Open Silk hướng tới dân chủ hoá việc xây dựng và làm chủ phần mềm quản trị doanh nghiệp.**

Chúng tôi không đo thành công bằng số tính năng. Chúng tôi đo bằng:

1. Số developer dùng Core.
2. Số ứng dụng cộng đồng phát triển độc lập.
3. Số dòng code developer **không còn phải viết**.
4. Số ứng dụng liên thông mà **không phải xây lại cơ chế tích hợp**.
5. Số cải tiến từ cộng đồng được đưa ngược về Core.
6. Mức tự chủ công nghệ và dữ liệu của doanh nghiệp.

Số đo hiện tại, cột mốc và lộ trình: [docs/ROADMAP.md](docs/ROADMAP.md).

## Theo dõi dự án

| Muốn biết | Mở |
|---|---|
| Tầm nhìn, giá trị cốt lõi, khác WordPress thế nào | [docs/FOUNDATION.md](docs/FOUNDATION.md) |
| Lộ trình, cột mốc, thước đo sứ mệnh | [docs/ROADMAP.md](docs/ROADMAP.md) |
| Tiến độ kỹ thuật theo từng lớp, phase, lane | [docs/PROGRESS.md](docs/PROGRESS.md) |
| Phương án kỹ thuật của nhân, luật, mục lục hợp đồng | [docs/KERNEL.md](docs/KERNEL.md) |
| Ai đang làm việc gì, giữ chỗ | [docs/phases/LANES.md](docs/phases/LANES.md) · [CLAIMS.md](docs/phases/CLAIMS.md) |
| Luật cho người và AI agent viết mã lõi | [AGENTS.md](AGENTS.md) |

### Số đo và tài liệu kỹ thuật

| Theo dõi | Ở đâu |
|---|---|
| **Scoreboard** ERP-12 × app (mức 0–4, bằng chứng) | [docs/scoreboard/SCOREBOARD.md](docs/scoreboard/SCOREBOARD.md) · máy đọc [scoreboard.json](docs/scoreboard/scoreboard.json) |
| **Kiến trúc** | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) |
| **Mockup giao diện** (`bizcity_ux@1` — f1–f20 đã duyệt) | [docs/ui/mockup-shots/](docs/ui/mockup-shots/) · nguồn [web-shell.html](docs/ui/mockup-src/web-shell.html) |
| **Phase** | [docs/phases/](docs/phases/README.md) |
| Trong app | **Cài đặt hệ thống › Tình trạng nền tảng** (màn `PlatformStatus` của web-shell — [mockup](docs/ui/mockup-shots/f5-tinh-trang-nen-tang.png)) |

## Ba vai nền (canon R-CANON-17)

| Vai | Repo | Giữ |
|---|---|---|
| open-platform (luật) | [bizcity-platform](https://github.com/hoanganh8389/bizcity-platform) | chuẩn `BIZCITY-*`, schema hợp đồng nền, bộ kiểm |
| **Open Silk (lõi)** | **repo này** (`open-silk`) | mã lõi `@bizcity/*`, migration lõi, bản phát hành |
| open-setup (cấp instance) | [bizcity-open-setup](https://github.com/hoanganh8389/bizcity-open-setup) | registry Workspace × app, ghi `core_version` |

Luật cấp hệ: [canon open-hub §2.2](https://github.com/hoanganh8389/open-hub/blob/main/docs/canon/BIZCITY-OPEN-CANON-v1.md).

## Gói (đích)

| Gói | Chứa | Từ bước |
|---|---|---|
| `@bizcity/platform` | kernel: Workspace / Instance / Tenant, Identity + Authz, Settings, Meta + Records, Storage, Cache, khung Documents, Secrets, Event / Outbox, Audit, Migration, Database Router, log / metric / trace | C2 (từ bizcity-platform), C3 (bản mới của open-ketoan), C5 (từ open-cake) |
| `@bizcity/contracts` | hợp đồng nền: phong bì API, mã lỗi chung, khuôn sự kiện, bằng chứng, authz, settings, module, MCP | C2, tách phần kế toán ở C4 |
| `@bizcity/server` | Fastify: site theo `Host`, `ctx`, nạp module, action → REST + MCP, `/_sites/v1` khung | C5 |
| `@bizcity/web-shell` · `ui-kit` · `action-client` | giao diện khung, thành phần chung, `useAction` | C5 |
| `@bizcity/module-sdk` · `cli` | `defineModule`, manifest; `bizcity site …`, `create-app` | C5, C8 |

## Phiên bản

- **Một số chung** cho mọi gói (`open-core 0.3.0` = `@bizcity/platform@0.3.0` = `@bizcity/contracts@0.3.0`…), nối tiếp dòng 0.2.0 của bizcity-platform; **1.0** ở bước C8. Kiểm: `pnpm test` (`tools/kiem-khung.mjs`).
- Phát hành: tag `vX.Y.Z` ⇒ tệp `.tgz` đính kèm GitHub Release (Q-CORE-7); app cài bằng URL.
- App ghim `^MAJOR.MINOR`; module khai `requires: { "open-core": "^1.0" }`.

## Cài

<!-- [2026-11-29 04:40 PM Johnny Chu - Chu Hoàng Anh] TAM-NHIN — ví dụ cài theo bản phát hành hiện tại 0.7.0 (năm gói có trong Release) --> <!-- [2026-11-29 11:39 PM Johnny Chu - Chu Hoàng Anh] PHÁT HÀNH 0.7.1 — 0.7.1, sáu gói (thêm catalog) -->
```json
"@bizcity/contracts":  "https://github.com/hoanganh8389/open-silk/releases/download/v0.7.3/bizcity-contracts-0.7.3.tgz",
"@bizcity/platform":   "https://github.com/hoanganh8389/open-silk/releases/download/v0.7.3/bizcity-platform-0.7.3.tgz",
"@bizcity/web-shell":  "https://github.com/hoanganh8389/open-silk/releases/download/v0.7.3/bizcity-web-shell-0.7.3.tgz",
"@bizcity/module-sdk": "https://github.com/hoanganh8389/open-silk/releases/download/v0.7.3/bizcity-module-sdk-0.7.3.tgz",
"@bizcity/catalog":    "https://github.com/hoanganh8389/open-silk/releases/download/v0.7.3/bizcity-catalog-0.7.3.tgz"
```

Test (Postgres 16 thật, `bizcity-platform` cạnh repo cho `users-check`): dựng máy chủ thử `docker run -d --name oc-test-pg -e POSTGRES_USER=octest -e POSTGRES_PASSWORD=octest -p 127.0.0.1:55499:5432 postgres:16-alpine` rồi `TEST_DATABASE_URL=postgres://octest:octest@127.0.0.1:55499/postgres pnpm test` — mỗi tệp test tạo CSDL riêng, áp migration lõi, chạy action / chứng từ / sự kiện / RLS thật (`packages/platform/test/_csdl.mjs`); không có `TEST_DATABASE_URL` thì các ca cần CSDL bỏ qua. Đóng gói: `pnpm run build && node tools/dong-goi.mjs 0.6.0`.

## Giấy phép

GPL-2.0-or-later ([LICENSE](LICENSE)). Open Silk là sản phẩm của BizCity. Nhãn hiệu BizCity: [TRADEMARK.md](TRADEMARK.md).
