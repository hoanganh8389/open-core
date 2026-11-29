// [2026-11-29 02:12 PM Johnny Chu - Chu Hoàng Anh] S005-F3-2 — web-shell lớp hiện (ADR-0005): ListScreen / FormSheet / DetailScreen / ScreenRenderer vẽ từ metadata
// defineScreen (mockup f1 danh sách, f3 tấm form, f2 chi tiết). Mọi đọc / ghi qua `call(actionId, input)` của app; không fetch, không router riêng — trạng thái
// danh sách nằm trên URL (`search`, `onSearch`). className tiền tố `bz-` để app gắn CSS / token bizcity_ux@1.
import { useEffect, useState, type ReactElement } from 'react';
import { filterChips, listInput, listUrl, parseListUrl, serverErrors, validateForm, viewState, type FieldMeta, type ScreenMeta, type ViewState } from './model.js';

export type Call = (actionId: string, input: Record<string, unknown>) => Promise<any>;
type Err = { code?: string; message?: string; details?: { field?: string; issues?: { path?: (string | number)[]; message: string }[]; remedy?: { hint?: string } } } | null;

function StateBox({ state, error, empty }: { state: ViewState; error?: Err; empty?: string }): ReactElement | null {
  if (state === 'loading') return <div className="bz-state bz-loading" role="status">Đang tải…</div>;
  if (state === 'forbidden') return <div className="bz-state bz-forbidden" role="alert">Bạn chưa có quyền xem mục này — nhờ quản trị cấp quyền.</div>;
  if (state === 'error') return <div className="bz-state bz-error" role="alert">{error?.message ?? 'Có lỗi'}{error?.details?.remedy?.hint ? ` — Cách sửa: ${error.details.remedy.hint}` : ''}</div>;
  if (state === 'empty') return <div className="bz-state bz-empty">{empty ?? 'Chưa có dữ liệu'}</div>;
  return null;
}

const show = (v: unknown, type?: string): string => (v == null ? '' : type === 'money' || type === 'number' ? Number(v).toLocaleString('vi-VN') : typeof v === 'boolean' ? (v ? 'Có' : 'Không') : String(v));

export interface ListProps {
  meta: ScreenMeta; call: Call; search: string; onSearch: (search: string) => void;
  /** Dữ liệu sẵn (render lần đầu / máy chủ); có thì không gọi action ở lần đầu. */
  initial?: { rows: Record<string, unknown>[]; next?: string | null; total?: number } | { error: Err };
  onOpen?: (id: string) => void; onCreate?: () => void; onExported?: (file: { filename?: string; content?: string; format: string }) => void;
}
export function ListScreen({ meta, call, search, onSearch, initial, onOpen, onCreate, onExported }: ListProps): ReactElement {
  const st = parseListUrl(search, meta);
  const first = initial && 'rows' in initial ? initial : null;
  const [rows, setRows] = useState<Record<string, unknown>[] | null>(first?.rows ?? null);
  const [next, setNext] = useState<string | null>(first?.next ?? null);
  const [error, setError] = useState<Err>(initial && 'error' in initial ? initial.error : null);
  const [picked, setPicked] = useState<string[]>([]);
  const key = listUrl(st);
  useEffect(() => {
    if (initial && key === listUrl(parseListUrl(search, meta))) return; // lần đầu đã có dữ liệu
    let live = true;
    setRows(null); setError(null);
    call(meta.list!.action, listInput(st)).then((r) => { if (live) { setRows(r?.data ?? []); setNext(r?.meta?.nextCursor ?? null); } }, (e) => { if (live) setError(e); });
    return () => { live = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!meta.list) return <StateBox state="error" error={{ message: 'Màn này không có danh sách' }} />;
  const state = viewState({ rows, error });
  const create = meta.actions.find((a) => a.verb === 'create');
  return (
    <section className="bz-list" aria-label={meta.label}>
      <header className="bz-toolbar">
        <h1>{meta.label}</h1>
        {meta.list.search.length > 0 && (
          <input className="bz-search" type="search" placeholder={`Tìm ${meta.list.search.map((n) => meta.list!.columns.find((c) => c.name === n)?.label ?? n).join(', ').toLowerCase()}…`}
            defaultValue={st.q} onKeyDown={(e) => { if (e.key === 'Enter') onSearch(listUrl({ ...st, q: (e.target as HTMLInputElement).value, cursor: '' })); }} />
        )}
        {meta.export && meta.export.formats.map((f) => (
          <button key={f} type="button" className="bz-export" onClick={() => call(meta.export!.action, { ...listInput(st), format: f }).then((r) => onExported?.({ ...r, format: f }), setError)}>Xuất {f.toUpperCase()}</button>
        ))}
        {create && <button type="button" className="bz-primary" onClick={() => onCreate?.()}>+ {create.label}</button>}
      </header>
      <div className="bz-chips">
        {filterChips(meta, st).map((c) => (
          <span key={`${c.field}.${c.op}`} className="bz-chip">{c.text}<button type="button" aria-label={`Bỏ lọc ${c.text}`} onClick={() => onSearch(listUrl(c.without))}>✕</button></span>
        ))}
      </div>
      {picked.length > 0 && meta.bulk.length > 0 && (
        <div className="bz-bulk">{picked.length} đã chọn · {meta.bulk.map((b) => (
          <button key={b.id} type="button" onClick={() => Promise.all(picked.map((id) => call(b.id, { id }))).then(() => { setPicked([]); onSearch(listUrl({ ...st, cursor: '' })); }, setError)}>{b.label}</button>
        ))}</div>
      )}
      <StateBox state={state} error={error} empty={`Chưa có ${meta.label.toLowerCase()}`} />
      {state === 'ready' && (
        <table className="bz-table">
          <thead><tr>
            {meta.bulk.length > 0 && <th />}
            {meta.list.columns.map((c) => {
              const s = st.sort.find((x) => x.field === c.name);
              return <th key={c.name}>{c.sort
                ? <button type="button" onClick={() => onSearch(listUrl({ ...st, cursor: '', sort: [{ field: c.name, dir: s?.dir === 'asc' ? 'desc' : 'asc' }] }))}>{c.label}{s ? (s.dir === 'asc' ? ' ↑' : ' ↓') : ''}</button>
                : c.label}</th>;
            })}
          </tr></thead>
          <tbody>{rows!.map((r) => {
            const id = String(r.id ?? '');
            return <tr key={id} onClick={() => onOpen?.(id)}>
              {meta.bulk.length > 0 && <td><input type="checkbox" aria-label={`Chọn ${id}`} checked={picked.includes(id)} onClick={(e) => e.stopPropagation()}
                onChange={(e) => setPicked(e.target.checked ? [...picked, id] : picked.filter((x) => x !== id))} /></td>}
              {meta.list!.columns.map((c) => <td key={c.name} className={`bz-col-${c.type}`}>{show(r[c.name], c.type)}</td>)}
            </tr>;
          })}</tbody>
        </table>
      )}
      {next && <button type="button" className="bz-more" onClick={() => onSearch(listUrl({ ...st, cursor: next }))}>Tải thêm</button>}
    </section>
  );
}

function Input({ f, value, onChange }: { f: FieldMeta; value: unknown; onChange: (v: unknown) => void }): ReactElement {
  if (f.kind === 'enum') return <select id={`bz-f-${f.name}`} value={String(value ?? '')} onChange={(e) => onChange(e.target.value)}><option value="" />{f.values!.map((v) => <option key={v} value={v}>{v}</option>)}</select>;
  if (f.kind === 'bool') return <input id={`bz-f-${f.name}`} type="checkbox" checked={!!value} onChange={(e) => onChange(e.target.checked)} />;
  const type = ['number', 'money'].includes(f.kind) ? 'number' : f.kind === 'date' ? 'date' : 'text';
  return <input id={`bz-f-${f.name}`} type={type} value={value == null ? '' : String(value)} maxLength={f.max} onChange={(e) => onChange(e.target.value)} />;
}

export interface FormProps {
  meta: ScreenMeta; call: Call; mode: 'create' | 'edit'; id?: string; initialValues?: Record<string, unknown>;
  onDone?: (row: Record<string, unknown>) => void; onClose?: () => void;
}
export function FormSheet({ meta, call, mode, id, initialValues, onDone, onClose }: FormProps): ReactElement {
  const fields = meta.form?.fields ?? [];
  const defaults = Object.fromEntries(fields.filter((f) => f.default !== undefined).map((f) => [f.name, f.default]));
  const [values, setValues] = useState<Record<string, unknown>>({ ...defaults, ...initialValues });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const action = meta.actions.find((a) => a.verb === (mode === 'create' ? 'create' : 'update'));
  const title = mode === 'create' ? `Thêm ${meta.label.toLowerCase()}` : `Sửa ${meta.label.toLowerCase()}`;
  const submit = () => {
    const local = validateForm(fields, values);
    setErrors(local);
    if (Object.keys(local).length || !action) return;
    setBusy(true);
    const input = Object.fromEntries(Object.entries(values).filter(([, v]) => v !== '' && v !== undefined));
    call(action.id, mode === 'edit' ? { ...input, id } : input).then((r) => { setBusy(false); onDone?.(r); }, (e) => { setBusy(false); setErrors(serverErrors(e ?? {})); });
  };
  return (
    <aside className="bz-sheet" role="dialog" aria-label={title} onKeyDown={(e) => { if (e.key === 'Escape') onClose?.(); }}>
      <header><h2>{title}</h2><span className="bz-hint">Esc để đóng</span></header>
      {!action && <div className="bz-state bz-forbidden" role="alert">Bạn chưa có quyền {mode === 'create' ? 'thêm' : 'sửa'} — nhờ quản trị cấp quyền.</div>}
      {errors._form && <div className="bz-state bz-error" role="alert">{errors._form}</div>}
      <div className="bz-fields">{fields.map((f) => (
        <div key={f.name} className={`bz-field${errors[f.name] ? ' bz-invalid' : ''}`}>
          <label htmlFor={`bz-f-${f.name}`}>{f.label}{f.required ? ' *' : ''}</label>
          <Input f={f} value={values[f.name]} onChange={(v) => setValues({ ...values, [f.name]: v })} />
          {errors[f.name] && <p className="bz-field-error" role="alert">{errors[f.name]}</p>}
        </div>
      ))}</div>
      <footer><button type="button" onClick={() => onClose?.()}>Huỷ</button><button type="button" className="bz-primary" disabled={busy || !action} onClick={submit}>{title}</button></footer>
    </aside>
  );
}

export interface DetailProps { meta: ScreenMeta; call: Call; id: string; initial?: Record<string, unknown> | { error: Err }; onEdit?: () => void }
export function DetailScreen({ meta, call, id, initial, onEdit }: DetailProps): ReactElement {
  const [row, setRow] = useState<Record<string, unknown> | null>(initial && !('error' in initial) ? initial : null);
  const [error, setError] = useState<Err>(initial && 'error' in initial ? (initial.error as Err) : null);
  useEffect(() => {
    if (initial) return;
    let live = true;
    call(meta.detail!.action, { id }).then((r) => { if (live) setRow(r); }, (e) => { if (live) setError(e); });
    return () => { live = false; };
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  const state = viewState({ rows: row ? [row] : null, error });
  if (state !== 'ready') return <StateBox state={state} error={error} />;
  const edit = meta.actions.find((a) => a.verb === 'update');
  const fields = meta.form?.fields ?? meta.list?.columns.map((c) => ({ name: c.name, label: c.label, kind: c.type as FieldMeta['kind'], required: false })) ?? [];
  return (
    <section className="bz-detail" aria-label={`${meta.label} ${id}`}>
      <header><h1>{String(row!.code ?? row!.name ?? id)}</h1>{row!.archived ? <span className="bz-badge">Đã lưu trữ</span> : null}
        {edit && !row!.archived && <button type="button" onClick={() => onEdit?.()}>{edit.label}</button>}
        {meta.actions.filter((a) => !['create', 'update'].includes(a.verb)).map((a) => <button key={a.id} type="button" onClick={() => call(a.id, { id }).then(setRow, setError)}>{a.label}</button>)}
      </header>
      <dl className="bz-info">{fields.map((f) => <div key={f.name}><dt>{f.label}</dt><dd>{show(row![f.name], f.kind)}</dd></div>)}</dl>
      {meta.detail?.activities && <aside className="bz-activities" aria-label="Hoạt động">Hoạt động</aside>}
    </section>
  );
}

/** Tuyến của một màn — app giữ trên URL (R-ROUTE): view + id + chuỗi lọc danh sách. */
export interface ScreenRoute { view: 'list' | 'form' | 'detail'; id?: string; search?: string }
export function ScreenRenderer({ meta, call, route, onRoute }: { meta: ScreenMeta; call: Call; route: ScreenRoute; onRoute: (r: ScreenRoute) => void }): ReactElement {
  const back = () => onRoute({ view: 'list', search: route.search ?? '' });
  if (route.view === 'form' && meta.form) {
    return <FormSheet meta={meta} call={call} mode={route.id ? 'edit' : 'create'} id={route.id} onClose={back} onDone={(r) => onRoute({ view: 'detail', id: String(r.id), search: route.search })} />;
  }
  if (route.view === 'detail' && meta.detail && route.id) return <DetailScreen meta={meta} call={call} id={route.id} onEdit={() => onRoute({ view: 'form', id: route.id, search: route.search })} />;
  return <ListScreen meta={meta} call={call} search={route.search ?? ''} onSearch={(s) => onRoute({ view: 'list', search: s })}
    onOpen={meta.detail ? (id) => onRoute({ view: 'detail', id, search: route.search }) : undefined} onCreate={() => onRoute({ view: 'form', search: route.search })} />;
}
