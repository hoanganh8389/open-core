// @bizcity-layer P module-sdk
// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-11-29 03:28 PM Johnny Chu - Chu Hoàng Anh] S005-ML-2 (PHASE-005 · 50 §2, §4, §6; S004-W3-1) — chạy VÒNG ĐỜI module:
//   cài / nâng (bản cài: migration riêng của module + module_registry + onInstall / onUpgrade, theo thứ tự phụ thuộc),
//   bật / tắt theo đơn vị (tenant_modules + onEnable / onDisable; bật cần module phụ thuộc đang bật; tắt bị chặn khi module khác cần),
//   sức khoẻ (health, có giới hạn thời gian), action cho màn Phân hệ (core.module.list / enable / disable).
//   Hook phải IDEMPOTENT: cài lại cùng bản không gọi onInstall lần nữa; bật lại module đang bật vẫn gọi onEnable (hook tự an toàn).
//   Không nạp mã từ ngoài (ADR-0011 D3): app đăng ký danh sách module đã import tĩnh bằng registerModules().
import { createHash } from 'node:crypto';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { sql } from 'kysely';
import { z } from 'zod';
import { db, type Db } from '../db/client.js';
import { runMigrations } from '../db/migrate.js';
import { defineAction } from './actions.js';
import { Errors } from './errors.js';
import { dependentsOf, planModules, type LifecycleCtx, type ModuleLifecycle, type ModuleRequires } from './module-plan.js';
import { disabledModules, forgetTenantModules, hashModuleDir } from './module-registry.js';

/** Module chạy được vòng đời: khoá + phiên bản + (tuỳ chọn) phụ thuộc, migration, hook, thư mục mã (để băm — decideLoad so băm này lúc khởi động). ModuleDef của @bizcity/module-sdk thoả kiểu này. */
export interface LifecycleModule {
  manifest: { key: string; version: string; label?: string };
  requires?: ModuleRequires;
  migrations?: URL | string;
  lifecycle?: ModuleLifecycle;
  /** Thư mục mã của module — băm bằng hashModuleDir (cùng phép băm decideLoad dùng lúc khởi động). */
  dir?: string;
}

const registered = new Map<string, LifecycleModule>();
/** App đăng ký module đã import tĩnh (một lần lúc khởi động). Khoá trùng ⇒ lỗi. */
export function registerModules(mods: readonly LifecycleModule[]): void {
  for (const m of mods) {
    if (registered.has(m.manifest.key) && registered.get(m.manifest.key) !== m) throw new Error(`registerModules: module "${m.manifest.key}" đăng ký hai lần`);
    registered.set(m.manifest.key, m);
  }
}
export const registeredModules = (): LifecycleModule[] => [...registered.values()];
/** Chỉ cho test. */
export function resetModules(): void { registered.clear(); }

const ctxOf = (m: LifecycleModule, conn: Db, log: (s: string) => void): LifecycleCtx => ({ moduleKey: m.manifest.key, db: conn, log });
const dirOf = (x: URL | string): string => (x instanceof URL || x.startsWith('file:') ? fileURLToPath(x) : x);

export interface InstallOptions {
  /** Ai cài (ghi vào history). */
  by: string;
  /** Băm thư mục mã khi module không khai `dir` (bắt buộc một trong hai — không ghi băm giả: decideLoad sẽ bỏ module ở bản thật). */
  hashOf?: (m: LifecycleModule) => string;
  connectionString?: string;
  log?: (s: string) => void;
}
export interface InstallReport { order: string[]; installed: string[]; upgraded: { key: string; from: string; to: string }[]; unchanged: string[]; errors: string[] }

/**
 * Cài / nâng các module theo thứ tự phụ thuộc (planModules). Mỗi module: chạy migration riêng (nguồn `mod_<khoá>`), ghi module_registry
 * (lần đầu: install + onInstall; đổi phiên bản: upgrade + onUpgrade { from, to }; cùng bản: chỉ cập nhật băm), history chỉ thêm.
 * Module lỗi kế hoạch (thiếu / sai bản / vòng) không cài; module sau nó trong chuỗi phụ thuộc cũng không.
 */
export async function installModules(mods: readonly LifecycleModule[], opts: InstallOptions): Promise<InstallReport> {
  const log = opts.log ?? (() => {});
  const { order, errors } = planModules(mods);
  const rep: InstallReport = { order: order.map((m) => m.manifest.key), installed: [], upgraded: [], unchanged: [], errors: [...errors] };
  for (const m of order) {
    const key = m.manifest.key, ver = m.manifest.version;
    const hash = m.dir ? hashModuleDir(m.dir) : opts.hashOf?.(m);
    if (!hash || !/^sha256:[0-9a-f]{64}$/.test(hash)) { rep.errors.push(`${key}: thiếu băm thư mục mã (khai \`dir\` hoặc truyền hashOf) — không ghi băm giả`); continue; }
    if (m.migrations) {
      // schema_migrations khoá theo TÊN tệp cho mọi nguồn: tên đã ghi dưới nguồn khác ⇒ runMigrations coi là đã chạy và BỎ QUA lặng lẽ ⇒ chặn trước.
      const src = `mod_${key}`;
      const files = readdirSync(dirOf(m.migrations)).filter((f) => /^\d{4}_.+\.sql$/.test(f));
      const trung = files.length ? (await sql<{ name: string; source: string }>`SELECT name, source FROM schema_migrations WHERE name = ANY(${files}::text[]) AND source <> ${src}`.execute(db).catch(() => ({ rows: [] as { name: string; source: string }[] }))).rows : [];
      if (trung.length) { rep.errors.push(`${key}: tên migration trùng với nguồn khác (${trung.map((r) => `${r.name} ← ${r.source}`).join(', ')}) — đổi tên tệp, ví dụ thêm tiền tố khoá module`); continue; }
      await runMigrations(log, { connectionString: opts.connectionString, sources: [{ name: src, dir: dirOf(m.migrations) }] });
    }
    const row = await db.selectFrom('module_registry').select(['version', 'build_hash']).where('key', '=', key).executeTakeFirst();
    const at = new Date().toISOString();
    if (!row) {
      await db.insertInto('module_registry').values({ key, kind: 'module', version: ver, build_hash: hash, history: JSON.stringify([{ at, by: opts.by, action: 'install', to: ver }]) }).execute();
      await m.lifecycle?.onInstall?.(ctxOf(m, db, log));
      rep.installed.push(key);
    } else if (row.version !== ver) {
      await sql`UPDATE module_registry SET version = ${ver}, build_hash = ${hash}, updated_at = now(),
        history = history || ${JSON.stringify([{ at, by: opts.by, action: 'upgrade', from: row.version, to: ver }])}::jsonb WHERE key = ${key}`.execute(db);
      await m.lifecycle?.onUpgrade?.(ctxOf(m, db, log), { from: row.version, to: ver });
      rep.upgraded.push({ key, from: row.version, to: ver });
    } else {
      if (row.build_hash !== hash) await sql`UPDATE module_registry SET build_hash = ${hash}, updated_at = now(),
        history = history || ${JSON.stringify([{ at, by: opts.by, action: 'rehash' }])}::jsonb WHERE key = ${key}`.execute(db);
      rep.unchanged.push(key);
    }
  }
  return rep;
}

/** Băm cho module không có thư mục (test / module ảo): sha256 của khoá@phiên bản. CHỈ dùng khi không có mã trên đĩa. */
export const hashOfIdentity = (m: LifecycleModule): string => `sha256:${createHash('sha256').update(`${m.manifest.key}@${m.manifest.version}`).digest('hex')}`;

/**
 * Bật / tắt module cho đơn vị (tenant_modules; không có dòng = bật). Bật: mọi module trong requires.modules phải đang bật ở đơn vị.
 * Tắt: module đang bật khác cần nó ⇒ chặn, nêu tên (đặc tả 50 §4). Gọi onEnable / onDisable sau khi ghi (tắt KHÔNG xoá dữ liệu).
 */
export async function setModuleEnabled(trx: Db, input: { tenantId: string; key: string; enabled: boolean; by: string; reason?: string }, mods: readonly LifecycleModule[] = registeredModules()): Promise<void> {
  const m = mods.find((x) => x.manifest.key === input.key);
  if (!m) throw Errors.notFound(`module ${input.key}`);
  const off = await disabledModules(input.tenantId, trx);
  if (input.enabled) {
    const thieu = Object.keys(m.requires?.modules ?? {}).filter((k) => off.has(k) || !mods.some((x) => x.manifest.key === k));
    if (thieu.length) throw Errors.validation(`Không bật được ${input.key}: cần bật trước ${thieu.join(', ')}`);
  } else {
    const can = dependentsOf(input.key, mods.filter((x) => !off.has(x.manifest.key)));
    if (can.length) throw Errors.validation(`Không tắt được ${input.key}: ${can.join(', ')} đang bật và cần nó — tắt các module đó trước`);
  }
  await sql`INSERT INTO tenant_modules (tenant_id, module_key, enabled, changed_by, reason) VALUES (${input.tenantId}, ${input.key}, ${input.enabled}, ${input.by}, ${input.reason ?? null})
    ON CONFLICT (tenant_id, module_key) DO UPDATE SET enabled = EXCLUDED.enabled, changed_at = now(), changed_by = EXCLUDED.changed_by, reason = EXCLUDED.reason`.execute(trx);
  forgetTenantModules(input.tenantId);
  const hook = input.enabled ? m.lifecycle?.onEnable : m.lifecycle?.onDisable;
  await hook?.(ctxOf(m, trx, () => {}), input.tenantId);
}

/** Sức khoẻ từng module (health): quá `timeoutMs` hoặc lỗi ⇒ { ok: false, detail }. Module không khai health ⇒ không có dòng. */
export async function moduleHealth(mods: readonly LifecycleModule[] = registeredModules(), timeoutMs = 3000): Promise<Record<string, { ok: boolean; detail?: string }>> {
  const out: Record<string, { ok: boolean; detail?: string }> = {};
  await Promise.all(mods.filter((m) => m.lifecycle?.health).map(async (m) => {
    let t: NodeJS.Timeout | undefined;
    try {
      out[m.manifest.key] = await Promise.race([
        Promise.resolve(m.lifecycle!.health!(ctxOf(m, db, () => {}))),
        new Promise<never>((_, rej) => { t = setTimeout(() => rej(new Error(`quá ${timeoutMs} ms`)), timeoutMs); }),
      ]);
    } catch (e) { out[m.manifest.key] = { ok: false, detail: e instanceof Error ? e.message : String(e) }; } finally { if (t) clearTimeout(t); }
  }));
  return out;
}

// ── Màn Phân hệ (đặc tả 50 §6): đọc trạng thái + bật / tắt theo đơn vị ─────────────────
const ModuleRow = z.object({
  key: z.string(), label: z.string(), version: z.string(), installed: z.string().nullable(), registryStatus: z.string().nullable(),
  enabled: z.boolean(), requires: z.record(z.string()), requiredBy: z.array(z.string()), health: z.object({ ok: z.boolean(), detail: z.string().optional() }).nullable(),
});
export const moduleListAction = defineAction({
  id: 'core.module.list', title: 'Phân hệ', permission: 'conformance:read', effect: 'read', idempotency: 'natural',
  input: z.object({}), output: z.object({ modules: z.array(ModuleRow) }), expose: { http: { method: 'GET', path: '/api/v1/modules' }, mcp: true, ai: 'read' },
  async handler(ctx) {
    const mods = registeredModules();
    const reg = new Map((await ctx.data.tx.selectFrom('module_registry').select(['key', 'version', 'status']).execute()).map((r) => [r.key, r]));
    const off = await disabledModules(ctx.tenant.id, ctx.data.tx);
    const health = await moduleHealth(mods);
    const on = mods.filter((m) => !off.has(m.manifest.key));
    return { modules: mods.map((m) => ({
      key: m.manifest.key, label: m.manifest.label ?? m.manifest.key, version: m.manifest.version,
      installed: reg.get(m.manifest.key)?.version ?? null, registryStatus: reg.get(m.manifest.key)?.status ?? null,
      enabled: !off.has(m.manifest.key), requires: m.requires?.modules ?? {}, requiredBy: dependentsOf(m.manifest.key, on), health: health[m.manifest.key] ?? null,
    })).sort((a, b) => a.key.localeCompare(b.key)) };
  },
});
const Toggle = z.object({ key: z.string().regex(/^[a-z][a-z0-9-]*$/), reason: z.string().trim().min(3).max(500) });
const toggle = (enabled: boolean) => defineAction({
  id: enabled ? 'core.module.enable' : 'core.module.disable', title: enabled ? 'Bật phân hệ' : 'Tắt phân hệ', permission: 'settings:write',
  effect: 'write', idempotency: 'natural', sideEffects: ['settings'], input: Toggle, output: z.object({ key: z.string(), enabled: z.boolean() }),
  expose: { http: { method: 'POST', path: `/api/v1/modules/:key/${enabled ? 'enable' : 'disable'}` }, mcp: true },
  async handler(ctx, { key, reason }) {
    await setModuleEnabled(ctx.data.tx, { tenantId: ctx.tenant.id, key, enabled, by: ctx.actor.id, reason });
    return { key, enabled };
  },
});
export const moduleEnableAction = toggle(true);
export const moduleDisableAction = toggle(false);
/** Action của màn Phân hệ — app gắn cùng action lõi khác (mountActions). */
export const MODULE_ACTIONS = [moduleListAction, moduleEnableAction, moduleDisableAction];
