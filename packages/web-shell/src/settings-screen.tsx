// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-02 11:57 PM Johnny Chu - Chu Hoàng Anh] S007-V-3 G5 — màn "Cài đặt chung" (mockup f9, chủ duyệt 2026-11-28) vẽ từ sổ cài đặt của lõi (#241, #247):
//   "Đang xem ở bậc" (Đơn vị · Chi nhánh · Cá nhân), nhóm theo miền khoá, mỗi khoá: nhãn, khoá · lớp · bậc ghi đè · căn cứ, giá trị theo kiểu, nguồn giá trị.
//   Bậc Chi nhánh khoá: chưa có nguồn danh sách chi nhánh.
// [2026-12-03 12:21 AM Johnny Chu - Chu Hoàng Anh] S007-V-3 G6 — thêm "Sửa…" / "Lịch sử" theo mockup s1…s4 (chủ duyệt 2026-12-03, Q-S-1…3 theo đề xuất).
//   Dùng kèm <UiKitStyles /> + <SettingsStyles />.
import { useCallback, useEffect, useState, type ReactElement } from 'react';
import type { Call } from './components.js';
import { Badge, Btn, Confirm, Sheet, State, type UiError } from './ui-kit.js';
import { styleEl } from './style-el.js';
import { basisText, editInput, editProblems, editRules, groupSettings, historyRows, parseSettingInput, setError, settingInput, settingNote, settingSourceLabel, settingValueText, settingsError, vnToday,
  type EditDraft, type SettingItem, type SettingSource, type SettingVersion, type SettingView } from './settings-model.js';

export interface SettingsScreenProps {
  call: Call;
  /** Bậc đang xem; app giữ trên URL (R-ROUTE). Thiếu ⇒ màn tự giữ, mặc định "tenant". */
  view?: SettingView; onView?: (v: SettingView) => void;
  /** Đọc sẵn core.settings.values (render máy chủ / test). */
  initial?: { items: SettingItem[] };
  /** Đọc sẵn giá trị bậc cá nhân (key ⇒ { value, source }). */
  initialPersonal?: Record<string, { value: unknown; source: SettingSource }>;
  // [2026-12-03 12:21 AM Johnny Chu - Chu Hoàng Anh] S007-V-3 G6 — ngày "hôm nay" cố định cho test (mặc định giờ Việt Nam)
  today?: string;
}

const VIEWS: { id: SettingView; label: string; lock?: string }[] = [
  { id: 'tenant', label: 'Đơn vị' },
  { id: 'branch', label: 'Chi nhánh', lock: 'Chưa chọn được chi nhánh: lõi chưa có danh sách chi nhánh cho màn này.' },
  { id: 'user', label: 'Cá nhân' },
];

export function SettingsScreen({ call, view: v0, onView, initial, initialPersonal, today }: SettingsScreenProps): ReactElement {
  // [2026-12-03 12:21 AM Johnny Chu - Chu Hoàng Anh] S007-V-3 G6 — sheet sửa / lịch sử của một khoá
  const [edit, setEdit] = useState<SettingItem | null>(null);
  const [hist, setHist] = useState<SettingItem | null>(null);
  const [own, setOwn] = useState<SettingView>(v0 ?? 'tenant');
  const view = v0 ?? own;
  const [data, setData] = useState<{ items: SettingItem[] } | null>(initial ?? null);
  const [err, setErr] = useState<UiError | null>(null);
  const [mine, setMine] = useState<Record<string, { value: unknown; source: SettingSource }> | null>(initialPersonal ?? null);
  const load = useCallback(() => {
    setErr(null); setData(null);
    call('core.settings.values', {}).then((r: { items: SettingItem[] }) => setData(r), (e: unknown) => setErr(settingsError(e)));
  }, [call]);
  useEffect(() => { if (!initial) load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // bậc cá nhân: giá trị hiệu lực cho người đang xem (lõi tự lấy userId của phiên) — mỗi khoá một lần đọc
  useEffect(() => {
    if (view !== 'user' || !data || mine) return;
    Promise.all(data.items.map((i) => call('core.settings.get', { key: i.key }).then((r: { value: unknown; source: SettingSource }) => [i.key, r] as const)))
      .then((pairs) => setMine(Object.fromEntries(pairs)), (e: unknown) => setErr(settingsError(e)));
  }, [view, data, mine, call]);
  const pick = (x: SettingView) => { if (onView) onView(x); else setOwn(x); };

  const head = <header className="bz-set-head"><h3>Cài đặt chung</h3><span className="bz-sp" />
    <div className="bz-set-views" role="tablist" aria-label="Đang xem ở bậc"><small>Đang xem ở bậc</small>
      {VIEWS.map((x) => <button key={x.id} type="button" role="tab" aria-selected={view === x.id} disabled={!!x.lock} title={x.lock} className="bz-set-view" onClick={() => pick(x.id)}>{x.label}</button>)}
    </div></header>;
  if (err) return <div className="bz-set">{head}<State kind={err.code === 'FORBIDDEN' ? 'denied' : 'error'} error={err} action={<Btn onClick={load}>Thử lại</Btn>} /></div>;
  if (!data) return <div className="bz-set">{head}<State kind="loading" title="Đang đọc cài đặt…" /></div>;
  if (data.items.length === 0) return <div className="bz-set">{head}<State kind="empty" title="Chưa có khoá cài đặt nào" desc="Khoá cài đặt do app và lõi khai trong sổ cài đặt (bizcity_settings@1)." /></div>;
  if (view === 'user' && !mine) return <div className="bz-set">{head}<State kind="loading" title="Đang đọc giá trị của bạn…" /></div>;

  return <div className="bz-set" data-view={view}>{head}
    {groupSettings(data.items).map((g) => <section key={g.group} className="bz-card bz-set-group" aria-label={g.label}><h4>{g.label}</h4>
      <dl>{g.items.map((i) => {
        const cur = view === 'user' && mine?.[i.key] ? mine[i.key]! : { value: i.value, source: i.source };
        return <div key={i.key} className="bz-set-row" data-key={i.key}>
          <dt><b>{i.label}</b><small className="bz-mono">{settingNote(i)}</small></dt>
          <dd><span className="bz-set-val">{settingValueText(i.valueType, cur.value)}</span><small data-src={typeof cur.source === 'string' ? cur.source : cur.source.scope}>{settingSourceLabel(cur.source, view)}</small></dd>
          {/* [2026-12-03 12:21 AM Johnny Chu - Chu Hoàng Anh] S007-V-3 G6 — mockup s1: "Sửa…" theo canWrite (thiếu quyền ⇒ khoá, rê chuột thấy quyền cần) + "Lịch sử" */}
          <span className="bz-set-acts">
            {i.canWrite ? <Btn size="sm" onClick={() => setEdit(i)}>Sửa…</Btn>
              : <Btn size="sm" disabled title={`Cần quyền settings:write${i.permission && i.permission !== 'settings:write' ? ` + ${i.permission}` : ''}`}>Sửa…</Btn>}
            <Btn size="sm" onClick={() => setHist(i)}>Lịch sử</Btn></span>
        </div>;
      })}</dl></section>)}
    <p className="bz-hint">Cài đặt sinh từ sổ cài đặt (bizcity_settings@1): mỗi khoá có mô tả, kiểu, lớp A / B / C, bậc được phép. Đổi giá trị = ghi dòng mới có hiệu lực từ ngày, giữ lịch sử.</p>
    {edit && <SettingEditSheet call={call} item={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); setMine(null); load(); }} {...(today ? { today } : {})} />}
    {hist && <SettingHistorySheet call={call} item={hist} onClose={() => setHist(null)} {...(today ? { today } : {})} />}
  </div>;
}

// [2026-12-03 12:21 AM Johnny Chu - Chu Hoàng Anh] S007-V-3 G6 — mockup s1 / s2: sheet "Sửa cài đặt". Ô theo kiểu, Áp cho (đơn vị; chi nhánh khoá kèm lý do), Hiệu lực từ,
//   Lý do (bắt buộc lớp A / B — Q-S-1), Căn cứ (lớp A), Ảnh hưởng (usedBy). Lớp A ⇒ hộp xác nhận nói hậu quả + gõ lại mã khoá (Q-S-2). Lỗi lõi hiện trong sheet.
const rawOf = (valueType: string, v: unknown): unknown => {
  const k = settingInput(valueType).kind;
  if (k === 'string[]') return Array.isArray(v) ? v.join('\n') : '';
  if (k === 'int') return v === null || v === undefined ? '' : String(v);
  if (k === 'enum[]') return Array.isArray(v) ? v : [];
  return v ?? (k === 'bool' ? false : '');
};
export function SettingEditSheet({ call, item, onClose, onSaved, today = vnToday() }: { call: Call; item: SettingItem; onClose: () => void; onSaved: () => void; today?: string }): ReactElement {
  const [d, setD] = useState<EditDraft>({ raw: rawOf(item.valueType, item.value), validFrom: today, reason: '', basis: { doc: '', article: '', clause: '', url: '' } });
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [top, setTop] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const inp = settingInput(item.valueType);
  const rules = editRules(item.class, d.validFrom, today);
  const after = parseSettingInput(item.valueType, d.raw);
  const send = () => {
    setBusy(true); setTop(null);
    call('core.settings.set', editInput(item.key, item, d)).then(() => { setBusy(false); setConfirm(false); onSaved(); },
      (e: unknown) => { const x = setError(e); setBusy(false); setConfirm(false); if (x.field && ['value', 'validFrom', 'reason', 'basis'].includes(x.field)) setErrs({ [x.field]: x.message }); else setTop(x.message); });
  };
  const save = () => { const p = editProblems(item, d, today); setErrs(p); if (Object.keys(p).length) return; if (rules.confirmKey) setConfirm(true); else send(); };
  const set = (patch: Partial<EditDraft>) => { setD({ ...d, ...patch }); setErrs({}); };
  const fieldErr = (k: string) => errs[k] ? <small className="bz-set-err" role="alert">{errs[k]}</small> : null;
  return <>
    <Sheet open title={`Sửa cài đặt · ${item.label}`} busy={busy} error={top} onClose={onClose}
      footer={<><span className="bz-hint bz-sp bz-set-foot">Không sửa phiên bản cũ — lưu là ghi một dòng mới, giữ lịch sử.</span><Btn disabled={busy} onClick={onClose}>Huỷ</Btn>
        <Btn tone="primary" busy={busy} disabled={inp.kind === 'readonly'} onClick={save}>{rules.confirmKey ? 'Lưu phiên bản mới…' : 'Lưu phiên bản mới'}</Btn></>}>
      <div className="bz-set-form">
        <dl className="bz-set-kv"><dt>Khoá</dt><dd className="bz-mono">{item.key}</dd>{item.class && <><dt>Lớp</dt><dd>{item.class} — {CLASS_LABEL[item.class]}</dd></>}
          <dt>Hiện hành</dt><dd><b>{settingValueText(item.valueType, item.value)}</b> <small>{settingSourceLabel(item.source, 'tenant')}</small></dd></dl>
        <label className="bz-set-f">Giá trị mới *
          {inp.kind === 'bool' ? <span className="bz-set-bool">{[true, false].map((b) => <label key={String(b)}><input type="radio" name="bz-set-bool" checked={d.raw === b} onChange={() => set({ raw: b })} disabled={busy} /> {b ? 'Bật' : 'Tắt'}</label>)}</span>
            : inp.kind === 'enum' ? <select value={String(d.raw ?? '')} onChange={(e) => set({ raw: e.target.value })} disabled={busy}>{inp.options.map((o) => <option key={o} value={o}>{o}</option>)}</select>
            : inp.kind === 'enum[]' ? <span className="bz-set-bool">{inp.options.map((o) => { const a = (d.raw as string[]) ?? []; return <label key={o}><input type="checkbox" checked={a.includes(o)} disabled={busy} onChange={(e) => set({ raw: e.target.checked ? [...a, o] : a.filter((x) => x !== o) })} /> {o}</label>; })}</span>
            : inp.kind === 'int' ? <input inputMode="numeric" value={String(d.raw ?? '')} onChange={(e) => set({ raw: e.target.value })} disabled={busy} />
            : inp.kind === 'string[]' ? <textarea rows={4} value={String(d.raw ?? '')} onChange={(e) => set({ raw: e.target.value })} disabled={busy} placeholder="mỗi dòng một giá trị" />
            : inp.kind === 'string' ? <input value={String(d.raw ?? '')} onChange={(e) => set({ raw: e.target.value })} disabled={busy} />
            : <span className="bz-hint">{inp.why}</span>}
          {fieldErr('value')}</label>
        <div className="bz-set-f">Áp cho
          <label className="bz-set-scope"><input type="radio" checked readOnly /> Cả đơn vị</label>
          <label className="bz-set-scope bz-set-locked"><input type="radio" disabled /> Một chi nhánh <small>— {item.scopes.includes('branch') ? 'chưa chọn được: lõi chưa có danh sách chi nhánh cho màn này' : 'khoá này chỉ đặt ở bậc đơn vị'}</small></label></div>
        <label className="bz-set-f">Hiệu lực từ *<input type="date" value={d.validFrom} onChange={(e) => set({ validFrom: e.target.value })} disabled={busy} />
          <small className="bz-hint">{d.validFrom > today ? 'Ngày sau hôm nay ⇒ phiên bản "sắp hiệu lực"; giá trị cũ vẫn áp tới ngày đó.' : d.validFrom < today ? 'Ngày trước hôm nay ⇒ cần lý do.' : 'Hôm nay.'}</small>{fieldErr('validFrom')}</label>
        <label className="bz-set-f">Lý do {rules.reasonRequired ? '*' : <small>(không bắt buộc với lớp {item.class ?? 'này'})</small>}<textarea rows={2} maxLength={500} value={d.reason} onChange={(e) => set({ reason: e.target.value })} disabled={busy} />{fieldErr('reason')}</label>
        {rules.basisRequired && <div className="bz-set-f">Căn cứ pháp lý * <small>(lớp A)</small>
          <span className="bz-set-basis"><input placeholder="Văn bản (vd Thông tư 99/2025/TT-BTC)" value={d.basis.doc} onChange={(e) => set({ basis: { ...d.basis, doc: e.target.value } })} disabled={busy} />
            <input placeholder="Điều" value={d.basis.article} onChange={(e) => set({ basis: { ...d.basis, article: e.target.value } })} disabled={busy} />
            <input placeholder="Khoản" value={d.basis.clause} onChange={(e) => set({ basis: { ...d.basis, clause: e.target.value } })} disabled={busy} /></span>
          <input placeholder="Liên kết văn bản (không bắt buộc)" value={d.basis.url} onChange={(e) => set({ basis: { ...d.basis, url: e.target.value } })} disabled={busy} />{fieldErr('basis')}</div>}
        <p className="bz-set-imp"><b>Ảnh hưởng</b> — {item.usedBy.length ? <>khoá này được đọc ở: {item.usedBy.map((u) => <span key={u.kind + u.ref} className="bz-mono">{u.ref} </span>)}</> : 'sổ cài đặt chưa khai nơi đọc khoá này.'}</p>
      </div>
    </Sheet>
    <Confirm open={confirm} title={`Đổi khoá lớp A: ${item.label}`} busy={busy} typeToConfirm={item.key} confirmLabel="Ghi phiên bản mới"
      consequence={<><b>{settingValueText(item.valueType, item.value)} → {'value' in after ? settingValueText(item.valueType, after.value) : '?'}</b>, hiệu lực từ <b>{dmy(d.validFrom)}</b> cho <b>cả đơn vị</b>. Khoá lớp A ảnh hưởng sổ: phiên bản cũ giữ nguyên trong lịch sử; muốn quay lại phải ghi một phiên bản mới.</>}
      onCancel={() => setConfirm(false)} onConfirm={send} />
  </>;
}
const CLASS_LABEL: Record<string, string> = { A: 'ảnh hưởng sổ', B: 'vận hành', C: 'hiển thị' };
const dmy = (iso: string) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso); return m ? `${m[3]}/${m[2]}/${m[1]}` : iso; };

// [2026-12-03 12:21 AM Johnny Chu - Chu Hoàng Anh] S007-V-3 G6 — mockup s3: sheet "Lịch sử" (core.settings.history), đánh dấu đang áp / sắp hiệu lực, bốn trạng thái
export function SettingHistorySheet({ call, item, onClose, today = vnToday(), initial }: { call: Call; item: SettingItem; onClose: () => void; today?: string; initial?: SettingVersion[] | { error: unknown } }): ReactElement {
  const [res, setRes] = useState<SettingVersion[] | { error: unknown } | null>(initial ?? null);
  const load = useCallback(() => { setRes(null); call('core.settings.history', { key: item.key }).then((r: { items: SettingVersion[] }) => setRes(r.items), (e: unknown) => setRes({ error: e })); }, [call, item.key]);
  useEffect(() => { if (!initial) load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const err = res && !Array.isArray(res) ? settingsError(res.error) : null;
  return <Sheet open title={`Lịch sử · ${item.label}`} onClose={onClose} footer={<><span className="bz-hint bz-sp">Không xoá, không sửa phiên bản — chỉ thêm.</span><Btn onClick={onClose}>Đóng</Btn></>}>
    <p className="bz-hint bz-mono">{item.key}{item.class ? ` · lớp ${item.class}` : ''}</p>
    {res === null ? <State kind="loading" title="Đang đọc lịch sử…" />
      : err ? <State kind={err.code === 'FORBIDDEN' ? 'denied' : 'error'} error={{ ...err, message: err.code === 'FORBIDDEN' ? 'Bạn không có quyền xem lịch sử' : err.message }} action={err.code === 'FORBIDDEN' ? undefined : <Btn onClick={load}>Thử lại</Btn>} />
      : (res as SettingVersion[]).length === 0 ? <State kind="empty" title="Chưa có phiên bản nào" desc={`Đang dùng giá trị mặc định của sổ: ${settingValueText(item.valueType, item.default === null ? null : safeJson(item.default))}.`} />
      : <div className="bz-set-scroll"><table className="bz-set-hist"><thead><tr><th>Phiên bản</th><th>Giá trị</th><th>Hiệu lực từ</th><th>Áp cho</th><th>Người · lúc</th><th>Lý do</th><th>Căn cứ</th></tr></thead>
        <tbody>{historyRows(res as SettingVersion[], today).map((v) => <tr key={`${v.scope}:${v.scopeId}:${v.version}`} data-mark={v.mark ?? undefined}>
          <td>{v.version}{v.mark === 'current' ? <Badge tone="success">đang áp</Badge> : v.mark === 'upcoming' ? <Badge tone="warning">sắp hiệu lực</Badge> : null}</td>
          <td><b>{settingValueText(item.valueType, v.value)}</b></td><td>{dmy(v.validFrom)}</td><td>{v.scope === 'tenant' ? 'Cả đơn vị' : `${v.scope} ${v.scopeId}`}</td>
          <td>{v.by} · {new Date(v.at).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</td><td>{v.reason ?? '—'}</td><td>{basisText(v.basis)}</td></tr>)}</tbody></table></div>}
  </Sheet>;
}
const safeJson = (s: string): unknown => { try { return JSON.parse(s); } catch { return s; } };

/** CSS riêng (chỉ token, không dấu nháy, không mã màu). */
export const SETTINGS_CSS = `
.bz-set{display:grid;gap:var(--space-4);font-family:var(--font-sans);color:var(--foreground);min-width:0}
.bz-set-head{display:flex;flex-wrap:wrap;align-items:center;gap:var(--space-2)}.bz-set-head h3{margin:0}
.bz-set-views{display:flex;flex-wrap:wrap;align-items:center;gap:var(--space-1)}.bz-set-views small{color:var(--muted-foreground);margin-right:var(--space-1)}
.bz-set-view{font:inherit;font-size:var(--fs-sm);padding:var(--space-1) var(--space-3);border:1px solid var(--border);border-radius:var(--radius-sm);background:var(--card);color:var(--foreground);cursor:pointer}
.bz-set-view[aria-selected=true]{background:var(--primary);border-color:var(--primary);color:var(--primary-foreground)}.bz-set-view:disabled{opacity:.5;cursor:not-allowed}
.bz-set-group{display:grid;gap:var(--space-2);padding:var(--space-3) var(--space-4)}.bz-set-group h4{margin:0;font-size:var(--fs-sm);color:var(--muted-foreground);text-transform:uppercase;letter-spacing:.04em}
.bz-set-group dl{margin:0;display:grid}
.bz-set-row{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr) auto;align-items:center;gap:var(--space-3);padding:var(--space-2) 0;border-top:1px solid var(--border)}.bz-set-row:first-child{border-top:0}
.bz-set-row dt,.bz-set-row dd{margin:0;display:grid;gap:2px;min-width:0}.bz-set-row small{color:var(--muted-foreground);font-size:var(--fs-xs);overflow-wrap:anywhere}
.bz-set-val{font-weight:600;overflow-wrap:anywhere}
.bz-set-acts{display:flex;gap:var(--space-1);flex-wrap:wrap}
.bz-set-form{display:grid;gap:var(--space-3)}.bz-set-kv{display:grid;grid-template-columns:90px 1fr;gap:2px var(--space-3);margin:0;font-size:var(--fs-sm)}.bz-set-kv dt{color:var(--muted-foreground)}.bz-set-kv dd{margin:0}
.bz-set-f{display:grid;gap:var(--space-1);font-size:var(--fs-sm);font-weight:600}.bz-set-f input,.bz-set-f select,.bz-set-f textarea{font:inherit;font-weight:400;padding:var(--space-2);border:1px solid var(--input);border-radius:var(--radius-sm);background:var(--card);color:var(--foreground)}
.bz-set-bool{display:flex;flex-wrap:wrap;gap:var(--space-3);font-weight:400}.bz-set-scope{display:flex;gap:var(--space-2);align-items:center;font-weight:400}.bz-set-locked{color:var(--muted-foreground)}
.bz-set-basis{display:grid;grid-template-columns:2fr 1fr 1fr;gap:var(--space-2)}.bz-set-err{color:var(--destructive);font-weight:400}
.bz-set-imp{margin:0;font-size:var(--fs-sm);padding:var(--space-2) var(--space-3);border:1px solid var(--border);border-radius:var(--radius-sm);background:var(--muted)}
.bz-set-scroll{overflow-x:auto}.bz-set-hist{width:100%;border-collapse:collapse;font-size:var(--fs-sm)}.bz-set-hist th,.bz-set-hist td{text-align:left;padding:var(--space-2);border-top:1px solid var(--border);vertical-align:top}.bz-set-hist th{color:var(--muted-foreground)}
.bz-set-hist tr[data-mark=current]{background:var(--success-soft)}.bz-set-hist .bz-badge{margin-left:var(--space-1)}
@media (max-width:640px){.bz-set-row{grid-template-columns:1fr}.bz-set-basis{grid-template-columns:1fr}.bz-set-foot{display:none}}
`;
export function SettingsStyles(): ReactElement { return styleEl('settings', SETTINGS_CSS); }
