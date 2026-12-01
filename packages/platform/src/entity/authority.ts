// @bizcity-layer P view
// [2026-11-30 10:59 PM Johnny Chu - Chu Hoàng Anh] S007-T-11 — action chuyển chủ dữ liệu (lõi dataAuthority.freeze / cancel / activate đã merge #141):
//   core.authority.get       (đọc, documents:read)  chủ hiện tại + lịch sử chuyển của một trục — cho màn chuyển chủ và Bàn soi
//   core.authority.freeze    (ghi, settings:write)  đóng băng trục để chuyển sang bản cài khác
//   core.authority.cancel    (ghi, settings:write)  huỷ chuyển
//   core.authority.activate  (ghi, settings:write)  kích hoạt chủ mới với các cặp ánh xạ người duyệt đã chọn
// Chủ hiện tại = mã bản cài của lõi (selfInstance, S002-0). Ba action ghi KHÔNG mở cho MCP / trợ lý (ai: 'deny'): chuyển chủ là quyết định của người.
// Đề xuất ánh xạ là hàm thuần proposeMapping (@bizcity/contracts) — màn gọi với danh sách hai phía; action chỉ nhận các cặp ĐÃ duyệt.
import { z } from 'zod';
import { defineAction, type AnyActionDef } from '../core/actions.js';
import type { Db } from '../db/client.js';
import { selfInstance } from '../core/instance.js';
import { dataAuthority } from '../core/master-data.js';

const Axis = z.string().regex(/^[a-z][a-z0-9_]{0,39}$/, 'trục dạng chữ thường, số, _ (vd item, partner, org_unit)');
const Instance = z.string().regex(/^[a-z0-9][a-z0-9._-]{0,119}$/, 'mã bản cài dạng chữ thường, số, . _ -');
const Authority = z.object({ axis: z.string(), ownerInstance: z.string(), epoch: z.number().int(), state: z.enum(['local', 'transferring', 'replica']), since: z.string() });
const History = z.array(z.record(z.string(), z.unknown()));
const out = (a: { axis: string; ownerInstance: string; epoch: number; state: 'local' | 'transferring' | 'replica'; since: string }) => ({ axis: a.axis, ownerInstance: a.ownerInstance, epoch: a.epoch, state: a.state, since: a.since });

// [2026-12-01 05:21 PM Johnny Chu - Chu Hoàng Anh] S007-I-6 lát 1 — eventPrefix tuỳ chọn ⇒ pendingOutbox (c2, c5 báo trước OUTBOX_NOT_DRAINED); không gửi ⇒ null (lõi không biết tiền tố sự kiện của trục)
const EventPrefix = z.string().max(80).regex(/^[a-z][a-z0-9-]*(\.[a-z0-9-]+)*\.$/, 'tiền tố sự kiện dạng <module>.<thực-thể>. (vd catalog.item.)');
const selfOrNull = () => { try { return selfInstance(); } catch { return null; } };
export const authorityGetAction = defineAction({
  id: 'core.authority.get', title: 'Chủ dữ liệu của một trục', permission: 'documents:read', effect: 'read', idempotency: 'natural',
  input: z.object({ axis: Axis, eventPrefix: EventPrefix.optional() }),
  output: z.object({ self: z.string().nullable(), authority: Authority.nullable(), history: History, pendingOutbox: z.number().int().nullable() }),
  expose: { http: { method: 'GET', path: '/api/v1/authority/:axis' }, mcp: true, ai: 'read' },
  async handler(ctx, { axis, eventPrefix }) {
    const tx = ctx.data.tx as Db;
    const a = await dataAuthority.get(tx, ctx.tenant.id, axis);
    const h = a ? ((await tx.selectFrom('data_authority').select('history').where('tenant_id', '=', ctx.tenant.id).where('axis', '=', axis).executeTakeFirst()) as { history: unknown } | undefined)?.history : [];
    const pendingOutbox = eventPrefix ? await dataAuthority.pendingOutbox(tx, ctx.tenant.id, eventPrefix) : null;
    return { self: selfOrNull(), authority: a ? out(a) : null, history: (Array.isArray(h) ? h.slice(-20) : []) as Record<string, unknown>[], pendingOutbox };
  },
});

// [2026-12-01 05:21 PM Johnny Chu - Chu Hoàng Anh] S007-I-6 lát 1 — màn Chủ dữ liệu c1: mọi trục của đơn vị (không kèm lịch sử — mở một trục thì gọi get)
export const authorityListAction = defineAction({
  id: 'core.authority.list', title: 'Chủ dữ liệu của mọi trục', permission: 'documents:read', effect: 'read', idempotency: 'natural',
  input: z.object({}),
  output: z.object({ self: z.string().nullable(), items: z.array(Authority) }),
  expose: { http: { method: 'GET', path: '/api/v1/authority' }, mcp: true, ai: 'read' },
  async handler(ctx) {
    return { self: selfOrNull(), items: (await dataAuthority.list(ctx.data.tx as Db, ctx.tenant.id)).map(out) };
  },
});

export const authorityFreezeAction = defineAction({
  id: 'core.authority.freeze', title: 'Đóng băng trục để chuyển chủ', permission: 'settings:write', effect: 'write', idempotency: 'required', sideEffects: ['masterdata'],
  input: z.object({ axis: Axis, to: Instance, reason: z.string().max(500).optional() }), output: Authority,
  expose: { http: { method: 'POST', path: '/api/v1/authority/:axis/freeze' }, mcp: false, ai: 'deny' },
  async handler(ctx, { axis, to, reason }) {
    return out(await dataAuthority.freeze(ctx.data.tx as Db, ctx.tenant.id, axis, { instance: selfInstance(), to, actor: ctx.actor.id, ...(reason ? { reason } : {}) }));
  },
});

export const authorityCancelAction = defineAction({
  id: 'core.authority.cancel', title: 'Huỷ chuyển chủ', permission: 'settings:write', effect: 'write', idempotency: 'required', sideEffects: ['masterdata'],
  input: z.object({ axis: Axis, reason: z.string().max(500).optional() }), output: Authority,
  expose: { http: { method: 'POST', path: '/api/v1/authority/:axis/cancel' }, mcp: false, ai: 'deny' },
  async handler(ctx, { axis, reason }) {
    return out(await dataAuthority.cancel(ctx.data.tx as Db, ctx.tenant.id, axis, { instance: selfInstance(), actor: ctx.actor.id, ...(reason ? { reason } : {}) }));
  },
});

const Pair = z.object({ localId: z.string().min(1).max(64), remoteId: z.string().min(1).max(64).optional(), remoteCode: z.string().min(1).max(64).optional() })
  .refine((p) => p.remoteId || p.remoteCode, 'mỗi cặp cần remoteId hoặc remoteCode');
export const authorityActivateAction = defineAction({
  id: 'core.authority.activate', title: 'Kích hoạt chủ mới', permission: 'settings:write', effect: 'write', idempotency: 'required', sideEffects: ['masterdata'],
  input: z.object({
    axis: Axis, to: Instance,
    /** epoch chủ mới công bố (meta.owner.epoch của feed chủ mới, sau khi bên đó nhận chủ) — L-96 */
    ownerEpoch: z.number().int().positive(),
    eventPrefix: z.string().max(80).nullable(),
    entityType: z.string().regex(/^[a-z][a-z0-9_.-]{0,62}$/),
    pairs: z.array(Pair).max(10_000),
  }),
  output: Authority.extend({ links: z.number().int() }),
  expose: { http: { method: 'POST', path: '/api/v1/authority/:axis/activate' }, mcp: false, ai: 'deny' },
  async handler(ctx, { axis, to, ownerEpoch, eventPrefix, entityType, pairs }) {
    const a = await dataAuthority.activate(ctx.data.tx as Db, ctx.tenant.id, axis, { instance: selfInstance(), to, actor: ctx.actor.id, ownerEpoch, eventPrefix, mapping: { entityType, pairs } });
    return { ...out(a), links: pairs.length };
  },
});

// [2026-11-30 11:25 PM Johnny Chu - Chu Hoàng Anh] L-96 — phía chủ mới: nhận chủ trục từ bản cài đang giao; trả epoch mới để bên giao kích hoạt đúng epoch này
export const authorityAcceptAction = defineAction({
  id: 'core.authority.accept', title: 'Nhận chủ trục từ bản cài khác', permission: 'settings:write', effect: 'write', idempotency: 'required', sideEffects: ['masterdata'],
  input: z.object({ axis: Axis, from: Instance, fromEpoch: z.number().int().positive() }), output: Authority,
  expose: { http: { method: 'POST', path: '/api/v1/authority/:axis/accept' }, mcp: false, ai: 'deny' },
  async handler(ctx, { axis, from, fromEpoch }) {
    return out(await dataAuthority.acceptOwnership(ctx.data.tx as Db, ctx.tenant.id, axis, { instance: selfInstance(), from, fromEpoch, actor: ctx.actor.id }));
  },
});

// [2026-12-01 02:05 PM Johnny Chu - Chu Hoàng Anh] L-98 — bản chiếu thứ ba (không tham gia chuyển chủ) theo chủ mới; người quản trị đọc chủ + epoch ở bản cài chủ mới
//   (core.authority.get bên đó, hoặc meta.owner của feed) rồi xác nhận ở đây. Quyết định của người ⇒ không mở cho MCP / trợ lý.
export const authorityFollowAction = defineAction({
  id: 'core.authority.follow', title: 'Theo chủ mới của trục', permission: 'settings:write', effect: 'write', idempotency: 'required', sideEffects: ['masterdata'],
  input: z.object({ axis: Axis, to: Instance, ownerEpoch: z.number().int().positive(), reason: z.string().max(500).optional() }), output: Authority,
  expose: { http: { method: 'POST', path: '/api/v1/authority/:axis/follow' }, mcp: false, ai: 'deny' },
  async handler(ctx, { axis, to, ownerEpoch, reason }) {
    return out(await dataAuthority.follow(ctx.data.tx as Db, ctx.tenant.id, axis, { instance: selfInstance(), to, ownerEpoch, actor: ctx.actor.id, ...(reason ? { reason } : {}) }));
  },
});

// [2026-12-01 05:21 PM Johnny Chu - Chu Hoàng Anh] S007-I-6 lát 1 — nhóm action chuyển chủ để app gắn một lần: mountActions(app, AUTHORITY_ACTIONS) (lõi không tự mở đường)
export const AUTHORITY_ACTIONS: readonly AnyActionDef[] = [
  authorityGetAction, authorityListAction, authorityFreezeAction, authorityCancelAction, authorityActivateAction, authorityAcceptAction, authorityFollowAction,
] as AnyActionDef[];
