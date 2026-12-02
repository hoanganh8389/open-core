// @bizcity-layer P view
// [2026-12-02 10:43 PM Johnny Chu - Chu Hoàng Anh] KHUNG-REPORT-1 — khung báo cáo ở lõi theo PHASE-005 · 85 (S005-F9-1 phần lõi; chủ duyệt làm 2026-12-02).
/**
 * KHUNG BÁO CÁO — Core KHÔNG tính số nghiệp vụ (Q-P5-12, R-CORE-8): app khai `source` (truy vấn của app, chạy trong giao dịch đã gắn đơn vị / RLS,
 * nhận phạm vi chi nhánh của vai); lõi áp quyền, nhóm theo chiều, tổng hợp đúng số thập phân (BigInt, không Number — R-MONEY), drill-down,
 * xuất CSV, ghi vết từng lần chạy (lineage: báo cáo, tham số, lúc, người, số dòng, băm truy vấn, mã lần chạy).
 *
 *   defineReport({ key, label, permission, params, source, dimensions, measures, labels?, drill? })
 *     ⇒ { run, export, def }:  `<key>.run`    GET  /api/v1/reports/<key>          (permission)   { runId, columns, rows, totals, … }
 *                               `<key>.export` GET  /api/v1/reports/<key>/export   (permission)   CSV cùng tham số + bằng chứng
 *   core.reports.list  GET /api/v1/reports    (đăng nhập) báo cáo người xem có quyền chạy.
 * Chưa có ở v1: PDF / Excel theo mẫu in, chạy nền + chuông, đệm kết quả (invalidateOn), biểu đồ (màn ở web-shell).
 */
import { createHash, randomUUID } from 'node:crypto';
import { z } from 'zod';
import { defineAction, type ActionContext, type AnyActionDef } from './actions.js';
import type { Permission } from './auth.js';
import { writeAudit } from './audit.js';
import type { Db } from '../db/client.js';
import { Errors } from './errors.js';

export type Measure = 'sum' | 'count' | 'min' | 'max';
/** Số đo: viết ngắn `'sum'` (gộp chính cột cùng tên) hoặc `{ op, of }` (gộp cột `of` — vd tổng và lớn nhất của cùng một cột). */
export type MeasureDef = Measure | { op: Measure; of: string };
const opOf = (m: MeasureDef): Measure => (typeof m === 'string' ? m : m.op);
const colOf = (name: string, m: MeasureDef): string => (typeof m === 'string' ? name : m.of);
export type ReportRow = Record<string, unknown>;
export interface ReportSourceCtx { tx: Db; tenantId: string; /** Chi nhánh của vai (null = không giới hạn; [] = không thấy gì) — app PHẢI áp vào truy vấn. */ branchScope: readonly string[] | null }
export interface ReportDef<P extends z.ZodObject = z.ZodObject> {
  /** `<module>.<tên>` */
  key: string;
  label: string;
  permission: Permission;
  params: P;
  source(ctx: ReportSourceCtx, params: z.infer<P>): Promise<ReportRow[]>;
  /** Cột nhóm được (chữ / mã / ngày). */
  dimensions: string[];
  /** Cột số và cách gộp. `sum` / `min` / `max` nhận số nguyên hoặc chuỗi thập phân; `count` đếm dòng. */
  measures: Record<string, MeasureDef>;
  labels?: Record<string, string>;
  /** Nhấp một ô chiều ⇒ màn danh sách nguồn đã lọc sẵn. */
  drill?: Record<string, (row: ReportRow) => { screen: string; filter: Record<string, unknown> } | null>;
  /** Trần số dòng nguồn (mặc định 100 000) — quá thì báo lỗi rõ thay vì làm treo máy. */
  maxSourceRows?: number;
}

// ── số thập phân chính xác (BigInt theo số chữ số lẻ lớn nhất) ────────────────────────
const DEC_RE = /^-?\d{1,30}(\.\d{1,12})?$/;
interface Dec { int: bigint; scale: number }
function toDec(v: unknown, where: string): Dec | null {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'bigint') return { int: v, scale: 0 };
  if (typeof v === 'number') {
    if (!Number.isSafeInteger(v)) throw new Error(`${where}: số có phần lẻ phải là chuỗi thập phân (R-MONEY), nhận ${v}`);
    return { int: BigInt(v), scale: 0 };
  }
  const s = String(v).trim();
  if (!DEC_RE.test(s)) throw new Error(`${where}: "${s.slice(0, 40)}" không phải số thập phân`);
  const [i, f = ''] = s.replace('-', '').split('.');
  const mag = BigInt(i! + f);
  return { int: s.startsWith('-') ? -mag : mag, scale: f.length };
}
const rescale = (d: Dec, scale: number): bigint => d.int * 10n ** BigInt(scale - d.scale);
function decToString(d: Dec): string {
  const neg = d.int < 0n; const s = (neg ? -d.int : d.int).toString().padStart(d.scale + 1, '0');
  const out = d.scale ? `${s.slice(0, -d.scale)}.${s.slice(-d.scale)}` : s;
  return neg ? `-${out}` : out;
}
function fold(op: Measure, acc: Dec | null, v: Dec): Dec {
  if (!acc) return v;
  const sc = Math.max(acc.scale, v.scale); const a = rescale(acc, sc); const b = rescale(v, sc);
  if (op === 'sum') return { int: a + b, scale: sc };
  if (op === 'min') return { int: a < b ? a : b, scale: sc };
  return { int: a > b ? a : b, scale: sc };
}
/** Gộp các dòng theo `groupBy` (thứ tự ổn định theo khoá nhóm). Hàm thuần — test trực tiếp. */
export function aggregate(rows: readonly ReportRow[], groupBy: readonly string[], measures: Record<string, MeasureDef>): { rows: ReportRow[]; totals: ReportRow } {
  const groups = new Map<string, { dims: ReportRow; acc: Record<string, Dec | null>; n: number }>();
  const total: Record<string, Dec | null> = {}; let totalN = 0;
  rows.forEach((r, idx) => {
    const k = JSON.stringify(groupBy.map((d) => r[d] ?? null));
    let g = groups.get(k);
    if (!g) { g = { dims: Object.fromEntries(groupBy.map((d) => [d, r[d] ?? null])), acc: {}, n: 0 }; groups.set(k, g); }
    g.n++; totalN++;
    for (const [m, md] of Object.entries(measures)) {
      const op = opOf(md);
      if (op === 'count') continue;
      const v = toDec(r[colOf(m, md)], `dòng ${idx + 1}, cột ${colOf(m, md)}`);
      if (v === null) continue;
      g.acc[m] = fold(op, g.acc[m] ?? null, v); total[m] = fold(op, total[m] ?? null, v);
    }
  });
  const out = (acc: Record<string, Dec | null>, n: number) => Object.fromEntries(Object.entries(measures).map(([m, md]) => [m, opOf(md) === 'count' ? n : acc[m] ? decToString(acc[m]!) : null]));
  const sorted = [...groups.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([, g]) => ({ ...g.dims, ...out(g.acc, g.n) }));
  return { rows: sorted, totals: out(total, totalN) };
}

const KEY_RE = /^[a-z][a-z0-9-]*(\.[a-z][a-z0-9-]*)+$/; // khớp mã action <module>.<tên>.run (không gạch dưới)
const COL_RE = /^[a-z][a-z0-9_]{0,39}$/;
const reports = new Map<string, ReportDef>();
export const listReportDefs = (): ReportDef[] => [...reports.values()].sort((a, b) => a.key.localeCompare(b.key));

const csvCell = (v: unknown): string => {
  const s = v === null || v === undefined ? '' : String(v);
  const safe = /^[=+\-@\t\r]/.test(s) && !/^-?\d/.test(s) ? `'${s}` : s; // chặn công thức khi mở bằng bảng tính
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

export function defineReport<P extends z.ZodObject>(def: ReportDef<P>): { run: AnyActionDef; export: AnyActionDef; def: ReportDef<P> } {
  const bad: string[] = [];
  if (!KEY_RE.test(def.key)) bad.push(`key "${def.key}" phải dạng <module>.<tên> (chữ thường, số, -; không gạch dưới)`);
  if (!def.label?.trim()) bad.push('thiếu label');
  const cols = [...def.dimensions, ...Object.keys(def.measures)];
  for (const c of cols) if (!COL_RE.test(c)) bad.push(`cột "${c}" sai khuôn (chữ thường, số, _)`);
  if (new Set(cols).size !== cols.length) bad.push('một cột vừa là chiều vừa là số đo');
  for (const [m, md] of Object.entries(def.measures)) {
    if (!['sum', 'count', 'min', 'max'].includes(opOf(md))) bad.push(`số đo ${m}: "${opOf(md)}" không hỗ trợ`);
    if (typeof md !== 'string' && !COL_RE.test(md.of)) bad.push(`số đo ${m}: of "${md.of}" sai khuôn`);
  }
  for (const d of Object.keys(def.drill ?? {})) if (!def.dimensions.includes(d)) bad.push(`drill "${d}" không phải chiều`);
  if (bad.length) throw new Error(`defineReport ${def.key}: ${bad.join('; ')}`);
  if (reports.has(def.key) && reports.get(def.key) !== def) throw new Error(`Báo cáo ${def.key} khai hai lần`);
  reports.set(def.key, def as unknown as ReportDef);

  const max = def.maxSourceRows ?? 100_000;
  const Input = def.params.extend({ groupBy: z.union([z.string(), z.array(z.string())]).optional() });
  const path = `/api/v1/reports/${def.key}`;
  async function compute(ctx: ActionContext, input: Record<string, unknown>) {
    const { groupBy: gb, ...p } = input as { groupBy?: string | string[] } & Record<string, unknown>;
    const groupBy = gb === undefined ? def.dimensions : (Array.isArray(gb) ? gb : gb.split(',')).filter(Boolean);
    for (const d of groupBy) if (!def.dimensions.includes(d)) throw Errors.validation(`"${d}" không phải chiều của báo cáo ${def.label}`, { field: 'groupBy' });
    const params = def.params.parse(p);
    const src = await def.source({ tx: ctx.data.tx as Db, tenantId: ctx.tenant.id, branchScope: ctx.branchScope }, params as z.infer<P>);
    if (src.length > max) throw Errors.validation(`Báo cáo ${def.label} có ${src.length} dòng nguồn, quá ${max}: thu hẹp tham số`, { field: 'params' });
    let agg: ReturnType<typeof aggregate>;
    try { agg = aggregate(src, groupBy, def.measures); }
    catch (e) { throw Errors.validation(`Báo cáo ${def.label}: ${(e as Error).message}`); }
    const queryHash = `sha256:${createHash('sha256').update(JSON.stringify({ key: def.key, params, groupBy })).digest('hex').slice(0, 32)}`;
    const runId = randomUUID();
    // lineage: mỗi lần chạy một dòng nhật ký (không chép số liệu) — tệp xuất mang mã lần chạy
    await writeAudit(ctx.data.tx as Db, { tenantId: ctx.tenant.id, actor: ctx.actor.id, action: 'report.run', objectType: 'report', objectId: def.key,
      after: { runId, params, groupBy, rowCount: agg.rows.length, sourceRows: src.length, queryHash } });
    return { groupBy, params, agg, queryHash, runId, sourceRows: src.length };
  }
  const columns = () => cols.map((c) => ({ field: c, label: def.labels?.[c] ?? c, kind: def.dimensions.includes(c) ? 'dimension' as const : 'measure' as const }));
  const run = defineAction({
    id: `${def.key}.run`, title: `Báo cáo: ${def.label}`, permission: def.permission, effect: 'read', idempotency: 'natural',
    input: Input as unknown as z.ZodObject,
    output: z.object({ report: z.string(), runId: z.string(), queryHash: z.string(), at: z.string(), groupBy: z.array(z.string()), params: z.record(z.string(), z.unknown()),
      columns: z.array(z.object({ field: z.string(), label: z.string(), kind: z.enum(['dimension', 'measure']) })),
      rows: z.array(z.record(z.string(), z.unknown())), totals: z.record(z.string(), z.unknown()), sourceRows: z.number() }),
    expose: { http: { method: 'GET', path }, mcp: true, ai: 'read' },
    async handler(ctx, input) {
      const r = await compute(ctx, input as Record<string, unknown>);
      const rows = r.agg.rows.map((row) => {
        const drill = Object.fromEntries(Object.entries(def.drill ?? {}).filter(([d]) => r.groupBy.includes(d)).map(([d, f]) => [d, f(row)]).filter(([, v]) => v));
        return Object.keys(drill).length ? { ...row, __drill: drill } : row;
      });
      return { report: def.key, runId: r.runId, queryHash: r.queryHash, at: new Date().toISOString(), groupBy: r.groupBy, params: r.params as Record<string, unknown>,
        columns: columns().filter((c) => c.kind === 'measure' || r.groupBy.includes(c.field)), rows, totals: r.agg.totals, sourceRows: r.sourceRows };
    },
  });
  const exp = defineAction({
    id: `${def.key}.export`, title: `Xuất báo cáo: ${def.label}`, permission: def.permission, effect: 'write', idempotency: 'natural', sideEffects: ['analysis'],
    input: Input as unknown as z.ZodObject,
    output: z.object({ filename: z.string(), contentType: z.string(), content: z.string(), runId: z.string(), rowCount: z.number() }),
    expose: { http: { method: 'GET', path: `${path}/export` }, mcp: false, ai: 'deny' },
    evidence: { objectType: 'report', objectId: () => def.key },
    async handler(ctx, input) {
      const r = await compute(ctx, input as Record<string, unknown>);
      const cs = columns().filter((c) => c.kind === 'measure' || r.groupBy.includes(c.field));
      const lines = [cs.map((c) => csvCell(c.label)).join(','), ...r.agg.rows.map((row) => cs.map((c) => csvCell(row[c.field])).join(',')),
        cs.map((c, i) => csvCell(i === 0 && c.kind === 'dimension' ? 'Tổng' : c.kind === 'measure' ? r.agg.totals[c.field] : '')).join(',')];
      ctx.evidence.note('runId', r.runId); ctx.evidence.note('queryHash', r.queryHash); ctx.evidence.note('rows', r.agg.rows.length);
      return { filename: `${def.key}-${r.runId.slice(0, 8)}.csv`, contentType: 'text/csv; charset=utf-8', content: '﻿' + lines.join('\r\n') + '\r\n', runId: r.runId, rowCount: r.agg.rows.length };
    },
  });
  return { run, export: exp, def };
}

export const reportsListAction = defineAction({
  id: 'core.reports.list', title: 'Báo cáo được chạy', permission: 'documents:read', effect: 'read', idempotency: 'natural',
  input: z.object({}),
  output: z.object({ items: z.array(z.object({ key: z.string(), label: z.string(), dimensions: z.array(z.string()), measures: z.record(z.string(), z.string()), path: z.string() })) }),
  expose: { http: { method: 'GET', path: '/api/v1/reports' }, mcp: true, ai: 'read' },
  async handler(ctx) {
    return { items: listReportDefs().filter((r) => ctx.can(r.permission)).map((r) => ({ key: r.key, label: r.label, dimensions: r.dimensions, measures: Object.fromEntries(Object.entries(r.measures).map(([m, md]) => [m, typeof md === 'string' ? md : `${md.op}(${md.of})`])), path: `/api/v1/reports/${r.key}` })) };
  },
});
export const REPORT_ACTIONS: readonly AnyActionDef[] = [reportsListAction] as AnyActionDef[];
