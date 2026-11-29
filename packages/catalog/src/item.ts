// @bizcity-layer P module-sdk
// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-11-29 03:39 PM Johnny Chu - Chu Hoàng Anh] S005-CC-2 — module con catalog-item (PHASE-005 · 30 §1): bảy trường lõi item_id · code · name · category · uom · brand · status.
//   MD-1 item_id = newId('item') (ULID), không xoá: draft → active → retired (ngừng; retired không quay lại). Biến thể: item_id riêng, parent_item_id một tầng.
//   MD-2 đổi mã (`catalog.item.recode`) đóng khoảng hiệu lực cũ, mở khoảng mới; mã từng thuộc mặt hàng khác không cấp lại.
//   MD-3 `uom` = ĐVT gốc tỷ lệ 1; ĐVT quy đổi ở module con uom; đổi ĐVT gốc bị chặn khi đã có ĐVT quy đổi.
//   MD-5 phân loại / thương hiệu đang được mặt hàng dùng thì không lưu trữ (registerCatalogReference). Mỗi ghi: validator Domain Extension, sự kiện, Hoạt động, phiên bản.
import { z } from 'zod';
import { sql, type Kysely } from 'kysely';
import { newId } from '@bizcity/contracts';
import { defineAction } from '@bizcity/module-sdk';
import { Errors } from '@bizcity/platform/core/errors';
import { defineEntity, field, logActivity, runValidators } from '@bizcity/platform/entity/entity';
import { defineScreen } from '@bizcity/platform/entity/screen';
import { CATALOG_READ, CATALOG_WRITE, catalogGate, partMigrations, registerCatalogReference, type CatalogPart } from './khung.js';

const PART = 'item';
const AXIS = 'item';
const KEY = 'catalog.item';
const TABLE = 'cc_items';
export const ITEM_STATUSES = ['draft', 'active', 'retired'] as const;
/** Chuyển trạng thái được phép (MD-1: ngừng là cuối, không xoá). */
const NEXT: Record<string, readonly string[]> = { draft: ['active', 'retired'], active: ['retired'], retired: [] };
const CODE_RE = /^[A-Z0-9][A-Z0-9_.-]{0,63}$/;
const ULID_RE = /^[0-9A-HJKMNP-TV-Z]{26}$/;

export const Item = defineEntity({
  key: KEY, label: 'Mặt hàng', class: 'master', storage: { table: TABLE }, permissions: { read: CATALOG_READ },
  fields: {
    code: field.code('Mã', { upper: true, max: 64 }),
    name: field.text('Tên', { max: 300, search: true }),
    category_id: field.text('Phân loại', { optional: true }),
    brand_id: field.text('Thương hiệu', { optional: true }),
    uom: field.text('ĐVT gốc', { max: 40 }),
    status: field.enum('Trạng thái', [...ITEM_STATUSES]),
    parent_item_id: field.text('Biến thể của', { optional: true, list: false }),
    version: field.number('Phiên bản', { optional: true, list: false }),
  },
});

const any = (tx: unknown) => tx as Kysely<any>;
const COLS = ['id', 'code', 'name', 'category_id', 'brand_id', 'uom', 'status', 'parent_item_id', 'version'] as const;
type Row = Record<(typeof COLS)[number], unknown>;
const s = (v: unknown) => (v == null ? null : String(v));
const Out = z.object({ id: z.string(), code: z.string(), name: z.string(), category_id: z.string().nullable(), brand_id: z.string().nullable(), uom: z.string(), status: z.string(), parent_item_id: z.string().nullable(), version: z.number() });
const toOut = (r: Row) => ({ id: String(r.id), code: String(r.code), name: String(r.name), category_id: s(r.category_id), brand_id: s(r.brand_id), uom: String(r.uom), status: String(r.status), parent_item_id: s(r.parent_item_id), version: Number(r.version) });
const code = z.preprocess((v) => (typeof v === 'string' ? v.trim().toUpperCase() : v), z.string().regex(CODE_RE, 'Mã 1–64 ký tự: chữ hoa, số, . _ -'));
const catId = z.string().regex(/^\d{1,18}$/, 'id phân loại là số');
const itemId = z.string().regex(ULID_RE, 'item_id là ULID');

export async function loadItem(tx: unknown, tenantId: string, id: string, lock = false): Promise<Row> {
  let q = any(tx).selectFrom(TABLE).select([...COLS]).where('tenant_id', '=', tenantId).where('id', '=', id);
  if (lock) q = q.forUpdate();
  const r = await q.executeTakeFirst();
  if (!r) throw Errors.notFound(`mặt hàng ${id}`);
  return r as Row;
}
/** Phân loại tham chiếu: có thật, đang dùng, đúng loại (category: không phải brand; brand: kind brand). */
async function assertCategory(tx: unknown, tenantId: string, id: string, brand: boolean) {
  const field = brand ? 'brand_id' : 'category_id';
  const c = await any(tx).selectFrom('cc_categories').select(['kind', 'archived_at']).where('tenant_id', '=', tenantId).where('id', '=', id).executeTakeFirst();
  if (!c) throw Errors.validation(`Không có phân loại ${id}`, { field });
  if (c.archived_at != null) throw Errors.validation('Phân loại đã lưu trữ', { field });
  if (brand !== (c.kind === 'brand')) throw Errors.validation(brand ? 'Thương hiệu phải là phân loại loại "brand"' : 'Phân loại của mặt hàng không được là thương hiệu', { field });
}
/** MD-2: mã chưa từng thuộc mặt hàng khác trong đơn vị. */
async function assertCodeFree(tx: unknown, tenantId: string, c: string, itemIdSelf?: string) {
  let q = any(tx).selectFrom('cc_item_codes').select('item_id').where('tenant_id', '=', tenantId).where('code', '=', c);
  if (itemIdSelf) q = q.where('item_id', '<>', itemIdSelf);
  const used = await q.executeTakeFirst();
  if (used) throw Errors.conflict(`Mã ${c} đã cấp cho mặt hàng khác — mã không cấp lại (MD-2)`, { field: 'code', reason: 'CODE_TAKEN' });
}
async function assertParent(tx: unknown, tenantId: string, parentId: string) {
  const p = await any(tx).selectFrom(TABLE).select(['status', 'parent_item_id']).where('tenant_id', '=', tenantId).where('id', '=', parentId).executeTakeFirst();
  if (!p) throw Errors.validation(`Không có mặt hàng ${parentId}`, { field: 'parent_item_id' });
  if (p.status === 'retired') throw Errors.validation('Mặt hàng gốc đã ngừng', { field: 'parent_item_id' });
  if (p.parent_item_id != null) throw Errors.validation('Biến thể chỉ một tầng: chọn mặt hàng gốc, không chọn một biến thể', { field: 'parent_item_id' });
}
type Ctx = { events: { emit: (t: string, d: Record<string, unknown>, o: { subject: string }) => Promise<unknown> }; data: { tx: unknown }; tenant: { id: string }; actor: { id: string } };
async function after(ctx: Ctx, id: string, op: string, version: number, kind: 'create' | 'update', data?: Record<string, unknown>) {
  await ctx.events.emit(`${KEY}.changed`, { id, op, version }, { subject: `${KEY}:${id}` });
  await logActivity(ctx.data.tx, ctx.tenant.id, KEY, id, kind, ctx.actor.id, data ? { data } : {});
}

/** `catalog.item.create` — thêm mặt hàng (trạng thái draft hoặc active). */
export const createItem = defineAction({
  id: `${KEY}.create`, title: 'Thêm mặt hàng', permission: CATALOG_WRITE, effect: 'write', idempotency: 'required', sideEffects: ['documents'],
  input: z.object({
    code, name: z.string().trim().min(1).max(300), uom: z.string().trim().min(1).max(40), category_id: catId.optional(), brand_id: catId.optional(),
    status: z.enum(['draft', 'active']).default('draft'), parent_item_id: itemId.optional(),
  }),
  output: Out, expose: { http: { method: 'POST', path: '/api/v1/catalog/item' }, mcp: true },
  async handler(ctx, v) {
    await catalogGate(ctx.data.tx, ctx.tenant.id, PART, AXIS, 'write');
    await assertCodeFree(ctx.data.tx, ctx.tenant.id, v.code);
    if (v.category_id) await assertCategory(ctx.data.tx, ctx.tenant.id, v.category_id, false);
    if (v.brand_id) await assertCategory(ctx.data.tx, ctx.tenant.id, v.brand_id, true);
    if (v.parent_item_id) await assertParent(ctx.data.tx, ctx.tenant.id, v.parent_item_id);
    await runValidators(KEY, 'catalog', v, { tenantId: ctx.tenant.id, op: 'create', tx: ctx.data.tx });
    const id = newId('item');
    const r = await any(ctx.data.tx).insertInto(TABLE).values({
      id, tenant_id: ctx.tenant.id, code: v.code, name: v.name, uom: v.uom, category_id: v.category_id ?? null, brand_id: v.brand_id ?? null,
      status: v.status, parent_item_id: v.parent_item_id ?? null, created_by: ctx.actor.id,
    }).returning([...COLS]).executeTakeFirstOrThrow() as Row;
    await any(ctx.data.tx).insertInto('cc_item_codes').values({ tenant_id: ctx.tenant.id, item_id: id, code: v.code, created_by: ctx.actor.id }).execute();
    await after(ctx, id, 'create', 1, 'create');
    return toOut(r);
  },
});

/** `catalog.item.update` — sửa tên, phân loại, thương hiệu, ĐVT gốc. Mã đổi bằng `recode`, trạng thái bằng `status`. */
export const updateItem = defineAction({
  id: `${KEY}.update`, title: 'Sửa mặt hàng', permission: CATALOG_WRITE, effect: 'write', idempotency: 'required', sideEffects: ['documents'],
  input: z.object({ id: itemId, name: z.string().trim().min(1).max(300).optional(), uom: z.string().trim().min(1).max(40).optional(), category_id: catId.nullable().optional(), brand_id: catId.nullable().optional() }),
  output: Out, expose: { http: { method: 'PATCH', path: '/api/v1/catalog/item/:id' }, mcp: true },
  async handler(ctx, { id, ...v }) {
    await catalogGate(ctx.data.tx, ctx.tenant.id, PART, AXIS, 'write');
    const cur = await loadItem(ctx.data.tx, ctx.tenant.id, id, true);
    if (cur.status === 'retired') throw Errors.conflict('Mặt hàng đã ngừng — không sửa (MD-1)');
    const next: Record<string, unknown> = {};
    if (v.name !== undefined && v.name !== cur.name) next.name = v.name;
    if (v.category_id !== undefined && v.category_id !== s(cur.category_id)) { if (v.category_id) await assertCategory(ctx.data.tx, ctx.tenant.id, v.category_id, false); next.category_id = v.category_id; }
    if (v.brand_id !== undefined && v.brand_id !== s(cur.brand_id)) { if (v.brand_id) await assertCategory(ctx.data.tx, ctx.tenant.id, v.brand_id, true); next.brand_id = v.brand_id; }
    if (v.uom !== undefined && v.uom !== cur.uom) {
      const conv = await hasUnits(ctx.data.tx, ctx.tenant.id, id);
      if (conv) throw Errors.conflict(`Đã có ĐVT quy đổi (${conv}) tính theo ĐVT gốc ${String(cur.uom)} — không đổi ĐVT gốc (MD-3)`, { field: 'uom', reason: 'HAS_UNITS' });
      next.uom = v.uom;
    }
    if (!Object.keys(next).length) return toOut(cur);
    await runValidators(KEY, 'catalog', { ...next, id }, { tenantId: ctx.tenant.id, op: 'update', tx: ctx.data.tx });
    const r = await any(ctx.data.tx).updateTable(TABLE).set({ ...next, version: sql`version + 1`, updated_at: sql`now()` })
      .where('tenant_id', '=', ctx.tenant.id).where('id', '=', id).returning([...COLS]).executeTakeFirstOrThrow() as Row;
    const changed = Object.fromEntries(Object.keys(next).map((k) => [k, [s(cur[k as keyof Row]), next[k] ?? null]]));
    await after(ctx, id, 'update', Number(r.version), 'update', { changed });
    return toOut(r);
  },
});

/** `catalog.item.recode` — đổi mã (MD-2): đóng khoảng hiệu lực của mã cũ, mở mã mới. */
export const recodeItem = defineAction({
  id: `${KEY}.recode`, title: 'Đổi mã mặt hàng', permission: CATALOG_WRITE, effect: 'write', idempotency: 'required', sideEffects: ['documents'],
  input: z.object({ id: itemId, code }), output: Out, expose: { http: { method: 'POST', path: '/api/v1/catalog/item/:id/recode' }, mcp: true },
  async handler(ctx, { id, code: c }) {
    await catalogGate(ctx.data.tx, ctx.tenant.id, PART, AXIS, 'write');
    const cur = await loadItem(ctx.data.tx, ctx.tenant.id, id, true);
    if (cur.status === 'retired') throw Errors.conflict('Mặt hàng đã ngừng — không đổi mã (MD-1)');
    if (c === cur.code) return toOut(cur);
    await assertCodeFree(ctx.data.tx, ctx.tenant.id, c, id);
    await any(ctx.data.tx).updateTable('cc_item_codes').set({ valid_to: sql`now()` }).where('tenant_id', '=', ctx.tenant.id).where('item_id', '=', id).where('valid_to', 'is', null).execute();
    await any(ctx.data.tx).insertInto('cc_item_codes').values({ tenant_id: ctx.tenant.id, item_id: id, code: c, created_by: ctx.actor.id }).execute();
    const r = await any(ctx.data.tx).updateTable(TABLE).set({ code: c, version: sql`version + 1`, updated_at: sql`now()` })
      .where('tenant_id', '=', ctx.tenant.id).where('id', '=', id).returning([...COLS]).executeTakeFirstOrThrow() as Row;
    await after(ctx, id, 'recode', Number(r.version), 'update', { changed: { code: [String(cur.code), c] } });
    return toOut(r);
  },
});

/** `catalog.item.status` — draft → active → retired (ngừng là cuối; MD-1 không xoá). Ngừng mặt hàng gốc khi còn biến thể đang dùng bị chặn. */
export const setItemStatus = defineAction({
  id: `${KEY}.status`, title: 'Đổi trạng thái mặt hàng', permission: CATALOG_WRITE, effect: 'write', idempotency: 'required', sideEffects: ['documents'],
  input: z.object({ id: itemId, status: z.enum(ITEM_STATUSES) }), output: Out, expose: { http: { method: 'POST', path: '/api/v1/catalog/item/:id/status' }, mcp: true },
  async handler(ctx, { id, status }) {
    await catalogGate(ctx.data.tx, ctx.tenant.id, PART, AXIS, 'write');
    const cur = await loadItem(ctx.data.tx, ctx.tenant.id, id, true);
    if (!NEXT[String(cur.status)]!.includes(status)) throw Errors.conflict(`Không chuyển ${String(cur.status)} → ${status} (được: ${NEXT[String(cur.status)]!.join(', ') || 'không có — đã ngừng'})`, { reason: 'BAD_TRANSITION' });
    if (status === 'retired') {
      const v = await any(ctx.data.tx).selectFrom(TABLE).select('code').where('tenant_id', '=', ctx.tenant.id).where('parent_item_id', '=', id).where('status', '<>', 'retired').executeTakeFirst();
      if (v) throw Errors.conflict(`Còn biến thể ${String(v.code)} đang dùng — ngừng biến thể trước`, { reason: 'IN_USE' });
    }
    const r = await any(ctx.data.tx).updateTable(TABLE).set({ status, retired_at: status === 'retired' ? sql`now()` : null, version: sql`version + 1`, updated_at: sql`now()` })
      .where('tenant_id', '=', ctx.tenant.id).where('id', '=', id).returning([...COLS]).executeTakeFirstOrThrow() as Row;
    await after(ctx, id, status, Number(r.version), 'update', { changed: { status: [String(cur.status), status] } });
    return toOut(r);
  },
});

/** `catalog.item.codes` — lịch sử mã (MD-2). */
export const itemCodes = defineAction({
  id: `${KEY}.codes`, title: 'Lịch sử mã mặt hàng', permission: CATALOG_READ, effect: 'read', idempotency: 'natural',
  input: z.object({ id: itemId }), output: z.object({ codes: z.array(z.object({ code: z.string(), validFrom: z.string(), validTo: z.string().nullable() })) }),
  expose: { http: { method: 'GET', path: '/api/v1/catalog/item/:id/codes' }, mcp: true, ai: 'read' },
  async handler(ctx, { id }) {
    await catalogGate(ctx.data.tx, ctx.tenant.id, PART, AXIS, 'read');
    await loadItem(ctx.data.tx, ctx.tenant.id, id);
    const rows = await any(ctx.data.tx).selectFrom('cc_item_codes').select(['code', 'valid_from', 'valid_to']).where('tenant_id', '=', ctx.tenant.id).where('item_id', '=', id).orderBy('id').execute();
    return { codes: rows.map((r) => ({ code: String(r.code), validFrom: new Date(r.valid_from as string).toISOString(), validTo: r.valid_to ? new Date(r.valid_to as string).toISOString() : null })) };
  },
});

// ĐVT quy đổi thuộc module con uom; mặt hàng chỉ hỏi "có chưa" để chặn đổi ĐVT gốc — bảng chỉ có khi instance chọn uom.
let unitsProbe: ((tx: unknown, tenantId: string, id: string) => Promise<string | null>) | null = null;
export const setUnitsProbe = (f: typeof unitsProbe) => { unitsProbe = f; };
const hasUnits = (tx: unknown, tenantId: string, id: string) => (unitsProbe ? unitsProbe(tx, tenantId, id) : Promise.resolve(null));

// MD-5: phân loại / thương hiệu đang được mặt hàng (chưa ngừng) dùng thì không lưu trữ.
registerCatalogReference('category', PART, async (tx, tenantId, id) => {
  const r = await any(tx).selectFrom(TABLE).select('code').where('tenant_id', '=', tenantId).where('status', '<>', 'retired')
    .where((eb) => eb.or([eb('category_id', '=', id), eb('brand_id', '=', id)])).executeTakeFirst();
  return r ? `mặt hàng ${String(r.code)}` : null;
});

export const ItemScreen = defineScreen({
  entity: KEY, views: ['list', 'form', 'detail'], searchable: ['name'], filters: ['status', 'category_id', 'brand_id'], columns: ['code', 'name', 'uom', 'status'],
  actions: [createItem, updateItem, recodeItem, setItemStatus], export: true, activities: true, menu: { group: 'danh-muc', label: 'Mặt hàng', order: 10 },
});

export const itemPart: CatalogPart = {
  part: PART, axis: AXIS, migrations: partMigrations('item'), entities: [Item], screens: [ItemScreen],
  actions: [createItem, updateItem, recodeItem, setItemStatus, itemCodes, ...Object.values(Item.actions)],
};
