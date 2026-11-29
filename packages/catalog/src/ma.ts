// @bizcity-layer P module-sdk
// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-11-29 03:49 PM Johnny Chu - Chu Hoàng Anh] S005-CC-3 — trục KHOÁ BẰNG MÃ (NC-008 ADR-P2 §1: nút tổ chức, kho, đối tác): `uid` ổn định + `code` có phiên bản.
//   uid là khoá của bản ghi (ID vật lý không lên dây); đổi mã ghi lịch sử ở cc_code_history (nguồn nền catalog-core); mã từng thuộc uid khác không cấp lại.
//   Định dạng uid: ULID (ulidFrom của @bizcity/contracts). newId() cố ý không sinh cho các trục này (khoá bằng mã) — uid chỉ là khoá ổn định nội bộ,
//   không thay mã trên dây. ADR-P2 chưa ghi định dạng uid ⇒ hỏi ở LANES §6.
import { z } from 'zod';
import { sql, type Kysely } from 'kysely';
import { ulidFrom } from '@bizcity/contracts';
import { defineAction, type AnyActionDef } from '@bizcity/module-sdk';
import { Errors } from '@bizcity/platform/core/errors';
import { CATALOG_READ, catalogGate } from './khung.js';

export type CodeAxis = 'org_unit' | 'warehouse' | 'partner';
export const CODE_RE = /^[A-Z0-9][A-Z0-9_.-]{0,39}$/;
export const UID_RE = /^[0-9A-HJKMNP-TV-Z]{26}$/;
export const codeInput = z.preprocess((v) => (typeof v === 'string' ? v.trim().toUpperCase() : v), z.string().regex(CODE_RE, 'Mã 1–40 ký tự: chữ hoa, số, . _ -'));
export const uidInput = z.string().regex(UID_RE, 'uid là ULID');
const any = (tx: unknown) => tx as Kysely<any>;

/** uid mới cho trục khoá bằng mã. */
export function newUid(now: number = Date.now()): string {
  const c = (globalThis as { crypto?: { getRandomValues<T extends Uint8Array>(a: T): T } }).crypto;
  if (!c?.getRandomValues) throw new Error('newUid: môi trường không có crypto.getRandomValues');
  return ulidFrom(now, c.getRandomValues(new Uint8Array(10)));
}

/** Mã chưa từng thuộc uid khác trong (đơn vị, trục). */
export async function assertCodeFree(tx: unknown, tenantId: string, axis: CodeAxis, code: string, uid?: string): Promise<void> {
  let q = any(tx).selectFrom('cc_code_history').select('uid').where('tenant_id', '=', tenantId).where('axis', '=', axis).where('code', '=', code);
  if (uid) q = q.where('uid', '<>', uid);
  if (await q.executeTakeFirst()) throw Errors.conflict(`Mã ${code} đã cấp cho bản ghi khác — mã không cấp lại`, { field: 'code', reason: 'CODE_TAKEN' });
}
/** Mở mã đầu tiên của một uid. */
export async function openCode(tx: unknown, tenantId: string, axis: CodeAxis, uid: string, code: string, actor: string): Promise<void> {
  await any(tx).insertInto('cc_code_history').values({ tenant_id: tenantId, axis, uid, code, created_by: actor }).execute();
}
/** Đổi mã: đóng khoảng đang mở, mở khoảng mới (cùng giao dịch với cập nhật bảng chính). */
export async function moveCode(tx: unknown, tenantId: string, axis: CodeAxis, uid: string, code: string, actor: string): Promise<void> {
  await assertCodeFree(tx, tenantId, axis, code, uid);
  await any(tx).updateTable('cc_code_history').set({ valid_to: sql`now()` }).where('tenant_id', '=', tenantId).where('axis', '=', axis).where('uid', '=', uid).where('valid_to', 'is', null).execute();
  await openCode(tx, tenantId, axis, uid, code, actor);
}

/** Action `<key>.codes` — lịch sử mã của một bản ghi. */
export function codeHistoryAction(key: string, label: string, part: string, axis: CodeAxis, table: string, path: string): AnyActionDef {
  return defineAction({
    id: `${key}.codes`, title: `Lịch sử mã ${label}`, permission: CATALOG_READ, effect: 'read', idempotency: 'natural',
    input: z.object({ id: uidInput }), output: z.object({ codes: z.array(z.object({ code: z.string(), validFrom: z.string(), validTo: z.string().nullable() })) }),
    expose: { http: { method: 'GET', path: `${path}/:id/codes` }, mcp: true, ai: 'read' },
    async handler(ctx, { id }) {
      await catalogGate(ctx.data.tx, ctx.tenant.id, part, axis, 'read');
      if (!(await any(ctx.data.tx).selectFrom(table).select('id').where('tenant_id', '=', ctx.tenant.id).where('id', '=', id).executeTakeFirst())) throw Errors.notFound(`${label} ${id}`);
      const rows = await any(ctx.data.tx).selectFrom('cc_code_history').select(['code', 'valid_from', 'valid_to'])
        .where('tenant_id', '=', ctx.tenant.id).where('axis', '=', axis).where('uid', '=', id).orderBy('id').execute();
      return { codes: rows.map((r) => ({ code: String(r.code), validFrom: new Date(r.valid_from as string).toISOString(), validTo: r.valid_to ? new Date(r.valid_to as string).toISOString() : null })) };
    },
  });
}
