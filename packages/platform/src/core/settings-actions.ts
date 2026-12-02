// @bizcity-layer P view
// [2026-12-02 08:48 PM Johnny Chu - Chu Hoàng Anh] S007-V-3 (3) màn Cài đặt — đường HTTP của bizcity_settings@1 1.2 §2.4 ở lõi (lane I nhờ, LANES 2026-12-02):
//   core.settings.values   GET  /api/v1/settings/values             (đăng nhập) mọi khoá có valueType: nhãn, lớp, phạm vi, kiểu, mặc định, quyền ghi,
//                                                                    căn cứ, nơi dùng, giá trị hiện hành ở phạm vi đơn vị + nguồn, ghi được không, configVersion
//   core.settings.get      GET  /api/v1/settings/values/:key        giá trị hiệu lực theo ?branchId&userId&date&scope.<bậc> + nguồn (userId người khác ⇒ settings:write)
//   core.settings.history  GET  /api/v1/settings/values/:key/history mọi phiên bản (người, lúc, lý do, hiệu lực, phạm vi, căn cứ)
//   core.settings.set      PUT  /api/v1/settings/values/:key        ghi một phiên bản (settings:write + quyền riêng của khoá); ai: deny, mcp: false
// Một đường đọc (getSetting), một đường ghi (setSetting) — action chỉ là cửa HTTP. Khoá chưa có valueType (có bí mật / lưu riêng) không bao giờ hiện giá trị ở đây.
// App gắn: mountActions(app, SETTINGS_ACTIONS) — lõi không tự mở đường.
import { z } from 'zod';
import { defineAction, type AnyActionDef } from './actions.js';
import type { Db } from '../db/client.js';
import { Errors } from './errors.js';
import { getSetting, setSetting, settingHistory, settingsRegistry, type SettingEntry, type SettingRead, type SettingScope } from './settings.js';

const Key = z.string().regex(/^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+$/, 'khoá dạng bizcity.<miền>.<tên>');
const DateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'ngày dạng YYYY-MM-DD');
const Basis = z.object({ doc: z.string(), article: z.string().optional(), clause: z.string().optional(), point: z.string().optional(), url: z.string().optional(), effectiveFrom: z.string().optional() });
const Source = z.union([z.object({ scope: z.string(), scopeId: z.string(), validFrom: z.string(), version: z.number() }), z.literal('legacy'), z.literal('default')]);
const Read = z.object({ key: z.string(), value: z.unknown(), source: Source, configVersion: z.number(), basis: Basis.nullable().optional() });
const Item = z.object({
  key: z.string(), label: z.string(), group: z.string(), owner: z.string(), class: z.enum(['A', 'B', 'C']).nullable(), scopes: z.array(z.string()),
  valueType: z.string(), default: z.string().nullable(), permission: z.string().nullable(), basis: Basis.nullable(),
  usedBy: z.array(z.object({ kind: z.string(), ref: z.string() })), value: z.unknown(), source: Source, canWrite: z.boolean(),
});

/** Nhóm = miền của khoá (`bizcity.<miền>.…`, khoá app `<app>.<miền>.…`). Nhãn: `label` của mục sổ nếu có, không thì chính khoá. */
const groupOf = (key: string): string => key.split('.')[1] ?? key;
const labelOf = (e: SettingEntry): string => (e as SettingEntry & { label?: string }).label ?? e.key;
const userIdOf = (actorId: string): string | undefined => /^user:(\d+)$/.exec(actorId)?.[1];
const canWriteKey = (can: (p: string) => boolean, e: SettingEntry): boolean => can('settings:write') && (!e.permission || can(e.permission));
const asRead = (r: SettingRead) => ({ key: r.key, value: r.value, source: r.source, configVersion: r.configVersion, basis: r.basis ?? null });

export const settingsValuesAction = defineAction({
  id: 'core.settings.values', title: 'Cài đặt: các khoá và giá trị hiện hành', permission: 'documents:read', effect: 'read', idempotency: 'natural',
  input: z.object({}),
  output: z.object({ items: z.array(Item), configVersion: z.number() }),
  expose: { http: { method: 'GET', path: '/api/v1/settings/values' }, mcp: true, ai: 'read' },
  async handler(ctx) {
    const tx = ctx.data.tx as Db;
    const entries = [...settingsRegistry().values()].filter((e) => !!e.valueType).sort((a, b) => a.key.localeCompare(b.key));
    const items = [];
    let configVersion = 0;
    for (const e of entries) {
      const r = await getSetting(tx, ctx.tenant.id, e.key);
      configVersion = r.configVersion;
      items.push({
        key: e.key, label: labelOf(e), group: groupOf(e.key), owner: e.owner, class: e.class ?? null, scopes: [...e.scopes], valueType: e.valueType!,
        default: e.default ?? null, permission: e.permission ?? null, basis: e.basis ?? null, usedBy: [...(e.usedBy ?? [])],
        value: r.value, source: r.source, canWrite: canWriteKey((p) => ctx.can(p as never), e),
      });
    }
    return { items, configVersion };
  },
});

export const settingsGetAction = defineAction({
  id: 'core.settings.get', title: 'Cài đặt: giá trị hiệu lực của một khoá', permission: 'documents:read', effect: 'read', idempotency: 'natural',
  input: z.object({ key: Key, branchId: z.string().regex(/^\d+$/).optional(), userId: z.string().regex(/^\d+$/).optional(), date: DateStr.optional(),
    scopes: z.record(z.string().regex(/^[a-z][a-z0-9_]{0,39}$/), z.string().regex(/^\d+$/)).optional() }),
  output: Read,
  expose: { http: { method: 'GET', path: '/api/v1/settings/values/:key' }, mcp: true, ai: 'read' },
  async handler(ctx, { key, branchId, userId, date, scopes }) {
    const e = settingsRegistry().get(key);
    if (!e || !e.valueType) throw Errors.notFound(`khoá cài đặt "${key}" (hoặc khoá không đọc qua đường chung)`);
    const self = userIdOf(ctx.actor.id);
    if (userId !== undefined && userId !== self && !ctx.can('settings:write')) throw Errors.forbidden('Xem cài đặt của người khác cần quyền settings:write');
    const scope: SettingScope = { ...(branchId ? { branchId } : {}), ...((userId ?? self) ? { userId: userId ?? self } : {}), ...(date ? { date } : {}), ...(scopes ? { scopes } : {}) };
    return asRead(await getSetting(ctx.data.tx as Db, ctx.tenant.id, key, scope));
  },
});

export const settingsHistoryAction = defineAction({
  id: 'core.settings.history', title: 'Cài đặt: lịch sử phiên bản của một khoá', permission: 'documents:read', effect: 'read', idempotency: 'natural',
  input: z.object({ key: Key }),
  output: z.object({ items: z.array(z.object({ scope: z.string(), scopeId: z.string(), value: z.unknown(), validFrom: z.string(), version: z.number(), reason: z.string().nullable(), basis: Basis.nullable(), by: z.string(), at: z.string() })) }),
  expose: { http: { method: 'GET', path: '/api/v1/settings/values/:key/history' }, mcp: true, ai: 'read' },
  async handler(ctx, { key }) {
    const e = settingsRegistry().get(key);
    if (!e || !e.valueType) throw Errors.notFound(`khoá cài đặt "${key}" (hoặc khoá không đọc qua đường chung)`);
    return { items: await settingHistory(ctx.data.tx as Db, ctx.tenant.id, key) };
  },
});

export const settingsSetAction = defineAction({
  id: 'core.settings.set', title: 'Cài đặt: ghi một phiên bản', permission: 'settings:write', effect: 'write', idempotency: 'required', sideEffects: ['settings'],
  input: z.object({ key: Key, value: z.unknown(), scope: z.string().regex(/^[a-z][a-z0-9_]{0,39}$/).optional(), scopeId: z.string().max(40).optional(),
    validFrom: DateStr.optional(), reason: z.string().max(500).optional(), basis: Basis.nullable().optional() }),
  output: Read.extend({ before: z.unknown() }),
  expose: { http: { method: 'PUT', path: '/api/v1/settings/values/:key' }, mcp: false, ai: 'deny' },
  evidence: { objectType: 'setting', objectId: (i) => i.key },
  async handler(ctx, { key, ...input }) {
    if (input.value === undefined) throw Errors.validation('Thiếu giá trị (value)', { field: 'value' });
    const r = await setSetting(ctx.data.tx as Db, { tenantId: ctx.tenant.id, actor: ctx.actor.id, can: (p) => ctx.can(p as never) }, key, input);
    return { ...asRead(r), before: r.before };
  },
});

export const SETTINGS_ACTIONS: readonly AnyActionDef[] = [settingsValuesAction, settingsGetAction, settingsHistoryAction, settingsSetAction] as AnyActionDef[];
