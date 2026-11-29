// [2026-11-29 02:12 PM Johnny Chu - Chu Hoàng Anh] S005-F3-2 — web-shell lớp model (thuần, không React; ADR-0005): URL ↔ trạng thái danh sách theo bizcity_list@1,
// chip lọc, kiểm form theo metadata (cùng luật máy chủ, câu báo có "Cách sửa"), ánh xạ lỗi máy chủ về ô. Chỉ nhận trường / phép có trong metadata màn.
/**
 * Kiểu metadata khớp đầu ra `screenMeta` của `@bizcity/platform/entity/screen` (core.meta.screens). Web-shell không import platform (PHASE-005 · 10 §3):
 * kiểu chép ở đây; đổi khuôn metadata ⇒ đổi cả hai nơi (test so khuôn ở platform/test/web-shell.test.mjs).
 */
export type FieldKind = 'text' | 'code' | 'number' | 'money' | 'bool' | 'enum' | 'date';
export interface FieldMeta { name: string; kind: FieldKind; label: string; required: boolean; values?: string[]; max?: number; min?: number; default?: unknown; storage?: string }
export interface ActionMeta { verb: string; id: string; label: string; effect: 'read' | 'write'; permission: string }
// [2026-11-29 02:28 PM Johnny Chu - Chu Hoàng Anh] S005-F3-3 — màn chứng từ: kind, list.fixed (lọc sẵn loại), detail.document (workflow, ghi chú, nhãn trạng thái)
export interface ScreenMeta {
  kind?: 'entity' | 'document';
  key: string; entity: string; class: string; label: string; views: ('list' | 'form' | 'detail')[];
  list: null | {
    action: string;
    /** Bộ lọc cố định của màn (vd f.doc_type.eq) — luôn gửi kèm, không hiện chip. */
    fixed?: Record<string, string>;
    columns: { name: string; label: string; type: string; sort?: boolean }[];
    search: string[];
    filters: { name: string; label: string; type: string; ops: string[]; values?: string[] }[];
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
export function filterChips(meta: ScreenMeta, st: ListState) {
  return st.filters.map((f) => {
    const label = meta.list?.filters.find((x) => x.name === f.field)?.label ?? f.field;
    const value = f.op === 'null' ? (f.value === 'true' ? '' : 'có giá trị') : f.op === 'between' ? f.value.replace('..', ' – ') : f.value.split(',').join(', ');
    return { ...f, text: `${label} ${OP_TEXT[f.op] ?? f.op} ${value}`.trim(), without: { ...st, filters: st.filters.filter((x) => x !== f), cursor: '' } };
  });
}

/** Kiểm form phía trình duyệt theo metadata — cùng luật máy chủ (bắt buộc, độ dài, khoảng số, enum, ngày); câu báo kèm cách sửa. */
export function validateForm(fields: FieldMeta[], values: Record<string, unknown>): Record<string, string> {
  const err: Record<string, string> = {};
  for (const f of fields) {
    const v = values[f.name];
    const empty = v === undefined || v === null || (typeof v === 'string' && v.trim() === '');
    if (empty) { if (f.required) err[f.name] = `${f.label} bắt buộc — Cách sửa: nhập ${f.label.toLowerCase()}`; continue; }
    if (['number', 'money'].includes(f.kind)) {
      const n = Number(v);
      if (!Number.isFinite(n)) { err[f.name] = `${f.label} phải là số — Cách sửa: chỉ nhập chữ số`; continue; }
      if (f.min !== undefined && n < f.min) err[f.name] = `${f.label} nhỏ nhất là ${f.min} — Cách sửa: nhập từ ${f.min} trở lên`;
      else if (f.max !== undefined && n > f.max) err[f.name] = `${f.label} lớn nhất là ${f.max} — Cách sửa: nhập không quá ${f.max}`;
      continue;
    }
    if (f.kind === 'enum' && !f.values?.includes(String(v))) { err[f.name] = `${f.label} không có giá trị "${String(v)}" — Cách sửa: chọn trong danh sách`; continue; }
    if (f.kind === 'date' && !/^\d{4}-\d{2}-\d{2}$/.test(String(v))) { err[f.name] = `${f.label} sai ngày — Cách sửa: nhập dạng YYYY-MM-DD`; continue; }
    if (['text', 'code'].includes(f.kind) && f.max !== undefined && String(v).trim().length > f.max) err[f.name] = `${f.label} dài quá ${f.max} ký tự — Cách sửa: rút gọn`;
  }
  return err;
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
