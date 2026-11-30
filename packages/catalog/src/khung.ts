// @bizcity-layer P module-sdk
// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-11-29 03:25 PM Johnny Chu - Chu Hoàng Anh] S005-CC-1 (ADR-0002, PHASE-005 · 35 §4) — khung Common Catalog Modules: MỘT module `catalog` (khớp khoá thực thể
//   `catalog.<tên>` mà CSDL lõi 0008 / 0009 nhận) gồm các MODULE CON, mỗi module con:
//     - một nguồn migration riêng `catalog-<tên>` (dải 09xx), chỉ chạy ở instance chọn module con đó (`catalogMigrationSources`);
//     - bật / tắt theo đơn vị bằng `tenant_modules` khoá `catalog-<tên>` (không có dòng = bật, như mọi module);
//     - ghi qua service viết một lần ở đây (lớp master), sau CỔNG: module con đang bật ở đơn vị + chủ dữ liệu trục là instance này (data_authority).
//   Instance chọn module con bằng `catalogModule({ instance, parts })`; phụ thuộc giữa module con kiểm lúc nạp (item cần uom + category …).
import { fileURLToPath } from 'node:url';
import { defineModule, CORE_VERSION, type ModuleDef, type AnyActionDef } from '@bizcity/module-sdk';
import { registerModulePermissions, type Permission } from '@bizcity/platform/core/auth';
import { Errors } from '@bizcity/platform/core/errors';
import { dataAuthority } from '@bizcity/platform/core/master-data';
import { disabledModules } from '@bizcity/platform/core/module-registry';
import type { MigrationSource } from '@bizcity/platform/db/migrate';

/** Khoá module của gói (trùng phần trước dấu chấm của khoá thực thể). */
export const CATALOG_KEY = 'catalog';
/** Quyền danh mục chung — trung lập ngành, không phải quyền / vai kế toán (kế toán không cài gói này). */
export const CATALOG_READ: Permission = 'catalog:read'; // ranh-gioi: bỏ qua R-VAI — quyền danh mục chung của gói tuỳ chọn @bizcity/catalog (ADR-0002), không phải vai kế toán
export const CATALOG_WRITE: Permission = 'catalog:write'; // ranh-gioi: bỏ qua R-VAI — quyền danh mục chung của gói tuỳ chọn @bizcity/catalog (ADR-0002), không phải vai kế toán

/** Bảy module con theo PHASE-005 · 35 §4 và phụ thuộc giữa chúng. `built` = đã có trong gói. */
export const CATALOG_PLAN: Readonly<Record<string, { label: string; requires: readonly string[] }>> = {
  // [2026-11-29 03:39 PM Johnny Chu - Chu Hoàng Anh] S005-CC-2 — ĐVT đi theo mặt hàng như product_units của kế toán: mặt hàng giữ ĐVT gốc (tỷ lệ 1), uom giữ ĐVT quy đổi ⇒ uom cần item (đảo chiều so với 35 §4 bản đầu)
  category: { label: 'Phân loại', requires: [] },
  item: { label: 'Mặt hàng', requires: ['category'] },
  uom: { label: 'Đơn vị quy đổi', requires: ['item'] },
  organization: { label: 'Cây đơn vị', requires: [] },
  warehouse: { label: 'Kho', requires: ['organization'] },
  partner: { label: 'Đối tác', requires: [] },
  location: { label: 'Vị trí trong kho', requires: ['warehouse'] },
};

/** Một module con đã có mã. */
export interface CatalogPart {
  part: string;
  /** Trục chủ dữ liệu (data_authority.axis) — khớp tên trục của feed kế toán. */
  axis: string;
  migrations: string;
  entities: readonly { key: string }[];
  actions: readonly AnyActionDef[];
  screens: readonly { key: string }[];
}
const parts = new Map<string, CatalogPart>();
/** Gói tự gọi khi nạp một module con (index.ts). */
export function registerCatalogPart(p: CatalogPart): void {
  if (!CATALOG_PLAN[p.part]) throw new Error(`catalog: module con "${p.part}" không có trong kế hoạch (PHASE-005 · 35 §4)`);
  if (parts.has(p.part)) throw new Error(`catalog: module con "${p.part}" nạp hai lần`);
  parts.set(p.part, p);
}
export const builtCatalogParts = (): string[] => [...parts.keys()].sort();
/** Thư mục migration của một module con, tính từ dist/ của gói. */
export const partMigrations = (dir: string): string => fileURLToPath(new URL(`../migrations/${dir}/`, import.meta.url));

// [2026-11-29 03:39 PM Johnny Chu - Chu Hoàng Anh] S005-CC-2 — tham chiếu giữa module con (MD-5): module con dùng một bản ghi của module khác khai bộ đếm ở đây;
//   ngừng / lưu trữ bản ghi bị dùng ⇒ CONFLICT nêu chỗ dùng. Chỉ đếm module con instance ĐÃ CHỌN (bảng của module con chưa chọn không có).
type RefCheck = (tx: unknown, tenantId: string, id: string) => Promise<string | null>;
const refs = new Map<string, { part: string; check: RefCheck }[]>();
/** Module con `part` khai: bản ghi trục `axis` đang được nó dùng thì trả câu "đang dùng ở …", không thì null. */
export function registerCatalogReference(axis: string, part: string, check: RefCheck): void {
  refs.set(axis, [...(refs.get(axis) ?? []).filter((r) => r.part !== part), { part, check }]);
}
/** Ném CONFLICT (reason IN_USE) nếu bản ghi đang được module con khác dùng. */
export async function assertNotReferenced(tx: unknown, tenantId: string, axis: string, id: string): Promise<void> {
  for (const r of refs.get(axis) ?? []) {
    if (!enabledParts.has(r.part)) continue;
    const used = await r.check(tx, tenantId, id);
    if (used) throw Errors.conflict(`Đang dùng ở ${used} — ngừng / chuyển chỗ dùng trước`, { reason: 'IN_USE', part: r.part });
  }
}

/** Thứ tự module con theo phụ thuộc (phụ thuộc trước). Thiếu phụ thuộc / chưa có mã ⇒ lỗi nêu tên. */
export function resolveCatalogParts(wanted: readonly string[]): CatalogPart[] {
  const bad: string[] = [];
  const set = new Set(wanted);
  for (const w of set) {
    const plan = CATALOG_PLAN[w];
    if (!plan) { bad.push(`"${w}" không phải module con của catalog (có: ${Object.keys(CATALOG_PLAN).join(', ')})`); continue; }
    if (!parts.has(w)) bad.push(`module con "${w}" chưa có mã trong bản ${CORE_VERSION} (đã có: ${builtCatalogParts().join(', ') || 'chưa có'})`);
    for (const d of plan.requires) if (!set.has(d)) bad.push(`"${w}" cần module con "${d}" — thêm vào parts`);
  }
  if (!set.size) bad.push('chọn ít nhất một module con');
  if (bad.length) throw new Error(`catalog: ${bad.join('; ')}`);
  const out: CatalogPart[] = []; const seen = new Set<string>();
  const visit = (k: string) => { if (seen.has(k)) return; seen.add(k); for (const d of CATALOG_PLAN[k]!.requires) visit(d); out.push(parts.get(k)!); };
  for (const k of [...set].sort()) visit(k);
  return out;
}

/** Nguồn migration cho các module con đã chọn — app nối vào `runMigrations({ sources: [lõi, …catalog, app] })`. */
// [2026-11-29 03:49 PM Johnny Chu - Chu Hoàng Anh] S005-CC-3 — nguồn nền catalog-core (lịch sử mã của trục khoá bằng mã) luôn đứng đầu, đi kèm mọi lựa chọn
const sourcesOf = (chosen: readonly CatalogPart[]): MigrationSource[] =>
  [{ name: 'catalog-core', dir: partMigrations('core') }, ...chosen.map((p) => ({ name: `catalog-${p.part}`, dir: p.migrations }))];
export const catalogMigrationSources = (wanted: readonly string[]): MigrationSource[] => sourcesOf(resolveCatalogParts(wanted));

let instance: string | undefined;
let enabledParts = new Set<string>();
// [2026-11-30 07:47 PM Johnny Chu - Chu Hoàng Anh] S007-T-10 phần 3 — action dùng chung mọi module con (feed / digest): nạp khi catalog bật, tự kiểm module con của trục lúc chạy
const sharedActions: AnyActionDef[] = [];
export function registerCatalogSharedActions(a: readonly AnyActionDef[]): void { for (const x of a) if (!sharedActions.includes(x)) sharedActions.push(x); }
/** Định danh bản cài đã khai ở catalogModule (undefined khi chưa bật). */
export const catalogInstance = (): string | undefined => instance;

/**
 * Bật Common Catalog cho instance này: chọn module con, khai instance (chủ dữ liệu khi chạy độc lập). Trả ModuleDef (module-sdk) để app đưa vào
 * danh sách module + nguồn migration. Gọi một lần lúc khởi động; gọi lại thay cấu hình (test).
 */
export function catalogModule(opts: { instance: string; parts: readonly string[] }): { module: ModuleDef; sources: MigrationSource[]; parts: string[] } {
  if (!opts.instance?.trim()) throw new Error('catalog: cần instance (định danh bản cài, ghi vào data_authority khi chạy độc lập)');
  const chosen = resolveCatalogParts(opts.parts);
  instance = opts.instance.trim();
  enabledParts = new Set(chosen.map((p) => p.part));
  registerModulePermissions(CATALOG_KEY, [
    { key: CATALOG_READ, label: 'Xem danh mục chung', roles: ['owner', 'staff', 'viewer'] },
    { key: CATALOG_WRITE, label: 'Sửa danh mục chung', roles: ['owner'] },
  ]);
  const actions = [...chosen.flatMap((p) => [...p.actions]), ...sharedActions];
  const module = defineModule({
    manifest: {
      contract: 'bizcity_module@1', id: 'bizcity.catalog', key: CATALOG_KEY, kind: 'module', version: CORE_VERSION, label: 'Danh mục chung',
      requires: { capabilities: [] }, actions: actions.map((a) => a.id),
    },
    actions, entities: chosen.flatMap((p) => [...p.entities]), screens: chosen.flatMap((p) => [...p.screens]),
    permissions: [CATALOG_READ, CATALOG_WRITE], requires: { core: `~${CORE_VERSION}` },
  });
  return { module, sources: sourcesOf(chosen), parts: chosen.map((p) => p.part) };
}

// [2026-11-29 03:39 PM Johnny Chu - Chu Hoàng Anh] S005-CC-2 — module con khác hỏi trước khi đọc bảng của một module con (bảng chỉ có khi instance chọn)
export const isCatalogPartEnabled = (part: string): boolean => enabledParts.has(part);
/** Chỉ cho test: quên cấu hình. */
export const resetCatalog = (): void => { instance = undefined; enabledParts = new Set(); };

/**
 * Cổng của mọi thao tác module con. Đọc: module con được instance chọn + đang bật ở đơn vị. Ghi: thêm — ghi nhận chủ `local` cho trục nếu chưa có chủ
 * (chạy độc lập), rồi `assertWritable` (trục đang chuyển chủ / là bản chiếu / chủ khác ⇒ CONFLICT, nội dung gửi đề xuất).
 */
export async function catalogGate(tx: unknown, tenantId: string, part: string, axis: string, mode: 'read' | 'write'): Promise<void> {
  const moduleKey = `catalog-${part}`;
  if (!instance || !enabledParts.has(part)) throw Errors.moduleDisabled(moduleKey);
  const off = await disabledModules(tenantId, tx as never);
  if (off.has(CATALOG_KEY) || off.has(moduleKey)) throw Errors.moduleDisabled(moduleKey);
  if (mode === 'read') return;
  await dataAuthority.ensureLocal(tx as never, tenantId, axis, instance);
  await dataAuthority.assertWritable(tx as never, tenantId, axis, instance);
}
