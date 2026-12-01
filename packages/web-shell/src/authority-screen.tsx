// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-01 05:29 PM Johnny Chu - Chu Hoàng Anh] S007-I-6 — màn Kết nối › Chủ dữ liệu, lát 1 theo mockup c1 · c2 · c7 (chủ duyệt 2026-12-01):
//   danh sách trục (mỗi trục gọi core.authority.get RIÊNG — một trục lỗi không làm trắng trục khác), lịch sử trục, Đóng băng (sheet + xác nhận gõ MÃ TRỤC),
//   Huỷ chuyển, bốn trạng thái, nút khoá nói vì sao, lỗi CONFLICT ra câu + cách sửa. Bước 2–4 (bắt tay + mã ghép 4 số) và Theo chủ mới chờ action của lane T.
/**
 *   import { DataAuthorityScreen } from '@bizcity/web-shell/authority-screen';
 *   <UiKitStyles /><DataAuthorityScreen axes={[{ axis: 'item', label: 'Mặt hàng' }]} peers={[{ instance: 'kt-tiem-banh-a', label: 'Open Kế Toán' }]}
 *     canWrite={session.can('settings:write')} call={call} />
 *
 * `axes`: trục app khai (lõi chưa có action liệt kê mọi trục — thay bằng core.authority.list khi lane T thêm).
 * `peers`: ứng dụng đang nối (từ Liên kết ứng dụng) — chỉ các bản cài này được chọn làm bên nhận.
 */
import { useCallback, useEffect, useState, type ReactElement } from 'react';
import type { Call } from './components.js';
import { Badge, Btn, Confirm, Locked, Sheet, State, UI_TEXT, type UiError } from './ui-kit.js';
import { KIND_LABEL, authorityError, historyLines, rowActions, rowKind, transferTarget, type AuthorityGet, type AxisDef, type RowKind, type ScreenError } from './authority-model.js';

export type AxisResult = { data: AuthorityGet } | { error: ScreenError };
export interface DataAuthorityProps {
  axes: AxisDef[];
  peers: { instance: string; label: string }[];
  canWrite: boolean;
  call: Call;
  /** Kết quả đã có (render máy chủ / test); thiếu ⇒ màn tự gọi core.authority.get. */
  initial?: Record<string, AxisResult>;
}

const TONE: Record<RowKind, 'success' | 'warning' | 'info' | 'danger' | undefined> = { own: 'success', transferring: 'warning', replica: 'info', 'other-owner': 'danger', none: undefined };
const fmt = (iso: string) => iso.slice(0, 16).replace('T', ' ');
const uiErr = (e: unknown): UiError => { const x = authorityError((e ?? {}) as ScreenError); return { message: x.message, ...(x.hint ? { hint: x.hint } : {}), code: x.code, ...(x.requestId ? { requestId: x.requestId } : {}) }; };

export function DataAuthorityScreen({ axes, peers, canWrite, call, initial }: DataAuthorityProps): ReactElement {
  const [res, setRes] = useState<Record<string, AxisResult>>(initial ?? {});
  const [pick, setPick] = useState<string>(axes[0]?.axis ?? '');
  const [freeze, setFreeze] = useState<AxisDef | null>(null);
  const [to, setTo] = useState(peers[0]?.instance ?? '');
  const [reason, setReason] = useState('');
  const [ask, setAsk] = useState<{ op: 'freeze' | 'cancel'; def: AxisDef } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<UiError | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const load = useCallback((only?: string) => {
    for (const d of axes) {
      if (only && d.axis !== only) continue;
      call('core.authority.get', { axis: d.axis }).then((data: AuthorityGet) => setRes((r) => ({ ...r, [d.axis]: { data } })), (error: ScreenError) => setRes((r) => ({ ...r, [d.axis]: { error } })));
    }
  }, [axes, call]);
  useEffect(() => { if (!initial) load(); }, [initial, load]);

  const run = async () => {
    if (!ask) return;
    setBusy(true); setErr(null);
    try {
      if (ask.op === 'freeze') await call('core.authority.freeze', { axis: ask.def.axis, to, ...(reason.trim() ? { reason: reason.trim() } : {}) });
      else await call('core.authority.cancel', { axis: ask.def.axis });
      setDone(ask.op === 'freeze' ? `Đã đóng băng ${ask.def.label}. Chờ ${to} đồng ý.` : `Đã huỷ chuyển ${ask.def.label}.`);
      setAsk(null); setFreeze(null); setReason('');
      load(ask.def.axis);
    } catch (e) { setErr(uiErr(e)); } finally { setBusy(false); }
  };

  const shown = axes.map((d) => ({ d, r: res[d.axis] }));
  const allErr = shown.length > 0 && shown.every((x) => x.r && 'error' in x.r);
  const firstErr = allErr ? (shown[0]!.r as { error: ScreenError }).error : null;
  const sel = res[pick];
  const selData = sel && 'data' in sel ? sel.data : undefined;
  const peerLabel = (i: string) => peers.find((p) => p.instance === i)?.label;

  let body: ReactElement;
  if (axes.length === 0) body = <State kind="empty" title="Chưa có trục danh mục nào" desc="Ứng dụng này chưa khai trục dùng chung với ứng dụng khác. Chủ dữ liệu xuất hiện khi bạn nối một ứng dụng." />;
  else if (firstErr && (firstErr.code === 'FORBIDDEN' || firstErr.code === 'UNAUTHORIZED')) body = <State kind="denied" title="Bạn chưa có quyền xem chủ dữ liệu" desc="Cần quyền documents:read. Nhờ chủ cửa hàng cấp ở Cài đặt › Vai & quyền." />;
  else if (firstErr) body = <State kind="error" title="Không đọc được chủ dữ liệu" error={uiErr(firstErr)} action={<Btn onClick={() => load()}>Thử lại</Btn>} />;
  else if (shown.every((x) => !x.r)) body = <State kind="loading" title="Đang tải chủ dữ liệu…" />;
  else body = (
    <div className="bz-auth-grid">
      <div className="bz-card bz-auth-list">
        <table className="bz-auth-table">
          <thead><tr><th>Trục danh mục</th><th>Bản cài này là</th><th>Chủ hiện tại</th><th>Epoch</th><th>Từ lúc</th><th></th></tr></thead>
          <tbody>{shown.map(({ d, r }) => {
            if (!r) return <tr key={d.axis} data-axis={d.axis}><td><b>{d.label}</b><small>{d.axis}</small></td><td colSpan={5}><span className="bz-hint">Đang tải…</span></td></tr>;
            if ('error' in r) { const x = uiErr(r.error); return <tr key={d.axis} data-axis={d.axis} data-kind="error"><td><b>{d.label}</b><small>{d.axis}</small></td><td colSpan={4} role="alert" className="bz-auth-err">{x.message}{x.hint ? ` Cách sửa: ${x.hint}` : ''} <code>{x.code}</code></td><td><Btn size="sm" onClick={() => load(d.axis)}>Thử lại</Btn></td></tr>; }
            const g = r.data; const k = rowKind(g); const a = g.authority; const act = rowActions(k, canWrite);
            const owner = !a ? '—' : k === 'transferring' ? `${a.ownerInstance} → ${transferTarget(g.history) ?? '?'}` : a.ownerInstance;
            return (
              <tr key={d.axis} data-axis={d.axis} data-kind={k} aria-selected={pick === d.axis} onClick={() => setPick(d.axis)}>
                <td><b>{d.label}</b><small>{d.axis}{d.count != null ? ` · ${d.count} bản ghi` : ''}</small></td>
                <td><Badge {...(TONE[k] ? { tone: TONE[k] } : {})}>{KIND_LABEL[k]}</Badge></td>
                <td className="bz-mono">{owner}{a && g.self === a.ownerInstance ? <small>(bản cài này)</small> : null}</td>
                <td className="bz-mono" data-l="Epoch">{a?.epoch ?? '—'}</td>
                <td data-l="Từ lúc">{a ? fmt(a.since) : '—'}</td>
                <td onClick={(e) => e.stopPropagation()}><div className="bz-auth-acts">
                  {act.freeze && <Btn size="sm" tone="primary" disabled={peers.length === 0} title={peers.length === 0 ? 'Chưa nối ứng dụng nào để nhận' : undefined} onClick={() => { setErr(null); setFreeze(d); }}>Chuyển chủ…</Btn>}
                  {act.cancel && <Btn size="sm" onClick={() => { setErr(null); setAsk({ op: 'cancel', def: d }); }}>Huỷ chuyển…</Btn>}
                  {act.locked && <Locked label={k === 'own' ? 'Chuyển chủ…' : 'Huỷ chuyển…'} why={act.locked} how="" />}
                </div></td>
              </tr>
            );
          })}</tbody>
        </table>
      </div>
      <aside className="bz-card bz-auth-hist" aria-label="Lịch sử trục">
        <h3>Lịch sử · {axes.find((d) => d.axis === pick)?.label ?? pick} <small>20 bước gần nhất</small></h3>
        {!selData ? <span className="bz-hint">Chọn một trục.</span> : selData.history.length === 0 ? <span className="bz-hint">Chưa có bước nào.</span> : (
          <ol>{historyLines(selData.history).map((l, i) => <li key={i}><b>{l.title}</b><small>{l.detail}</small>{l.from && <small className="bz-mono">{l.from}</small>}</li>)}</ol>
        )}
      </aside>
    </div>
  );

  return (
    <section className="bz-auth" aria-label="Chủ dữ liệu">
      <header className="bz-auth-head"><h1>Chủ dữ liệu</h1><span className="bz-sp" /><Btn onClick={() => load()}>⟳ Đọc lại</Btn></header>
      {done && <div className="bz-auth-done" role="status">{done}</div>}
      {body}
      <p className="bz-hint">Mỗi trục danh mục có đúng một chủ: chỉ chủ được sửa, bản chiếu nhận bản sao qua kết nối. Chuyển chủ như ghép đôi hai thiết bị — bên nhận đồng ý bằng mã 4 số mới gắn.</p>

      <Sheet open={!!freeze && !ask} title={`Chuyển chủ ${freeze?.label ?? ''}`} onClose={() => setFreeze(null)}
        footer={<><Btn onClick={() => setFreeze(null)}>Huỷ</Btn><Btn tone="primary" disabled={!to} onClick={() => freeze && setAsk({ op: 'freeze', def: freeze })}>Đóng băng {freeze?.label}…</Btn></>}>
        <div className="bz-auth-form">
          <label>Bản cài nhận <small>chỉ ứng dụng đang nối</small>
            <select value={to} onChange={(e) => setTo(e.target.value)}>{peers.map((p) => <option key={p.instance} value={p.instance}>{p.label} · {p.instance}</option>)}</select></label>
          <label>Lý do <small>ghi vào lịch sử trục, ≤ 500 ký tự</small><textarea maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} /></label>
          <ul className="bz-auth-cons">
            <li>Không ai sửa được {freeze?.label} ở cả hai bản cài cho tới khi kích hoạt chủ mới.</li>
            <li>Bên nhận phải đồng ý (mã ghép 4 số) thì trục mới gắn sang.</li>
            <li>Huỷ được bất cứ lúc nào trước khi kích hoạt — trục trở về như trước.</li>
          </ul>
        </div>
      </Sheet>

      <Confirm open={!!ask} busy={busy} danger={ask?.op === 'freeze'}
        title={ask?.op === 'freeze' ? `Đóng băng ${ask.def.label}?` : `Huỷ chuyển ${ask?.def.label ?? ''}?`}
        consequence={<>
          {ask?.op === 'freeze' ? <>Từ bây giờ <b>{ask.def.label}</b> tạm dừng sửa cho tới khi kích hoạt chủ mới hoặc huỷ chuyển. Bản cài nhận: <b>{peerLabel(to) ?? to}</b> <code>{to}</code>.</>
            : <><b>{ask?.def.label}</b> trở lại sửa được ở bản cài này; lời đề nghị gửi bên nhận bị rút lại.</>}
          {err && <span className="bz-auth-cerr" role="alert"><b>{err.message}</b>{err.hint ? ` Cách sửa: ${err.hint}` : ''} <code>{[err.code, err.requestId].filter(Boolean).join(' · ')}</code></span>}
        </>}
        confirmLabel={ask?.op === 'freeze' ? 'Đóng băng' : 'Huỷ chuyển'}
        typeToConfirm={ask?.def.axis}
        text={{ ...UI_TEXT, typeToConfirm: (w: string) => `Gõ mã trục "${w}" để xác nhận (${ask?.def.label ?? ''})` }}
        onConfirm={() => void run()} onCancel={() => { setAsk(null); setErr(null); }} />
    </section>
  );
}

/** CSS riêng của màn (chỉ token; thành phần chung lấy từ UiKitStyles). */
export const AUTHORITY_CSS = `
.bz-auth{display:grid;gap:var(--space-4);font-family:var(--font-sans);color:var(--foreground)}
.bz-auth-head{display:flex;align-items:center;gap:var(--space-3)}.bz-auth-head h1{margin:0;font-size:var(--fs-2xl)}.bz-auth .bz-sp{flex:1}
.bz-auth-grid{display:grid;grid-template-columns:minmax(0,1fr) 380px;gap:var(--space-4);align-items:start}
.bz-auth-list{padding:0;overflow:auto}
.bz-auth-table{width:100%;border-collapse:collapse;font-size:var(--fs-sm)}
.bz-auth-table th{font-size:var(--fs-xs);color:var(--muted-foreground);background:var(--muted);text-align:left;padding:var(--space-2) var(--space-3)}
.bz-auth-table td{padding:var(--space-3);border-top:1px solid var(--border);vertical-align:middle}
.bz-auth-table td small{display:block;color:var(--muted-foreground);font-size:var(--fs-xs)}
.bz-auth-table tr[aria-selected=true] td{background:var(--selected)}
.bz-auth-table tbody tr{cursor:pointer}
.bz-auth-acts{display:flex;gap:var(--space-2);justify-content:flex-end;flex-wrap:wrap}
.bz-auth-err{color:var(--destructive)}.bz-auth-err code,.bz-auth-cerr code{font-family:var(--font-mono);font-size:var(--fs-xs);color:var(--subtle-foreground)}
.bz-auth .bz-mono{font-family:var(--font-mono)}
.bz-auth-hist h3{margin:0 0 var(--space-3);font-size:var(--fs-md);display:flex;gap:var(--space-2)}.bz-auth-hist h3 small{margin-left:auto;color:var(--muted-foreground);font-weight:400}
.bz-auth-hist ol{list-style:none;margin:0;padding:0;display:grid;gap:var(--space-3)}.bz-auth-hist li{display:grid;gap:2px;font-size:var(--fs-sm)}.bz-auth-hist small{color:var(--muted-foreground);font-size:var(--fs-xs)}
.bz-auth-done{padding:var(--space-3) var(--space-4);border-radius:var(--radius-sm);background:var(--success-soft);color:var(--success)}
.bz-auth-form{display:grid;gap:var(--space-4)}.bz-auth-form label{display:grid;gap:var(--space-1);font-size:var(--fs-sm);font-weight:600}.bz-auth-form small{font-weight:400;color:var(--muted-foreground)}
.bz-auth-form select,.bz-auth-form textarea{font:inherit;font-weight:400;padding:var(--space-2) var(--space-3);border:1px solid var(--input);border-radius:var(--radius-sm);background:var(--card);color:var(--foreground)}
.bz-auth-form textarea{min-height:72px}
.bz-auth-cons{margin:0;padding-left:20px;display:grid;gap:var(--space-1);font-size:var(--fs-sm);color:var(--muted-foreground)}
.bz-auth-cerr{display:block;margin-top:var(--space-3);padding:var(--space-2) var(--space-3);border:1px solid var(--destructive);background:var(--destructive-soft);border-radius:var(--radius-sm);font-size:var(--fs-sm)}
.bz-auth-cerr b{color:var(--destructive)}
@media (max-width:640px){
  .bz-auth-grid{grid-template-columns:1fr}
  .bz-auth-table thead{display:none}
  .bz-auth-table,.bz-auth-table tbody,.bz-auth-table tr,.bz-auth-table td{display:block}
  .bz-auth-table tr{border-top:1px solid var(--border);padding:var(--space-3)}
  .bz-auth-table td{border:0;padding:2px 0}
  .bz-auth-table td[data-l]::before{content:attr(data-l) ': ';color:var(--muted-foreground);font-size:var(--fs-xs)}
  .bz-auth-acts{justify-content:stretch}.bz-auth-acts .bz-btn{flex:1;min-height:var(--control)}
}
`;

/** Chèn AUTHORITY_CSS một lần (cạnh UiKitStyles). Chuỗi không có dấu nháy ⇒ chèn như con thường, không cần HTML thô. */
export function AuthorityStyles(): ReactElement {
  return <style data-bz="authority">{AUTHORITY_CSS}</style>;
}
