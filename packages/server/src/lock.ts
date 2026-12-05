// @bizcity-layer S server
// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-05 09:00 PM Johnny Chu - Chu Hoàng Anh] UAR-02a (ADR-0012 D4, docs/uar/20 §2) — lockfile `bizcity_app_lock@1`: SINH ra từ đúng tham số chạy app
//   (module + nguồn migration), không viết tay. Băm module = hashModuleDir của lõi (cùng phép decideLoad / installModules dùng); dấu vân migration =
//   migrationChecksum của lõi (CRLF ⇒ LF); danh sách tệp = planMigrations của lõi. digest = sha256 của JSON canonical, không gồm generatedAt.
//   verifyLock là hàm thuần: so lock đã khoá với lock tính lại ⇒ danh sách lệch có mã (UAR_LOCK_DRIFT); Runner quyết định chặn (production) hay cảnh báo.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

export interface LockModule { key: string; version: string; hash: string | null; requires: Record<string, string> }
export interface LockMigration { source: string; file: string; sha256: string }
export interface AppLock {
  schema: 'bizcity_app_lock@1';
  app: { id: string; version: string };
  core: { version: string };
  modules: LockModule[];
  migrations: LockMigration[];
  toolchain: { node: string };
  // [2026-12-05 11:30 PM Johnny Chu - Chu Hoàng Anh] UAR-02c — digest snapshot registry (core/registry-index) SAU khi server lắp xong; tuỳ chọn (lấy từ server.status().registry).
  registry?: string;
  digest: string;
  generatedAt?: string;
}

export interface LockInput {
  app: { id: string; version: string };
  modules?: readonly { manifest: { key: string; version: string }; requires?: { modules?: Record<string, string> }; dir?: string }[];
  migrations?: readonly { name: string; dir: string }[];
  /** digest registry của bản đã lắp (server.status().registry) — có thì khoá luôn hình dạng action / entity / quyền… */
  registry?: string;
}

/** JSON canonical (khoá đối tượng sắp xếp). */
export function canonicalJson(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(canonicalJson).join(',')}]`;
  if (v && typeof v === 'object') return `{${Object.keys(v as object).sort().filter((k) => (v as Record<string, unknown>)[k] !== undefined).map((k) => `${JSON.stringify(k)}:${canonicalJson((v as Record<string, unknown>)[k])}`).join(',')}}`;
  return JSON.stringify(v);
}

/** digest của lock: mọi khối trừ `digest` và `generatedAt`. */
export function lockDigest(lock: Omit<AppLock, 'digest'> & { digest?: string }): string {
  const { digest: _d, generatedAt: _g, ...body } = lock;
  return `sha256:${createHash('sha256').update(canonicalJson(body)).digest('hex')}`;
}

/** Tính lock từ tham số chạy app trên lõi đang cài. Không chạm CSDL. */
export async function computeLock(input: LockInput, opts: { now?: () => Date } = {}): Promise<AppLock> {
  const [{ planMigrations, migrationChecksum }, { PLATFORM_MIGRATIONS_DIR }, { hashModuleDir }, { BUILD_VERSION }] = await Promise.all([
    import('@bizcity/platform/db/migrate'), import('@bizcity/platform/db/paths'), import('@bizcity/platform/core/module-registry'), import('@bizcity/platform/core/version'),
  ]);
  const modules: LockModule[] = (input.modules ?? []).map((m) => ({
    key: m.manifest.key, version: m.manifest.version, hash: m.dir ? hashModuleDir(m.dir) : null,
    requires: Object.fromEntries(Object.entries(m.requires?.modules ?? {}).sort(([a], [b]) => a.localeCompare(b))),
  })).sort((a, b) => a.key.localeCompare(b.key));
  const migrations: LockMigration[] = planMigrations({ sources: [{ name: 'core', dir: PLATFORM_MIGRATIONS_DIR }, ...(input.migrations ?? [])] })
    .map((p) => ({ source: p.source, file: p.file, sha256: migrationChecksum(readFileSync(p.full, 'utf8')) }));
  const body: Omit<AppLock, 'digest'> = {
    schema: 'bizcity_app_lock@1', app: { id: input.app.id, version: input.app.version }, core: { version: BUILD_VERSION.kernel },
    modules, migrations, toolchain: { node: process.versions.node.split('.')[0]! },
    ...(input.registry ? { registry: input.registry } : {}),
  };
  return { ...body, digest: lockDigest(body), generatedAt: (opts.now ?? (() => new Date()))().toISOString() };
}

/**
 * So lock đã khoá (`locked`, đọc từ bizcity.lock.json) với lock tính lại lúc chạy (`actual`). Trả danh sách lệch (rỗng = khớp).
 * Lock bị sửa tay (digest không khớp nội dung) cũng là lệch.
 */
export function verifyLock(locked: AppLock, actual: AppLock): string[] {
  const out: string[] = [];
  if (locked.schema !== 'bizcity_app_lock@1') return [`schema ${String(locked.schema)} is not bizcity_app_lock@1`];
  if (lockDigest(locked) !== locked.digest) out.push('lock file content does not match its digest (edited by hand?)');
  if (locked.app.id !== actual.app.id) out.push(`app id ${locked.app.id} ≠ ${actual.app.id}`);
  if (locked.core.version !== actual.core.version) out.push(`core ${locked.core.version} locked, ${actual.core.version} installed`);
  const lm = new Map(locked.modules.map((m) => [m.key, m])), am = new Map(actual.modules.map((m) => [m.key, m]));
  for (const [k, m] of lm) {
    const a = am.get(k);
    if (!a) { out.push(`module ${k} locked but not present`); continue; }
    if (a.version !== m.version) out.push(`module ${k} version ${m.version} locked, ${a.version} present`);
    else if (m.hash && a.hash !== m.hash) out.push(`module ${k} code changed (hash differs) without a version bump`);
  }
  for (const k of am.keys()) if (!lm.has(k)) out.push(`module ${k} present but not in the lock`);
  const key = (x: LockMigration) => `${x.source}/${x.file}`;
  const lg = new Map(locked.migrations.map((x) => [key(x), x.sha256])), ag = new Map(actual.migrations.map((x) => [key(x), x.sha256]));
  for (const [k, h] of lg) {
    if (!ag.has(k)) out.push(`migration ${k} locked but missing`);
    else if (ag.get(k) !== h) out.push(`migration ${k} content changed after lock`);
  }
  for (const k of ag.keys()) if (!lg.has(k)) out.push(`migration ${k} not in the lock`);
  if (locked.registry && actual.registry && locked.registry !== actual.registry) out.push(`registry ${locked.registry.slice(0, 19)}… locked, ${actual.registry.slice(0, 19)}… running (actions / entities / permissions changed)`);
  return out;
}
