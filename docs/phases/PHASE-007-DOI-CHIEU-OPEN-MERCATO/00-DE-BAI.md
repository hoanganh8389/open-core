# OpenSilk — Architecture Canon & Open Mercato Engineering Brief

**Đề bài thực thi dành cho Claude Code / Codex**  
Ngày: 2026-11-29 | Revision: 1.0 | Ngôn ngữ: VI (API, code, contracts: EN)

**Trạng thái:** Chủ dự án đã chốt tên thương hiệu OpenSilk và kiến trúc đích trong sơ đồ cung cấp ngày 29/11/2026. Các chi tiết triển khai, API mới, thứ tự PR và chỉ tiêu đo dưới đây là yêu cầu nghiên cứu/đề xuất, không tự thay thế canon kỹ thuật hoặc ADR đã duyệt. Không đổi tên repo/package một cách tự động.

**Repo đích hiện hành:** https://github.com/hoanganh8389/open-core  
**Repo benchmark:** https://github.com/open-mercato/open-mercato  
**Đầu ra mong muốn:** kiến trúc và code chạy được theo từng increment nhỏ, không chỉ báo cáo nghiên cứu.

---

## 0. Lệnh giao việc cho Claude (đọc trước khi làm)

Bạn là **Principal Software Architect & AI-native Application Framework Engineer**, chịu trách nhiệm thiết kế nền tảng cho hàng nghìn developer, Vibe Coder và AI agent xây ứng dụng doanh nghiệp. Đặt mình đồng thời vào các vị trí: framework maintainer, developer làm app đầu tiên, domain expert, database/performance engineer, distributed-systems engineer, security engineer và release/compatibility engineer. Học các nguyên lý tốt từ WordPress, Android Application Framework, Frappe, Odoo và đặc biệt Open Mercato; không giả định bạn đã từng làm việc tại những dự án đó.

Nhiệm vụ: nghiên cứu source thật của Open Mercato, kiểm kê source thật của OpenSilk (`open-core`), lập gap matrix có bằng chứng, chọn thiết kế phù hợp với Kysely/PostgreSQL/TypeScript, cập nhật tài liệu chuẩn, rồi build từng phần theo phase hiện hành. OpenSilk phải giúp developer chỉ viết nghiệp vụ, có thể vận hành app standalone và ghép app liền mạch qua Silk Thread.

Không copy toàn bộ Open Mercato, không thay stack theo sở thích, không triển khai ERP monolith mới, không tạo framework song song với các primitive đã có. Đọc AGENTS.md, README, ARCHITECTURE, canon, ADR, CLAIMS, scoreboard, phase checklist, release policy và test scripts trước. Phân biệt **đã có code**, **đã có test chạy**, **đang triển khai**, **chỉ tài liệu**, **chưa xác minh**. Khi thấy mâu thuẫn canon, mở ADR và nêu các phương án; không tự quyết thay chủ dự án. Được triển khai các việc không breaking đã có căn cứ và nằm trong scope; việc đổi wire contract, authority, PK, migration phá hủy, giấy phép, đổi package/brand hoặc deploy production phải có phê duyệt tương ứng. Không tự push/merge/release nếu chưa được giao quyền.

Thực thi theo các cổng G0–G6 ở mục 8. Nếu chưa được phép thực hiện thay đổi phá vỡ tương thích, vẫn hoàn thành research, design, tests và incremental PR an toàn. Mỗi vòng kết thúc bằng báo cáo file thay đổi, test command + kết quả thật, thiếu sót, rủi ro và việc tiếp theo; không bịa benchmark, không đánh dấu done khi chỉ viết spec.

## 1. Thương hiệu, tầm nhìn và phạm vi — quyết định đã chốt

**OpenSilk — The Open Business Application Framework for the AI Era.**  
**One Thread. Infinite Apps.**  
**Build business modules, not boilerplate.**

> OpenSilk hướng tới dân chủ hóa việc xây dựng và làm chủ phần mềm quản trị doanh nghiệp.

Câu chuyện tơ lụa Việt Nam: khung cửi là framework, sợi tơ là định danh và hợp đồng xuyên suốt; cộng đồng tự dệt nên các ứng dụng riêng của mình. Khi ghép lại, các ứng dụng tạo thành hệ thống quản trị liền mạch mà không mất quyền tự chủ. Đây là ẩn dụ thương hiệu, không hàm ý phải triển khai một runtime tập trung.

OpenSilk tương tự một application kernel/SDK như Android ở khả năng tái sử dụng, tự do phát triển ứng dụng và kiểm tra tương thích; không phải kernel hệ điều hành. WordPress tối ưu phát triển plugin; OpenSilk tối ưu phát triển business module bằng AI. Không đo thành công bằng việc Bizcity tự viết bao nhiêu phân hệ.

**Đối tượng:** developer TypeScript; Vibe Coder; AI coding agent; chuyên gia nghiệp vụ; chủ doanh nghiệp/đội IT; cộng đồng và đối tác phát triển giải pháp ngành. Phục vụ sản xuất, thương mại, dịch vụ, chuỗi bán lẻ, phân phối, logistics và vertical apps. Nghiệp vụ: kế toán, mua, bán, kho, MRP, nhân sự, chấm công, lương, CRM, dashboard và nghiệp vụ đặc thù.

### 1.1. Sáu thước đo thành công (không đổi mục tiêu)

| KPI | Cách đo đề xuất |
|---|---|
| Số developer dùng Core | Developer active có build/test app thực tế, loại trùng, bảo vệ riêng tư |
| Số ứng dụng cộng đồng phát triển độc lập | Repo có release hoặc demo tái lập, phân biệt Bizcity và bên ngoài |
| Số dòng code developer không còn phải viết | Benchmark cùng chức năng, test, phạm vi; đếm LOC app-authored, công bố phương pháp và cả phần generated/config/test |
| Số ứng dụng liên thông không xây lại tích hợp | App pair/use case pass contract suite với adapter chuẩn, phân biệt adapter legacy riêng |
| Số cải tiến đóng góp ngược Core | PR cải tiến dùng chung đã merge/release, app nguồn bỏ code trùng |
| Mức tự chủ công nghệ/dữ liệu | Self-host, export/restore, nâng cấp, quyền sở hữu dữ liệu, thay app mà không mất lineage; kiểm chứng thực hành |

Không đặt KPI vanity (stars/LOC Core) thay sáu mục tiêu. Không tuyên bố tiết kiệm 80% khi chưa có benchmark đồng phạm vi.

## 2. North Star Architecture — kiến trúc đích đã chốt

Sơ đồ này chuyển trực tiếp từ hình chủ dự án cung cấp: sáu app độc lập, mỗi app dùng OpenSilk và có Own DB; sợi tơ đỏ là Silk Thread.

```mermaid
flowchart TB
  subgraph A[Open-Kiot]
    a[OpenSilk] --> ad[(Own DB)]
  end
  subgraph B[Open-Kế Toán]
    b[OpenSilk] --> bd[(Own DB)]
  end
  subgraph C[Open-Cake]
    c[OpenSilk] --> cd[(Own DB)]
  end
  subgraph D[Open-HRM]
    d[OpenSilk] --> dd[(Own DB)]
  end
  subgraph E[Open-MRP]
    e[OpenSilk] --> ed[(Own DB)]
  end
  subgraph F[Custom App]
    f[OpenSilk] --> fd[(Own DB)]
  end
  a <--> S
  b <--> S
  c <--> S
  d <--> S
  e <--> S
  f <--> S
  S[THE SILK THREAD<br/>Identity · Master Data · Document<br/>Authority · API · Event · Sync · Contract]
  style S fill:#fff5f5,stroke:#dc2626,color:#991b1b,stroke-width:3px
```

**Sợi tơ là lớp hợp đồng logic, không phải bắt buộc một service/broker/database trung tâm**. Có thể triển khai peer delivery, gateway, broker hoặc adapter theo chuẩn và nhu cầu; standalone không phụ thuộc một control plane online. Mỗi app instance có DB và lifecycle riêng; một app có thể có nhiều module nội bộ. Không biến mỗi module thành microservice theo mặc định. Workspace, app instance, tenant, org unit, legal entity và accounting book là khái niệm khác nhau; dùng định nghĩa canon, không đồng nhất chúng. DB riêng không đồng nghĩa mỗi tenant luôn cần DB riêng; isolation bên trong instance theo thiết kế hiện hành.

### 2.1. Phân trách nhiệm

| Lớp | Trách nhiệm |
|---|---|
| Bizcity Open Standard / `bizcity-platform` | Canon, schema, conformance vectors, wire compatibility, identity & authority contracts |
| OpenSilk / `open-core` | Runtime, SDK, primitive, renderer, data access, local transaction, implementation của Silk Thread, phát hành package |
| `open-setup` | Provisioning workspace × app instance, deployment, discovery/version compatibility; không tự làm chủ dữ liệu nghiệp vụ |
| App repo | Domain rules, action, workflow, domain migration, UI đặc thù, dữ liệu của instance |
| Extensions/add-ins | Inspector, các provider và tooling tùy chọn; tôn trọng public contracts |

Không đổi tên scope `@bizcity/*`, repo, package hay standard khi mới đổi brand. Brand OpenSilk phải xuất hiện tại README/ARCHITECTURE; migration namespace nếu có là quyết định riêng.

### 2.2. L1–L5 (kế thừa blueprint)

| Layer | Nội dung |
|---|---|
| L1 Kernel | Identity, PostgreSQL/Kysely, migration, transaction, cache/storage, security, audit, observability |
| L2 Application engine | Entity/metadata, field, action, workflow, authorization, module registry, settings, query |
| L3 Continuity | Master Data, Document, Sync; authority, contracts, API/event transport adapters |
| L4 Application framework | View/form/list/detail, field registry, dashboard/report, import/export, web-shell |
| L5 DX & AI | Module SDK, action-client, CLI, testing, inspector, task router, skills, examples |

Giữ cấu trúc mục tiêu 11 package và 4 subpaths theo PHASE-005 nếu chưa có ADR thay thế; không tạo thêm package chỉ vì Open Mercato có package tương tự. Inspector là dev add-in; core chỉ giữ hooks cần thiết. Dependency hướng vào contract; app không import private internals của peer; Core không import domain app. Catalog là module tùy chọn theo ADR-0002, không bắt buộc cài cả ERP.

### 2.3. Tính bất biến của Silk Thread

- Identity: sinh một lần, không đổi theo mã/tên; ưu tiên giữ `newId` và wire format ULID hiện hành của item_id, không tự đổi sang UUID hoặc SHA-256. SHA-256 dùng kiểm chứng nội dung; ID legacy cần mapping. Không lấy auto-increment ID làm định danh liên app; không ép đổi PK nội bộ hàng loạt.
- Authority: mỗi trục/nhóm trường trong phạm vi hợp đồng có một chủ ghi; app khác replica hoặc extension theo quyền. Standalone có thể làm local owner. Khi connected, Open-Kế Toán làm owner các trục danh mục đã được ADR-0002 xác định, không phải chủ toàn bộ master data (HRM, CRM, MRP vẫn có authority nghiệp vụ riêng).
- Documents: lifecycle, versions, links, attachments, snapshot, lineage. Ledger đã post không overwrite/undo tùy ý, chỉ điều chỉnh theo quy tắc kế toán.
- API/events: validate schema/version, scoped authn/authz, idempotency, trace/correlation/causation, source instance/tenant, aggregate identity/version; dùng field name chính xác từ contract hiện hành, không tự phát minh wire format.
- Sync: local commit + outbox; inbox idempotent; retry/DLQ, sequence per aggregate/feed; snapshot watermark + changefeed cursor, tombstone, reconciliation, repair có audit. Không tuyên bố exactly-once toàn mạng hoặc global ACID.
- Authority handover: freeze/drain/map/approve/epoch fencing/activate theo ADR; giữ ID lịch sử và mapping; không last-write-wins dữ liệu tài chính; không tự giành quyền ghi khi peer offline.
- Không cross-DB JOIN, không ghi thẳng DB peer, không giả định shared DB hoặc shared deployment. Offline chỉ cho phép local operation có quyền, báo pending/stale rõ; không tự chuyển replica về owner.
- Accounting: `accounting_events` là đầu vào; domain event sau commit là output; Accounting Kernel duy nhất ghi ledger. Inventory Engine giữ movement nghiệp vụ, không tự ghi ledger.

## 3. Baseline và nghiên cứu nguồn — Claude phải làm trước khi build

Đọc ba tài liệu nền trong phiên bàn giao nếu có (hoặc tìm bản đã nhập repo): `OPEN_CORE_FOUNDATION_MANIFESTO.md`, `OPEN_CORE_BLUEPRINT_ARCHITECTURE_ROADMAP_V2.md`, bản brief này. Hai tài liệu đầu sử dụng tên Open-Core cũ; hiểu là lõi của OpenSilk. Baseline khảo sát trước: 0.6.0, `defineEntity` bản đầu, `defineScreen` có server metadata, web-shell renderer và Module SDK còn việc; ADR-0001/0002, PHASE-002/004/005, NC-008, R-CORE-10. Đây là snapshot lịch sử, không dùng làm trạng thái HEAD mà không kiểm tra lại. Không ghi đè phase/scoreboard theo suy đoán.

### 3.1. Source Open Mercato cần khóa

1. Clone/reference read-only repo benchmark, xác minh remote chính thức, ghi git SHA, tag, ngày, license ở commit chọn. Chọn bản release ổn định xác minh được để chạy POC, có thể đối chiếu main cho feature mới nhưng phân biệt hai snapshot. Repo chính thức công khai; không cần lấy secrets/private data.
2. Đọc package manifests, lockfile, generator, root và nested AGENTS, specs implemented, docs source, tests, CI, standalone scaffold và release workflow. Trace theo call path từ UI/API đến DB/event; không chỉ đọc marketing README.
3. Chạy sample app trong DB/container test cô lập nếu có điều kiện; không thực thi install script không rõ nội dung, không cấp secret thật, không chạy workflow upstream chưa review. Nếu không chạy được thì ghi blocker; không suy diễn chất lượng từ docs.
4. Tách ba lớp: học nguyên lý (default), chuyển thiết kế sang stack Silk, reuse mã khi license và dependency phù hợp. Ghi license/SPDX/file provenance/commit và notice cho mọi đoạn reuse; không copy Enterprise code hoặc package chưa kiểm quyền. Không import package Open Mercato vào runtime Silk theo mặc định.

### 3.2. Evidence matrix bắt buộc

| ID | OM capability | OM ref SHA:path:lines/test | Trạng thái OM | Silk ref SHA:path:lines/test | Gap | Decision | Owner layer | PR / acceptance |
|---|---|---|---|---|---|---|---|---|
| EX-01 | Screen renderer | điền từ source | doc/code/test/runtime | điền từ source | ... | reuse-existing/adapt/build/defer/reject | L4 | ... |

Không để chữ `...` trong báo cáo hoàn thành. Nếu không tìm thấy ghi `not found in inspected scope` và phạm vi search. Định nghĩa trạng thái: `D` doc, `C` code, `T` test tồn tại, `R` test/chạy thật có kết quả; `U` chưa xác minh. Một test tồn tại không đồng nghĩa pass. Ghi cả anti-pattern và chi phí duy trì; không kết luận Open Mercato thiếu authority/continuity nếu chưa kiểm source tương ứng.

## 4. Research workstreams — các điểm phải mổ xẻ kỹ

Các câu hỏi dưới đây là nhiệm vụ điều tra và tiêu chí đích của OpenSilk, không phải lời khẳng định mọi feature Open Mercato đã hoàn thành. Mỗi workstream nộp (a) source map, (b) lifecycle/sequence, (c) gap + quyết định, (d) PR/spec + tests. P0 là ưu tiên nghiên cứu sớm; triển khai theo dependency và phase, không xáo trộn lane đang chạy.

| ID / priority | Học gì từ Open Mercato | Claude phải truy đến đâu | Đầu ra cho OpenSilk |
|---|---|---|---|
| OM01 P0 | Module discovery/generator | convention, generated registry, collision, dependencies, disabled module, dev watcher | `defineModule`/manifest/registry hiện hành; deterministic generation, explicit enablement, safe errors |
| OM02 P0 | Standalone scaffold / packaging | create-app template, startup, seed, app overlay, lock/version | app skeleton pin Core, local DB, minimal optional modules, one quickstart, no Core fork |
| OM03 P0 | Entity & Custom Fields/Records | storage schema, validators, field metadata, tenant config, relations, migrations | hoàn thiện defineEntity/extendEntity, namespaced fields, typed metadata, schema export |
| OM04 P0 | CRUD factory / Data Engine | auth scope, read/write entry points, pagination, errors, transactions, side effects | reuse defineAction/defineListAction; API & MCP share guard; no generic bypass |
| OM05 P0 | Form / Field Registry | CrudForm, field renderer, select relation, validation mapping, extension controls | web-shell list/form/detail renderer, server-driven schema, lazy search select, reusable input |
| OM06 P0 | DataTable / Saved Views | filter/sort/column config, server query, bulk action, saved perspectives | unified list request, export permission, saved view scope/revision; later tree/kanban/dashboard |
| OM07 P0 | Action / Command / DI | request scope, command discovery, transaction, audit, undo & domain events | Action Context with transaction/port; post-commit events; no undo posted ledger |
| OM08 P0 | RBAC / tenancy / organization | feature registration, API/field/query scope, server guard, disable module | permission matrix & tenant isolation, deny-by-default, field mask across APIs/UI/export/MCP |
| OM09 P0 | Task Router & scoped docs | AGENTS routing, local skills, context indexing, specs, downstream template | concise root router, directory-specific rules, discoverable examples & public API lookup |
| OM10 P0 | AI skills / verification workflow | spec-to-PR pipeline, context tools, evals, review checks, reproducible sandbox | Silk skills, deterministic verification, human gate for architecture/business decisions |
| OM11 P1 | Hybrid Query Engine | physical tables, dynamic JSONB/custom fields, index projections, join fallback, rebuild, permission filters | typed Kysely query AST; benchmark before adding projection; stale/read-after-write semantics |
| OM12 P1 | Overlay / UI Injection | override IDs, precedence, widget contracts, disable/dependency compatibility | public slots/registry, bounded overrides; never replace invariant or guard |
| OM13 P1 | Cache, settings, storage | namespaces, backend adapters, invalidation lifecycle, permission scope | local/Redis optional provider, scoped cache keys, typed settings, instrumentation |
| OM14 P1 | Event, queues, subscribers | discovery, persistence, retry, transaction boundary, worker isolation | outbox/inbox compatibility, versioned envelopes, idempotent consumers, job progress |
| OM15 P1 | Integration / Data Sync | provider interfaces, external IDs, mapping, pagination, import/export, checkpoints, conflict handling | extend Sync Framework; distinguish provider adapter vs Silk authority protocol |
| OM16 P1 | Diagnostics / runtime health | dev-only runtime, error capture/redaction, incident classification, health and recovery | optional Inspector: SQL/cache/action/trace/module/authority/doc/sync panels |
| OM17 P1 | Workflow / business rules | transition schema, conditions, activity, approvals, side effects, tenancy | reuse document lifecycle/workflow; safe declarative DSL, policy via action gate |
| OM18 P1 | Package/release/compatibility | manifest, SemVer, package dependency, registry and upgrade/migration | exact runtime version in each app, CI compatibility, migration rehearsal & rollback plan |
| OM19 P2 | Search / import/export / reporting | index backfill, async jobs, partial failure, tenant/ACL | shared provider interfaces, bounded bulk/export, reporting read models with lineage |
| OM20 P2 | Marketplace / official modules | module distribution, dependency/license, verified publisher, templates, community | examples + module catalog first, marketplace after stable SDK & conformance |
| OM21 P2 | Agent orchestration (Cezar) | worktrees, task & PR pipeline, artifact/log, review boundaries | assess integration with existing tools/Twin Brain; do not build a new agent orchestrator unless justified |
| OM22 P0 | Continuity gaps vs Silk Thread | cross-app identity, authority, lifecycle and consistency; trace what OM actually supports | contract comparison and prioritized cross-app tests; preserve Silk differentiation |

## 5. Detailed design questions & acceptance — trọng tâm kỹ thuật

### 5.1. Module runtime: drop-in convenience, build-time discipline (OM01/02/12/18)

Trace a module from scaffold -> declaration -> generation -> load -> API mount -> permission registration -> migration -> enable -> upgrade/disable. Decide what is build-time vs runtime. Define dependency DAG, deterministic order, duplicate identifiers, extension ownership, version conflicts, missing deps, optional deps. Reject unknown config and unsafe dynamic code. Migration IDs must be unique per source under current migration conventions; inspect global filename constraint and propose compatible fix if needed. Disable module never silently drops data or permission history.

Desired public surface: manifest + explicit registrations + named extension points. Use existing module_sdk, action-client, web-shell packages as planned rather than duplicate runtime. Code snippets/API names in research are illustrative until checked against public exports.

Acceptance: fresh demo app installs from published/pinned package (not workspace-only symlink); one module adds menu, list, form, action, permissions, migration and tests; repeated generator produces identical registry; duplicate/cycle fails with actionable diagnostic; module disabled means routes/actions inaccessible server-side; upgrade preserves data; app-specific overlay survives upgrade and cannot bypass policies.

### 5.2. Hybrid data engine, metadata, query (OM03/04/11/13)

Compare physical tables, JSONB records, EAV field values, typed extension tables and read projections. OM docs describe runtime-defined JSONB entities and hybrid query reads; verify actual storage choices per entity/field and exact source before adopting. Do not assume all dynamic data uses EAV. Inspect query planner, tenant filter, joins, indexes, fallback, reindex and invalidation. Build query API around Kysely typed expressions/allowlisted operators; do not accept raw SQL fragments from metadata or AI. Scope every predicate, relation lookup, count, export and projection to permissions and tenant. Use keyset/cursor pagination where appropriate; stable tie-breaker; reject unbounded scans. Prefer original table/source for correctness-critical reads.

| Storage | When to use in Silk | Guard |
|---|---|---|
| Settings/options | config at workspace/tenant/user/module | typed registry, scope precedence, revision, secret handling |
| Records | simple dynamic business records | schema/version, validation, RLS/scope, indexing |
| Field metadata/values | sparse custom attributes | namespace/owner, type, ACL, limited supported filters |
| Extension tables | high cardinality, indexed, FK/unique | domain ownership, migrations |
| Physical domain tables | ledger, stock movements, BOM, attendance, payroll | exact decimal, constraints, transactions, action |
| Query projection/index | optional derived read model when benchmark justifies | rebuildable, freshness watermark, no authority |

Money/quantity must not silently become binary float; verify existing `z.coerce.number()` handling and propose exact decimal contract/scale and test vectors before changing public schema. A single metadata declaration should generate validation/schema/form/list/filter/import-export/search where allowed, but never bypass domain invariants. Do not create a universal `records` table for high-volume ledger.

Benchmark plan (proposed, calibrate with baseline): synthetic 10k/100k/1m records with representative tenant distribution and sparse fields; compare base fields, custom filters, combined relation filter, sort/cursor, cold/warm cache, update and projection rebuild. Same hardware, dataset, constraints and semantics, record p50/p95/p99, query counts, EXPLAIN ANALYZE BUFFERS, index size, memory, throughput, write amplification. Redact data. Predeclare regression budget after baseline; do not manufacture performance wins. Test projection lag/fallback and permission revocation. No mandatory Redis for standalone; key scope includes instance/tenant/schema/permission revision where applicable. Invalidate only after commit; TTL not correctness guarantee.

### 5.3. View framework & DX (OM05/06/12/19)

First finish existing server `defineScreen` -> action-client -> web-shell; compare actual released API, not design pseudocode. One entity/schema declaration renders list/form/detail, with field registry for text, enum, ref, number/decimal/money, date, attachment, etc. Standard loading/error/empty/validation states, keyboard/accessibility, permission visibility; remote select paginated and scoped; UI hiding is not auth. Server metadata only declarative, no arbitrary code eval; explicit public custom renderer slots for POS/BOM and other specialized UI. Named slot contracts stable across versions; deterministic precedence, conflict diagnostic, no injection of raw HTML/unsafe JS. Saved views per user/org/tenant and view revision, no cross-scope leakage. Export/import through guarded actions, CSV formula injection handling, preview and validation, bounded jobs. Dashboard widgets only read authorized projections with lineage and freshness; domain owns metric meaning.

Acceptance: implement two small different-domain apps (e.g. asset register + leave request) using same renderer without copy-pasted generic React CRUD; custom field added without base-table schema change when appropriate; built-in form validation matches REST/MCP; field-level masking in list/detail/filter/export; ref input does not fetch full catalog; one permitted custom widget; negative tests for malicious metadata, cross-tenant ref and disabled action. Compare LOC/time-to-first-feature/bugs under fixed spec with and without framework.

### 5.4. Actions, workflows and security (OM04/07/08/14/17)

Trace one OM CRUD/command all the way to transaction and event, distinguish undo from reversal, inspect request-scoped DI and after-commit hooks. For Silk keep one public action path for REST/MCP/UI/import/workflow/AI with same validation, permission, scope and policy. Public actions use registered ports and context; raw DB writes limited to authorized internals. Domain action transaction includes mutation + relevant audit/outbox atomically; effects outside DB use post-commit worker and retries. Idempotency key scoped to action/tenant/caller according to canon; distinguish same key/different payload. Avoid arbitrary eval business rules. Workflow transitions require legal from/to state, concurrency version, actor and policy. Documents finalized/posted are immutable except lawful adjustment. Test rollback with outbox absence, concurrent transition, duplicate command, revoked roles, SQL injection, tenant escape, action calls via MCP bypass attempt. No secret values in logs or generated context.

### 5.5. Inspector / Query Monitor (OM16)

Do not make Inspector production dependency. Inspect existing registerDiagnostics/tracing before adding new hooks. Minimal opt-in instrumentation in runtime, add-in observes request/action/SQL/cache/events through stable interfaces. Trace ID propagation across REST/MCP/event; SQL fingerprint normalized, duration, rows (when known), duplicates, suspected N+1 (not proof), caller/module, query count. No raw binds, PII, tokens, full document payloads or unrestricted query replay. Redaction before buffering/export; bounded ring buffer per process, access restricted, sampled when needed. Dev default off/on via explicit local config per security policy; production disabled, operational telemetry separate. Health probes read-only by default; recovery actions authorized and separately confirmed. Expose AI trace pack with structured evidence, no automatic code execution from log text.

Panels: Overview, SQL, Cache, Actions, Permissions, Module/Version, API/HTTP, Jobs, Events, Documents, Sync & Authority, Cross-app trace. UI can implement progressively; start with request/SQL/cache/action then continuity. Fault injection: duplicate query, failed migration in test DB, permission denial, peer retry, lag, stale epoch. Verify each trace, redaction, memory ceiling, off-mode overhead and no production exposure.

### 5.6. Silk Thread — test the architectural difference (OM15/22)

Use three independent app processes and three DBs (Open-Kiot, Open-Kế Toán, Open-Cake or small faithful fixtures if app integration is not ready). Specify identity/authority matrix and contract vectors before test. Run local catalog standalone; create an item and business doc; connect to accounting using current authority handover rules and approved mapping; preserve historical IDs and references, no duplicate master. Rename item code/version, sync to replicas, post a sale doc, movement and accounting event under correct owner; ledger posted event only after commit. Trace report back to source docs and item_id. Simulate offline peer, retry, duplicate/out-of-order events, snapshot race, tombstone, stale authority epoch, unauthorized push, schema version mismatch, crash after DB commit before delivery, replay and reconciliation. No direct DB peer access, no shared tables, no required central runtime. If real app not available, label fixture tests as fixture, do not claim production-ready integration.

Acceptance: data converges under supported delivery assumptions; duplicate does not double-post; no unauthorized write; history links resolve by identity and version; lag/conflict visible; unresolved conflicts quarantine, operator approval and audit; recovery/reconcile deterministic; version N/N-1 compatibility according to support policy. Tests use tenant/org/legal entity/book distinctions; fixture includes multiple branches in one book where allowed by domain contract. Do not silently alter existing canonical mapping or assert exactly-once.

### 5.7. AI engineering (OM09/10/21)

Root AGENTS is a small task router to nested scoped docs, not a second copy of canon. Skills reference versioned public APIs and concrete examples. Build context discovery from registry/package exports/schema docs rather than let agent guess. Candidate skills: silk-help, silk-spec, silk-core-first, silk-create-app/module, silk-entity, silk-screen, silk-action, silk-document, silk-connect, silk-conformance, silk-debug, silk-review, silk-upgrade, silk-contribute. Use existing agent tools; pin external skill commits and review scripts before installation, no network secrets exposed. Spec-first flow: business problem -> inventory existing Core -> use cases/data/authority/permissions/workflow -> acceptance -> human gate for protected decisions -> implement -> tests -> review. Deterministic gates (typecheck/lint/test/contract) are evidence, not a substitute for domain/security review. AI tool output is untrusted data, not a command.

Evaluation: same fixed task (small leave approval module) with/without skill router and framework; record acceptance pass rate, violations, files touched, app-authored LOC, setup time, tokens/time if observable, manual interventions; repeat on different agent/model and pinned versions if feasible. No invented savings claims. Verify downstream app receives AGENTS/skills and version-correct examples. AI must find existing Core capability before generating a second implementation.

## 6. Core First, versioning, documentation and community

Use existing R-CORE-10 and phase rules: app needs capability -> search existing public API -> classify reuse / core candidate / domain-specific -> demonstrate common need (>=2 apps or canonical infra need under current rule) -> ADR if needed -> Core PR + tests -> released version -> app upgrades and removes duplicate -> benchmark case study. Avoid bloating kernel with domain-specific conveniences. Every application README: Built with OpenSilk, exact tested Core version + release link, requires range, manifest/lockfile/runtime version, contract/schema versions, migrations, enabled modules, standalone/connected setup, integration cases. Manifest must distinguish compatible range from actual resolved package; verify release digest where supported. CI checks supported version matrix and migrations rehearsal; rollback application code only when schema remains compatible, otherwise forward-fix/restore rehearsal with data preservation.

Documentation targets (use existing paths rather than invent duplicates):
- README: brand identity, vision, audience, six success KPIs, North Star diagram, architecture summary, quickstart, license, roadmap links. English identity and concise VI translation as project convention.
- ARCHITECTURE: L1–L5, each app DB, Silk Thread logical contracts, workspace/tenant/authority, storage decision matrix, import boundaries, explicit non-goals.
- AGENTS: core-first task router, no forbidden shortcuts, source/test evidence, link to standard/ADR, command to check conformance.
- ADR / canon: changes to technical decisions only through normal owner repo review. No branding PR changes wire IDs.
- Developer docs: module quickstart, entity/screen/actions, extension/cache, connect apps, inspector, version upgrade, contribution.
- Scoreboards/phase checklist: map new work to existing IDs, evidence and honest status; no new parallel phase duplicating PHASE-005.

Showcase/Academy: each demo repo has a reproducible setup, tests, short tutorial, actual measured savings, version compatibility, limitations and upstream contribution. Prioritize `hello-business`, small generic form/workflow, standalone retail or warehouse, connected 3-app example, and one different industry. Reuse existing app repos when possible; do not create 20 empty repos. Community path: issue templates, sample module, contribution guide, documented license and review process. Video/blog topics follow verified demos; six KPIs govern adoption, not content volume alone.

## 7. Adopt / Adapt / Defer / Reject — initial hypotheses, not final ADR

| Decision | Initial stance | Reason |
|---|---|---|
| Adopt principles | module conventions, generated registry, declarative CRUD, task router, skills, specs, reproducible scaffold | reduce boilerplate and AI context |
| Adapt | hybrid query/index, data engine, UI overlays, widget injection, cache, diagnostics | fit Kysely, guard boundaries, Silk authority and phase plan |
| Extend Silk-specific | authority handover, cross-app ID & document lineage, snapshot/feed/reconcile, inspector trace, conformance | independent apps joined by shared contracts |
| Defer | marketplace, full search stack, complex orchestration, many default domain modules | first prove SDK, renderer and continuity |
| Reject unless explicit ADR | migrating to MikroORM/Prisma/Next monolith, mandatory shared DB/Redis/broker, copy enterprise code, unsafe dynamic metadata, universal undo ledger, rewrite IDs | conflicts with current scope or invariants |

This is not a ranking of Open Mercato engineering quality; their design serves their own goals. Any reuse of implementation must be based on source evidence and license review, not feature-name similarity.

## 8. Roadmap and gates — integrate with current phases, do not supersede them

| Gate | Work | Deliverable & exit criteria |
|---|---|---|
| G0 Baseline | pin SHAs, read canon and AGENTS, reproduce current checks; map release lanes R/T, status of 0.7/0.8 and Phase005 at HEAD | evidence matrix, actual test logs, dependency map, no source changes until plan known |
| G1 Research & design | OM01–10 + 22 first; research data/overlay/diagnostics in parallel if safe | source maps, ADR candidates, ranked backlog linked to existing work IDs, no unapproved contract changes |
| G2 Golden path | finish `defineScreen` renderer/action-client/module SDK/CLI gaps according to actual phase; metadata field and list security | small app scaffold runs independently; create/list/edit allowed record, invalid/forbidden blocked; tests pass |
| G3 Application engine | typed query, extension slots, settings/cache, saved views; only add indexes after measurements | benchmark report, migration/upgrade tests, two apps reuse without generic UI duplication |
| G4 Continuity | catalog + authority + document + sync gaps; contract vectors first; local outbox/inbox + peer fixtures | 3-app / 3-DB E2E, replay/reconcile/authority handover tests; no cross-DB access |
| G5 Inspector & AI DX | instrumentation after baseline, implement dev panels; task router, skills, evaluation | trace faults with redaction, dev-only, reproducible downstream scaffold, eval report |
| G6 Release & community | supported version matrix, manifests, docs, real demos, release notes | pinned app upgrades, compat evidence, showcase & measured value; release approval separate |

G4 planning/contract work runs from G0; do not wait until G3 finishes to address known continuity blockers. G5 small instrumentation can start after G0. Do not divert a current critical release lane or steal in-flight work; use existing CLAIMS if applicable. No arbitrary calendar estimates before baseline. Each PR small, independently verifiable, one coherent responsibility, no blanket formatting or dependency churn.

### First executable PR candidates (after G0 confirms need)

1. Brand + architecture docs: OpenSilk North Star, README/ARCHITECTURE/AGENTS routing, baseline matrix; no namespace or wire rename.
2. Golden path: finish existing screen/list/form/detail renderer slice with demo app and negative authorization tests, no alternative framework.
3. Module SDK/CLI slice: standalone scaffold, deterministic manifest/registration, pin version, install-from-package smoke.
4. Inspector slice: request/action/SQL/cache diagnostic hooks with bounded redacted trace pack, optional add-in.
5. Silk Thread vertical slice: snapshot/changefeed + inbox/authority/document trace using fixtures and contract tests, then real app integration. Use current tasks if already underway; no duplicate PR.

## 9. Definition of Done / deliverables Claude must produce

Create or update files following repository conventions, suggested logical names (not mandatory new paths):

- `docs/research/open-mercato/source-map.md` — pinned ref, inspected files/tests, diagrams and commands, licenses; source permalinks.
- `docs/research/open-mercato/gap-matrix.md` — OM01–22, evidence and current Silk status, decision/justification, relevant phase IDs.
- `docs/research/open-mercato/implementation-plan.md` — dependency order, acceptance, scoped PRs, risk and fallback; update existing roadmap instead of duplicating.
- README/ARCHITECTURE/AGENTS updates, proposed ADR changes separately.
- Golden example module(s), test fixtures, test scripts, benchmark harness, actual output summary. Save logs redacted, not secrets.
- Release/compatibility manifest and migration review (when feature ships); explain what can and cannot roll back safely.

For every PR: requirement ID, existing capability checked, decision, files changed, source citations/notice if borrowed, compatibility impact, migration plan, negative tests, exact commands and exit codes, benchmark if claiming improvement, docs, known blockers, remaining work. No unchecked assertions. Run repository-provided commands (discover actual scripts; do not invent commands). If infrastructure unavailable, state what is not run and provide reproducible instructions; mark unverified. Do not claim implementation of features beyond scope.

Minimum system verification matrix:

| Test | Expected invariant |
|---|---|
| Standalone app start with only its DB | no mandatory remote services except declared dependencies |
| Two unrelated domain modules | shared form/list/select/action; domain code differs |
| Access via REST/MCP/import/UI | same permission, validation, scope |
| Dynamic metadata filter and export | typed scoped queries, no hidden-field exposure |
| Module overlay + upgrade | public UI extension preserved, guard immutable |
| Multi-instance and tenant isolation | no leaked records/cache/trace; no cross-DB query |
| Duplicate event + crash/retry | no duplicate logical operation; eventual repair under supported conditions |
| Authority transfer + offline peer | no dual owner / stale epoch write |
| Document lineage -> ledger | correct version refs, no overwrites, ledger only by kernel |
| Inspector fault & redaction | reproducible trace, bounded memory, dev-only |
| Version compatibility and rollback rehearsal | declared support verified, no silent data loss |
| Core First contribution loop | app upgrades and removes duplicated shared code, evidence in release notes |

## 10. Research source entry points (verified public references, then inspect pinned source)

- Open Mercato repo / README: https://github.com/open-mercato/open-mercato
- Architecture overview: https://docs.openmercato.com/architecture/system-overview
- Standalone app: https://docs.openmercato.com/installation/standalone ; https://docs.openmercato.com/customization/standalone-app
- Standalone guide (module/entity/CRUD): https://docs.openmercato.com/standalone
- Module developer guidance: https://github.com/open-mercato/open-mercato/blob/main/.ai/docs/module-development.md
- Command framework: https://docs.openmercato.com/framework/commands/overview
- Events/subscribers: https://docs.openmercato.com/framework/events/overview
- Business rules architecture: https://docs.openmercato.com/framework/business-rules/architecture
- Skills inside main repo: https://github.com/open-mercato/open-mercato/blob/main/.ai/skills/README.md
- Shared delivery skills: https://github.com/open-mercato/skills ; https://github.com/open-mercato/skills/blob/main/AGENTS.md
- Official modules: https://github.com/open-mercato/official-modules
- Agent orchestration research candidate: https://github.com/open-mercato/cezar (verify current availability/license before use).
- Find current source locations for query/data engine, UI injection, RBAC, diagnostics, integrations, data_sync, package publishing, tests and release workflows using repo search; do not guess filenames or rely on stale docs.

Public references were checked at documentation/search level for this brief on 2026-11-29 (architecture, standalone, commands/events, skills and modules). Full source/runtime comparison, pinned SHAs, benchmark, licensing audit and code implementation are Claude's assigned next steps, not claims of completion. The baseline derives from prior Open-Core blueprint/manifesto and the architecture image; revalidate against HEAD. This brief does not modify GitHub, rename packages or perform deployment. Brand is a product decision, not a legal trademark clearance.

---

**OpenSilk: Tự do về nghiệp vụ. Thống nhất về nền tảng. Kỷ luật về dữ liệu.**

**The Silk Thread: Independent apps, continuous business.**
