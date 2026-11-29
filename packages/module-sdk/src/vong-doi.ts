// @bizcity-layer P module-sdk
// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-11-29 02:28 PM Johnny Chu - Chu Hoàng Anh] S005-ML-1 (PHASE-005 · 50 §3–§4, lane R) — phần mở rộng của defineModule:
//   requires (bản lõi + module khác theo khoảng semver), vòng đời (onInstall / onUpgrade / onEnable / onDisable / health), kiểm khai báo
//   entities / screens / settings / permissions theo tiền tố khoá module, và planModules() — thứ tự cài theo đồ thị phụ thuộc.
//   Không thêm phụ thuộc (R-PLAT-5): bộ so semver tối giản ở đây (^ ~ >= > <= < =, khoảng trắng = và, || = hoặc, * / x).
import { createRequire } from 'node:module';

/** Phiên bản lõi mà gói này đi cùng (module-sdk phát hành lockstep với @bizcity/platform). */
export const CORE_VERSION: string = (createRequire(import.meta.url)('../package.json') as { version: string }).version;

// ── semver tối giản ──────────────────────────────────────────────────────────────
type V = [number, number, number];
const parseV = (s: string): V | null => {
  const m = /^v?(\d+)(?:\.(\d+|x|\*))?(?:\.(\d+|x|\*))?(?:[-+].*)?$/.exec(s.trim());
  if (!m) return null;
  const n = (x: string | undefined) => (x === undefined || x === 'x' || x === '*' ? 0 : Number(x));
  return [n(m[1]), n(m[2]), n(m[3])];
};
const cmp = (a: V, b: V) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
const parts = (s: string) => (/^v?\d+(\.\d+|\.[x*])?(\.\d+|\.[x*])?/.exec(s.trim())?.[0].split('.').length ?? 0);

/** Một điều kiện → khoảng [min, max) (max null = vô hạn) hoặc null nếu sai khuôn. */
function bound(c: string): { min: V; max: V | null; incMax?: boolean; exact?: V } | null {
  const t = c.trim();
  if (t === '*' || t === 'x' || t === '') return { min: [0, 0, 0], max: null };
  const op = /^(\^|~|>=|<=|>|<|=)?\s*(.+)$/.exec(t);
  if (!op) return null;
  const v = parseV(op[2]!); if (!v) return null;
  const n = parts(op[2]!);
  switch (op[1]) {
    case '^': return { min: v, max: v[0] > 0 ? [v[0] + 1, 0, 0] : v[1] > 0 || n < 3 ? [0, v[1] + 1, 0] : [0, 0, v[2] + 1] };
    case '~': return { min: v, max: n >= 2 ? [v[0], v[1] + 1, 0] : [v[0] + 1, 0, 0] };
    case '>=': return { min: v, max: null };
    case '>': return { min: [v[0], v[1], v[2] + 1], max: null };
    case '<': return { min: [0, 0, 0], max: v };
    case '<=': return { min: [0, 0, 0], max: v, incMax: true };
    default: return n >= 3 ? { min: v, max: v, incMax: true, exact: v } : { min: v, max: n === 2 ? [v[0], v[1] + 1, 0] : [v[0] + 1, 0, 0] };
  }
}
/** Khoảng semver hợp lệ (mọi điều kiện đọc được). */
export const validRange = (range: string): boolean => range.split('||').every((alt) => alt.trim().split(/\s+/).every((c) => bound(c) !== null));
/** `version` thoả `range`? Sai khuôn ⇒ false. */
export function satisfies(version: string, range: string): boolean {
  const v = parseV(version); if (!v) return false;
  return range.split('||').some((alt) => alt.trim().split(/\s+/).every((c) => {
    const b = bound(c); if (!b) return false;
    return cmp(v, b.min) >= 0 && (b.max === null || (b.incMax ? cmp(v, b.max) <= 0 : cmp(v, b.max) < 0));
  }));
}

// ── khai báo ─────────────────────────────────────────────────────────────────────
/** Phụ thuộc của module: bản lõi + module khác theo khoá (không theo gói npm — PHASE-005 · 50 §4). */
export interface ModuleRequires { core?: string; modules?: Record<string, string> }

/** Ngữ cảnh hook vòng đời — runtime cài / bật module truyền vào (S005-ML-2). Hook phải IDEMPOTENT (chạy lại không hỏng). */
export interface LifecycleCtx { moduleKey: string; [k: string]: unknown }
export interface ModuleLifecycle {
  /** Một lần mỗi bản cài, sau migration của module. */
  onInstall?: (ctx: LifecycleCtx) => Promise<void> | void;
  /** Sau migration của bản mới. */
  onUpgrade?: (ctx: LifecycleCtx, v: { from: string; to: string }) => Promise<void> | void;
  /** Tạo dữ liệu mặc định cho tenant khi bật. */
  onEnable?: (ctx: LifecycleCtx, tenantId: string) => Promise<void> | void;
  /** Tắt cho tenant — KHÔNG xoá dữ liệu. */
  onDisable?: (ctx: LifecycleCtx, tenantId: string) => Promise<void> | void;
  /** Sức khoẻ — vào /ready và màn Tình trạng nền tảng. */
  health?: (ctx: LifecycleCtx) => Promise<{ ok: boolean; detail?: string }> | { ok: boolean; detail?: string };
}
const LIFECYCLE_KEYS = ['onInstall', 'onUpgrade', 'onEnable', 'onDisable', 'health'] as const;

/** Phần khai báo mở rộng (đặc tả 50 §3). Thực thể / màn nhận đối tượng có `key` (defineEntity / defineScreen của @bizcity/platform/entity). */
export interface ModuleExtension {
  requires?: ModuleRequires;
  entities?: readonly { key: string }[];
  screens?: readonly { key: string }[];
  /** Khoá cài đặt của module: `bizcity.<khoá module, gạch nối → gạch dưới>.<…>` (R-MATRIX-3). */
  settings?: readonly string[];
  /** Quyền của module: `<khoá module>:<việc>`. */
  permissions?: readonly string[];
  /** Thư mục migration riêng của module (một nguồn migration, R-CORE-3). */
  migrations?: URL | string;
  lifecycle?: ModuleLifecycle;
}

const MODULE_KEY_RE = /^[a-z][a-z0-9-]*$/;

/** Lỗi khai báo mở rộng (rỗng = đúng). `coreVersion` mặc định = CORE_VERSION. */
export function extensionErrors(key: string, x: ModuleExtension, coreVersion = CORE_VERSION): string[] {
  const bad: string[] = [];
  const under = key.replace(/-/g, '_');
  const dup = (kind: string, keys: readonly string[]) => { const seen = new Set<string>(); for (const k of keys) { if (seen.has(k)) bad.push(`${kind} "${k}" khai hai lần`); seen.add(k); } };
  for (const e of x.entities ?? []) if (!e.key.startsWith(`${key}.`)) bad.push(`thực thể "${e.key}" phải dạng "${key}.<thực thể>" (SC-MOD)`);
  dup('thực thể', (x.entities ?? []).map((e) => e.key));
  for (const s of x.screens ?? []) if (!s.key.startsWith(`${key}.`)) bad.push(`màn "${s.key}" phải dạng "${key}.<màn>" (SC-MOD)`);
  dup('màn', (x.screens ?? []).map((s) => s.key));
  for (const s of x.settings ?? []) if (!s.startsWith(`bizcity.${under}.`)) bad.push(`cài đặt "${s}" phải dưới "bizcity.${under}." (R-MATRIX-3)`);
  dup('cài đặt', x.settings ?? []);
  for (const p of x.permissions ?? []) if (!new RegExp(`^${key}:[a-z0-9][a-z0-9:.-]*$`).test(p)) bad.push(`quyền "${p}" phải dạng "${key}:<việc>"`);
  dup('quyền', x.permissions ?? []);
  const r = x.requires;
  if (r?.core !== undefined) {
    if (!validRange(r.core)) bad.push(`requires.core "${r.core}" không phải khoảng semver`);
    else if (!satisfies(coreVersion, r.core)) bad.push(`requires.core "${r.core}" không khớp bản lõi đang chạy ${coreVersion} — module không nạp`);
  }
  for (const [k, range] of Object.entries(r?.modules ?? {})) {
    if (!MODULE_KEY_RE.test(k)) bad.push(`requires.modules: khoá "${k}" sai khuôn`);
    if (k === key) bad.push(`requires.modules: module không phụ thuộc chính nó`);
    if (!validRange(range)) bad.push(`requires.modules.${k}: "${range}" không phải khoảng semver`);
  }
  for (const [k, fn] of Object.entries(x.lifecycle ?? {})) {
    if (!(LIFECYCLE_KEYS as readonly string[]).includes(k)) bad.push(`lifecycle.${k} không có trong vòng đời (${LIFECYCLE_KEYS.join(', ')})`);
    else if (typeof fn !== 'function') bad.push(`lifecycle.${k} phải là hàm`);
  }
  return bad;
}

/** Đủ để lập kế hoạch: khoá, phiên bản, phụ thuộc. ModuleDef (defineModule) thoả kiểu này. */
export interface PlannableModule { manifest: { key: string; version: string }; requires?: ModuleRequires }

/**
 * Thứ tự cài / nâng theo đồ thị phụ thuộc (phụ thuộc trước). Lỗi: module cần chưa có trong danh sách, phiên bản không thoả khoảng,
 * vòng phụ thuộc, khoá trùng. Có lỗi ⇒ `order` chỉ gồm các module không dính lỗi (theo đúng thứ tự).
 */
export function planModules<T extends PlannableModule>(mods: readonly T[]): { order: T[]; errors: string[] } {
  const errors: string[] = [];
  const by = new Map<string, T>();
  for (const m of mods) { if (by.has(m.manifest.key)) errors.push(`module "${m.manifest.key}" khai hai lần`); by.set(m.manifest.key, m); }
  const bad = new Set<string>();
  for (const m of by.values()) for (const [dep, range] of Object.entries(m.requires?.modules ?? {})) {
    const d = by.get(dep);
    if (!d) { errors.push(`${m.manifest.key} cần module "${dep}" (${range}) nhưng chưa có`); bad.add(m.manifest.key); }
    else if (!satisfies(d.manifest.version, range)) { errors.push(`${m.manifest.key} cần ${dep} ${range}, đang có ${d.manifest.version}`); bad.add(m.manifest.key); }
  }
  const order: T[] = []; const state = new Map<string, 'dang' | 'xong'>();
  const visit = (k: string, path: string[]): boolean => {
    if (state.get(k) === 'xong') return !bad.has(k);
    if (state.get(k) === 'dang') { const cyc = [...path.slice(path.indexOf(k)), k]; errors.push(`vòng phụ thuộc: ${cyc.join(' → ')}`); for (const c of cyc) bad.add(c); return false; }
    state.set(k, 'dang');
    let ok = !bad.has(k);
    for (const dep of Object.keys(by.get(k)?.requires?.modules ?? {})) if (by.has(dep) && !visit(dep, [...path, k])) ok = false;
    state.set(k, 'xong');
    if (!ok) bad.add(k); else order.push(by.get(k)!);
    return ok;
  };
  for (const k of [...by.keys()].sort()) visit(k, []);
  return { order, errors };
}

/** Tắt module `key` có làm hỏng module đang bật nào không (đặc tả 50 §4: chặn, nêu tên). Trả danh sách module đang bật cần `key`. */
export const dependentsOf = (key: string, enabled: readonly PlannableModule[]): string[] =>
  enabled.filter((m) => m.manifest.key !== key && Object.keys(m.requires?.modules ?? {}).includes(key)).map((m) => m.manifest.key).sort();
