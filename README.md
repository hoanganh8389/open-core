<!-- [2026-11-30 11:18 PM Johnny Chu - Chu Hoàng Anh] TAM-NHIN — README khởi tạo lại theo bản chủ gửi: One Business Document. One App.; ảnh tổng quan nền trắng đỏ-đen; thêm mục "kế toán từ một tài liệu, dữ liệu vẫn xuyên suốt". Câu văn viết "Open Silk" theo docs/BRAND.md §1. -->
<!-- [2026-12-02 11:53 PM Johnny Chu - Chu Hoàng Anh] TAM-NHIN — viết lại README theo bản chủ gửi: Vibe Anything. Build with Trust.; bảng 14 nỗi đau khi vibe code → giá trị; 7 nhóm giá trị cốt lõi; giữ bản hiện tại, mẫu code đã đo, cách cài, khối footer sinh tự động. -->
<!-- [2026-12-02 11:57 PM Johnny Chu - Chu Hoàng Anh] TAM-NHIN — chủ chốt: open-silk chuẩn tiếng Anh hướng quốc tế (open-ketoan giữ tiếng Việt, bản địa); README.md viết bằng tiếng Anh, bản tiếng Việt ở README.vi.md; tiêu đề "Open Silk — Start with 90% done". -->
<p align="center"><b>English</b> · <a href="README.vi.md">Tiếng Việt</a></p>

<p align="center"><img src="docs/brand/opensilk-tong-quan.svg" alt="Open Silk — One Business Document. One App. A business document goes through AI + Open Silk and becomes a business application; CRM, POS, Inventory, Accounting and AI Agents are joined by one red thread: one identity for every customer, item and document. Vibe Fast · Build Trust · Connected by Design." width="820"></p>

# Open Silk — Start with 90% done

**One business document. One business application.**

**Vibe Anything. Build with Trust.**

<sub>Start with 90% done. Just add your business document. The 90% figure is a design target, not a measured result.</sub>

*An open-source foundation where people and AI agents build business software that is trustworthy, easy to use and connected by design.*

> Repo `open-silk` (named `open-core` before 2026-11-29) · packages `@bizcity/*` · **by BizCity** · current release **0.7.4** · naming: [docs/BRAND.md](docs/BRAND.md).

---

## Building software has never been easier. But...

AI can help you write a sales app in a few hours.

The UI looks great. The features work. You are excited.

Then, as you get ready to use it for real, the questions start:

- Did the AI design the database correctly?
- Is the software secure enough?
- Will it still run well with millions of orders?
- Are revenue, inventory and profit figures actually correct?
- When you add accounting, HR or manufacturing, will the data connect?
- The UI looks nice, but can your staff actually work with it?
- When you add a new feature, will the AI break the ones that already work?
- If something fails or data is lost, who fixes it?
- A few years from now, will you still be in control of the system you built?

Writing software that runs has become easy.

**Writing software reliable enough to run a whole business is still hard.**

Open Silk exists to solve that problem.

## The pain of vibe coding, and what Open Silk aims for

| Pain when vibe coding | What Open Silk aims for |
|---|---|
| You don't know whether the AI designed the database correctly | [Standard](#01-standard) |
| You don't know whether the system has security holes | [Standard](#01-standard) |
| The demo works, then production throws errors | [Trust](#02-trust) |
| You don't know whether the numbers are really correct | [Trust](#02-trust) |
| You don't know where an error is or how to recover | [Trust](#02-trust) |
| You build another app, but the data doesn't flow between them | [Continuity](#03-continuity) |
| Every app has its own master data, so you enter everything twice | [Continuity](#03-continuity) |
| The UI looks good, but staff struggle to use it | [Usability](#04-usability) |
| The more data you have, the slower the software gets | [Scalability](#05-scalability--evolvability) |
| A new feature breaks an old one | [Evolvability](#05-scalability--evolvability) |
| A new AI agent or developer joins and can't understand the system | [Evolvability](#05-scalability--evolvability) |
| The AI keeps rewriting code, burning tokens and time | [Simplicity](#06-simplicity--reusability) |
| Thousands of people rebuild the same features again and again | [Reusability](#06-simplicity--reusability) |
| You replace SaaS, only to depend on a vibe-coding platform | [Sovereignty](#07-sovereignty) |

## You own the business logic. AI builds. Open Silk is the foundation.

Instead of asking AI to build everything from scratch, let it build your application on a shared foundation: reusable components, clear rules and built-in verification.

You focus on how your business runs.

Open Silk focuses on the foundation, so your software runs correctly, connects to other software and keeps evolving.

```text
Business document → AI + Open Silk → Business application
                                          ↕
                               Other apps & AI agents
```

## 7 core values

### 01. Standard

**Right from the foundation.**

You should not have to re-learn how to design a database, permissions, security, document handling or data processing every time you start a new app.

Open Silk defines shared standards for:

- Data design and storage.
- Security, sign-in and permissions.
- Processing large volumes of data.
- Master data, identity and business documents.
- Communication and sync between applications.

AI gets a rulebook to follow instead of deciding everything from scratch.

### 02. Trust

**Not just running. Running correctly.**

An order must never be recorded twice.

A failed transaction must never corrupt the numbers.

An employee must never see data outside their permissions.

A change must never silently break a process that already works.

Open Silk builds verification, data integrity, audit trails and drift detection into the foundation itself: transactions, idempotent submission, audit logs and a shared conformance suite. AI is not allowed to skip business invariants to make an app "just run".

Trust has to come from what can be verified, not from what the AI claims.

### 03. Continuity

**Many applications. One continuous flow of data.**

Today you build a sales app.

Tomorrow you add inventory.

Next month you add accounting, HR and manufacturing.

You should not have to re-enter all your master data, rebuild the database or rewrite every integration.

Applications built to the Open Silk standard aim to recognize each other, connect and exchange data when permission is granted. The core holds what keeps the data continuous:

| The core holds | Which means |
|---|---|
| **One identity for life** | Every customer, item and document has an identity that never changes. Every app knows exactly which one it is. |
| **One data owner** | Each kind of data is edited in exactly one place. Others read it, or send a proposal. |
| **Linked documents** | Order → delivery note → invoice → journal entry: versioned, approved, audited. Pick up one ID and follow the whole story. |
| **Delivery with receipts** | Apps exchange through a business outbox / inbox. *Received* is not *posted*. Resending never duplicates. |

Each application can run on its own; connected, they become one management system.

Like separate pearls strung on a single thread.

### 04. Usability

**Built by AI, but made for people.**

Good software is more than a nice-looking UI.

Staff must be able to search, enter data, look things up and catch mistakes easily, with as few unnecessary steps as possible.

Open Silk builds and standardizes the common UI building blocks:

- Lists, filters and search.
- Data entry forms.
- Business documents and approval flows.
- Import and export.
- Reports and dashboards.

The goal is a consistent experience across applications, refined continuously from real user feedback.

Vibe coding should not mean reinventing how software is used every time.

### 05. Scalability & Evolvability

**As the business grows, the software grows with it.**

From one store to hundreds of stores.

From a few thousand records to millions of transactions.

From one small app to a system of specialized applications.

Open Silk aims for an architecture that scales part by part, is tested on every upgrade, and lets you replace one application without rebuilding the whole system. Multi-tenant from the start: each tenant has its own branches, warehouses and permission scopes. Rules, contracts and docs live in the repository, so a new AI agent or developer can read how the system works.

Applications can change.

Technology can change.

But the business's data, history and processes must be preserved.

### 06. Simplicity & Reusability

**Don't start from zero.**

Why should thousands of people vibe-coding business software each rewrite sign-in, permissions, master data, forms, APIs and reports?

What can be shared, let's build once and reuse many times.

What is unique, let each person build their own.

Every new app, every new module and every community contribution helps the next person start faster.

**Start with 90% done. Just add your business document.**

That is the target Open Silk is working toward (a design target, not a measured result): so people and AI can focus on the business logic that creates real value.

### 07. Sovereignty

**Your software. Your data. Your decisions.**

You can own the source code, self-host, choose your infrastructure, choose your AI agent, and evolve the software to fit your needs.

No lock-in to a single AI provider.

No lock-in to a single deployment platform.

No need to replace the whole system just to change one application.

Open source is not only about saving license fees.

More importantly, it gives control of technology back to the business.

---

## What you write, what Open Silk handles

The entire code for the "Customer group" catalog in the sample module (real, with tests). Open Silk works as a master data framework for TypeScript: you declare, the core does the rest.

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

Open Silk handles: the API, duplicate-code checks, list filtering / search / sorting, import / export, list + form + detail screens, menu, permissions, audit log and tools for AI agents (MCP). <!-- [2026-12-02 11:02 PM Johnny Chu - Chu Hoàng Anh] KHUNG-TIEN-DO --> New from the 2026-12-02 framework round (on `main`, not yet released): **background and scheduled jobs** (`defineJob`, `defineSchedule`), **search across all lists** within permissions, **report framework** (`defineReport`: exact decimal totals, drill-down, CSV export), **expiring file download links**, **shared filters** by tenant / branch, a **Settings screen** generated from the settings registry, and an **i18n foundation**. **Measured on the sample module:** server code 177 → 78 lines; one screen 110 → 8 lines ([DX scoreboard](docs/scoreboard/DX.md)).

## One core. Thousands of applications.

On Open Silk, the community can build together:

| Application | Business area | Today |
|---|---|---|
| [open-cake](https://github.com/hoanganh8389/open-cake) | Online sales, CRM, customer care | runs on core **0.7.2** |
| [open-ketoan](https://github.com/hoanganh8389/open-ketoan) | Accounting and finance (Vietnam); where the core was born | moving to the released packages ([PHASE-001](docs/phases/PHASE-001-OPEN-KETOAN-TREN-OPEN-CORE/README.md)) |
| open-kiot · open-pos · [open-ketoan-bridge](https://github.com/hoanganh8389/open-ketoan-bridge) | Retail, store management, POS | connected through shared contracts |
| open-wms | Warehouse management | planned |
| open-hrm | HR, timekeeping, payroll | planned |
| open-mrp | Manufacturing | planned |
| open-anything | Any business application you need | you build it |

Each application can have its own code, database and lifecycle. **Standalone by default. Connected by design.**

Open Silk is the thread that connects them. **Silk Thread** is the shared contract layer (immutable identity, Master Data, Document, Data Authority, REST API, Event, Sync), exchanged by default over PostgreSQL + Transactional Outbox / Inbox, with no central message broker required.

**Independent Apps. Connected Intelligence. Continuous Business.**

Companion repositories: [bizcity-platform](https://github.com/hoanganh8389/bizcity-platform) (standard + conformance suite) · [bizcity-open-setup](https://github.com/hoanganh8389/bizcity-open-setup) (provisioning). Full map: [docs/ECOSYSTEM.md](docs/ECOSYSTEM.md).

## One business document. One application.

Imagine you want software to run a manufacturing workshop.

You start with a document that describes:

- How your workshop operates.
- Who does what.
- What data must be managed.
- Which processes must be controlled.
- What results must be achieved.

AI uses that document to build the application on Open Silk, reusing existing components and testing against your business requirements. You approve the important decisions before going live.

You don't start with thousands of lines of code.

You start with your own knowledge and experience.

## Vibe Anything. Clone Everything. Share Everything.

We don't aim to build all the world's software ourselves.

We want to build, with the community, a foundation on which anyone can create their own software.

People who know retail build retail software.

People who know accounting build accounting software.

People who know manufacturing build manufacturing software.

Everyone can clone, build, verify and share back what they made.

Each person builds on the work of those before them.

The more people join, the better the foundation gets, and the simpler building software becomes.

Join: [Clone Everything](https://github.com/hoanganh8389/clone-everything).

## Who is it for?

- **Business owners:** who want to own their software and their data.
- **Vibe coders:** who want to build fast without trading away reliability.
- **Developers:** who want to focus on business logic instead of rewriting the foundation.
- **Domain experts:** who want to turn their knowledge and experience into software.
- **AI agents:** that need a foundation with clear standards, rules and verification tools.

## Get started

- [Clone Everything](https://github.com/hoanganh8389/clone-everything): one business document becomes one application.
- [open-ketoan](https://github.com/hoanganh8389/open-ketoan) · [open-cake](https://github.com/hoanganh8389/open-cake): two applications built on the Open Silk core.
- [Open Silk Releases](https://github.com/hoanganh8389/open-silk/releases): released `@bizcity/*` packages.

### Install the core packages

```json
"@bizcity/contracts":  "https://github.com/hoanganh8389/open-silk/releases/download/v0.7.4/bizcity-contracts-0.7.4.tgz",
"@bizcity/platform":   "https://github.com/hoanganh8389/open-silk/releases/download/v0.7.4/bizcity-platform-0.7.4.tgz",
"@bizcity/web-shell":  "https://github.com/hoanganh8389/open-silk/releases/download/v0.7.4/bizcity-web-shell-0.7.4.tgz",
"@bizcity/module-sdk": "https://github.com/hoanganh8389/open-silk/releases/download/v0.7.4/bizcity-module-sdk-0.7.4.tgz",
"@bizcity/catalog":    "https://github.com/hoanganh8389/open-silk/releases/download/v0.7.4/bizcity-catalog-0.7.4.tgz"
```

### Run the tests

Against a real Postgres 16: `docker run -d --name oc-test-pg --shm-size=1g -e POSTGRES_USER=octest -e POSTGRES_PASSWORD=octest -p 127.0.0.1:55499:5432 postgres:16-alpine`, then `TEST_DATABASE_URL=postgres://octest:octest@127.0.0.1:55499/postgres pnpm test`. Without `TEST_DATABASE_URL`, database tests are skipped. <!-- [2026-12-01 02:08 PM Johnny Chu - Chu Hoàng Anh] LOI-DA-GAP L-97 — công cụ dọn CSDL thử mồ côi --> Each worktree leaves about 75 `oc_t_…` test databases behind; removing the worktree does not drop them. List and clean up: `node tools/don-csdl-thu.mjs` (list only) · `--xoa` (drop databases of worktrees that no longer exist, older than 24 hours, with no open connections).

## Technical documentation

Most technical docs are currently in Vietnamese; English editions are being added.

| To learn about | Open |
|---|---|
| Foundation and core values | [docs/FOUNDATION.md](docs/FOUNDATION.md) |
| Architecture, kernel, contracts | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) · [docs/KERNEL.md](docs/KERNEL.md) |
| Ecosystem | [docs/ECOSYSTEM.md](docs/ECOSYSTEM.md) |
| Instructions for AI agents, who does what | [AGENTS.md](AGENTS.md) · [docs/phases/LANES.md](docs/phases/LANES.md) |
| Technical progress | [docs/PROGRESS.md](docs/PROGRESS.md) |
| Roadmap and mission metrics | [docs/ROADMAP.md](docs/ROADMAP.md) |
| Scoreboard | [docs/scoreboard/SCOREBOARD.md](docs/scoreboard/SCOREBOARD.md) |
| Release history | [CHANGELOG.md](CHANGELOG.md) |

## Project status

Open Silk is being developed and verified step by step through real applications.

<!-- [2026-11-27 11:20 PM Johnny Chu - Chu Hoàng Anh] C1 — chủ chốt Q-CORE-1…7 (bizcity-platform NC-003): repo mã lõi riêng, mọi gói @bizcity/* chung một số phiên bản. -->
> **Current release:** 🟢 **0.7.4** <!-- [2026-12-01 12:37 AM Johnny Chu - Chu Hoàng Anh] PHÁT HÀNH 0.7.4 --> — closes the four open core bugs (public routes reading the session, idempotent resend with nested output, after-commit hooks, core version), fixes the epoch on data-owner transfer, adds `ui-kit`. Before that, **0.7.3** <!-- [2026-11-30 11:13 PM Johnny Chu - Chu Hoàng Anh] PHÁT HÀNH 0.7.3 --> — security release: `fastify` 5.12.8 (apps upgraded alongside), sync receive ledger 0013–0015. Before that, **0.7.2** <!-- [2026-11-30 08:26 PM Johnny Chu - Chu Hoàng Anh] PHÁT HÀNH 0.7.2 --> — fixes a module-role race when several sites on one server install at once, table types aligned with open-ketoan, delivery to other installations (0012). **Documentation coverage:** open-core **73 %** <!-- [2026-12-02 11:02 PM Johnny Chu - Chu Hoàng Anh] KHUNG-TIEN-DO --> (re-measured 2026-12-02 on `main`) · open-cake 51 % · open-ketoan 65 % (measured 2026-11-28) — [scoreboard](docs/scoreboard/SCOREBOARD.md). **On `main`, not yet released:** Connections + Data Owner screens (core part), Settings screen, background / scheduled jobs, search, reports, signed download links, shared filters, i18n foundation — see [PROGRESS](docs/PROGRESS.md).

The values above are design principles and development goals. Large-scale data, security, user experience and multi-application connectivity still need ongoing testing, measurement and refinement. The *document → application* flow and *multi-app connectivity* are in progress and not yet measured results.

The 90% figure is a design target, not a measured result.

We aim to earn trust with results anyone can verify, not with promises.

<!-- opensilk:scoreboard:start -->
## Vision and scoreboard

**Vision:** The default foundation for AI-built business applications.

**Mission:** Democratize ownership of technology, data and business operations, so people and AI can build, use, replace and upgrade applications independently as one continuous, trusted, self-owned system.

**North Star:** Time and cost to turn a business intent into a correct, safe, verifiable and maintainable result, not lines of code generated.

| North Star metric | D90 target | D365 target |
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

<sub>These are R&D targets, not measured results; baselines are being measured. Live status, evidence and all 59 metrics: [OpenSilk Agent Adoption Scoreboard](https://github.com/hoanganh8389/opensilk-growth/blob/main/reports/scoreboard.md) · strategy: [Bizcity Agent-Centric](https://github.com/hoanganh8389/bizcity-platform/blob/main/docs/strategy/BIZCITY-AGENT-CENTRIC-STRATEGY.md).</sub>
<!-- opensilk:scoreboard:end -->

## License

[GPL-2.0-or-later](LICENSE). Open Silk is a BizCity product. Trademarks: [TRADEMARK.md](TRADEMARK.md).

---

**Open Silk — One Thread. Infinite Apps. Infinite Agents.**

*Vibe Fast. Build Trust. Connected by Design.*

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
<!-- opensilk:footer:end -->
