<!-- [2026-11-30 11:18 PM Johnny Chu - Chu Hoàng Anh] TAM-NHIN — README khởi tạo lại theo bản chủ gửi: One Business Document. One App.; ảnh tổng quan nền trắng đỏ-đen; thêm mục "kế toán từ một tài liệu, dữ liệu vẫn xuyên suốt". Câu văn viết "Open Silk" theo docs/BRAND.md §1. -->
<p align="center"><img src="docs/brand/opensilk-tong-quan.svg" alt="Open Silk — One Business Document. One App. Tài liệu nghiệp vụ đi qua AI + Open Silk thành ứng dụng doanh nghiệp; CRM, POS, Kho, Kế toán, AI Agent nối bằng một sợi chỉ đỏ: một mã cho mỗi khách hàng, mặt hàng, chứng từ. Vibe Fast · Build Trust · Connected by Design." width="820"></p>

# Open Silk — One Business Document. One App.

**Một tài liệu nghiệp vụ. Một ứng dụng doanh nghiệp.**

*Vibe Fast. Build Trust. Connected by Design.*

Open Silk là nền tảng mã nguồn mở hướng tới giúp mọi người biến **một tài liệu nghiệp vụ** thành **ứng dụng doanh nghiệp** bằng AI. Các ứng dụng cùng theo chuẩn Open Silk có thể tự nhận diện, kết nối, giao tiếp và đồng bộ dữ liệu khi được cấp quyền và có hợp đồng tương thích.

> Repo `open-silk` (trước 29/11/2026 là `open-core`) · gói `@bizcity/*` · **by BizCity** · tên gọi: [docs/BRAND.md](docs/BRAND.md).

## Tầm nhìn

Bạn muốn có phần mềm bán hàng, nhân sự, kho, kế toán cho doanh nghiệp mình.

Thay vì bắt đầu bằng hàng nghìn dòng code, bạn bắt đầu bằng **một tài liệu** mô tả doanh nghiệp vận hành thế nào. AI đọc tài liệu, hỏi lại chỗ chưa rõ, xây ứng dụng trên Open Silk và kiểm thử theo chính đặc tả đó. Bạn duyệt những quyết định quan trọng trước khi dùng thật.

**Bạn lo nghiệp vụ. AI lo xây. Open Silk lo nền.**

```text
Tài liệu nghiệp vụ → AI + Open Silk → Ứng dụng doanh nghiệp
                                          ↕
                                 App khác & AI Agent
```

## Ba trụ cột

| | |
|---|---|
| **Vibe Fast — xây nhanh** | Không bắt đầu từ số không. Dữ liệu, đăng nhập, phân quyền, form, danh sách, API, workflow, chứng từ, báo cáo, công cụ phát triển: dùng lại từ nền chung. AI chỉ viết phần làm nên khác biệt. |
| **Build Trust — đáng tin** | Phần mềm doanh nghiệp phải chạy **đúng**, kiểm chứng và truy vết được. Giao dịch, kiểm dữ liệu, bộ kiểm chuẩn, lưu vết, chống gửi lặp, Bàn soi nằm sẵn trong nền. AI không được bỏ qua bất biến nghiệp vụ để app "chạy cho nhanh". |
| **Connected by Design — kết nối từ gốc** | App theo chuẩn Open Silk nhận ra nhau, trao đổi chứng từ và đồng bộ dữ liệu khi được cấp quyền. Không chung mã nguồn, không chung cơ sở dữ liệu, không viết lại tích hợp cho mỗi app mới. |

## Một tài liệu thành phần mềm kế toán — dữ liệu vẫn xuyên suốt

Ba doanh nghiệp làm kế toán theo ba cách: bán lẻ, dịch vụ, sản xuất. Mỗi nơi viết **một tài liệu** tả cách mình làm. AI đọc từng tài liệu và dựng **ba phần mềm kế toán khác nhau** trên Open Silk.

Khác nhau ở **nghiệp vụ**. Giống nhau ở **nền**: thứ giữ dữ liệu xuyên suốt nằm trong lõi, AI không viết lại và không được bỏ qua.

| Lõi giữ | Nghĩa là |
|---|---|
| **Một mã suốt đời** | Mỗi khách hàng, mặt hàng, chứng từ có một định danh không đổi. App nào cũng hiểu đúng là nó. |
| **Một chủ dữ liệu** | Mỗi loại dữ liệu chỉ một nơi được sửa. Nơi khác đọc, hoặc gửi đề xuất. |
| **Chứng từ nối chuỗi** | Đơn → phiếu xuất → hoá đơn → bút toán: có phiên bản, người duyệt, lưu vết. Cầm một mã, lần ra cả câu chuyện. |
| **Gửi có biên nhận** | App trao đổi qua hộp thư nghiệp vụ. *Đã nhận* chưa phải *đã ghi sổ*. Gửi lại không nhân đôi. |
| **Bộ kiểm chung** | App sinh ra phải qua cùng bộ kiểm chuẩn trước khi nối với app khác. |

Nên phần mềm kế toán sinh từ tài liệu của bạn **vẫn nối được** với CRM, bán hàng, kho của chính bạn — mà không ai phải viết lại tích hợp.

> **Hôm nay:** open-cake (CRM) chạy trên lõi Open Silk 0.7.2; open-ketoan (kế toán) đã chạy thử trên gói lõi phát hành. Luồng *tài liệu → ứng dụng* và phần *nối nhiều app* đang hoàn thiện, chưa phải kết quả đo. Chi tiết: [docs/PROGRESS.md](docs/PROGRESS.md).

## Một lõi. Hàng nghìn ứng dụng.

Open Silk không phải một ERP nguyên khối. Mỗi app có mã nguồn, cơ sở dữ liệu và vòng đời riêng. **Chạy riêng khi cần, nối lại khi muốn.**

**Silk Thread** là lớp hợp đồng chung: định danh bất biến, Master Data, Document, Data Authority, REST API, Event, Sync. Trao đổi mặc định bằng PostgreSQL + Transactional Outbox / Inbox; không bắt buộc message broker trung tâm.

**Một đơn hàng đi xuyên doanh nghiệp:** CRM nhận đơn → bán hàng lập phiếu → kho xuất hàng → kế toán ghi sổ và báo lại → sản xuất nhận nhu cầu → AI Agent theo dõi, phát hiện lệch, hỗ trợ trong phạm vi quyền.

**Independent Apps. Connected Intelligence. Continuous Business.**

## Bạn viết gì, Open Silk lo gì

Toàn bộ mã cho danh mục "Nhóm khách" trong module mẫu (chạy thật, có test):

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

Open Silk tự lo: API, chống trùng mã, danh sách lọc – tìm – sắp, nhập / xuất, màn danh sách + form + chi tiết, menu, phân quyền, lưu vết, công cụ cho AI agent (MCP). <!-- [2026-12-02 11:02 PM Johnny Chu - Chu Hoàng Anh] KHUNG-TIEN-DO --> Thêm từ đợt khung 2026-12-02 (trên `main`, chưa phát hành): **việc nền + việc định kỳ** (`defineJob`, `defineSchedule`), **tìm khắp các danh sách** theo quyền, **khung báo cáo** (`defineReport`: tổng đúng số thập phân, drill-down, xuất CSV), **đường dẫn tải tệp có hạn**, **bộ lọc dùng chung** theo đơn vị / chi nhánh, **màn Cài đặt** sinh từ sổ cài đặt, **nền đa ngôn ngữ**. **Đo trên module mẫu:** máy chủ 177 → 78 dòng; một màn 110 → 8 dòng ([Scoreboard DX](docs/scoreboard/DX.md)).

## Dành cho ai?

- **Chủ doanh nghiệp:** mô tả nghiệp vụ, làm chủ phần mềm và dữ liệu.
- **Chuyên gia nghiệp vụ:** biến kiến thức ngành thành đặc tả kiểm chứng được.
- **Vibe coder, developer:** xây trên nền chung, đóng góp ngược năng lực phổ thông.
- **AI Agent:** xây, kiểm thử, giao tiếp qua công cụ, hợp đồng và phạm vi quyền rõ ràng.

## Hệ sinh thái

| Repo | Là gì | Với Open Silk |
|---|---|---|
| [open-cake](https://github.com/hoanganh8389/open-cake) | CRM / chăm sóc khách đa kênh | chạy trên **0.7.2** |
| [open-ketoan](https://github.com/hoanganh8389/open-ketoan) | Kế toán + ERP nội bộ; nơi lõi sinh ra | đang chuyển sang bản phát hành ([PHASE-001](docs/phases/PHASE-001-OPEN-KETOAN-TREN-OPEN-CORE/README.md)) |
| open-kiot · open-pos · [open-ketoan-bridge](https://github.com/hoanganh8389/open-ketoan-bridge) | Bán lẻ, POS WordPress + cầu nối | nối qua hợp đồng chung |
| open-hrm · open-mrp · open-wms | nhân sự · sản xuất · kho | kế hoạch |

Repo nền đi cùng: [bizcity-platform](https://github.com/hoanganh8389/bizcity-platform) (chuẩn + bộ kiểm) · [bizcity-open-setup](https://github.com/hoanganh8389/bizcity-open-setup) (cấp bản cài). Bảng đầy đủ: [docs/ECOSYSTEM.md](docs/ECOSYSTEM.md).

## Mã nguồn mở. Tự chủ. Xuyên suốt.

Lấy cảm hứng từ tơ lụa Việt Nam, Open Silk dệt hàng nghìn ứng dụng độc lập thành một hệ thống liền mạch, mà không tước quyền tự chủ của từng ứng dụng và từng doanh nghiệp.

Sứ mệnh: **dân chủ hoá việc xây dựng và làm chủ phần mềm quản trị doanh nghiệp.**

**Standalone by default. Connected by design.**

## Trạng thái phát triển

Đây là tầm nhìn và kiến trúc đích, **không** phải cam kết rằng mọi tài liệu nghiệp vụ hôm nay đều tự sinh được ứng dụng production hoàn chỉnh. Khung khai báo đã có nền; luồng tài liệu → ứng dụng, kiểm chứng nghiệp vụ và liên thông nhiều app còn phải hoàn thiện và chứng minh bằng kịch bản chạy thật.

<!-- [2026-11-27 11:20 PM Johnny Chu - Chu Hoàng Anh] C1 — chủ chốt Q-CORE-1…7 (bizcity-platform NC-003): repo mã lõi riêng, mọi gói @bizcity/* chung một số phiên bản. -->
> **Bản hiện tại:** 🟢 **0.7.4** <!-- [2026-12-01 12:37 AM Johnny Chu - Chu Hoàng Anh] PHÁT HÀNH 0.7.4 --> — hết bốn lỗi lõi mở (route công khai đọc phiên, gửi lặp có đầu ra lồng, móc sau commit, phiên bản lõi), sửa epoch khi chuyển chủ dữ liệu, thêm `ui-kit`. Trước đó **0.7.3** <!-- [2026-11-30 11:13 PM Johnny Chu - Chu Hoàng Anh] PHÁT HÀNH 0.7.3 --> — bản bảo mật: `fastify` 5.12.8 (app nâng cùng bản), sổ nhận đồng bộ 0013–0015. Trước đó **0.7.2** <!-- [2026-11-30 08:26 PM Johnny Chu - Chu Hoàng Anh] PHÁT HÀNH 0.7.2 --> — sửa đua vai module khi nhiều site cùng máy chủ cài một lúc, kiểu bảng bắt kịp open-ketoan, giao tới bản cài khác (0012). **Mức đáp ứng tài liệu:** open-core **73 %** <!-- [2026-12-02 11:02 PM Johnny Chu - Chu Hoàng Anh] KHUNG-TIEN-DO --> (đo lại 2026-12-02 trên `main`) · open-cake 51 % · open-ketoan 65 % (đo 2026-11-28) — [scoreboard](docs/scoreboard/SCOREBOARD.md). **Trên `main`, chưa phát hành:** màn Kết nối + Chủ dữ liệu (phần lõi), màn Cài đặt, việc nền / định kỳ, tìm kiếm, báo cáo, đường dẫn tải ký, bộ lọc dùng chung, nền đa ngôn ngữ — xem [PROGRESS](docs/PROGRESS.md). Lịch sử bản: [CHANGELOG.md](CHANGELOG.md).

| Muốn biết | Mở |
|---|---|
| Tiến độ kỹ thuật | [docs/PROGRESS.md](docs/PROGRESS.md) |
| Lộ trình, thước đo sứ mệnh | [docs/ROADMAP.md](docs/ROADMAP.md) |
| Kiến trúc, nhân, hợp đồng | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) · [docs/KERNEL.md](docs/KERNEL.md) |
| Nền tảng, giá trị cốt lõi | [docs/FOUNDATION.md](docs/FOUNDATION.md) |
| Ai làm gì | [docs/phases/LANES.md](docs/phases/LANES.md) · [AGENTS.md](AGENTS.md) |

## Cài

```json
"@bizcity/contracts":  "https://github.com/hoanganh8389/open-silk/releases/download/v0.7.4/bizcity-contracts-0.7.4.tgz",
"@bizcity/platform":   "https://github.com/hoanganh8389/open-silk/releases/download/v0.7.4/bizcity-platform-0.7.4.tgz",
"@bizcity/web-shell":  "https://github.com/hoanganh8389/open-silk/releases/download/v0.7.4/bizcity-web-shell-0.7.4.tgz",
"@bizcity/module-sdk": "https://github.com/hoanganh8389/open-silk/releases/download/v0.7.4/bizcity-module-sdk-0.7.4.tgz",
"@bizcity/catalog":    "https://github.com/hoanganh8389/open-silk/releases/download/v0.7.4/bizcity-catalog-0.7.4.tgz"
```

Test trên Postgres 16 thật: `docker run -d --name oc-test-pg --shm-size=1g -e POSTGRES_USER=octest -e POSTGRES_PASSWORD=octest -p 127.0.0.1:55499:5432 postgres:16-alpine` rồi `TEST_DATABASE_URL=postgres://octest:octest@127.0.0.1:55499/postgres pnpm test`. Không có `TEST_DATABASE_URL` thì các ca cần CSDL bỏ qua. <!-- [2026-12-01 02:08 PM Johnny Chu - Chu Hoàng Anh] LOI-DA-GAP L-97 — công cụ dọn CSDL thử mồ côi --> Mỗi worktree để lại khoảng 75 CSDL `oc_t_…` trên máy thử; xoá worktree không xoá chúng. Xem và dọn: `node tools/don-csdl-thu.mjs` (chỉ liệt kê) · `--xoa` (xoá CSDL của worktree không còn, tạo quá 24 giờ, không ai đang nối).

## Giấy phép

GPL-2.0-or-later ([LICENSE](LICENSE)). Open Silk là sản phẩm của BizCity. Nhãn hiệu: [TRADEMARK.md](TRADEMARK.md).

---

**Open Silk — One Thread. Infinite Apps. Infinite Agents.**

<!-- opensilk:footer:start -->
---

## [Clone Everything](https://github.com/hoanganh8389/clone-everything)

**Start with 90% done.**

One Business Document. One App. 10 Minutes.

- 90% of the foundation is ready.
- Focus on your unique business logic.
- Build with trust.
- Connect applications by design.
- Own your code. Own your data.

**[Powered by OpenSilk](https://github.com/hoanganh8389/open-silk).**

<sub>The 90% figure is a design target, not a measured result.</sub>

## [Clone Everything](https://github.com/hoanganh8389/clone-everything)

**Bắt đầu với 90% đã hoàn tất.**

Một tài liệu nghiệp vụ. Một ứng dụng. 10 phút.

Không cần xây dựng mọi thứ từ đầu. Chỉ cần tập trung vào nghiệp vụ đặc thù của bạn.

Phát triển nhanh. Tin cậy. Kết nối xuyên suốt.

**[Powered by OpenSilk](https://github.com/hoanganh8389/open-silk).**

<sub>Con số 90% là mục tiêu thiết kế, chưa phải kết quả đo.</sub>
<!-- opensilk:footer:end -->
