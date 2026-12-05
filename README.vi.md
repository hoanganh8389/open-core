<!-- [2026-11-30 11:18 PM Johnny Chu - Chu Hoàng Anh] TAM-NHIN — README khởi tạo lại theo bản chủ gửi: One Business Document. One App.; ảnh tổng quan nền trắng đỏ-đen; thêm mục "kế toán từ một tài liệu, dữ liệu vẫn xuyên suốt". Câu văn viết "Open Silk" theo docs/BRAND.md §1. -->
<!-- [2026-12-02 11:53 PM Johnny Chu - Chu Hoàng Anh] TAM-NHIN — viết lại README theo bản chủ gửi: Vibe Anything. Build with Trust.; bảng 14 nỗi đau khi vibe code → giá trị; 7 nhóm giá trị cốt lõi; giữ bản hiện tại, mẫu code đã đo, cách cài, khối footer sinh tự động. -->
<!-- [2026-12-02 11:57 PM Johnny Chu - Chu Hoàng Anh] TAM-NHIN — chủ chốt: open-silk chuẩn tiếng Anh (quốc tế), bản tiếng Việt chuyển sang README.vi.md; tiêu đề "Open Silk — Start with 90% done", dòng dưới "Một tài liệu nghiệp vụ. Một ứng dụng doanh nghiệp."; liên kết qua lại hai bản. -->
<p align="center"><a href="README.md">English</a> · <b>Tiếng Việt</b></p>

<p align="center"><img src="docs/brand/opensilk-tong-quan.svg" alt="Open Silk — One Business Document. One App. Tài liệu nghiệp vụ đi qua AI + Open Silk thành ứng dụng doanh nghiệp; CRM, POS, Kho, Kế toán, AI Agent nối bằng một sợi chỉ đỏ: một mã cho mỗi khách hàng, mặt hàng, chứng từ. Vibe Fast · Build Trust · Connected by Design." width="820"></p>

# Open Silk — Start with 90% done

**Một tài liệu nghiệp vụ. Một ứng dụng doanh nghiệp.**

**Vibe Anything. Build with Trust.**

<sub>Bắt đầu với 90% đã hoàn tất, chỉ cần bổ sung thêm tài liệu nghiệp vụ. Con số 90% là mục tiêu thiết kế, chưa phải kết quả đo.</sub>

*Nền tảng mã nguồn mở để con người và AI cùng xây dựng những phần mềm doanh nghiệp đáng tin cậy, dễ dùng và kết nối liền mạch.*

> Repo `open-silk` (trước 29/11/2026 là `open-core`) · gói `@bizcity/*` · **by BizCity** · bản hiện tại **0.7.4** · tên gọi: [docs/BRAND.md](docs/BRAND.md).

---

## Viết phần mềm chưa bao giờ dễ như bây giờ. Nhưng...

AI có thể giúp bạn viết một phần mềm bán hàng chỉ trong vài giờ.

Giao diện đẹp. Tính năng chạy được. Bạn rất hào hứng.

Nhưng khi chuẩn bị đưa vào sử dụng thực tế, hàng loạt câu hỏi xuất hiện:

- AI thiết kế cơ sở dữ liệu đã đúng chưa?
- Phần mềm có đủ an toàn, bảo mật không?
- Khi có hàng triệu đơn hàng, hệ thống còn chạy tốt không?
- Số liệu doanh thu, tồn kho, lợi nhuận có chính xác không?
- Khi thêm phần mềm kế toán, nhân sự, sản xuất, dữ liệu có kết nối được với nhau không?
- Giao diện nhìn đẹp nhưng nhân viên có thực sự dễ sử dụng không?
- Khi thêm tính năng mới, liệu AI có làm hỏng những tính năng đang chạy tốt không?
- Nếu xảy ra lỗi hoặc mất dữ liệu, ai sẽ xử lý?
- Sau một vài năm, liệu mình còn làm chủ được hệ thống do chính mình tạo ra không?

Viết một phần mềm chạy được đã trở nên dễ dàng hơn.

**Viết một phần mềm đủ tin cậy để vận hành cả doanh nghiệp vẫn là một bài toán khó.**

Open Silk được xây dựng để giải quyết bài toán đó.

## Nỗi đau khi vibe code, và giá trị Open Silk hướng tới

| Nỗi đau khi vibe code | Giá trị Open Silk hướng tới |
|---|---|
| Không biết AI thiết kế cơ sở dữ liệu đúng chưa | [Standard — Chuẩn](#01-chuẩn--standard) |
| Không biết hệ thống có lỗ hổng bảo mật không | [Standard — Chuẩn](#01-chuẩn--standard) |
| Demo chạy tốt, đưa vào vận hành lại phát sinh lỗi | [Trust — Tin cậy](#02-tin-cậy--trust) |
| Không biết số liệu có thực sự chính xác không | [Trust — Tin cậy](#02-tin-cậy--trust) |
| Không biết lỗi ở đâu, không biết cách khôi phục | [Trust — Tin cậy](#02-tin-cậy--trust) |
| Viết thêm phần mềm khác nhưng dữ liệu không liên thông | [Continuity — Liền mạch](#03-liền-mạch--continuity) |
| Mỗi phần mềm có một bộ danh mục, phải nhập liệu nhiều lần | [Continuity — Liền mạch](#03-liền-mạch--continuity) |
| Giao diện đẹp nhưng nhân viên thao tác khó khăn | [Usability — Dễ dùng](#04-dễ-dùng--usability) |
| Dữ liệu ngày càng nhiều, phần mềm ngày càng chậm | [Scalability — Mở rộng](#05-mở-rộng-và-tiến-hóa--scalability--evolvability) |
| Thêm tính năng mới lại làm hỏng tính năng cũ | [Evolvability — Tiến hóa](#05-mở-rộng-và-tiến-hóa--scalability--evolvability) |
| Đổi AI agent hoặc developer, người mới không hiểu hệ thống | [Evolvability — Tiến hóa](#05-mở-rộng-và-tiến-hóa--scalability--evolvability) |
| AI sửa code liên tục, tốn token và thời gian | [Simplicity — Đơn giản](#06-đơn-giản-và-kế-thừa--simplicity--reusability) |
| Hàng nghìn người cùng viết lại những tính năng giống nhau | [Reusability — Kế thừa](#06-đơn-giản-và-kế-thừa--simplicity--reusability) |
| Thay thế SaaS nhưng lại phụ thuộc nền tảng vibe code | [Sovereignty — Tự chủ](#07-tự-chủ--sovereignty) |

## Bạn lo nghiệp vụ. AI lo xây. Open Silk lo nền.

Thay vì yêu cầu AI xây dựng mọi thứ từ đầu, hãy để AI phát triển ứng dụng trên một nền tảng chung, với những thành phần có thể kế thừa, những quy tắc rõ ràng và cơ chế kiểm chứng.

Bạn tập trung vào cách doanh nghiệp của mình vận hành.

Open Silk tập trung xây dựng nền móng để phần mềm của bạn có thể vận hành đúng, kết nối với các phần mềm khác và phát triển lâu dài.

```text
Tài liệu nghiệp vụ → AI + Open Silk → Ứng dụng doanh nghiệp
                                          ↕
                                 App khác & AI Agent
```

## 7 giá trị cốt lõi

### 01. Chuẩn — Standard

**Đúng ngay từ nền móng.**

Bạn không cần tự nghiên cứu lại cách thiết kế cơ sở dữ liệu, phân quyền, bảo mật, quản lý chứng từ hay xử lý dữ liệu mỗi khi tạo một phần mềm mới.

Open Silk xây dựng các chuẩn chung về:

- Thiết kế và lưu trữ dữ liệu.
- Bảo mật, đăng nhập và phân quyền.
- Xử lý dữ liệu khối lượng lớn.
- Danh mục, định danh và chứng từ.
- Giao tiếp, đồng bộ giữa các ứng dụng.

AI có một bộ quy tắc để tuân theo, thay vì tự quyết định mọi thứ từ đầu.

### 02. Tin cậy — Trust

**Không chỉ chạy được, mà phải chạy đúng.**

Một đơn hàng không được ghi nhận hai lần.

Một giao dịch lỗi không được làm sai số liệu.

Một nhân viên không được truy cập dữ liệu ngoài phạm vi quyền hạn.

Một thay đổi không được âm thầm phá hỏng những nghiệp vụ đang hoạt động.

Open Silk đặt việc kiểm chứng, kiểm soát tính toàn vẹn dữ liệu, lưu vết và phát hiện sai lệch ngay trong thiết kế nền tảng: giao dịch, chống gửi lặp, lưu vết, bộ kiểm chuẩn chung. AI không được bỏ qua bất biến nghiệp vụ để app "chạy cho nhanh".

Niềm tin phải đến từ khả năng kiểm chứng, không chỉ từ lời khẳng định của AI.

### 03. Liền mạch — Continuity

**Nhiều phần mềm. Một dòng dữ liệu xuyên suốt.**

Hôm nay bạn tự viết phần mềm bán hàng.

Ngày mai bạn viết thêm phần mềm kho.

Tháng sau bạn viết phần mềm kế toán, nhân sự, sản xuất.

Bạn không nên phải nhập lại toàn bộ danh mục, xây lại cơ sở dữ liệu hay viết lại mọi tích hợp.

Các ứng dụng xây dựng theo chuẩn Open Silk hướng tới khả năng nhận diện, kết nối và trao đổi dữ liệu với nhau khi được cấp quyền. Lõi giữ những thứ làm nên dòng dữ liệu xuyên suốt:

| Lõi giữ | Nghĩa là |
|---|---|
| **Một mã suốt đời** | Mỗi khách hàng, mặt hàng, chứng từ có một định danh không đổi. App nào cũng hiểu đúng là nó. |
| **Một chủ dữ liệu** | Mỗi loại dữ liệu chỉ một nơi được sửa. Nơi khác đọc, hoặc gửi đề xuất. |
| **Chứng từ nối chuỗi** | Đơn → phiếu xuất → hoá đơn → bút toán: có phiên bản, người duyệt, lưu vết. Cầm một mã, lần ra cả câu chuyện. |
| **Gửi có biên nhận** | App trao đổi qua hộp thư nghiệp vụ. *Đã nhận* chưa phải *đã ghi sổ*. Gửi lại không nhân đôi. |

Mỗi ứng dụng có thể vận hành độc lập, nhưng khi kết nối, chúng có thể trở thành một hệ thống quản trị thống nhất.

Giống như những viên ngọc độc lập được nối với nhau bằng một sợi chỉ.

### 04. Dễ dùng — Usability

**Phần mềm được tạo bởi AI, nhưng phải phục vụ con người.**

Một phần mềm tốt không chỉ có giao diện đẹp.

Nhân viên phải dễ tìm kiếm, dễ nhập liệu, dễ tra cứu, dễ phát hiện sai sót và ít phải thực hiện những thao tác không cần thiết.

Open Silk xây dựng và chuẩn hóa các thành phần giao diện phổ biến:

- Danh sách, bộ lọc, tìm kiếm.
- Biểu mẫu nhập liệu.
- Chứng từ và quy trình phê duyệt.
- Nhập, xuất dữ liệu.
- Báo cáo và dashboard.

Mục tiêu là tạo ra trải nghiệm nhất quán giữa các ứng dụng, đồng thời tiếp tục hoàn thiện dựa trên phản hồi của người dùng thực tế.

Không phải mỗi lần vibe code là một lần phát minh lại cách sử dụng phần mềm.

### 05. Mở rộng và tiến hóa — Scalability & Evolvability

**Doanh nghiệp lớn lên, phần mềm phải lớn theo.**

Từ một cửa hàng đến hàng trăm cửa hàng.

Từ vài nghìn bản ghi đến hàng triệu giao dịch.

Từ một ứng dụng nhỏ đến một hệ thống gồm nhiều ứng dụng chuyên biệt.

Open Silk hướng tới kiến trúc có thể mở rộng từng phần, kiểm thử khi nâng cấp và thay thế từng ứng dụng mà không phải xây lại toàn bộ hệ thống. Quy tắc, hợp đồng và tài liệu nằm trong repo, để AI agent hay developer mới đều đọc được cách hệ thống vận hành.

Ứng dụng có thể thay đổi.

Công nghệ có thể thay đổi.

Nhưng dữ liệu, lịch sử và nghiệp vụ của doanh nghiệp phải được giữ gìn.

### 06. Đơn giản và kế thừa — Simplicity & Reusability

**Đừng bắt đầu lại từ số 0.**

Tại sao hàng nghìn người cùng vibe code phần mềm lại phải viết lại chức năng đăng nhập, phân quyền, danh mục, form nhập liệu, API và báo cáo?

Những gì có thể dùng chung, hãy cùng nhau xây dựng một lần và sử dụng nhiều lần.

Những gì đặc thù, hãy để mỗi người tự phát triển.

Mỗi ứng dụng mới, mỗi module mới và mỗi đóng góp từ cộng đồng đều có thể giúp những người đi sau bắt đầu nhanh hơn.

**Start with 90% done.** Bắt đầu với 90% đã hoàn tất, chỉ cần bổ sung thêm tài liệu nghiệp vụ.

Đó là mục tiêu mà Open Silk hướng tới (mục tiêu thiết kế, chưa phải kết quả đo): để con người và AI tập trung vào phần nghiệp vụ tạo ra giá trị thực sự.

### 07. Tự chủ — Sovereignty

**Phần mềm của bạn. Dữ liệu của bạn. Quyết định của bạn.**

Bạn có thể sở hữu mã nguồn, tự triển khai, lựa chọn hạ tầng, lựa chọn AI agent và phát triển phần mềm theo nhu cầu của mình.

Không bị buộc phải sử dụng một nhà cung cấp AI.

Không bị buộc phải sử dụng một nền tảng triển khai duy nhất.

Không bị buộc phải thay thế toàn bộ hệ thống chỉ vì muốn thay đổi một ứng dụng.

Mã nguồn mở không chỉ giúp giảm chi phí bản quyền.

Quan trọng hơn, nó trao lại quyền làm chủ công nghệ cho doanh nghiệp.

---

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

## Một lõi. Hàng nghìn ứng dụng.

Từ Open Silk, cộng đồng có thể cùng nhau xây dựng:

| Ứng dụng | Nghiệp vụ | Hôm nay |
|---|---|---|
| [open-cake](https://github.com/hoanganh8389/open-cake) | Bán hàng online, CRM, chăm sóc khách hàng | chạy trên lõi **0.7.2** |
| [open-ketoan](https://github.com/hoanganh8389/open-ketoan) | Kế toán, tài chính; nơi lõi sinh ra | đang chuyển sang bản phát hành ([PHASE-001](docs/phases/PHASE-001-OPEN-KETOAN-TREN-OPEN-CORE/README.md)) |
| open-kiot · open-pos · [open-ketoan-bridge](https://github.com/hoanganh8389/open-ketoan-bridge) | Bán hàng, quản lý cửa hàng, POS | nối qua hợp đồng chung |
| open-wms | Quản lý kho | kế hoạch |
| open-hrm | Nhân sự, chấm công, tiền lương | kế hoạch |
| open-mrp | Quản lý sản xuất | kế hoạch |
| open-anything | Bất kỳ ứng dụng nghiệp vụ nào bạn cần | bạn xây |

Mỗi ứng dụng có thể có mã nguồn, cơ sở dữ liệu và vòng đời phát triển riêng. **Chạy riêng khi cần, nối lại khi muốn.**

Open Silk là sợi chỉ kết nối những ứng dụng đó: **Silk Thread** là lớp hợp đồng chung (định danh bất biến, Master Data, Document, Data Authority, REST API, Event, Sync), trao đổi mặc định bằng PostgreSQL + Transactional Outbox / Inbox, không bắt buộc message broker trung tâm.

**Independent Apps. Connected Intelligence. Continuous Business.**

Repo nền đi cùng: [bizcity-platform](https://github.com/hoanganh8389/bizcity-platform) (chuẩn + bộ kiểm) · [bizcity-open-setup](https://github.com/hoanganh8389/bizcity-open-setup) (cấp bản cài). Bảng đầy đủ: [docs/ECOSYSTEM.md](docs/ECOSYSTEM.md).

## Một tài liệu nghiệp vụ. Một ứng dụng.

Hãy tưởng tượng bạn muốn xây dựng một phần mềm quản lý xưởng sản xuất.

Bạn bắt đầu bằng một tài liệu mô tả:

- Xưởng của bạn vận hành như thế nào.
- Ai làm việc gì.
- Dữ liệu nào cần quản lý.
- Quy trình nào cần kiểm soát.
- Kết quả nào cần đạt được.

AI sử dụng tài liệu đó để phát triển ứng dụng trên nền Open Silk, kế thừa những thành phần có sẵn và kiểm thử theo yêu cầu nghiệp vụ. Bạn duyệt những quyết định quan trọng trước khi dùng thật.

Bạn không cần bắt đầu bằng hàng nghìn dòng code.

Bạn bắt đầu bằng chính kiến thức và kinh nghiệm của mình.

## Vibe Anything. Clone Everything. Share Everything.

Chúng tôi không có tham vọng tự xây dựng tất cả phần mềm trên thế giới.

Chúng tôi muốn cùng cộng đồng xây dựng một nền tảng để bất kỳ ai cũng có thể tạo ra phần mềm của riêng mình.

Người hiểu bán lẻ xây phần mềm bán lẻ.

Người hiểu kế toán xây phần mềm kế toán.

Người hiểu sản xuất xây phần mềm sản xuất.

Mỗi người có thể clone, phát triển, kiểm chứng và chia sẻ lại những gì mình đã làm.

Người sau kế thừa thành quả của người trước.

Càng nhiều người tham gia, nền tảng càng hoàn thiện, việc xây dựng phần mềm càng đơn giản.

Tham gia: [Clone Everything](https://github.com/hoanganh8389/clone-everything).

## Dành cho ai?

- **Chủ doanh nghiệp:** muốn tự làm chủ phần mềm và dữ liệu.
- **Vibe coder:** muốn xây nhanh nhưng không phải đánh đổi sự tin cậy.
- **Developer:** muốn tập trung vào nghiệp vụ thay vì viết lại nền tảng.
- **Chuyên gia nghiệp vụ:** muốn biến kiến thức và kinh nghiệm thành phần mềm.
- **AI Agent:** cần một nền tảng có chuẩn, quy tắc và công cụ kiểm chứng rõ ràng.

## Bắt đầu

- [Clone Everything](https://github.com/hoanganh8389/clone-everything): một tài liệu nghiệp vụ thành một ứng dụng.
- [open-ketoan](https://github.com/hoanganh8389/open-ketoan) · [open-cake](https://github.com/hoanganh8389/open-cake): hai app xây trên lõi Open Silk.
- [Open Silk Releases](https://github.com/hoanganh8389/open-silk/releases): gói `@bizcity/*` đã phát hành.

### Cài gói lõi

```json
"@bizcity/contracts":  "https://github.com/hoanganh8389/open-silk/releases/download/v0.7.4/bizcity-contracts-0.7.4.tgz",
"@bizcity/platform":   "https://github.com/hoanganh8389/open-silk/releases/download/v0.7.4/bizcity-platform-0.7.4.tgz",
"@bizcity/web-shell":  "https://github.com/hoanganh8389/open-silk/releases/download/v0.7.4/bizcity-web-shell-0.7.4.tgz",
"@bizcity/module-sdk": "https://github.com/hoanganh8389/open-silk/releases/download/v0.7.4/bizcity-module-sdk-0.7.4.tgz",
"@bizcity/catalog":    "https://github.com/hoanganh8389/open-silk/releases/download/v0.7.4/bizcity-catalog-0.7.4.tgz"
```

### Chạy test

Trên Postgres 16 thật: `docker run -d --name oc-test-pg --shm-size=1g -e POSTGRES_USER=octest -e POSTGRES_PASSWORD=octest -p 127.0.0.1:55499:5432 postgres:16-alpine` rồi `TEST_DATABASE_URL=postgres://octest:octest@127.0.0.1:55499/postgres pnpm test`. Không có `TEST_DATABASE_URL` thì các ca cần CSDL bỏ qua. <!-- [2026-12-01 02:08 PM Johnny Chu - Chu Hoàng Anh] LOI-DA-GAP L-97 — công cụ dọn CSDL thử mồ côi --> Mỗi worktree để lại khoảng 75 CSDL `oc_t_…` trên máy thử; xoá worktree không xoá chúng. Xem và dọn: `node tools/don-csdl-thu.mjs` (chỉ liệt kê) · `--xoa` (xoá CSDL của worktree không còn, tạo quá 24 giờ, không ai đang nối).

## Tài liệu kỹ thuật

| Muốn biết | Mở |
|---|---|
| Nền tảng, giá trị cốt lõi | [docs/FOUNDATION.md](docs/FOUNDATION.md) |
| Kiến trúc, nhân, hợp đồng | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) · [docs/KERNEL.md](docs/KERNEL.md) |
| Hệ sinh thái | [docs/ECOSYSTEM.md](docs/ECOSYSTEM.md) |
| Hướng dẫn cho AI agent, ai làm gì | [AGENTS.md](AGENTS.md) · [docs/phases/LANES.md](docs/phases/LANES.md) |
| Tiến độ kỹ thuật | [docs/PROGRESS.md](docs/PROGRESS.md) |
| Lộ trình, thước đo sứ mệnh | [docs/ROADMAP.md](docs/ROADMAP.md) |
| Bảng điểm | [docs/scoreboard/SCOREBOARD.md](docs/scoreboard/SCOREBOARD.md) |
| Lịch sử bản | [CHANGELOG.md](CHANGELOG.md) |

## Trạng thái dự án

Open Silk đang được phát triển và kiểm chứng từng bước thông qua các ứng dụng thực tế.

<!-- [2026-11-27 11:20 PM Johnny Chu - Chu Hoàng Anh] C1 — chủ chốt Q-CORE-1…7 (bizcity-platform NC-003): repo mã lõi riêng, mọi gói @bizcity/* chung một số phiên bản. -->
> **Bản hiện tại:** 🟢 **0.7.4** <!-- [2026-12-01 12:37 AM Johnny Chu - Chu Hoàng Anh] PHÁT HÀNH 0.7.4 --> — hết bốn lỗi lõi mở (route công khai đọc phiên, gửi lặp có đầu ra lồng, móc sau commit, phiên bản lõi), sửa epoch khi chuyển chủ dữ liệu, thêm `ui-kit`. Trước đó **0.7.3** <!-- [2026-11-30 11:13 PM Johnny Chu - Chu Hoàng Anh] PHÁT HÀNH 0.7.3 --> — bản bảo mật: `fastify` 5.12.8 (app nâng cùng bản), sổ nhận đồng bộ 0013–0015. Trước đó **0.7.2** <!-- [2026-11-30 08:26 PM Johnny Chu - Chu Hoàng Anh] PHÁT HÀNH 0.7.2 --> — sửa đua vai module khi nhiều site cùng máy chủ cài một lúc, kiểu bảng bắt kịp open-ketoan, giao tới bản cài khác (0012). **Mức đáp ứng tài liệu:** open-core **73 %** <!-- [2026-12-02 11:02 PM Johnny Chu - Chu Hoàng Anh] KHUNG-TIEN-DO --> (đo lại 2026-12-02 trên `main`) · open-cake 51 % · open-ketoan 65 % (đo 2026-11-28) — [scoreboard](docs/scoreboard/SCOREBOARD.md). **Trên `main`, chưa phát hành:** màn Kết nối + Chủ dữ liệu (phần lõi), màn Cài đặt, việc nền / định kỳ, tìm kiếm, báo cáo, đường dẫn tải ký, bộ lọc dùng chung, nền đa ngôn ngữ — xem [PROGRESS](docs/PROGRESS.md).

Các giá trị trên là nguyên tắc thiết kế và mục tiêu phát triển của nền tảng. Khả năng mở rộng dữ liệu lớn, bảo mật, trải nghiệm người dùng và liên thông nhiều ứng dụng cần tiếp tục được kiểm thử, đo lường và hoàn thiện. Luồng *tài liệu → ứng dụng* và phần *nối nhiều app* đang hoàn thiện, chưa phải kết quả đo.

Con số 90% là mục tiêu thiết kế, chưa phải kết quả đo.

Chúng tôi hướng tới một nền tảng đáng tin cậy bằng những kết quả có thể kiểm chứng, thay vì những lời hứa.

<!-- opensilk:scoreboard:start -->
## Tầm nhìn và bảng chỉ số

**Tầm nhìn:** Nền tảng mặc định cho ứng dụng doanh nghiệp do AI xây dựng.

**Sứ mệnh:** Dân chủ hoá quyền làm chủ công nghệ, dữ liệu và nghiệp vụ, để con người và AI xây, dùng, thay thế và nâng cấp ứng dụng độc lập như một hệ thống xuyên suốt, tin cậy, tự chủ.

**North Star:** Thời gian và chi phí để biến một ý định nghiệp vụ thành kết quả đúng, an toàn, kiểm chứng được và duy trì được, không phải số dòng code sinh ra.

| Chỉ số North Star | Mục tiêu D90 | Mục tiêu D365 |
| --- | ---: | ---: |
| PE03 · Cost per accepted app reduction | ≥ 40 % | ≥ 60 % |
| PE04 · Time to trusted app reduction | ≥ 50 % | ≥ 70 % |
| AD11 · Organic agent selection rate | ≥ 15 % | ≥ 35 % |
| BR03 · Business reuse rate | ≥ 40 % | ≥ 65 % |
| FW01 · Verified learning conversion | ≥ 75 % | ≥ 95 % |
| FW03 · Known error recurrence | ≤ 15 / 1000 runs | ≤ 4 / 1000 runs |
| TR08 · Context continuity task success | ≥ 90 % | ≥ 98 % |
| AP01 · Repeat adoption | ≥ 35 % | ≥ 60 % |
| AP03 · Verified cross-app agent task rate | ≥ 90 % | ≥ 98 % |

<sub>Đây là mục tiêu R&D, chưa phải kết quả đo; baseline đang được đo. Trạng thái sống, bằng chứng và cả 59 chỉ số: [Bảng chỉ số áp dụng OpenSilk](https://github.com/hoanganh8389/opensilk-growth/blob/main/reports/scoreboard.vi.md) · chiến lược: [Bizcity Agent-Centric](https://github.com/hoanganh8389/bizcity-platform/blob/main/docs/strategy/BIZCITY-AGENT-CENTRIC-STRATEGY.md).</sub>
<!-- opensilk:scoreboard:end -->

## Giấy phép

[GPL-2.0-or-later](LICENSE). Open Silk là sản phẩm của BizCity. Nhãn hiệu: [TRADEMARK.md](TRADEMARK.md).

---

**Open Silk — One Thread. Infinite Apps. Infinite Agents.**

*Vibe Fast. Build Trust. Connected by Design.*

<!-- opensilk:footer:start -->
---

## [Clone Everything](https://github.com/hoanganh8389/clone-everything)

**Bắt đầu với 90% đã hoàn tất.**

Một tài liệu nghiệp vụ. Một ứng dụng. 10 phút.

Không cần xây dựng mọi thứ từ đầu. Chỉ cần tập trung vào nghiệp vụ đặc thù của bạn.

Phát triển nhanh. Tin cậy. Kết nối xuyên suốt.

**[Powered by OpenSilk](https://github.com/hoanganh8389/open-silk).**

<sub>Con số 90% là mục tiêu thiết kế, chưa phải kết quả đo.</sub>
<!-- opensilk:footer:end -->
