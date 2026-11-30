// @bizcity-layer P module-sdk
// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-11-29 03:49 PM Johnny Chu - Chu Hoàng Anh] S005-CC-3 — trục KHOÁ BẰNG MÃ (NC-008 ADR-P2 §1: nút tổ chức, kho, đối tác): `uid` ổn định + `code` có phiên bản.
//   uid là khoá của bản ghi (ID vật lý không lên dây); đổi mã ghi lịch sử ở cc_code_history (nguồn nền catalog-core); mã từng thuộc uid khác không cấp lại.
// [2026-11-29 04:19 PM Johnny Chu - Chu Hoàng Anh] ADR-0008 (chủ chốt) — D2: ra khỏi bản cài chỉ có {code, as_of} (spine 1.2 PartnerRef / BranchRef), hiệu lực mã
//   theo NGÀY, mã giữ nguyên chữ (khuôn spine), mã chỉ khác hoa / thường thì báo (case_twins) không chặn; D3: uid ULID (thuật toán chuẩn ulidFrom) chỉ nội bộ một
//   bản cài; D4: mã không cấp lại; D5: `<key>.resolve({code, as_of})` tra ra đúng một bản ghi + chủ dữ liệu, kể cả mã đã thôi dùng.
import { z } from 'zod';
import { sql, type Kysely } from 'kysely';
import { resolveCodeAt, ulidFrom } from '@bizcity/contracts';
import { defineAction, type AnyActionDef } from '@bizcity/module-sdk';
import { Errors } from '@bizcity/platform/core/errors';
import { dataAuthority } from '@bizcity/platform/core/master-data';
import { CATALOG_READ, catalogGate } from './khung.js';

export type CodeAxis = 'org_unit' | 'warehouse' | 'partner';
/** Khuôn chung của mã trục khoá bằng mã (spine `partner_code`): chữ, số, . _ -; giữ nguyên chữ. */
export const CODE_RE = /^[A-Za-z0-9_.-]{1,40}$/;
/** Khuôn mã chi nhánh / kho (spine `branch_code`): chữ HOA, số, . _ -, ≤ 20. */
export const BRANCH_CODE_RE = /^[A-Z0-9_.-]{1,20}$/;
/** ULID ký tự đầu 0–7 (ADR-0008 D1). */
export const UID_RE = /^[0-7][0-9A-HJKMNP-TV-Z]{25}$/;
export const codeInput = z.string().trim().regex(CODE_RE, 'Mã 1–40 ký tự: chữ, số, . _ -');
export const branchCodeInput = z.string().trim().regex(BRANCH_CODE_RE, 'Mã chi nhánh / kho 1–20 ký tự: chữ HOA, số, . _ - (spine branch_code)');
export const uidInput = z.string().regex(UID_RE, 'uid là ULID');
const any = (tx: unknown) => tx as Kysely<any>;

/** uid mới cho trục khoá bằng mã — thuật toán chuẩn của @bizcity/contracts (ADR-0008 D1). */
export function newUid(now: number = Date.now()): string {
  const c = (globalThis as { crypto?: { getRandomValues<T extends Uint8Array>(a: T): T } }).crypto;
  if (!c?.getRandomValues) throw new Error('newUid: môi trường không có crypto.getRandomValues');
  return ulidFrom(now, c.getRandomValues(new Uint8Array(10)));
}

/** Mã chưa từng thuộc uid khác trong (đơn vị, trục) — kiểm cả lịch sử (D4). */
export async function assertCodeFree(tx: unknown, tenantId: string, axis: CodeAxis, code: string, uid?: string): Promise<void> {
  let q = any(tx).selectFrom('cc_code_history').select('uid').where('tenant_id', '=', tenantId).where('axis', '=', axis).where('code', '=', code);
  if (uid) q = q.where('uid', '<>', uid);
  if (await q.executeTakeFirst()) throw Errors.conflict(`Mã ${code} đã cấp cho bản ghi khác — mã không cấp lại (ADR-0008 D4)`, { field: 'code', reason: 'CODE_TAKEN' });
}
/** Mã khác chỉ ở chữ hoa / thường trong (đơn vị, trục) — để báo, không chặn (Q-ID-1). */
export async function caseTwins(tx: unknown, tenantId: string, axis: CodeAxis, code: string, uid?: string): Promise<string[]> {
  let q = any(tx).selectFrom('cc_code_history').select('code').distinct().where('tenant_id', '=', tenantId).where('axis', '=', axis)
    .where(sql`lower(code)`, '=', code.toLowerCase()).where('code', '<>', code);
  if (uid) q = q.where('uid', '<>', uid);
  return (await q.orderBy('code').execute()).map((r) => String(r.code));
}
/** Mở mã đầu tiên của một uid (hiệu lực từ hôm nay). */
export async function openCode(tx: unknown, tenantId: string, axis: CodeAxis, uid: string, code: string, actor: string): Promise<void> {
  await any(tx).insertInto('cc_code_history').values({ tenant_id: tenantId, axis, uid, code, created_by: actor }).execute();
}
/** Đổi mã: đóng khoảng đang mở (theo ngày), mở khoảng mới (cùng giao dịch với cập nhật bảng chính). */
export async function moveCode(tx: unknown, tenantId: string, axis: CodeAxis, uid: string, code: string, actor: string): Promise<void> {
  await assertCodeFree(tx, tenantId, axis, code, uid);
  await any(tx).updateTable('cc_code_history').set({ valid_to: sql`current_date` }).where('tenant_id', '=', tenantId).where('axis', '=', axis).where('uid', '=', uid).where('valid_to', 'is', null).execute();
  await openCode(tx, tenantId, axis, uid, code, actor);
}

/** Action `<key>.codes` — lịch sử mã của một bản ghi (ngày hiệu lực). */
export function codeHistoryAction(key: string, label: string, part: string, axis: CodeAxis, table: string, path: string): AnyActionDef {
  return defineAction({
    id: `${key}.codes`, title: `Lịch sử mã ${label}`, permission: CATALOG_READ, effect: 'read', idempotency: 'natural',
    input: z.object({ id: uidInput }), output: z.object({ codes: z.array(z.object({ code: z.string(), validFrom: z.string(), validTo: z.string().nullable() })) }),
    expose: { http: { method: 'GET', path: `${path}/:id/codes` }, mcp: true, ai: 'read' },
    async handler(ctx, { id }) {
      await catalogGate(ctx.data.tx, ctx.tenant.id, part, axis, 'read');
      if (!(await any(ctx.data.tx).selectFrom(table).select('id').where('tenant_id', '=', ctx.tenant.id).where('id', '=', id).executeTakeFirst())) throw Errors.notFound(`${label} ${id}`);
      const rows = await any(ctx.data.tx).selectFrom('cc_code_history').select(['code', sql<string>`valid_from::text`.as('vf'), sql<string | null>`valid_to::text`.as('vt')])
        .where('tenant_id', '=', ctx.tenant.id).where('axis', '=', axis).where('uid', '=', id).orderBy('id').execute();
      return { codes: rows.map((r) => ({ code: String(r.code), validFrom: String(r.vf), validTo: r.vt == null ? null : String(r.vt) })) };
    },
  });
}

/**
 * Action `<key>.resolve` — truy nguồn gốc (ADR-0008 D5): `{code, as_of}` (khuôn spine) ⇒ đúng một bản ghi (D4: mã không cấp lại), trạng thái mã tại ngày đó
 * (`current · superseded · not_yet · not_found`), mã đang dùng hôm nay và `ref: {code, as_of}` để gửi app khác (không có uid — D2/D3), chủ dữ liệu.
 */
export function codeResolveAction(key: string, label: string, part: string, axis: CodeAxis, table: string, path: string): AnyActionDef {
  const Rec = z.object({ id: z.string(), code: z.string(), name: z.string(), archived: z.boolean() });
  return defineAction({
    id: `${key}.resolve`, title: `Tra ${label} theo mã và ngày`, permission: CATALOG_READ, effect: 'read', idempotency: 'natural',
    input: z.object({ code: codeInput, as_of: z.string().date().optional() }),
    output: z.object({
      status: z.enum(['current', 'superseded', 'not_yet', 'not_found']), record: Rec.nullable(), ref: z.object({ code: z.string(), as_of: z.string() }).nullable(),
      asked: z.object({ code: z.string(), validFrom: z.string(), validTo: z.string().nullable() }).nullable(),
      owner: z.object({ instance: z.string(), epoch: z.number(), state: z.string() }).nullable(),
    }),
    expose: { http: { method: 'GET', path: `${path}/resolve` }, mcp: true, ai: 'read' },
    async handler(ctx, { code, as_of }) {
      await catalogGate(ctx.data.tx, ctx.tenant.id, part, axis, 'read');
      const rows = await any(ctx.data.tx).selectFrom('cc_code_history').select(['uid', sql<string>`valid_from::text`.as('vf'), sql<string | null>`valid_to::text`.as('vt')])
        .where('tenant_id', '=', ctx.tenant.id).where('axis', '=', axis).where('code', '=', code).orderBy('id').execute();
      if (!rows.length) return { status: 'not_found' as const, record: null, ref: null, asked: null, owner: null };
      const day = as_of ?? String((await sql<{ d: string }>`SELECT current_date::text AS d`.execute(ctx.data.tx as never)).rows[0]!.d);
        // [2026-11-30 05:56 PM Johnny Chu - Chu Hoàng Anh] S007-T-6 — một bản luật tra mã (resolveCodeAt + vector chung)
      const at = resolveCodeAt(rows.map((r) => ({ ref: r, validFrom: String(r.vf), validTo: r.vt == null ? null : String(r.vt) })), day);
      if (at.status === 'conflict') throw Errors.conflict(`Mã ${code} trỏ tới hơn một ${label} tại ${day} — mã bị cấp lại (ADR-0008 D4), cần gộp có duyệt`, { code, as_of: day });
      const pick = at.range!.ref;
      const status = at.status as 'current' | 'superseded' | 'not_yet';
      const r = await any(ctx.data.tx).selectFrom(table).select(['id', 'code', 'name', 'archived_at']).where('tenant_id', '=', ctx.tenant.id).where('id', '=', String(pick.uid)).executeTakeFirstOrThrow();
      const a = await dataAuthority.get(ctx.data.tx as never, ctx.tenant.id, axis);
      return {
        status, record: { id: String(r.id), code: String(r.code), name: String(r.name), archived: r.archived_at != null }, ref: { code: String(r.code), as_of: day },
        asked: { code, validFrom: String(pick.vf), validTo: pick.vt == null ? null : String(pick.vt) },
        owner: a ? { instance: a.ownerInstance, epoch: a.epoch, state: a.state } : null,
      };
    },
  });
}
