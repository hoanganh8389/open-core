// @bizcity-layer P module-sdk
// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-11-30 07:47 PM Johnny Chu - Chu Hoàng Anh] S007-T-10 phần 3 — Common Catalog làm BÊN PHÁT feed bizcity_sync@1 (bizcity_master_data@1 1.2.0 §3.1):
//   catalog.sync.page    GET /api/v1/catalog/sync/:axis?since=&limit=  ⇒ { data: ChangeRow[], meta: { cursor, as_of, has_more, owner } }
//   catalog.sync.digest  GET /api/v1/catalog/sync/:axis/digest?since=  ⇒ { rows: [{ id, version, deleted }], meta: { as_of, owner } }
// Trục: items · partners · org-units · warehouses. Chỉ CHỦ phát (data_authority local + đúng instance); bản chiếu không phát lại (không làm trạm chuyển tiếp).
// version = epoch ms của updated_at (tăng nghiêm ngặt nhờ trigger cc_feed_touch, migration 0902+); con trỏ `<updated_at µs UTC>|<id>` (đủ chính xác, không mất dòng
// cùng mili giây). Chừa LAG giây cuối: dòng của giao dịch commit muộn mang updated_at sớm hơn vẫn được đọc ở lượt sau; lưới cuối cùng là digest (đối soát, phần 4).
// ref = { code, as_of } cho trục khoá bằng mã (ADR-0008 D2): as_of = ngày mã hiện hành bắt đầu hiệu lực (cc_code_history). Khuôn trang kiểm bằng changePageSchema.
import { z } from 'zod';
import { sql } from 'kysely';
import { changePageSchema } from '@bizcity/contracts';
import { defineAction } from '@bizcity/module-sdk';
import { Errors } from '@bizcity/platform/core/errors';
import { dataAuthority } from '@bizcity/platform/core/master-data';
import { CATALOG_READ, catalogGate, catalogInstance, isCatalogPartEnabled, registerCatalogSharedActions } from './khung.js';

/** Trục feed ⇒ module con, trục chủ dữ liệu, bảng, điều kiện "đã xoá", có ref theo mã không. Bảng / cột là hằng ở đây, không lấy từ đầu vào. */
const FEED = {
  items: { part: 'item', axis: 'item', table: 'cc_items', deleted: sql`x.status = 'retired'`, codeAxis: null },
  partners: { part: 'partner', axis: 'partner', table: 'cc_partners', deleted: sql`x.archived_at IS NOT NULL`, codeAxis: 'partner' },
  'org-units': { part: 'organization', axis: 'org_unit', table: 'cc_org_units', deleted: sql`x.archived_at IS NOT NULL`, codeAxis: 'org_unit' },
  warehouses: { part: 'warehouse', axis: 'warehouse', table: 'cc_warehouses', deleted: sql`x.archived_at IS NOT NULL`, codeAxis: 'warehouse' },
} as const;
export type FeedAxis = keyof typeof FEED;
export const FEED_AXES = Object.keys(FEED) as FeedAxis[];
export const FEED_START = '1970-01-01T00:00:00.000000Z|';
/** Giây cuối không phát (giao dịch commit muộn). */
export const FEED_LAG_SECONDS = 2;
let lag = FEED_LAG_SECONDS;
/** Đổi khoảng trễ (giây, 0…60) — cho test và bản cài có giao dịch dài; mặc định FEED_LAG_SECONDS. */
export function setFeedLag(seconds: number): void { if (!Number.isInteger(seconds) || seconds < 0 || seconds > 60) throw new Error("setFeedLag: 0…60 giây"); lag = seconds; }
const CURSOR_RE = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{1,6}Z)\|([0-9A-Za-z]{0,64})$/;
const TS = (col: string) => sql.raw(`to_char((${col}) AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`);

function parseCursor(since: string | undefined): { ts: string; id: string } {
  const m = CURSOR_RE.exec(since || FEED_START);
  if (!m) throw Errors.validation('Con trỏ không đúng khuôn — gửi lại đúng chuỗi meta.cursor bên phát đã trả, hoặc bỏ trống để kéo từ đầu', { field: 'since' });
  return { ts: m[1]!, id: m[2]! };
}

/** Chủ của trục để ghi vào meta.owner; bản cài không phải chủ ⇒ CONFLICT (không phát lại dữ liệu của chủ khác). */
async function ownerOf(tx: unknown, tenantId: string, axis: FeedAxis): Promise<{ instance: string; epoch: number }> {
  const f = FEED[axis];
  await catalogGate(tx, tenantId, f.part, f.axis, 'read');
  const me = catalogInstance()!;
  const a = await dataAuthority.get(tx as never, tenantId, f.axis);
  if (!a) return { instance: me, epoch: 1 }; // chưa ghi lần nào: chủ mặc định là chính bản cài (ensureLocal tạo khi ghi đầu tiên)
  if (a.state !== 'local' || a.ownerInstance !== me) {
    throw Errors.conflict(`Bản cài ${me} không phải chủ trục ${axis} (chủ: ${a.ownerInstance}, ${a.state}) — kéo feed từ chủ`, { reason: 'NOT_OWNER', axis, owner: a.ownerInstance });
  }
  return { instance: a.ownerInstance, epoch: a.epoch };
}

const Axis = z.enum(FEED_AXES as [FeedAxis, ...FeedAxis[]]);

export const syncPageAction = defineAction({
  id: 'catalog.sync.page', title: 'Feed thay đổi danh mục (bizcity_sync@1)', permission: CATALOG_READ, effect: 'read', idempotency: 'natural',
  input: z.object({ axis: Axis, since: z.string().max(200).optional(), limit: z.coerce.number().int().min(1).max(1000).default(200) }),
  output: changePageSchema,
  expose: { http: { method: 'GET', path: '/api/v1/catalog/sync/:axis' }, mcp: true, ai: 'read' },
  async handler(ctx, { axis, since, limit }) {
    const tx = ctx.data.tx;
    const f = FEED[axis];
    const owner = await ownerOf(tx, ctx.tenant.id, axis);
    const c = parseCursor(since);
    const cut = (await sql<{ c: string }>`SELECT ${TS(`now() - interval '${lag} seconds'`)} AS c`.execute(tx as never)).rows[0]!.c;
    const extra = axis === 'items'
      ? sql`jsonb_build_object('codes', coalesce((SELECT jsonb_agg(jsonb_build_object('kind', k.kind, 'code', k.code, 'valid_from', k.valid_from::text, 'valid_to', k.valid_to::text) ORDER BY k.id)
              FROM cc_item_codes k WHERE k.tenant_id = x.tenant_id AND k.item_id = x.id), '[]'::jsonb))
            || ${isCatalogPartEnabled('uom') ? sql`jsonb_build_object('units', coalesce((SELECT jsonb_agg(jsonb_build_object('unit', u.unit, 'ratio', u.ratio::text, 'is_default', u.is_default, 'retired', u.retired_at IS NOT NULL) ORDER BY u.id)
              FROM cc_item_units u WHERE u.tenant_id = x.tenant_id AND u.item_id = x.id), '[]'::jsonb))` : sql`'{}'::jsonb`}`
      : sql`'{}'::jsonb`;
    const ref = f.codeAxis
      ? sql`(SELECT h.valid_from::text FROM cc_code_history h WHERE h.tenant_id = x.tenant_id AND h.axis = ${f.codeAxis} AND h.uid = x.id AND h.valid_to IS NULL LIMIT 1)`
      : sql`NULL::text`;
    const rows = (await sql<{ id: string; ts: string; version: string; deleted: boolean; data: Record<string, unknown>; code: string; ref_from: string | null; upd_date: string }>`
      SELECT x.id, ${TS('x.updated_at')} AS ts, floor(extract(epoch FROM x.updated_at) * 1000)::bigint AS version, ${f.deleted} AS deleted,
             (to_jsonb(x) - 'tenant_id') || ${extra} AS data, x.code, ${ref} AS ref_from, (x.updated_at AT TIME ZONE 'UTC')::date::text AS upd_date
        FROM ${sql.table(f.table)} x
       WHERE x.tenant_id = ${ctx.tenant.id}
         AND (x.updated_at, x.id) > (${c.ts}::timestamptz, ${c.id})
         AND x.updated_at <= ${cut}::timestamptz
       ORDER BY x.updated_at, x.id
       LIMIT ${limit + 1}`.execute(tx as never)).rows;
    const page = rows.slice(0, limit);
    const data = page.map((r) => ({
      id: String(r.id), version: Number(r.version), updated_at: r.ts, deleted: r.deleted, data: r.data,
      ...(f.codeAxis ? { ref: { code: String(r.code), as_of: r.ref_from ?? r.upd_date } } : {}),
    }));
    const last = page.at(-1);
    return { data, meta: { cursor: last ? `${last.ts}|${last.id}` : since || FEED_START, as_of: cut, has_more: rows.length > limit, owner } };
  },
});

const Digest = z.object({ id: z.string(), version: z.number().int(), deleted: z.boolean() });
export const syncDigestAction = defineAction({
  id: 'catalog.sync.digest', title: 'Digest danh mục để đối soát (bizcity_sync@1)', permission: CATALOG_READ, effect: 'read', idempotency: 'natural',
  input: z.object({ axis: Axis, since: z.string().max(200).optional() }),
  output: z.object({ rows: z.array(Digest), meta: z.object({ as_of: z.string(), owner: z.object({ instance: z.string(), epoch: z.number().int() }), truncated: z.boolean() }) }),
  expose: { http: { method: 'GET', path: '/api/v1/catalog/sync/:axis/digest' }, mcp: true, ai: 'read' },
  async handler(ctx, { axis, since }) {
    const tx = ctx.data.tx;
    const f = FEED[axis];
    const owner = await ownerOf(tx, ctx.tenant.id, axis);
    const c = parseCursor(since);
    const cut = (await sql<{ c: string }>`SELECT ${TS(`now() - interval '${lag} seconds'`)} AS c`.execute(tx as never)).rows[0]!.c;
    const MAX = 50_000;
    const rows = (await sql<{ id: string; version: string; deleted: boolean }>`
      SELECT x.id, floor(extract(epoch FROM x.updated_at) * 1000)::bigint AS version, ${f.deleted} AS deleted
        FROM ${sql.table(f.table)} x
       WHERE x.tenant_id = ${ctx.tenant.id} AND (x.updated_at, x.id) > (${c.ts}::timestamptz, ${c.id}) AND x.updated_at <= ${cut}::timestamptz
       ORDER BY x.id LIMIT ${MAX + 1}`.execute(tx as never)).rows;
    return { rows: rows.slice(0, MAX).map((r) => ({ id: String(r.id), version: Number(r.version), deleted: r.deleted })), meta: { as_of: cut, owner, truncated: rows.length > MAX } };
  },
});

registerCatalogSharedActions([syncPageAction, syncDigestAction]);
