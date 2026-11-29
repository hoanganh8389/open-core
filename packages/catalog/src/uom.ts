// @bizcity-layer P module-sdk
// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-11-29 03:39 PM Johnny Chu - Chu Hoàng Anh] S005-CC-2 — module con catalog-uom (MD-3): ĐVT quy đổi của mặt hàng, khuôn như product_units của kế toán.
//   ĐVT gốc (tỷ lệ 1) là cột uom của mặt hàng; ở đây tỷ lệ > 0 và ≠ 1, tên khác ĐVT gốc, tối đa một ĐVT mặc định. Không xoá: ngừng (MD-5).
//   Đổi tỷ lệ = phiên bản mới + sự kiện `catalog.uom.changed` (op ratio), không sửa lùi chứng từ đã lập. `catalog.uom.of` trả đúng khuôn feed kế toán:
//   dòng ĐVT gốc tỷ lệ 1 rồi các ĐVT quy đổi đang dùng.
import { z } from 'zod';
import { sql, type Kysely } from 'kysely';
import { defineAction } from '@bizcity/module-sdk';
import { Errors } from '@bizcity/platform/core/errors';
import { logActivity } from '@bizcity/platform/entity/entity';
import { CATALOG_READ, CATALOG_WRITE, catalogGate, isCatalogPartEnabled, partMigrations, type CatalogPart } from './khung.js';
import { loadItem, setUnitsProbe } from './item.js';

const PART = 'uom';
const AXIS = 'item'; // ĐVT là thuộc tính của mặt hàng: cùng trục chủ dữ liệu với mặt hàng
const TABLE = 'cc_item_units';
const ITEM_KEY = 'catalog.item';
const any = (tx: unknown) => tx as Kysely<any>;
// [2026-11-29 04:19 PM Johnny Chu - Chu Hoàng Anh] ADR-0008 — ULID ký tự đầu 0–7; ĐVT theo spine 1.2 (không khoảng trắng, ≤ 20)
const itemId = z.string().regex(/^[0-7][0-9A-HJKMNP-TV-Z]{25}$/, 'item_id là ULID');
const unit = z.string().trim().regex(/^\S{1,20}$/u, 'ĐVT 1–20 ký tự, không khoảng trắng');
const ratio = z.number().positive().refine((n) => n !== 1, 'Tỷ lệ 1 là ĐVT gốc — sửa ĐVT gốc ở mặt hàng').refine((n) => Math.round(n * 1e6) / 1e6 === n, 'Tỷ lệ tối đa 6 chữ số thập phân');
const Unit = z.object({ unit: z.string(), ratio: z.number(), isDefault: z.boolean(), base: z.boolean(), version: z.number(), retired: z.boolean() });
type Row = { unit: unknown; ratio: unknown; is_default: unknown; version: unknown; retired_at: unknown };
const toUnit = (r: Row) => ({ unit: String(r.unit), ratio: Number(r.ratio), isDefault: !!r.is_default, base: false, version: Number(r.version), retired: r.retired_at != null });
const same = (a: string, b: string) => a.trim().toLocaleLowerCase('vi') === b.trim().toLocaleLowerCase('vi');

type Ctx = { events: { emit: (t: string, d: Record<string, unknown>, o: { subject: string }) => Promise<unknown> }; data: { tx: unknown }; tenant: { id: string }; actor: { id: string } };
async function after(ctx: Ctx, item: string, u: string, op: string, version: number, data: Record<string, unknown>) {
  await ctx.events.emit('catalog.uom.changed', { item, unit: u, op, version }, { subject: `${ITEM_KEY}:${item}` });
  await logActivity(ctx.data.tx, ctx.tenant.id, ITEM_KEY, item, 'update', ctx.actor.id, { data: { uom: { unit: u, op, ...data } } });
}
async function openItem(ctx: Ctx, id: string) {
  await catalogGate(ctx.data.tx, ctx.tenant.id, PART, AXIS, 'write');
  const it = await loadItem(ctx.data.tx, ctx.tenant.id, id, true);
  if (it.status === 'retired') throw Errors.conflict('Mặt hàng đã ngừng — không đổi ĐVT (MD-1)');
  return it;
}

/** `catalog.uom.set` — thêm ĐVT quy đổi, đổi tỷ lệ (phiên bản mới) hoặc dùng lại ĐVT đã ngừng; `isDefault` đặt ĐVT mặc định. */
export const setUnit = defineAction({
  id: 'catalog.uom.set', title: 'Đặt ĐVT quy đổi', permission: CATALOG_WRITE, effect: 'write', idempotency: 'required', sideEffects: ['documents'],
  input: z.object({ item_id: itemId, unit, ratio, isDefault: z.boolean().default(false) }), output: Unit,
  expose: { http: { method: 'POST', path: '/api/v1/catalog/item/:item_id/units' }, mcp: true },
  async handler(ctx, v) {
    const it = await openItem(ctx, v.item_id);
    if (same(v.unit, String(it.uom))) throw Errors.validation(`"${v.unit}" là ĐVT gốc (tỷ lệ 1) của mặt hàng`, { field: 'unit' });
    const all = await any(ctx.data.tx).selectFrom(TABLE).select(['id', 'unit', 'ratio', 'is_default', 'version', 'retired_at']).where('tenant_id', '=', ctx.tenant.id).where('item_id', '=', v.item_id).forUpdate().execute();
    const cur = all.find((r) => same(String(r.unit), v.unit));
    if (v.isDefault) await any(ctx.data.tx).updateTable(TABLE).set({ is_default: false }).where('tenant_id', '=', ctx.tenant.id).where('item_id', '=', v.item_id).where('is_default', '=', true).execute();
    if (!cur) {
      const r = await any(ctx.data.tx).insertInto(TABLE).values({ tenant_id: ctx.tenant.id, item_id: v.item_id, unit: v.unit, ratio: v.ratio, is_default: v.isDefault, created_by: ctx.actor.id })
        .returning(['unit', 'ratio', 'is_default', 'version', 'retired_at']).executeTakeFirstOrThrow() as Row;
      await after(ctx, v.item_id, v.unit, 'add', 1, { ratio: v.ratio });
      return toUnit(r);
    }
    const ratioChanged = Number(cur.ratio) !== v.ratio;
    const revived = cur.retired_at != null;
    if (!ratioChanged && !revived && !!cur.is_default === v.isDefault) return toUnit(cur as Row);
    const r = await any(ctx.data.tx).updateTable(TABLE)
      .set({ ratio: v.ratio, is_default: v.isDefault, retired_at: null, version: ratioChanged ? sql`version + 1` : sql`version`, updated_at: sql`now()` })
      .where('id', '=', cur.id).returning(['unit', 'ratio', 'is_default', 'version', 'retired_at']).executeTakeFirstOrThrow() as Row;
    const op = ratioChanged ? 'ratio' : revived ? 'restore' : 'default';
    await after(ctx, v.item_id, String(cur.unit), op, Number(r.version), ratioChanged ? { ratio: [Number(cur.ratio), v.ratio] } : {});
    return toUnit(r);
  },
});

/** `catalog.uom.retire` — ngừng một ĐVT quy đổi (không xoá: chứng từ có thể đã dùng). */
export const retireUnit = defineAction({
  id: 'catalog.uom.retire', title: 'Ngừng ĐVT quy đổi', permission: CATALOG_WRITE, effect: 'write', idempotency: 'required', sideEffects: ['documents'],
  input: z.object({ item_id: itemId, unit }), output: Unit, expose: { http: { method: 'POST', path: '/api/v1/catalog/item/:item_id/units/retire' }, mcp: true },
  async handler(ctx, v) {
    await openItem(ctx, v.item_id);
    const cur = (await any(ctx.data.tx).selectFrom(TABLE).select(['id', 'unit', 'retired_at']).where('tenant_id', '=', ctx.tenant.id).where('item_id', '=', v.item_id).execute())
      .find((r) => same(String(r.unit), v.unit));
    if (!cur) throw Errors.notFound(`ĐVT ${v.unit} của mặt hàng`);
    if (cur.retired_at != null) throw Errors.conflict(`ĐVT ${v.unit} đã ngừng`);
    const r = await any(ctx.data.tx).updateTable(TABLE).set({ retired_at: sql`now()`, is_default: false, updated_at: sql`now()` }).where('id', '=', cur.id)
      .returning(['unit', 'ratio', 'is_default', 'version', 'retired_at']).executeTakeFirstOrThrow() as Row;
    await after(ctx, v.item_id, String(cur.unit), 'retire', Number(r.version), {});
    return toUnit(r);
  },
});

/** `catalog.uom.of` — ĐVT của một mặt hàng theo khuôn feed kế toán: dòng gốc tỷ lệ 1 trước, rồi ĐVT quy đổi (đang dùng; `all` gồm cả đã ngừng). */
export const unitsOf = defineAction({
  id: 'catalog.uom.of', title: 'ĐVT của mặt hàng', permission: CATALOG_READ, effect: 'read', idempotency: 'natural',
  input: z.object({ item_id: itemId, all: z.boolean().default(false) }), output: z.object({ units: z.array(Unit) }),
  expose: { http: { method: 'GET', path: '/api/v1/catalog/item/:item_id/units' }, mcp: true, ai: 'read' },
  async handler(ctx, { item_id, all }) {
    await catalogGate(ctx.data.tx, ctx.tenant.id, PART, AXIS, 'read');
    const it = await loadItem(ctx.data.tx, ctx.tenant.id, item_id);
    let q = any(ctx.data.tx).selectFrom(TABLE).select(['unit', 'ratio', 'is_default', 'version', 'retired_at']).where('tenant_id', '=', ctx.tenant.id).where('item_id', '=', item_id);
    if (!all) q = q.where('retired_at', 'is', null);
    const rows = (await q.orderBy('ratio').execute()).map((r) => toUnit(r as Row));
    const base = { unit: String(it.uom), ratio: 1, isDefault: !rows.some((r) => r.isDefault && !r.retired), base: true, version: Number(it.version), retired: false };
    return { units: [base, ...rows] };
  },
});

// mặt hàng hỏi "đã có ĐVT quy đổi chưa" (chặn đổi ĐVT gốc, MD-3)
setUnitsProbe(async (tx, tenantId, id) => {
  if (!isCatalogPartEnabled(PART)) return null;
  const r = await any(tx).selectFrom(TABLE).select('unit').where('tenant_id', '=', tenantId).where('item_id', '=', id).executeTakeFirst();
  return r ? String(r.unit) : null;
});

export const uomPart: CatalogPart = { part: PART, axis: AXIS, migrations: partMigrations('uom'), entities: [], screens: [], actions: [setUnit, retireUnit, unitsOf] };
