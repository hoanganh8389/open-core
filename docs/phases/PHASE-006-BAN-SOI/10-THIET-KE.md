# PHASE-006 · 10 — Thiết kế Bàn soi

<!-- [2026-11-29 02:21 PM Johnny Chu - Chu Hoàng Anh] PHASE-006 — thiết kế: nghe span tại chỗ + kênh chi tiết SQL, bộ đệm vòng, action đọc, luật che, chỗ chạm tệp có sẵn. Chỉ tài liệu; tên hàm là đề xuất. -->

> Tên hàm, tên biến ở đây là **đề xuất**, chưa có trong mã. Mã thật được trích dẫn có ghi tệp.

## 1. Một đường ống, hai tầng dữ liệu

```text
defineAction ─ withSpan ─┐
ctx.trace.step ──────────┤                         ┌─► AllowlistExporter ─► OTLP (Tempo)      [đã có]
traceDbQuery ────────────┼─► TracerProvider ───────┤
events publish / giao ───┤   (core/tracing.ts)     └─► addLocalSpanSink ─► bộ thu Bàn soi     [MỚI]
fetch (undici) ──────────┘                                                    ▲
                                                                              │ cùng traceId
log của Kysely (db/client.ts) ─► inspectDbQuery ─► chi tiết SQL tại chỗ ──────┘               [MỚI]
```

- **Tầng 1 — span.** Dùng nguyên span lõi đang tạo. Bàn soi chỉ đọc thuộc tính đã qua `allowedAttributes`. Không thêm thuộc tính nào vào `TRACE_ATTRIBUTES` cho việc này.
- **Tầng 2 — chi tiết tại chỗ.** Thứ span **không được mang** (dấu vân câu, câu đã chuẩn hoá, nơi gọi, số dòng). Chỉ nằm trong bộ nhớ của tiến trình, không đi qua bộ xuất, không vào log, không vào số đo.

Vì sao không dựng `DiagnosticEvent` riêng: mỗi khớp nối đã có đúng một chỗ bọc span. Thêm một lần phát thứ hai ở cùng chỗ là hai nguồn sự thật cho một việc, và mọi module mới phải nhớ phát cả hai.

## 2. Chỗ nghe span — `addLocalSpanSink`

Hiện `initTracing` dựng danh sách `SpanProcessor` một lần lúc tạo `TracerProvider`. Thêm:

```ts
// core/tracing.ts — ĐỀ XUẤT (chỉ thêm)
export interface LocalSpan {                 // bản chép đã lọc, không lộ kiểu của SDK ra ngoài tệp này (R-OBS-7)
  traceId: string; spanId: string; parentSpanId?: string;
  name: string; kind: 'server' | 'client' | 'internal' | 'producer' | 'consumer';
  startMs: number; durationMs: number; error: boolean;
  attributes: Record<string, string | number | boolean>;   // đã qua allowedAttributes
}
export function addLocalSpanSink(sink: (span: LocalSpan) => void): () => void;
```

- `initTracing` luôn gắn một bộ xử lý rẽ nhánh. Không có chỗ nghe nào ⇒ vòng lặp rỗng.
- Mỗi lời gọi chỗ nghe bọc `try / catch`, lỗi bị nuốt và đếm (`bizcity_inspector_errors_total`): hỏng Bàn soi không bao giờ hỏng action (cùng nguyên tắc O-3 của ADR-0010).
- `OTEL_SDK_DISABLED=true` ⇒ không span ⇒ Bàn soi báo "truy vết đang tắt", không tự bật SDK.
- Không đặt `OTEL_EXPORTER_OTLP_ENDPOINT` vẫn dùng được Bàn soi: lõi vẫn sinh span, chỉ không gửi đi.

**Giới hạn đã biết:** `traceDbQuery` chỉ tạo span khi có span cha đang ghi. Câu SQL chạy ngoài action (việc nền không bọc span) không hiện ở Bàn soi. Chấp nhận ở I-1; ghi rõ trên màn.

## 3. Chi tiết SQL — `inspectDbQuery`

`db/client.ts` hiện có:

```ts
log: (e) => {
  observeDbQuery(e.query.sql, e.queryDurationMillis, e.level === 'error');
  traceDbQuery(e.query.sql, e.queryDurationMillis, e.level === 'error');
},
```

Thêm lời gọi thứ ba `inspectDbQuery(e.query.sql, e.queryDurationMillis, e.level === 'error')`. Tắt Bàn soi ⇒ hàm trả về ngay ở dòng đầu.

| Trường | Cách lấy | Chế độ `dev` | Chế độ `sampled` |
|---|---|---|---|
| `fingerprint` | 12 ký tự hex đầu của SHA-256 trên câu đã chuẩn hoá | có | có |
| `op`, `table` | `sqlTarget()` đã có trong `tracing.ts` | có | có |
| `durationMs`, `failed` | từ Kysely | có | có |
| `text` (câu đã chuẩn hoá) | xem dưới | có (Q-P6-5) | **không** |
| `caller` (tệp:dòng) | khung stack đầu tiên ngoài `node_modules`, `kysely`, `packages/platform/src/db` | có | **không** (chi phí lấy stack) |
| tham số | — | **không bao giờ** | **không bao giờ** |

**Chuẩn hoá câu.** Kysely đã gửi câu có chỗ giữ `$1, $2…`, nên giá trị thường không nằm trong câu. Vẫn chuẩn hoá để chắc chắn với `sql.raw` / `sql.lit`:
1. chuỗi trong nháy đơn ⇒ `?`;
2. số đứng riêng ⇒ `?`;
3. `IN (?, ?, ?…)` và `VALUES (…), (…)` gộp về một nhóm;
4. gộp khoảng trắng; cắt 2 000 ký tự.

Tên định danh trong nháy kép giữ nguyên. Sau chuẩn hoá, câu không còn giá trị nào do người dùng nhập. Có vector kiểm: câu chứa số điện thoại, email, token dạng chữ ⇒ kết quả không còn chúng.

**Ba nhãn** (chỉ là *nghi vấn để xem*, không phải lỗi, không chặn gì):

| Nhãn | Điều kiện | Ngưỡng mặc định |
|---|---|---|
| trùng | cùng `fingerprint` trong cùng span action | ≥ 2 lần |
| nghi N+1 | cùng `fingerprint` + cùng `caller` trong cùng span action | ≥ 5 lần |
| chậm | `durationMs` vượt ngưỡng | 100 ms (đổi được; chỉ có nghĩa ở môi trường phát triển) |

## 4. Bộ thu — bộ đệm vòng có trần

```ts
// packages/platform/src/inspect/collector.ts — ĐỀ XUẤT
interface InspectTrace {
  traceId: string; tenantId?: string; siteId?: string; requestId?: string;
  startedAt: string; durationMs: number;
  root: string;                       // tên span gốc: "action crm.contact.list" / "HTTP GET /api/v1/…"
  spans: LocalSpan[]; sql: SqlEntry[];
  dropped: { spans: number; sql: number };
  totals: { sqlCount: number; sqlMs: number; errors: number; duplicateGroups: number };
}
```

| Trần | Mặc định | Vượt thì |
|---|---|---|
| số trace giữ | 50 | bỏ trace cũ nhất |
| span mỗi trace | 500 | bỏ, tăng `dropped.spans` |
| câu SQL mỗi trace | 300 | bỏ, tăng `dropped.sql` |
| tuổi trace | 15 phút | dọn khi ghi trace mới |

- `tenantId` lấy từ thuộc tính `bizcity.tenant` của span action; `siteId` từ `currentRequest()`.
- Bộ nhớ ước tính tối đa: 50 × (500 span + 300 câu) — cỡ vài MB. Đo thật ở S006-I1-4, không tin số ước tính.
- Mất khi tiến trình khởi động lại. Đó là chủ ý: không bảng, không tệp ở I-1.

## 5. Bật / tắt

| `INSPECTOR` | Nghĩa |
|---|---|
| trống / `off` (mặc định) | không đăng ký chỗ nghe; `inspectDbQuery` trả về ngay; các action đọc trả `INSPECTOR_OFF` |
| `dev` | thu mọi trace; có `text` + `caller`. **Từ chối khởi động nếu `NODE_ENV=production`** |
| `sampled` | (I-6, đã có <!-- [2026-11-29 09:34 PM Johnny Chu - Chu Hoàng Anh] S006-I6-1 -->) được phép ở bản thật; không thu gì cho tới khi đặt cờ `core.inspect.sample` (≤ 20 %, 1 … 60 phút, cổng Vận hành, có bằng chứng); khi có cờ: thu theo `traceId`, không `text`, không `caller` — ADR-0006 §5 |

Không có đường nào để một yêu cầu HTTP tự bật Bàn soi cho chính nó bằng header hay tham số.

## 6. Chỗ chạm tệp có sẵn (đầy đủ)

| Tệp | Chủ theo LANES §4 | Thay đổi | Lý do không tránh được |
|---|---|---|---|
| `packages/platform/src/core/tracing.ts` | chưa ghi chủ | thêm `LocalSpan`, `addLocalSpanSink`, `localSpanSinkErrors`, `currentSpanId`, bộ xử lý rẽ nhánh trong `initTracing` <!-- [2026-11-29 03:06 PM Johnny Chu - Chu Hoàng Anh] S006-I1 — thêm currentSpanId khi làm I1-2 --> | tệp duy nhất được import SDK (R-OBS-7) |
| `packages/platform/src/db/client.ts` | chưa ghi chủ | thêm một dòng trong `log` | chỗ duy nhất thấy mọi câu SQL |
| `packages/platform/src/config/env.ts` | lane R vừa sửa (W2-4c, đã merge) | thêm khoá `INSPECTOR` | cần đọc trước khi nạp module |
| ~~`packages/contracts/src/errors.ts`~~ | — | **không chạm**: Bàn soi tắt ⇒ `NOT_READY` có sẵn kèm câu hướng dẫn <!-- [2026-11-29 03:21 PM Johnny Chu - Chu Hoàng Anh] S006-I2 — bỏ mã INSPECTOR_OFF --> | tránh sửa tệp chung + chuẩn BIZCITY-ERRORS cho một trạng thái chỉ có ở máy phát triển |
| `CHANGELOG.md` | chung | khối riêng `### Thêm (S006-… , lane I)` | R-PLAT-4 |

**Không chạm:** `package.json` (test `packages/platform/test/*.test.mjs` tự nhận tệp mới), `packages/*/package.json`, `pnpm-lock.yaml`, `contracts/src/index.ts`, `db/types.ts`, `migrations/`, `core/actions.ts`, `core/ports.ts`, `ketoan-legacy/**`, `packages/web-shell/**`, `tools/kiem-ranh-gioi.mjs`, `docs/scoreboard/*`.

Mã mới của lane I không được nhắc bảng / vai / quyền kế toán (`kiem-ranh-gioi --strict` chặn).

## 7. Đọc ra — ba action

| Action | Loại | Trả |
|---|---|---|
| `core.inspect.traces` | `defineAction` (đọc bộ nhớ, không SQL nên không dùng `defineListAction`) <!-- [2026-11-29 03:21 PM Johnny Chu - Chu Hoàng Anh] S006-I2 --> | danh sách trace gần nhất: gốc, thời gian, số câu, số nhóm trùng, số lỗi; tắt ⇒ `enabled: false` |
| `core.inspect.trace` | `defineAction`, `effect: 'read'` | một trace: cây span, câu SQL gom theo `fingerprint` và theo `caller`, các nhãn |
| `core.inspect.pack` | `defineAction`, `effect: 'read'` (I-3) | gói truy vết `bizcity_trace_pack@1` |

- Quyền: `devtools:read` (đã có trong `core/authz/catalog.ts`, mức rủi ro `high`). Không thêm quyền.
- **Chỉ trả trace của đúng đơn vị người gọi.** Trace không có `tenantId` (việc nền) **hiện không ai xem được qua action** (S006-I2 chọn cách chặt nhất). Mở cho chủ bản cài một đơn vị theo `DEVTOOLS_OPS` là việc sau, khi có ca cần. <!-- [2026-11-29 03:21 PM Johnny Chu - Chu Hoàng Anh] S006-I2 -->
- Vì là action nên có sẵn REST và công cụ MCP: agent sửa lỗi đọc được trace mà không cần giao diện.
- Chính các lời gọi `core.inspect.*` **không** được thu (tránh Bàn soi tự soi mình và lấp đầy bộ đệm).

## 8. Gói truy vết — `bizcity_trace_pack@1` (I-3, đề xuất hợp đồng)

Một tệp JSON đủ để người khác tái hiện mà không cần quyền vào hệ thống:

- phiên bản lõi (`BUILD_VERSION`), danh sách module + phiên bản, migration cuối đã chạy;
- cây span (thuộc tính đã qua danh sách cho phép);
- câu SQL: `fingerprint`, `op`, `table`, `text` đã chuẩn hoá, `caller`, số lần, tổng thời gian;
- mã lỗi + `remedy` theo danh mục lỗi;
- **không có:** tham số, nội dung chứng từ, tên, số điện thoại, email, token, header, biến môi trường, đường dẫn tuyệt đối của máy (đường dẫn cắt về tương đối so với gốc repo).

Trần 512 KB. Hợp đồng này là **đề xuất**: phải vào bizcity-platform (chuẩn + vector) trước khi app nào dựa vào nó.

## 9. Chứng từ và sự kiện (I-4)

Chỉ đọc thứ lõi đã lưu, không thêm bảng:

- từ trace ⇒ `event_outbox` theo `trace_parent` (cột đã có) ⇒ loại sự kiện, số lần giao, trạng thái, lỗi cuối;
- từ trace ⇒ `audit_logs.trace_id` (cột đã có) ⇒ bằng chứng của action;
- từ `doc_ref` ⇒ phiên bản + `document_links` trong cùng CSDL.

Phần xuyên app (sổ nhận, feed, đối soát, epoch chủ dữ liệu) **chờ S004-W5 / S004-DB của lane T**; lane I không viết bản tạm cho các bảng đó. Tra xuyên app dùng `core.trace.lookup` (S004-W4-4 của lane T), Bàn soi chỉ đặt link.

## 10. Khối giao diện (I-5)

- Thanh một dòng ở chân web-shell: thời gian, số câu / thời gian SQL, số nhóm trùng, số lỗi, `traceId` chép được. Bấm mở bảng: Tổng quan · Lỗi · SQL (theo câu / theo nơi gọi) · Action · Sự kiện.
- Nạp chậm; không có trong gói khi `INSPECTOR` tắt.
- Mockup: [`docs/ui/mockup-src/ban-soi.html`](../../ui/mockup-src/ban-soi.html) (#i1…#i5), ảnh ở [`docs/ui/mockup-shots/`](../../ui/mockup-shots/) — chờ chủ duyệt <!-- [2026-11-29 06:37 PM Johnny Chu - Chu Hoàng Anh] S006-I5-1 -->.
- **Cần mockup HTML trước khi viết mã** (đủ bốn trạng thái: đang tải, rỗng, lỗi, không có quyền; máy bàn + điện thoại), đặt ở `docs/ui/mockup-src/`.
- Web-shell là của lane T. Lane I gửi yêu cầu một **khe gắn khối** (LANES §9.4) và chỉ viết phần của mình sau khi lane T chốt khe đó. Trước đó I-2 đã đủ dùng qua REST / MCP.

## 11. Chi phí và cách đo

- Tắt: một phép so sánh ở `inspectDbQuery` + vòng lặp rỗng ở bộ xử lý rẽ nhánh mỗi span.
- Bật `dev`: lấy stack mỗi câu SQL là phần đắt nhất.
- Không đặt ngưỡng trước khi có mốc. S006-I1-4 chạy bộ `golden` 1 000 lượt ở ba chế độ (tắt hẳn mã / `off` / `dev`), ghi P50, P95 và bộ nhớ vào `docs/phases/PHASE-006-BAN-SOI/` làm mốc; ngưỡng chặn đặt sau, từ số đo.
