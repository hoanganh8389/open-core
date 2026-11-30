// [2026-11-29 02:12 PM Johnny Chu - Chu Hoàng Anh] S005-F3-2 — web-shell lớp model (thuần, không React; ADR-0005): URL ↔ trạng thái danh sách theo bizcity_list@1,
// chip lọc, kiểm form theo metadata (cùng luật máy chủ, câu báo có "Cách sửa"), ánh xạ lỗi máy chủ về ô. Chỉ nhận trường / phép có trong metadata màn.
/**
 * Kiểu metadata khớp đầu ra `screenMeta` của `@bizcity/platform/entity/screen` (core.meta.screens). Web-shell không import platform (PHASE-005 · 10 §3):
 * kiểu chép ở đây; đổi khuôn metadata ⇒ đổi cả hai nơi (test so khuôn ở platform/test/web-shell.test.mjs).
 */
// [2026-11-30 07:10 PM Johnny Chu - Chu Hoàng Anh] S007-V-2 — kiểu ref (S005-F1-2, PHASE-005 · 40 §2b)
export type FieldKind = 'text' | 'code' | 'number' | 'money' | 'bool' | 'enum' | 'date' | 'ref';
// [2026-11-30 07:10 PM Johnny Chu - Chu Hoàng Anh] S007-V-2 — tham chiếu: ô chọn gọi list với q + cursor, hiện nhãn qua get
export interface RefMeta { entity: string; list: string; get: string; value: string; display: string }
// [2026-11-30 06:58 PM Johnny Chu - Chu Hoàng Anh] S007-V-2 — scale: số chữ số lẻ của number / money (lõi gửi khi có)
import { fieldKind } from './field-kinds.js';
export interface FieldMeta { name: string; kind: FieldKind; label: string; required: boolean; values?: string[]; max?: number; min?: number; scale?: number; default?: unknown; storage?: string;
  /** enum: nhãn hiển thị của từng mã (gửi lên vẫn là mã). */ valueLabels?: Record<string, string>;
  /** kind = ref. */ ref?: RefMeta;
  /** Cờ theo người xem (máy chủ tính): giá trị đã che · không ghi được. */ masked?: boolean; readOnly?: boolean }
export interface ActionMeta { verb: string; id: string; label: string; effect: 'read' | 'write'; permission: string }
// [2026-11-29 02:28 PM Johnny Chu - Chu Hoàng Anh] S005-F3-3 — màn chứng từ: kind, list.fixed (lọc sẵn loại), detail.document (workflow, ghi chú, nhãn trạng thái)
export interface ScreenMeta {
  kind?: 'entity' | 'document';
  key: string; entity: string; class: string; label: string; views: ('list' | 'form' | 'detail')[];
  list: null | {
    action: string;
    /** Bộ lọc cố định của màn (vd f.doc_type.eq) — luôn gửi kèm, không hiện chip. */
    fixed?: Record<string, string>;
    // [2026-11-30 09:12 PM Johnny Chu - Chu Hoàng Anh] LOI-DA-GAP L-13 — nhãn giá trị enum (lõi #133); thiếu nhãn ⇒ hiện mã
    // [2026-11-30 10:35 PM Johnny Chu - Chu Hoàng Anh] LOI-DA-GAP L-36 — cột tham chiếu: lõi trả nhãn trong dòng (<trường>__display, hợp đồng lane T)
    // [2026-11-30 11:03 PM Johnny Chu - Chu Hoàng Anh] LOI-DA-GAP L-36 — theo #144: ref.field là khoá nhãn trong dòng (null ⇒ hiện id)
    columns: { name: string; label: string; type: string; sort?: boolean; valueLabels?: Record<string, string>; ref?: { entity: string; display: string; field?: string } }[];
    search: string[];
    filters: { name: string; label: string; type: string; ops: string[]; values?: string[]; valueLabels?: Record<string, string> }[];
    defaultSort: { field: string; dir: 'asc' | 'desc' }[];
    archived: boolean;
  };
  form: null | { fields: FieldMeta[]; extension?: { app: string; fields: FieldMeta[] } };
  detail: null | { action: string; activities: boolean; activityList?: string; note?: string | null; document?: { transition: string; note: string; states: Record<string, { label: string; group: string }> } };
  actions: ActionMeta[];
  bulk: ActionMeta[];
  import: ActionMeta | null;
  export: null | { action: string; formats: string[] };
  menu?: { group: string; label: string; order: number };
}

export interface ListFilter { field: string; op: string; value: string }
export interface ListState { q: string; filters: ListFilter[]; sort: { field: string; dir: 'asc' | 'desc' }[]; cursor: string }

/** Đọc trạng thái danh sách từ chuỗi query (`?q=&f.<trường>.<phép>=&sort=-a,b&cursor=`). Trường / phép lạ bị bỏ, trả trong `dropped`. */
export function parseListUrl(search: string, meta: ScreenMeta): ListState & { dropped: string[] } {
  const p = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const list = meta.list;
  const dropped: string[] = [];
  const st: ListState = { q: p.get('q') ?? '', filters: [], sort: [], cursor: p.get('cursor') ?? '' };
  for (const [k, v] of p) {
    const m = /^f\.([a-z][a-z0-9_]*)\.([a-z]+)$/.exec(k);
    if (!m) { if (!['q', 'sort', 'cursor'].includes(k)) dropped.push(k); continue; }
    const f = list?.filters.find((x) => x.name === m[1]);
    if (!f || !f.ops.includes(m[2]!)) { dropped.push(k); continue; }
    st.filters.push({ field: m[1]!, op: m[2]!, value: v });
  }
  for (const s of (p.get('sort') ?? '').split(',').filter(Boolean)) {
    const field = s.replace(/^-/, '');
    if (list?.columns.find((c) => c.name === field)?.sort) st.sort.push({ field, dir: s.startsWith('-') ? 'desc' : 'asc' });
    else dropped.push(`sort:${s}`);
  }
  return { ...st, dropped };
}

/** Chuỗi query chuẩn (thứ tự cố định) — dùng làm URL (F5 về đúng chỗ, gửi link được) và làm khoá đệm. */
export function listUrl(st: ListState): string {
  const p = new URLSearchParams();
  if (st.q) p.set('q', st.q);
  for (const f of [...st.filters].sort((a, b) => `${a.field}.${a.op}`.localeCompare(`${b.field}.${b.op}`))) p.set(`f.${f.field}.${f.op}`, f.value);
  if (st.sort.length) p.set('sort', st.sort.map((s) => (s.dir === 'desc' ? '-' : '') + s.field).join(','));
  if (st.cursor) p.set('cursor', st.cursor);
  const s = p.toString();
  return s ? `?${s}` : '';
}

/** Input cho action danh sách (`<key>.list`): cùng khoá với URL. */
export function listInput(st: ListState): Record<string, string> {
  return Object.fromEntries(new URLSearchParams(listUrl(st).slice(1)));
}

const OP_TEXT: Record<string, string> = { eq: '=', ne: '≠', gt: '>', gte: '≥', lt: '<', lte: '≤', in: 'là', nin: 'không là', prefix: 'bắt đầu', like: 'chứa', between: 'từ', null: 'trống' };
/** Chip lọc hiện trên thanh lọc: "Chiết khấu % ≥ 10", bấm ✕ ⇒ `without`. */
/** Nhãn của một mã enum; không có nhãn ⇒ chính mã. */
export const labelOf = (v: unknown, labels?: Record<string, string>): string => (v == null ? '' : labels?.[String(v)] ?? String(v));

export function filterChips(meta: ScreenMeta, st: ListState) {
  return st.filters.map((f) => {
    const def = meta.list?.filters.find((x) => x.name === f.field);
    const label = def?.label ?? f.field;
    // [2026-11-30 09:12 PM Johnny Chu - Chu Hoàng Anh] LOI-DA-GAP L-13 — chip lọc hiện nhãn giá trị
    const value = f.op === 'null' ? (f.value === 'true' ? '' : 'có giá trị') : f.op === 'between' ? f.value.replace('..', ' – ') : f.value.split(',').map((x) => labelOf(x, def?.valueLabels)).join(', ');
    return { ...f, text: `${label} ${OP_TEXT[f.op] ?? f.op} ${value}`.trim(), without: { ...st, filters: st.filters.filter((x) => x !== f), cursor: '' } };
  });
}

/** Kiểm form phía trình duyệt theo metadata — cùng luật máy chủ (bắt buộc, độ dài, khoảng số, enum, ngày); câu báo kèm cách sửa. */
export function validateForm(fields: FieldMeta[], values: Record<string, unknown>): Record<string, string> {
  const err: Record<string, string> = {};
  for (const f of fields) {
    const v = values[f.name];
    const empty = v === undefined || v === null || (typeof v === 'string' && v.trim() === '');
    // [2026-11-30 07:10 PM Johnny Chu - Chu Hoàng Anh] S007-V-2 — ô chỉ đọc (thiếu quyền ghi / bị che) không kiểm và không gửi — máy chủ giữ giá trị
    if (f.readOnly) continue;
    if (empty) { if (f.required) err[f.name] = `${f.label} bắt buộc — Cách sửa: nhập ${f.label.toLowerCase()}`; continue; }
    // [2026-11-30 06:58 PM Johnny Chu - Chu Hoàng Anh] S007-V-2 — mỗi kiểu tự kiểm qua sổ kiểu trường (số / tiền là chuỗi thập phân, không Number())
    const bad = fieldKind(f.kind).check?.(v, f);
    if (bad) err[f.name] = bad;
  }
  return err;
}

/** Đầu vào gửi lên từ form: bỏ ô rỗng và ô CHỈ ĐỌC (gửi lại giá trị đã che ⇒ máy chủ từ chối cả lệnh FORBIDDEN, lane T xác nhận 2026-11-30). */
// [2026-11-30 07:18 PM Johnny Chu - Chu Hoàng Anh] S007-V-2 — sửa lý do: máy chủ chặn (assertMayWrite), không ghi đè
// [2026-11-30 07:10 PM Johnny Chu - Chu Hoàng Anh] S007-V-2 — không gửi ô readOnly / masked
export function formInput(fields: FieldMeta[], values: Record<string, unknown>): Record<string, unknown> {
  const ro = new Set(fields.filter((f) => f.readOnly || f.masked).map((f) => f.name));
  return Object.fromEntries(Object.entries(values).filter(([k, v]) => !ro.has(k) && v !== '' && v !== undefined));
}

// [2026-11-30 08:33 PM Johnny Chu - Chu Hoàng Anh] LOI-DA-GAP L-28 — thao tác hàng loạt: chạy LẦN LƯỢT từng dòng, ghi kết quả từng dòng (không Promise.all — một dòng lỗi không che dòng khác)
export interface BulkResult { id: string; ok: boolean; code?: string; message?: string }
export async function runBulk(call: (actionId: string, input: Record<string, unknown>) => Promise<unknown>, actionId: string, ids: string[]): Promise<BulkResult[]> {
  const out: BulkResult[] = [];
  for (const id of ids) {
    try { await call(actionId, { id }); out.push({ id, ok: true }); }
    catch (e) { const x = (e ?? {}) as { code?: string; message?: string }; out.push({ id, ok: false, code: x.code, message: x.message }); }
  }
  return out;
}
/** "3 xong · 1 lỗi (CONFLICT: …)" — câu báo sau thao tác hàng loạt. */
export function bulkSummary(results: BulkResult[]): { done: number; failed: BulkResult[]; text: string } {
  const failed = results.filter((r) => !r.ok);
  const done = results.length - failed.length;
  const codes = [...new Set(failed.map((f) => f.code ?? 'INTERNAL_ERROR'))];
  const first = failed[0]?.message;
  return { done, failed, text: failed.length ? `${done} xong · ${failed.length} lỗi (${codes.join(', ')}${first ? `: ${first}` : ''}) — các dòng lỗi vẫn được chọn để làm lại` : `${done} xong` };
}

/** Lỗi máy chủ (`{ code, message, details: { field } }`) ⇒ lỗi theo ô; không gắn được ô thì vào `_form`. */
export function serverErrors(e: { code?: string; message?: string; details?: { field?: string; issues?: { path?: (string | number)[]; message: string }[] } }): Record<string, string> {
  if (e.details?.issues?.length) return Object.fromEntries(e.details.issues.map((i) => [String(i.path?.[0] ?? '_form'), i.message]));
  return { [e.details?.field || '_form']: e.message ?? 'Có lỗi — thử lại' };
}

/** Trạng thái hiển thị của một màn (bốn trạng thái + có dữ liệu, `bizcity_ux@1`). */
export type ViewState = 'loading' | 'empty' | 'error' | 'forbidden' | 'ready';
export function viewState(o: { loading?: boolean; error?: { code?: string } | null; rows?: unknown[] | null }): ViewState {
  if (o.error) return o.error.code === 'FORBIDDEN' || o.error.code === 'UNAUTHORIZED' ? 'forbidden' : 'error';
  if (o.loading || !o.rows) return 'loading';
  return o.rows.length ? 'ready' : 'empty';
}
