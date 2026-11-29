<!-- [2026-11-29 03:11 PM Johnny Chu - Chu Hoàng Anh] FOUNDATION — tuyên ngôn của chủ (2026-11-29) đưa vào repo nguyên văn §1–§10; §11 là đối chiếu với mã + giao việc theo lane. README và ARCHITECTURE dẫn về đây, không giữ bản dài thứ hai. -->

> **Trạng thái tệp:** định hướng của chủ dự án — **không** phải canon, **không** thay ADR đã duyệt. Mã FND-01…14 là ID đề xuất (§6). Tính năng chỉ coi là có khi có mã + test (§11.1).

# OPEN SILK — Foundation Manifesto & Architecture Principles

> **Standalone by default. Connected by design.**
> WordPress giúp developer phát triển plugin nhanh. Open Silk giúp developer phát triển nghiệp vụ nhanh.

Ngày: 2026-11-29 | Trạng thái: định hướng của chủ dự án và đặc tả đề xuất triển khai; không tự thay canon/ADR đã duyệt.
Repo: https://github.com/hoanganh8389/open-core

## 1. README — Product identity (nội dung đề nghị đưa lên đầu README)

**Open Silk is an open-source, AI-ready TypeScript Business Application Framework. Build business modules, not boilerplate.**

Open Silk giúp developer, chuyên gia nghiệp vụ và AI coding agent xây dựng phần mềm quản trị doanh nghiệp bằng các module khai báo, thay vì viết lại database infrastructure, form, input, select, list, view, workflow, quyền, cache, document, master data, API, event, sync và diagnostics.

Open Silk phục vụ doanh nghiệp sản xuất, thương mại, dịch vụ, chuỗi bán lẻ, phân phối, logistics và các ngành đặc thù. Các module có thể là kế toán, mua hàng, bán hàng, kho, sản xuất/MRP, CRM, nhân sự, chấm công, tiền lương, tài sản, dashboard/BI hoặc nghiệp vụ riêng.

Mỗi ứng dụng là một khối LEGO độc lập: có repo, release, dữ liệu và vòng đời riêng. Khi kết nối, các ứng dụng trở thành một hệ thống quản trị liền mạch nhờ định danh bất biến, master data có chủ, document lineage, API và event stream chuẩn hóa. Hình ảnh chiếc vòng cổ: mỗi repo là một hạt, sợi chỉ là hợp đồng xuyên suốt; không cần hợp nhất codebase hay database để tạo thành một hệ thống hoàn chỉnh.

### Đối tượng phục vụ

- Developer và cộng đồng Vibe Coding TypeScript: tạo module nhanh, ít boilerplate, test được.
- AI coding agents: đọc schema, registry, contracts, examples và conformance rules thay vì suy đoán cấu trúc.
- Chuyên gia nghiệp vụ: mô tả quy trình, dữ liệu, quy tắc và tiêu chí nghiệm thu.
- Doanh nghiệp và đội IT: tự chủ code, dữ liệu, triển khai và nâng cấp từng ứng dụng.
- Nhà phát triển giải pháp ngành: xây vertical modules mà không fork core hoặc bị buộc cài toàn bộ ERP.

### Giá trị cốt lõi

1. **Business First:** viết nghiệp vụ, không viết lại framework.
2. **Core First:** dùng năng lực chung trước; nhu cầu lặp lại phải trở thành ứng viên lõi.
3. **Metadata First:** một khai báo sinh nhiều đầu ra; schema và metadata máy đọc được.
4. **Independent Modules:** app/module có thể vận hành độc lập với các dependency được khai báo.
5. **Connected by Design:** liên thông qua contract và định danh, không JOIN trực tiếp DB khác.
6. **Single Authority:** mỗi trục/nhóm trường có đúng một chủ ghi hợp lệ trong phạm vi xác định.
7. **Continuity & Traceability:** giữ liên tục danh mục, chứng từ, quy trình, sự kiện và bằng chứng.
8. **Open & Evolvable:** phiên bản minh bạch, kiểm tương thích, nâng cấp an toàn, đóng góp ngược.
9. **Secure by Default:** quyền máy chủ, cô lập tenant, bảo vệ dữ liệu nhạy cảm; AI không đi vòng guard.
10. **Observable by Design:** Inspector giúp truy nguyên lỗi theo request, module, action, SQL, cache, event.

### Khác WordPress như thế nào?

WordPress tối ưu trải nghiệm phát triển plugin, hooks và drop-in cho web/CMS; Open Silk tối ưu trải nghiệm xây business module và kết nối ứng dụng quản trị. WordPress có thể được mở rộng thành ERP hoặc tích hợp nhiều site, nhưng mức liên tục dữ liệu tùy giải pháp triển khai. Open Silk đặt identity, authority, event/document contracts và conformance thành yêu cầu ngay từ đầu. Không sao chép cơ chế thực thi PHP/drop-in; module TypeScript phải được khai báo, kiểm dependency, build và kiểm thử trước khi nạp.

## 2. ARCHITECTURE — mô hình hệ thống

```mermaid
flowchart TD
  A[Sản xuất / Dịch vụ / Thương mại / Bán lẻ / Phân phối / Vertical] --> B[Business modules: Accounting / Purchase / Sales / Inventory / MRP / HRM / BI]
  B --> C[L5 SDK / CLI / Testing / AI rules / Inspector]
  C --> D[L4 View / Form / List / Dashboard / Reporting / Import Export]
  D --> E[L3 Master Data / Document / Sync]
  E --> F[L2 Entity / Field / Action / Workflow / Authz / Module Registry]
  F --> G[L1 PostgreSQL / Kysely / Migration / Cache / Storage / Observability]
```

Giữ nguyên cấu trúc L1–L5 và 11 gói đích + các subpath theo PHASE-005; không tạo runtime thứ hai. Inspector là add-in tùy chọn, instrumentation hooks tối thiểu thuộc runtime. Các dashboard, report engine chỉ dựng giao diện và truy vấn theo provider; số liệu nghiệp vụ do module chủ cung cấp.

Ba vai cấp hệ: `bizcity-platform` giữ chuẩn/schema/vector; `open-core` hiện thực framework và phát hành; `open-setup` quản lý workspace × app instance, discovery và phiên bản triển khai. App giữ nghiệp vụ, migration domain và dữ liệu của instance. Core không chứa logic kế toán, giá vốn, kho, lương, BOM hoặc ngành đặc thù.

Tech stack hiện hành: TypeScript/Node, pnpm, PostgreSQL, Kysely + SQL migrations, Zod; Fastify và React theo thiết kế hiện hành. Cache Redis tùy chọn, không bắt buộc app standalone. Không tự thay stack hay thêm phụ thuộc khi chưa qua ADR.

## 3. Metadata-driven storage — tránh nở bảng và code trùng

| Lớp lưu trữ | Dùng khi | Ràng buộc |
|---|---|---|
| Settings/Options | Cấu hình ứng dụng, người dùng, tổ chức | typed registry, precedence, version, nguồn giá trị, audit |
| Records | Nghiệp vụ mềm, danh mục phụ đơn giản | schema version, RLS, index theo nhu cầu, CRUD an toàn qua action |
| Entity metadata | Trường mở rộng thưa, thuộc tính ngành/module | namespaced field, owner, type, permission, scope |
| Extension table | Trường nhiều, thường xuyên lọc/aggregate, cần FK/unique/index | 1:1 hoặc quan hệ rõ với identity, migration module |
| Domain tables | Ledger, inventory movements, BOM, payroll, attendance, high-volume transactions | typed SQL, constraint, ACID, domain action |
| Common Catalog | Item/UOM/category/org/warehouse/location/partner dùng ở app standalone | module tùy chọn theo ADR-0002, không cài mặc định vào kế toán |
| Document spine | Chứng từ và phiên bản, liên kết, hoạt động, file reference | lifecycle, snapshot, content hash, quyền, không CRUD tùy ý |

Không biến metadata thành EAV/JSONB cho tất cả dữ liệu. Không dùng bảng mềm cho sổ cái hoặc dữ liệu cần bất biến, ràng buộc chặt, truy vấn tổng hợp lớn. Mỗi PR thêm bảng phải giải thích vì sao không dùng cấu trúc hiện có; mỗi PR thêm metadata cần giải thích khả năng query/index/validation và quyền. Dùng benchmark với dữ liệu thật đại diện; xem xét index tenant + khóa lọc/sắp xếp, GIN/expression index có chọn lọc; tránh N+1, SELECT *, unbounded scans; dùng keyset pagination. Không index mọi thuộc tính động.

### Một khai báo, nhiều đầu ra

`defineEntity` + `extendEntity` + `defineScreen` + `defineAction` + `defineModule` (API đích, kiểm trạng thái release trước khi dùng):
- field registry: text/code/decimal/money/qty/date/datetime/enum/bool/ref/refs/file; relation selector có tìm kiếm, phân trang, lọc quyền; không tải toàn bộ danh mục.
- sinh validation, metadata, schema, list/filter/sort, form/detail, search, import mapping, export, menu và action permissions.
- mở rộng views tree/kanban/dashboard qua renderer registry sau khi list/form/detail ổn định; không coi các view này đã có runtime.
- domain chỉ viết actions, policy, workflow, business calculations, specialized tables và custom UI khi thật cần (POS, sổ cái, BOM editor).
- không cho metadata tùy ý sinh SQL/JS thực thi; chỉ nhận khai báo hợp lệ; mọi ghi nhạy cảm qua action và gate.

### Cache framework

Cache L1 in-process tùy nhu cầu; L2 Redis tùy chọn. Keys bao gồm workspace/instance/tenant, resource, revision và permission context nếu dữ liệu phụ thuộc quyền. Không dùng cache chung khác tenant; cache metadata theo screen/schema version và authz revision; không cache raw secrets. Invalidate sau commit qua event/outbox; TTL là lớp an toàn phụ, không thay thế invalidation. Không coi cache là source of truth cho quyền ghi hoặc số dư ledger. Chống stampede, giới hạn dung lượng, thống kê hit/miss/eviction và latency. Khi Redis lỗi, degrade an toàn hoặc fail closed với dữ liệu/quyền nhạy cảm. Inspector phải hiển thị caller, key đã che, hit rate, invalidation reason và thời gian. Test tenant isolation, quyền bị thu hồi, rollback không phát invalidation sai, race invalidation/load, Redis outage.

## 4. Sợi chỉ xuyên suốt — Business Continuity Spine

```text
          CRM       POS       Kho       Kế toán      HRM       MRP
           ●─────────●─────────●──────────●───────────●─────────●
              Identity + Master Data + Documents + API + Events
                        Authority + Sync + Reconciliation
```

Mỗi app có một DB cho mỗi instance; tenant là phạm vi cô lập theo canon, không mặc nhiên là pháp nhân. Standalone dùng Common Catalog làm chủ cục bộ. Khi connected, Authority Registry xác định owner theo tenant/trục/nhóm trường; các app giữ replica hoặc domain extension của mình. Open-Kế Toán là chủ danh mục lõi theo ADR-0002 khi đã kết nối; điều này không khiến kế toán trở thành chủ dữ liệu CRM, nhân viên HRM, máy chấm công hay BOM. Mỗi domain có authority phù hợp.

| Trục | Ví dụ chủ trong hệ thống đã nối | Hợp đồng |
|---|---|---|
| Item/UOM/partner danh mục kế toán | Open-Kế Toán theo ADR hiện hành | item_id, code version, EntityRef |
| Contact đa kênh | CRM/Cake | contact_id và ánh xạ partner |
| Đơn bán hàng | POS/Sales | doc_ref@version, source links |
| Phát sinh kho | Inventory | movement identity, item_id, lot_id, source document |
| Ledger | Accounting | accounting event input, posted output, ledger refs |
| Nhân viên/chấm công | HRM/Attendance theo từng trục | employee identity, device event identity |
| BOM/lệnh sản xuất | MRP | BOM version, work order doc_ref, item_id |
| Dashboard | Không tự làm chủ dữ liệu nghiệp vụ | read model có lineage, as-of, freshness |

### Giao thức liên thông (kế thừa PHASE-002/004 và NC-008)

- API versioned, schema validation, scoped credentials, idempotency, mã lỗi chung, traceparent. Không đọc DB peer trực tiếp.
- Event envelope phiên bản: event_id, type, schema version, source instance, tenant scope, aggregate identity, aggregate version, occurred_at, trace/correlation/causation, payload. Tên wire chính xác phải lấy từ standard hiện hành; đây là danh sách ngữ nghĩa, không phải schema mới đã duyệt.
- Local transaction ghi dữ liệu + transactional outbox; inbox chống trùng, consumer idempotent; chỉ publish fact sau commit. Delivery có thể lặp, không tuyên bố exactly-once toàn mạng.
- Ordering theo aggregate/feed; snapshot có watermark nhất quán, changefeed cursor, resume, tombstone, backfill, retry/DLQ và reconciliation digest; không dùng timestamp đơn độc làm cursor an toàn.
- Xung đột danh mục do owner quyết; không last-write-wins cho dữ liệu tài chính/master data. Handover freeze, drain, map, epoch fencing, activate replica; ID lịch sử không đổi, mapping không gộp ngầm.
- Document lineage dùng source/derived/reverses và các loại link đúng chuẩn; bản đã ghi sổ sửa bằng nghiệp vụ điều chỉnh/đảo, không overwrite lịch sử.
- App mất kết nối vẫn giữ nghiệp vụ local được phép, hiển thị pending/stale và retry; không tự giành quyền owner khi peer offline. Kết nối/ngắt kết nối có quy trình; không mặc định chuyển replica về local (ADR hiện hành chưa cho phép).

## 5. Định danh bất biến: UUID, ULID, SHA-256

Yêu cầu của chủ: bỏ sự phụ thuộc vào auto-increment ID khi định danh xuyên repo. Thuật ngữ “uuid sha26” cần chuẩn hóa; không có chuẩn UUID SHA26 được xác nhận. Có thể đang nói tới ULID 26 ký tự hoặc SHA-256. UUIDv7 và ULID là cơ chế sinh ID, SHA-256 là hàm băm nội dung; không đồng nhất chúng.

**Quyết định giữ tương thích:** repo đang dùng `newId(kind)` và item_id ULID, `entity_links`, data_authority; giữ đúng SPINE và ADR-0001/0002. Một số trục hiện hành dùng code + UID, không đổi wire format tùy tiện. Đề xuất mở rộng quy tắc global immutable ID tới mọi thực thể cần tham chiếu liên app; lựa chọn format mới ngoài canon phải qua ADR/standard trước. Không đổi PK hàng loạt trên DB đang hoạt động.

- Global entity ID: sinh một lần, không suy từ tên/mã/SĐT/thuộc tính có thể đổi, không tái sử dụng. Validate format và unique trong DB.
- Human-readable code: tách ID, version/effective interval, alias/history theo hợp đồng trục.
- Legacy integer PK: giữ ở nội bộ hoặc bảng kỹ thuật khi có lợi; public identity là global ID + context; migration bổ sung mapping/unique/FK có kiểm chứng.
- Content hash SHA-256: canonical serialization có phiên bản; dùng cho version snapshot, reconciliation, audit integrity; không dùng làm mặc định PK cho thực thể có thể cập nhật. Hash không tự ẩn PII, không thay chữ ký/MAC hoặc authz.
- Cross-instance references: chỉ dùng identity đã khai trong contract, kèm phạm vi/authority khi cần; không suy ra quyền truy cập từ biết ID.
- Test TS/PHP shared vectors, collision constraint, offline generation, code rename, cross-app import, stale epoch, mapping history, legacy migration/rollback; ULID có timestamp nhưng không thay sequence/revision trong event ordering.

## 6. AGENTS / Conformance — yêu cầu bắt buộc đề nghị

Các mã FND dưới đây là ID đề xuất truy vết yêu cầu, không phải mã canon đã cấp. Giữ R-CORE, R-PLAT, R-CANON, CLAIMS và lanes hiện hành; thay chuẩn phải PR ở bizcity-platform trước.

| ID | Yêu cầu | Bằng chứng/kiểm tra |
|---|---|---|
| FND-01 | Tra Core trước khi viết component/table/framework phổ thông | PR ghi Core có/chưa, reuse/candidate/domain |
| FND-02 | Module khai manifest, dependency, version range, lifecycle, scope | module load/disable/upgrade tests |
| FND-03 | App README hiển thị core version thực dùng; manifest + lockfile + runtime status xác nhận | CI so phiên bản package/release, mismatch fail |
| FND-04 | Entity/View một nguồn khai báo; không viết lại form/list/select khi renderer đáp ứng | golden module UI + DX scoreboard |
| FND-05 | Bảng riêng phải có lý do; field extension theo namespace/scope/owner | schema review, migration tests, benchmark |
| FND-06 | Không cross-DB JOIN hoặc import domain internals | dependency check, integration test nhiều DB |
| FND-07 | Global immutable identity/legacy mapping theo canon | shared vectors, rename/import tests |
| FND-08 | Single authority; replica không ghi trực tiếp | owner/replica/epoch concurrency tests |
| FND-09 | Mọi write nhạy cảm qua action/gate, quyền máy chủ, RLS | negative tests REST/MCP/import/custom UI |
| FND-10 | Document versions/links và transactional outbox/inbox | replay, duplicate, out-of-order, rollback tests |
| FND-11 | Cache scope và invalidation nhất quán; không cache làm authority | cross-tenant and stale-permission tests |
| FND-12 | Inspector redaction, caller/module/action/SQL/trace | fault injection + no secrets/no raw params tests |
| FND-13 | Standalone và connected cùng domain code, không buộc cài cả ERP | install standalone + connect + peer outage E2E |
| FND-14 | Core First flywheel, compatibility matrix, rollback | CHANGELOG app nguồn, app bỏ code trùng, release report |

## 7. Bánh xe học tập và version

App mới -> phát hiện năng lực phổ thông -> candidate -> ADR khi cần -> core PR + test -> release đồng bộ @bizcity/* -> app nâng version và bỏ bản riêng -> app sau phát triển nhanh hơn. Giữ luật >=2 app cần hoặc hạ tầng theo canon (R-PLAT-3), không nâng mọi nghiệp vụ ngành vào core.

README mỗi app cần ghi core version đã test, link release, compatibility range, module versions và chế độ standalone/connected. Manifest khai requires.core; bản build ghi exact resolved version/commit/digest, schema/contract versions, migrations và enabled modules. Không nhầm semver range với phiên bản runtime. Open-setup và PlatformStatus hiển thị mismatch; CI kiểm N/N-1 theo phạm vi được hỗ trợ, migration rehearsal và rollback.

## 8. Lộ trình bổ sung vào roadmap hiện hành

| Nhóm việc | Nối với kế hoạch hiện hành | Đầu ra nghiệm thu |
|---|---|---|
| A. Định vị và canon | README/ARCHITECTURE/AGENTS + open-platform | Product scope, FND mapping, không mâu thuẫn ADR |
| B. Metadata & UI | S005-F1/F2/F3/F6/F8/F9 | field/ref selector, list/form/detail, settings/meta, sau đó tree/kanban/dashboard; golden không tự viết UI phổ thông |
| C. Lifecycle & scaffold | S005-ML, S004-W3, UC/BX | CLI create-app/module, version status, conformance, typed API/MCP |
| D. Storage & Cache | S003, PHASE-005 metadata, R-CORE-4 | storage decision rubric, cache provider, query/capacity benchmark, tenant isolation |
| E. Identity & continuity | PHASE-002/004, NC-008, S005-CC | existing identity contract, standalone catalog, snapshot/feed, transfer authority, document trace |
| F. Inspector | đề xuất mới, reserve CLAIMS | SQL/caller, errors, cache stats, event/document trace; optional add-in |
| G. Vertical proof | S005-F5, compatibility matrix | tối thiểu một module dịch vụ + một module sản xuất/kho + chuỗi Cake/POS/Kế Toán; đo boilerplate, tính xuyên suốt |

Không tạo phase song song trùng các mã việc trên. Lane R giữ release, tương thích, module SDK/server; lane T giữ các trụ cột, registry/view theo LANES. Inspector cần phân lane và reserve claim trước khi thực thi. Không tự cấp số ADR/migration.

### Golden acceptance scenarios

1. Dịch vụ: quản lý phiếu yêu cầu dịch vụ bằng entity/screen/document; không tự viết list/form/select/permissions.
2. Sản xuất: BOM và lệnh sản xuất có bảng domain, nhưng dùng chung item/ref/document/view/action; không viết lại item catalog.
3. Retail: app đứng riêng tạo item và giao dịch; kết nối kế toán qua đối chiếu, owner handover và replica; giữ identity/history, duplicate delivery không phát sinh nghiệp vụ lần hai.
4. HRM: employee/attendance là authority riêng; dashboard đọc dữ liệu có scope, lineage và freshness; không phụ thuộc kế toán để chạy.
5. Nâng phiên bản: app ghi đúng core runtime, migration rehearsal trên bản sao, invariant ledger/doc/master data không đổi, rollback phục hồi.
6. Diagnostics: tạo lỗi SQL, cache miss storm, unauthorized action, sync lag; Inspector chỉ đúng module/action/caller/trace và không lộ PII/secret; giới hạn overhead bằng benchmark.

## 9. Yêu cầu cập nhật tài liệu trong repo (giao agent)

- `README.md`: đưa nội dung mục 1 lên trước phần kiến trúc cài đặt, giữ status/version/license/links hiện hành, thêm sơ đồ chiếc vòng cổ dạng Mermaid hoặc text.
- `docs/ARCHITECTURE.md`: thêm phạm vi ngành/module, L1–L5, storage decision matrix, continuity spine, identity policy, authority per axis, cache and observability; liên kết chi tiết tài liệu này.
- `AGENTS.md`: map FND-01…14 vào luật đã có, thêm hướng dẫn còn thiếu; không sửa canon bằng cách tự đánh số; agent đọc registry trước khi tạo bảng/UI, báo blocker và test evidence.
- Đề xuất `docs/FOUNDATION.md` làm nguồn tuyên ngôn đầy đủ; README và ARCHITECTURE dẫn lại, không duy trì ba bản dài lệch nhau.
- PHASE-005 checklist / Scoreboard DX: nối các yêu cầu metadata, ref select, cache, module version và vertical proof vào việc có sẵn. Inspector tạo checklist riêng sau khi giữ claim. Các chuẩn xuyên app mới đưa PR ở bizcity-platform.
- Template README app, manifest/schema/version check và PR template: yêu cầu version thực, lý do table mới, reuse/candidate/domain, authority, conformance evidence.

**Không làm:** không rewrite core, không tự đổi ULID sang UUID/hash, không chuyển domain data hết sang JSONB, không thêm bảng catalog bắt buộc vào kế toán, không push main, không ghi tài liệu là tính năng đã hoàn thành khi chưa có mã/test.

## 10. Nguồn và giới hạn

Kế thừa bản OPEN_CORE_BLUEPRINT_ARCHITECTURE_ROADMAP_2026-11-29.md; repo đã khảo sát ở lượt trước: README, AGENTS, docs/ARCHITECTURE, PHASE-002/004/005 (đặc biệt 20, 35, 40, 50, 95), ADR-0001/0002, entity/screen/ports/migrate source. Không kiểm lại HEAD hoặc chạy CI trong lần bổ sung này. Nội dung là draft để duyệt và giao PR, chưa thay đổi GitHub. Chuẩn định danh UUID/ULID/SHA-256 được giải thích và giữ tương thích; các phần view mở rộng, cache, diagnostics và conformance mới là đề xuất, không phải tính năng đã phát hành.

## 11. Đối chiếu với mã và giao việc theo lane

<!-- [2026-11-29 03:11 PM Johnny Chu - Chu Hoàng Anh] FOUNDATION — lane I đối chiếu tuyên ngôn với origin/main @ fd6436a và giao FND-01…14 cho lane có sẵn; không tạo phase mới, không cấp số canon. -->

> Phần này do lane I viết khi đưa tuyên ngôn vào repo (chủ giao 2026-11-29). Mã FND vẫn là **ID đề xuất để truy vết** (§6), không phải luật canon. Đổi chuẩn ⇒ PR ở bizcity-platform trước.

### 11.1 Tuyên ngôn so với mã thật (`origin/main` @ `fd6436a`, 2026-11-29 03:11 PM)

| Khẳng định trong tuyên ngôn / bản thiết kế 2026-11-29 | Mã thật | Kết luận |
|---|---|---|
| `defineScreen` có metadata, "web-shell renderer chưa có" | `@bizcity/web-shell` (ListScreen / FormSheet / DetailScreen / ScreenRenderer) merge #47; màn chứng từ #51; hoạt động trên mọi thực thể + migration 0009 #52 | **cũ** — renderer đã có |
| Module runtime: SDK / CLI còn kế hoạch | `@bizcity/module-sdk` (S005-ML-1) đang ở PR #50 | đang làm (lane R) |
| Trường `money` / `number` dùng số thực JS | `entity.ts`: `z.coerce.number()` cho cả hai; đọc ra bằng `Number(...)`; chưa có `decimal`, `qty`, `ref`, `refs`, `datetime`, `file` | **đúng** — rủi ro thật cho tiền / số lượng (AGENTS: tiền `numeric(18,2)`, số lượng `(18,4)`) |
| Định danh `newId(kind)` ULID | `contracts/src/master-data-core.ts` `newId(kind, now)` | đúng; không đổi sang UUID / hash (§5) |
| Cache L1 / L2 Redis có thống kê, invalidation sau commit | lõi chỉ có `Map` cục bộ rời rạc (`authz/engine.ts` `patternCache`…); không lớp cache chung, không Redis, không số đo hit / miss | **chưa có** — không lane nào giữ |
| Inspector kiểu Query Monitor là đề xuất | lane I mở; ADR-0006 chấp nhận; bộ thu + SQL theo nơi gọi ở PR #53 | đang làm (lane I) |
| `registerDiagnostics` là điểm mở rộng của Inspector | là sổ **phép kiểm toàn vẹn**; Inspector nghe span OpenTelemetry (ADR-0006) | đã sửa trong PHASE-006 |
| README / ARCHITECTURE / AGENTS chưa có định vị này | README mở bằng "open-core là WordPress core của Bizcity Open"; ARCHITECTURE §1–§5 | việc tài liệu ở §11.3 |

### 11.2 FND-01…14 ⇒ việc có sẵn

Không thêm phase song song (§8). Mỗi FND gắn vào mã việc đã có; chỗ chưa có lane nào giữ ghi **chưa giao**.

| FND | Gắn vào | Lane | Trạng thái @ `fd6436a` |
|---|---|---|---|
| FND-01 Tra lõi trước | R-CORE-10, S005-BX-1 (`ung-vien-loi.mjs`), S005-BX-2 (`doctor --tim`) | R (BX-2, BX-3) · T (BX-1) | ◐ luật + khối AGENTS có; công cụ dò chưa |
| FND-02 Manifest module | S005-ML-1…2, S004-W3-2 | R | ◐ PR #50 |
| FND-03 Phiên bản lõi thật | S005-UC-1 (`release check`), màn PlatformStatus; hợp đồng `bizcity_app_build@1` (đề xuất, cần chuẩn) | R | ☐ |
| FND-04 Một nguồn khai báo | S005-F1…F3, F5-1 | T | ◐ F1–F3 phần lớn đã merge; trường `ref` / `decimal` / `qty` còn thiếu |
| FND-05 Lý do cho bảng mới, thang lưu trữ | PHASE-005 · 70 (Settings / Meta), R-CORE-4 | **T** (chủ chốt Q-FND-1, 2026-11-29) <!-- [2026-11-29 03:45 PM Johnny Chu - Chu Hoàng Anh] S006-C0-1 --> | ☐ chưa có bảng quyết định lưu trữ ở repo |
| FND-06 Không JOIN chéo CSDL / import nội bộ | `kiem-khung` (R-PLAT-1), `kiem-ranh-gioi --strict` | R | ◐ chặn import; test nhiều CSDL thuộc S002 |
| FND-07 Định danh bất biến | S004-DM-1, NC8-STD (vector TS / PHP) | T | ◐ `newId` có; vector PHP qua chuẩn |
| FND-08 Một chủ ghi | S004-DM-3 (`data_authority`), S004-DB-4 (epoch) | T | ◐ chỉ `local`; chuyển chủ chưa |
| FND-09 Ghi nhạy cảm qua action / RLS | `defineAction`, RLS lõi; ca âm REST / MCP / nhập | T (F2, F8-3) · R (máy chủ W3-1) | ◐ |
| FND-10 Chứng từ + outbox / inbox | S004-CT-1…5, S004-W5-1…4, S002-4 | T | ◐ outbox có; inbox / feed chưa |
| FND-11 Cache có phạm vi, invalidation nhất quán | PHASE-006 · 20, ADR-0007 (đề xuất), S006-C0…C3 | **I** (chủ chốt Q-FND-1) | ◐ khảo sát xong: 7 bộ đệm rời rạc, 1 lỗi khoá thiếu site (PR #59); thiết kế `defineCache` chờ chủ chốt Q-C-1…4 |
| FND-12 Inspector che dữ liệu, SQL / nơi gọi / trace | PHASE-006 S006-I0…I6 | I | ◐ I-0 xong, I-1 ở PR #53 |
| FND-13 Đứng riêng và nối cùng một mã | S005-CC-1…4, S002-3…5, kịch bản LEGO | T | ☐ |
| FND-14 Bánh xe, ma trận, quay lui | S005-UC-1…2, S005-BX-3, `ma-tran`, `tools/dien-tap/*` | R | ◐ ma trận + diễn tập có; release report chưa |

### 11.3 Việc tài liệu (§9) — ai làm

| Việc | Ai | Trạng thái |
|---|---|---|
| `docs/FOUNDATION.md` (tệp này) làm nguồn tuyên ngôn duy nhất | I | ◐ PR #49 |
| README: thay đoạn định vị cũ bằng định vị mới + link tệp này | I (chỉ đoạn định vị, không đụng dòng trạng thái / phiên bản của lane R) | ◐ PR #49 |
| ARCHITECTURE: thêm §6 dẫn tới tệp này | I (chỉ thêm cuối tệp) | ◐ PR #49 |
| AGENTS: ánh xạ FND-01…14 vào luật có sẵn, hướng dẫn agent đọc registry trước khi tạo bảng / UI | **R** (người sửa AGENTS gần nhất — R-CORE-9, R-CORE-10); không tự đánh số luật | yêu cầu LANES §9.4 |
| Mẫu README app, kiểm manifest / phiên bản, mẫu PR (lý do bảng mới, authority, bằng chứng) | **R** (S005-UC, S005-BX-3) | yêu cầu LANES §9.4 |
| Nối metadata / ref select / cache / vertical proof vào checklist PHASE-005 + Scoreboard DX | **T** | yêu cầu LANES §9.4 |
| Chuẩn xuyên app mới (`bizcity_app_build@1`, `bizcity_trace_pack@1`) | lane đề xuất, PR ở bizcity-platform | ☐ |

### 11.4 Kịch bản nghiệm thu §8 ⇒ chỗ đo

| # | Kịch bản | Lane đo | Ghi chú |
|---|---|---|---|
| 1 | Dịch vụ: phiếu yêu cầu bằng entity / screen / document | T | module `golden` đã gần như thế (phiếu yêu cầu) |
| 2 | Sản xuất: BOM + lệnh sản xuất dùng chung item / ref / document | T | cần `field.ref` + Common Catalog |
| 3 | Bán lẻ đứng riêng ⇒ nối kế toán (chuyển chủ, bản chiếu) | T | S005-CC-4, S004-DB-4 |
| 4 | HRM: authority riêng, dashboard có lineage / độ tươi | T | chưa có mã việc — cần chủ giao |
| 5 | Nâng phiên bản: runtime đúng, diễn tập, quay lui | R | `tools/dien-tap/*` |
| 6 | Chẩn đoán: lỗi SQL, bão cache miss, action không quyền, sync trễ | I | lỗi SQL + action không quyền: S006-I1 / I2; cache: chờ FND-11; sync trễ: chờ S004-W5 |

### 11.5 Câu chờ chủ

| Mã | Câu hỏi | Đề xuất |
|---|---|---|
| Q-FND-1 | FND-05 (thang quyết định lưu trữ) và FND-11 (lớp cache chung) giao lane nào? | FND-05 ⇒ T (gần S005-F6); FND-11 ⇒ I (cache là hạ tầng quan sát được, Bàn soi cần nó; ADR riêng trước khi code, Redis tuỳ chọn cần ADR theo R-PLAT-5) — **chốt 2026-11-29 03:26 PM: đồng ý** |
| Q-FND-2 | Trường `decimal` / `qty` cho `defineEntity` (giữ chuỗi, không số thực) — ưu tiên trước `field.ref`? | có — sai số tiền là rủi ro dữ liệu; lane T — **chốt 2026-11-29 03:26 PM: đồng ý** |
| Q-FND-3 | Kịch bản 4 (HRM) mở mã việc ở đâu? | để sau khi có một app HRM thật; chưa mở |
