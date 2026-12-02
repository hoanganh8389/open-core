// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-02 11:57 PM Johnny Chu - Chu Hoàng Anh] S007-V-3 G5 — màn "Cài đặt chung" (mockup f9, chủ duyệt 2026-11-28) vẽ từ sổ cài đặt của lõi (#241, #247):
//   "Đang xem ở bậc" (Đơn vị · Chi nhánh · Cá nhân), nhóm theo miền khoá, mỗi khoá: nhãn, khoá · lớp · bậc ghi đè · căn cứ, giá trị theo kiểu, nguồn giá trị.
//   CHỈ ĐỌC đúng như f9 — sheet sửa / lịch sử chưa có trong mockup đã duyệt ⇒ chưa vẽ (luật giao diện trước). Bậc Chi nhánh khoá: chưa có nguồn danh sách chi nhánh.
//   Dùng kèm <UiKitStyles /> + <SettingsStyles />.
import { useCallback, useEffect, useState, type ReactElement } from 'react';
import type { Call } from './components.js';
import { Btn, State, type UiError } from './ui-kit.js';
import { styleEl } from './style-el.js';
import { groupSettings, settingNote, settingSourceLabel, settingValueText, settingsError, type SettingItem, type SettingSource, type SettingView } from './settings-model.js';

export interface SettingsScreenProps {
  call: Call;
  /** Bậc đang xem; app giữ trên URL (R-ROUTE). Thiếu ⇒ màn tự giữ, mặc định "tenant". */
  view?: SettingView; onView?: (v: SettingView) => void;
  /** Đọc sẵn core.settings.values (render máy chủ / test). */
  initial?: { items: SettingItem[] };
  /** Đọc sẵn giá trị bậc cá nhân (key ⇒ { value, source }). */
  initialPersonal?: Record<string, { value: unknown; source: SettingSource }>;
}

const VIEWS: { id: SettingView; label: string; lock?: string }[] = [
  { id: 'tenant', label: 'Đơn vị' },
  { id: 'branch', label: 'Chi nhánh', lock: 'Chưa chọn được chi nhánh: lõi chưa có danh sách chi nhánh cho màn này.' },
  { id: 'user', label: 'Cá nhân' },
];

export function SettingsScreen({ call, view: v0, onView, initial, initialPersonal }: SettingsScreenProps): ReactElement {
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
        </div>;
      })}</dl></section>)}
    <p className="bz-hint">Cài đặt sinh từ sổ cài đặt (bizcity_settings@1): mỗi khoá có mô tả, kiểu, lớp A / B / C, bậc được phép. Đổi giá trị = ghi dòng mới có hiệu lực từ ngày, giữ lịch sử.</p>
  </div>;
}

/** CSS riêng (chỉ token, không dấu nháy, không mã màu). */
export const SETTINGS_CSS = `
.bz-set{display:grid;gap:var(--space-4);font-family:var(--font-sans);color:var(--foreground);min-width:0}
.bz-set-head{display:flex;flex-wrap:wrap;align-items:center;gap:var(--space-2)}.bz-set-head h3{margin:0}
.bz-set-views{display:flex;flex-wrap:wrap;align-items:center;gap:var(--space-1)}.bz-set-views small{color:var(--muted-foreground);margin-right:var(--space-1)}
.bz-set-view{font:inherit;font-size:var(--fs-sm);padding:var(--space-1) var(--space-3);border:1px solid var(--border);border-radius:var(--radius-sm);background:var(--card);color:var(--foreground);cursor:pointer}
.bz-set-view[aria-selected=true]{background:var(--primary);border-color:var(--primary);color:var(--primary-foreground)}.bz-set-view:disabled{opacity:.5;cursor:not-allowed}
.bz-set-group{display:grid;gap:var(--space-2);padding:var(--space-3) var(--space-4)}.bz-set-group h4{margin:0;font-size:var(--fs-sm);color:var(--muted-foreground);text-transform:uppercase;letter-spacing:.04em}
.bz-set-group dl{margin:0;display:grid}
.bz-set-row{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:var(--space-3);padding:var(--space-2) 0;border-top:1px solid var(--border)}.bz-set-row:first-child{border-top:0}
.bz-set-row dt,.bz-set-row dd{margin:0;display:grid;gap:2px;min-width:0}.bz-set-row small{color:var(--muted-foreground);font-size:var(--fs-xs);overflow-wrap:anywhere}
.bz-set-val{font-weight:600;overflow-wrap:anywhere}
@media (max-width:640px){.bz-set-row{grid-template-columns:1fr}}
`;
export function SettingsStyles(): ReactElement { return styleEl('settings', SETTINGS_CSS); }
