// @bizcity-layer P observability
// [2026-11-29 03:11 PM Johnny Chu - Chu Hoàng Anh] S006-I2-1 — Bàn soi (ADR-0006): đọc ra qua action — REST + MCP, quyền devtools:read, chỉ trace của đơn vị người gọi
/**
 * ĐỌC RA của Bàn soi (PHASE-006 · 10 §7). Hai action chỉ đọc bộ đệm trong bộ nhớ (collector.ts), không chạm CSDL nghiệp vụ.
 *
 *   core.inspect.traces   GET /api/v1/system/inspect/traces            trace gần nhất của đơn vị người gọi (tắt ⇒ enabled=false, rỗng)
 *   core.inspect.trace    GET /api/v1/system/inspect/traces/:traceId   một trace: cây span, câu SQL, nhóm theo dấu vân / nơi gọi
 *
 * Quyền `devtools:read` (có sẵn, mức rủi ro cao) — cùng quyền với Bàn điều tra; không thêm quyền mới.
 * Luôn lọc theo đơn vị của người gọi: trace của đơn vị khác hoặc không có đơn vị (việc nền) ⇒ không thấy / không tìm thấy.
 * Bàn soi tắt ⇒ core.inspect.trace báo NOT_READY (mã có sẵn, không thêm mã lỗi). Trace của chính hai action này bị ẩn.
 * App gắn khi muốn: `mountActions(app, [...INSPECTOR_ACTIONS])` — lõi không tự mở đường.
 */
import { z } from 'zod';
import { sql } from 'kysely';
import { defineAction, type AnyActionDef } from '../core/actions.js';
import { Errors } from '../core/errors.js';
import { getInspectorTrace, inspectorEnabled, inspectorStats, listInspectorTraces } from './collector.js';
// [2026-11-29 04:11 PM Johnny Chu - Chu Hoàng Anh] S006-I7-1 — số đếm lớp cache chung
import { listCaches } from '../cache/cache.js';

const TRACE_ID = z.string().regex(/^[0-9a-f]{32}$/, 'traceId là 32 ký tự hex');

const NOT_ENABLED = 'Bàn soi đang tắt (INSPECTOR). Bật ở máy phát triển: đặt INSPECTOR=dev rồi khởi động lại; bản thật không bật được chế độ này.';

export const inspectTracesAction = defineAction({
  id: 'core.inspect.traces', title: 'Bàn soi: yêu cầu gần đây', permission: 'devtools:read', effect: 'read', idempotency: 'natural',
  input: z.object({ limit: z.coerce.number().int().min(1).max(50).default(20) }),
  output: z.object({
    enabled: z.boolean(),
    sinkErrors: z.number(),
    traces: z.array(z.record(z.unknown())),
  }),
  expose: { http: { method: 'GET', path: '/api/v1/system/inspect/traces' }, mcp: true, ai: 'read' },
  async handler(ctx, { limit }) {
    const stats = inspectorStats();
    if (!stats.enabled) return { enabled: false, sinkErrors: stats.sinkErrors, traces: [] };
    const traces = listInspectorTraces({ tenantId: ctx.tenant.id }).slice(0, limit);
    return { enabled: true, sinkErrors: stats.sinkErrors, traces: traces as unknown as Record<string, unknown>[] };
  },
});

export const inspectTraceAction = defineAction({
  id: 'core.inspect.trace', title: 'Bàn soi: một yêu cầu', permission: 'devtools:read', effect: 'read', idempotency: 'natural',
  input: z.object({ traceId: TRACE_ID }),
  output: z.record(z.unknown()),
  expose: { http: { method: 'GET', path: '/api/v1/system/inspect/traces/:traceId' }, mcp: true, ai: 'read' },
  async handler(ctx, { traceId }) {
    if (!inspectorEnabled()) throw Errors.notReady(NOT_ENABLED);
    const t = getInspectorTrace(traceId, { tenantId: ctx.tenant.id });
    if (!t) throw Errors.notFound(`trace ${traceId} trong Bàn soi (đã quá hạn giữ, thuộc đơn vị khác, hoặc chưa có)`);
    return t as unknown as Record<string, unknown>;
  },
});

// [2026-11-29 04:11 PM Johnny Chu - Chu Hoàng Anh] S006-I7-1 — số đếm từng vùng tên của lớp cache chung (cả tiến trình, chỉ số đếm — không khoá, không giá trị, không đơn vị). Bàn soi tắt ⇒ enabled=false, rỗng.
export const inspectCachesAction = defineAction({
  id: 'core.inspect.caches', title: 'Bàn soi: lớp cache chung', permission: 'devtools:read', effect: 'read', idempotency: 'natural',
  input: z.object({}),
  output: z.object({ enabled: z.boolean(), caches: z.array(z.record(z.unknown())) }),
  expose: { http: { method: 'GET', path: '/api/v1/system/inspect/caches' }, mcp: true, ai: 'read' },
  async handler() {
    if (!inspectorEnabled()) return { enabled: false, caches: [] };
    return { enabled: true, caches: listCaches() as unknown as Record<string, unknown>[] };
  },
});

// [2026-11-29 06:53 PM Johnny Chu - Chu Hoàng Anh] S006-I4-1 — từ trace ⇒ sự kiện đã đẩy (event_outbox theo trace_parent) + bằng chứng (audit_logs theo trace_id). Chỉ đọc thứ lõi đã lưu, không thêm bảng; không trả data / before / after.
const cut = (s: string | null, n = 200): string | null => (s === null ? null : s.length > n ? s.slice(0, n) + '…' : s);

export const inspectLinksAction = defineAction({
  id: 'core.inspect.links', title: 'Bàn soi: sự kiện và bằng chứng của một yêu cầu', permission: 'devtools:read', effect: 'read', idempotency: 'natural',
  input: z.object({ traceId: TRACE_ID }),
  output: z.object({
    events: z.array(z.record(z.unknown())),
    audit: z.array(z.record(z.unknown())),
  }),
  expose: { http: { method: 'GET', path: '/api/v1/system/inspect/traces/:traceId/links' }, mcp: true, ai: 'read' },
  async handler(ctx, { traceId }) {
    if (!inspectorEnabled()) throw Errors.notReady(NOT_ENABLED);
    // traceparent = 00-<traceId>-<spanId>-<cờ>; lọc theo đơn vị người gọi (cả ở truy vấn lẫn RLS)
    const ev = await sql<{ id: string; type: string; subject: string; occurred_at: Date; consumer: string | null; status: string | null; attempts: number | null; last_error: string | null }>`
      SELECT o.id::text, o.type, o.subject, o.occurred_at, d.consumer, d.status, d.attempts, d.last_error
        FROM event_outbox o LEFT JOIN event_deliveries d ON d.event_id = o.id AND d.tenant_id = o.tenant_id
       WHERE o.tenant_id = ${ctx.tenant.id}::bigint AND o.trace_parent LIKE ${'00-' + traceId + '-%'}
       ORDER BY o.seq, d.consumer LIMIT 200`.execute(ctx.data.tx);
    const byEvent = new Map<string, Record<string, unknown>>();
    for (const r of ev.rows) {
      const e = byEvent.get(r.id) ?? { id: r.id, type: r.type, subject: r.subject, occurredAt: r.occurred_at, deliveries: [] as unknown[] };
      if (r.consumer) (e.deliveries as unknown[]).push({ consumer: r.consumer, status: r.status, attempts: r.attempts, lastError: cut(r.last_error) });
      byEvent.set(r.id, e);
    }
    const au = await sql<{ id: string; action: string; object_type: string; object_id: string | null; result_ok: boolean; result_code: string | null; created_at: Date }>`
      SELECT id::text, action, object_type, object_id, result_ok, result_code, created_at
        FROM audit_logs WHERE tenant_id = ${ctx.tenant.id}::bigint AND trace_id = ${traceId}
       ORDER BY id LIMIT 200`.execute(ctx.data.tx);
    return {
      events: [...byEvent.values()],
      audit: au.rows.map((r) => ({ id: r.id, action: r.action, objectType: r.object_type, objectId: r.object_id, ok: r.result_ok, code: r.result_code, at: r.created_at })),
    };
  },
});

export const INSPECTOR_ACTIONS: readonly AnyActionDef[] = [inspectTracesAction, inspectTraceAction, inspectCachesAction, inspectLinksAction];
