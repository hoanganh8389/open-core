// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-02 09:24 AM Johnny Chu - Chu Hoàng Anh] S007-I-5 k1 / k3 — Liên kết ứng dụng (mockup chủ duyệt 2026-11-30, `docs/ui/mockup-src/ket-noi.html`):
//   k1 LinkedAppsScreen — năm ô số, bảng kết nối (trạng thái theo BIÊN NHẬN KHỚP, lần gửi cuối, chờ gửi, lỗi, trục bên kia làm chủ, sự kiện gửi · nhận),
//   nút Mở hộp thư / Thông số / Thêm kết nối. k3 PeerSettingsView — thông số kết nối CHỈ ĐỌC (định danh, điểm nhận, khoá: mã + vân tay, nhịp gửi Lane).
//   Dữ liệu: core.sync.peers.list (khuôn lane T chốt 2026-12-02; chưa vào main) + core.authority.list. Tạm dừng / Chạy lại / Thử kết nối / Đối soát /
//   Lưu thông số: lõi chưa có (LANES 2026-12-02, chờ chủ) ⇒ nút khoá nói vì sao, không có bản tạm.
//   [2026-12-02 08:14 PM Johnny Chu - Chu Hoàng Anh] S007-④ K2 — Lưu thông số: chủ chốt Q-K-3 = A ⇒ k3 chỉ đọc, KHÔNG có nút Lưu.
import { useCallback, useEffect, useState, type ReactElement } from 'react';
import type { Call } from './components.js';
import { Badge, Btn, Locked, Sheet, State, type UiError } from './ui-kit.js';
import { styleEl } from './style-el.js';
import { shortAt } from './sync-mailbox-model.js';
// [2026-12-02 10:56 PM Johnny Chu - Chu Hoàng Anh] S007-④ K2 — nút theo dòng + kết quả thử kết nối + lý do tạm dừng
import { laneRows, pauseReasonError, peerAxes, peerKpis, peerRowActions, peerStatus, peersError, pingLine, type PeerInfo, type PeerList, type PingResult } from './sync-peers-model.js';

export interface LinkedPeerLabel { instance: string; label: string }
type AuthItems = { axis: string; ownerInstance: string | null }[];
const nameOf = (labels: LinkedPeerLabel[], id: string) => labels.find((p) => p.instance === id)?.label ?? id;

export interface LinkedAppsProps {
  call: Call;
  /** Tên hiển thị của từng bản cài (app biết; lõi chỉ có instance). */
  labels?: LinkedPeerLabel[];
  /** Mã bản cài này (hiện ở đầu trang). */
  self?: string | null;
  /** Số gói đang cách ly (lấy từ hộp thư) — cộng vào ô "Cần người xem". */
  quarantined?: number;
  /** Tên trục (axis ⇒ nhãn) cho cột chủ / bản chiếu. */
  axisLabels?: Record<string, string>;
  onOpenMailbox?: (peer: string | null) => void;
  onSettings?: (peer: string) => void;
  onAdd?: () => void;
  initial?: PeerList; initialAuthority?: AuthItems;
  now?: number;
}

/** k1 — Kết nối › Liên kết ứng dụng. */
export function LinkedAppsScreen({ call, labels = [], self, quarantined = 0, axisLabels = {}, onOpenMailbox, onSettings, onAdd, initial, initialAuthority, now }: LinkedAppsProps): ReactElement {
  const [data, setData] = useState<PeerList | null>(initial ?? null);
  const [auth, setAuth] = useState<AuthItems | undefined>(initialAuthority);
  const [err, setErr] = useState<UiError | null>(null);
  const load = useCallback(() => {
    setErr(null); setData(null);
    call('core.sync.peers.list', {}).then((r: PeerList) => setData(r), (e: unknown) => setErr(peersError(e)));
    call('core.authority.list', {}).then((r: { items: AuthItems }) => setAuth(r.items), () => undefined);
  }, [call]);
  useEffect(() => { if (!initial) load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const head = <header className="bz-peer-head"><h3>Liên kết ứng dụng</h3>{self && <span className="bz-mono bz-peer-self">bản cài này: {self}</span>}
    <span className="bz-sp" /><Btn size="sm" onClick={load}>⟳ Nạp</Btn>
    {/* [2026-12-02 10:56 PM Johnny Chu - Chu Hoàng Anh] S007-④ K2 — lõi đã có core.sync.reconcile.* (#234); nút đối soát nối ở bước sau */}
    <Locked label="⟳ Đối soát tất cả" why="Đối soát từng trục chưa nối vào màn này." how="Sắp có ở bản kế tiếp." />
    {onOpenMailbox && <Btn size="sm" onClick={() => onOpenMailbox(null)}>📨 Mở hộp thư</Btn>}
    {onAdd && <Btn size="sm" tone="primary" onClick={onAdd}>＋ Thêm kết nối</Btn>}</header>;
  if (err) return <div className="bz-peers">{head}<State kind={err.code === 'FORBIDDEN' ? 'denied' : 'error'} error={err} action={<Btn onClick={load}>Thử lại</Btn>} /></div>;
  if (!data) return <div className="bz-peers">{head}<State kind="loading" title="Đang đọc các kết nối…" /></div>;
  if (data.peers.length === 0) return <div className="bz-peers">{head}<State kind="empty" title="Chưa nối với ứng dụng nào" desc="Thêm kết nối: chọn bản cài, dán khoá, đối chiếu mã 4 số." {...(onAdd ? { action: <Btn tone="primary" onClick={onAdd}>＋ Thêm kết nối</Btn> } : {})} /></div>;

  const k = peerKpis(data.peers, quarantined, now);
  return <div className="bz-peers">{head}
    <div className="bz-peer-kpis">
      <div className="bz-card"><small>Ứng dụng đang nối</small><b>{k.connected} / {k.total}</b><span>{[k.paused && `${k.paused} tạm dừng`, k.unpaired && `${k.unpaired} chờ ghép cặp`].filter(Boolean).join(' · ') || ' '}</span></div>
      <div className="bz-card"><small>Chờ gửi</small><b>{k.pending}</b><span>{k.oldestMin === null ? ' ' : `cũ nhất ${k.oldestMin} phút`}</span></div>
      <div className="bz-card"><small>Đang thử lại</small><b>{k.retry}</b><span> </span></div>
      <div className="bz-card"><small>Cần người xem</small><b className={k.attention ? 'bz-peer-bad' : undefined}>{k.attention}</b><span>{[k.dead && `${k.dead} gửi không được`, k.quarantined && `${k.quarantined} cách ly`].filter(Boolean).join(' · ') || ' '}</span></div>
    </div>
    <div className="bz-peer-scroll"><table className="bz-peer-table">
      <thead><tr><th>Ứng dụng (bản cài đích)</th><th>Trạng thái</th><th>Lần gửi cuối</th><th>Chờ gửi</th><th>Lỗi</th><th>Bên kia làm chủ (bản chiếu ở đây)</th><th>Sự kiện gửi · nhận</th><th /></tr></thead>
      <tbody>{data.peers.map((p) => {
        const s = peerStatus(p); const ax = peerAxes(p.instance, auth, axisLabels);
        return <tr key={p.instance} data-peer={p.instance} data-status={s.key}>
          <td><b>{nameOf(labels, p.instance)}</b><small className="bz-mono">{p.instance}{p.url ? ` · ${p.url}` : ' · chưa có điểm nhận'}</small></td>
          <td><Badge tone={s.tone}>{s.label}</Badge>{s.detail && <small>{s.detail}</small>}</td>
          <td>{p.lastSentAt ? shortAt(p.lastSentAt) : '—'}{p.lastReceiptAt && <small>biên nhận khớp {shortAt(p.lastReceiptAt)}</small>}</td>
          <td className="bz-mono">{p.deliveries.pending}</td>
          <td className="bz-mono">{p.deliveries.dead + p.deliveries.retry}</td>
          <td>{ax.length ? <span className="bz-peer-chips">{ax.map((a) => <span key={a}>{a}</span>)}</span> : <small>—</small>}</td>
          <td><small>gửi {p.sends.length} loại · nhận {p.receives.length} loại</small></td>
          <td><span className="bz-peer-acts">
            {onOpenMailbox && <Btn size="sm" onClick={() => onOpenMailbox(p.instance)}>Hộp thư</Btn>}
            {/* [2026-12-02 10:56 PM Johnny Chu - Chu Hoàng Anh] S007-④ K2 — mở khoá theo #218 / #229 */}
            <PeerActions call={call} peer={p} label={nameOf(labels, p.instance)} onChanged={load} />
            {onSettings && <Btn size="sm" aria-label={`Thông số ${nameOf(labels, p.instance)}`} onClick={() => onSettings(p.instance)}>⚙</Btn>}
          </span></td></tr>;
      })}</tbody></table></div>
    <p className="bz-hint"><b>Đang nối</b> = lần gửi gần nhất có <b>biên nhận khớp</b> từ bên kia (không phải chỉ "gọi được"). Gói của một ứng dụng lỗi xếp hàng "Chờ gửi", không mất, không làm chậm ứng dụng khác.</p>
  </div>;
}

// [2026-12-02 10:56 PM Johnny Chu - Chu Hoàng Anh] S007-④ K2 — nút Thử kết nối / Tạm dừng / Chạy lại (#218, #229): mỗi thao tác một Sheet (lỗi trong sheet,
//   khoá khi đang chạy). Thử kết nối: kết quả ok = false là KẾT QUẢ (hiện chặng hỏng + cách sửa), không phải lỗi gọi. Xong tạm dừng / chạy lại ⇒ onChanged (màn đọc lại).
type Sheet1 = { kind: 'test'; busy: boolean; res: PingResult | null; err: string | null } | { kind: 'pause' | 'resume'; busy: boolean; reason: string; err: string | null } | null;
const callErr = (e: unknown, fallback: string) => { const x = (e ?? {}) as { code?: string; message?: string; requestId?: string };
  return x.code === 'FORBIDDEN' ? 'Bạn chưa có quyền sync:manage — nhờ chủ đơn vị cấp quyền.' : `${x.message ?? fallback}${x.requestId ? ` (mã ${x.requestId})` : ''}`; };

/** Nút thao tác của một kết nối (k1 theo dòng, k3 đầu trang). Bản cài chỉ nhận ⇒ không có nút. */
export function PeerActions({ call, peer, label, onChanged }: { call: Call; peer: PeerInfo; label?: string; onChanged?: () => void }): ReactElement | null {
  const [sh, setSh] = useState<Sheet1>(null);
  const a = peerRowActions(peer);
  const name = label ?? peer.instance;
  const runTest = () => { setSh({ kind: 'test', busy: true, res: null, err: null });
    call('core.sync.peers.test', { peer: peer.instance }).then((r: PingResult) => setSh({ kind: 'test', busy: false, res: r, err: null }),
      (e: unknown) => setSh({ kind: 'test', busy: false, res: null, err: callErr(e, 'Không chạy được thử kết nối') })); };
  const save = () => {
    if (!sh || sh.kind === 'test') return;
    const bad = sh.kind === 'pause' ? pauseReasonError(sh.reason) : null;
    if (bad) { setSh({ ...sh, err: bad }); return; }
    setSh({ ...sh, busy: true, err: null });
    const input = { peer: peer.instance, ...(sh.reason.trim() ? { reason: sh.reason.trim() } : {}) };
    call(sh.kind === 'pause' ? 'core.sync.peers.pause' : 'core.sync.peers.resume', input)
      .then(() => { setSh(null); onChanged?.(); }, (e: unknown) => setSh({ ...sh, busy: false, err: callErr(e, sh.kind === 'pause' ? 'Không tạm dừng được' : 'Không chạy lại được') }));
  };
  if (!a.test && !a.pause && !a.resume) return null;
  const line = sh?.kind === 'test' && sh.res ? pingLine(sh.res) : null;
  return <>
    {a.test && <Btn size="sm" onClick={runTest}>Thử kết nối</Btn>}
    {a.pause && <Btn size="sm" onClick={() => setSh({ kind: 'pause', busy: false, reason: '', err: null })}>Tạm dừng</Btn>}
    {a.resume && <Btn size="sm" tone="primary" onClick={() => setSh({ kind: 'resume', busy: false, reason: '', err: null })}>Chạy lại</Btn>}
    <Sheet open={sh?.kind === 'test'} title={`Thử kết nối · ${name}`} busy={sh?.kind === 'test' && sh.busy} error={sh?.kind === 'test' ? sh.err : null} onClose={() => setSh(null)}
      footer={<><Btn onClick={() => setSh(null)} disabled={sh?.kind === 'test' && sh.busy}>Đóng</Btn><Btn tone="primary" busy={sh?.kind === 'test' && sh.busy} onClick={runTest}>Thử lại</Btn></>}>
      {sh?.kind === 'test' && sh.busy && <State kind="loading" title="Đang gửi gói thử có chữ ký và chờ biên nhận…" />}
      {line && <div className="bz-peer-ping" data-ok={sh?.kind === 'test' && sh.res?.ok ? 'co' : 'khong'}><Badge {...(line.tone ? { tone: line.tone } : {})}>{line.title}</Badge>
        <p>{line.detail}</p>{line.hint && <p className="bz-hint">Cách sửa: {line.hint}</p>}
        <small className="bz-mono">mã gói thử {sh?.kind === 'test' ? sh.res?.eventId : ''}</small></div>}
      <p className="bz-hint">Gói thử riêng: bên kia chỉ trả biên nhận, không xử lý nghiệp vụ, không vào hộp thư.</p>
    </Sheet>
    <Sheet open={sh?.kind === 'pause' || sh?.kind === 'resume'} title={sh?.kind === 'resume' ? `Chạy lại gửi tới ${name}` : `Tạm dừng gửi tới ${name}`} busy={!!sh && sh.kind !== 'test' && sh.busy}
      error={sh && sh.kind !== 'test' ? sh.err : null} onClose={() => setSh(null)}
      footer={<><Btn onClick={() => setSh(null)} disabled={!!sh && sh.kind !== 'test' && sh.busy}>Huỷ</Btn><Btn tone="primary" busy={!!sh && sh.kind !== 'test' && sh.busy} onClick={save}>{sh?.kind === 'resume' ? 'Chạy lại' : 'Tạm dừng gửi'}</Btn></>}>
      {sh && sh.kind !== 'test' && <>
        <p>{sh.kind === 'pause' ? 'Gói mới vẫn xếp hàng "Chờ gửi", không mất; vòng gửi bỏ qua bản cài này (không tốn lần thử, không mở ngắt mạch). Chạy lại thì gửi tiếp theo thứ tự.'
          : `Gói đang chờ sẽ được gửi tiếp theo thứ tự.${peer.paused ? ` Đang tạm dừng bởi ${peer.paused.by}${peer.paused.reason ? ` — "${peer.paused.reason}"` : ''}.` : ''}`}</p>
        <label className="bz-peer-reason">{sh.kind === 'pause' ? 'Lý do (bắt buộc, ghi vào nhật ký)' : 'Ghi chú (không bắt buộc)'}
          <textarea rows={3} value={sh.reason} disabled={sh.busy} maxLength={500} onChange={(e) => setSh({ ...sh, reason: e.target.value, err: null })} /></label></>}
    </Sheet>
  </>;
}

/** k3 — Thông số kết nối, CHỈ ĐỌC (lõi chưa cho lưu từ màn: peer khai trong mã app). */
// [2026-12-02 10:56 PM Johnny Chu - Chu Hoàng Anh] S007-④ K2 — k3 có "Thử kết nối" + Tạm dừng / Chạy lại như mockup (khi app truyền `call`)
export function PeerSettingsView({ peer, label, onBack, self, call, onChanged }: { peer: PeerInfo; label?: string; onBack?: () => void; self?: string | null; call?: Call; onChanged?: () => void }): ReactElement {
  const s = peerStatus(peer);
  const lane = laneRows(peer.lane);
  return <div className="bz-peers" data-peer={peer.instance}>
    <header className="bz-peer-head"><h3>Thông số kết nối: {label ?? peer.instance}</h3><Badge tone={s.tone}>{s.label}</Badge><span className="bz-sp" />
      {call && <PeerActions call={call} peer={peer} {...(label ? { label } : {})} {...(onChanged ? { onChanged } : {})} />}
      {onBack && <Btn size="sm" onClick={onBack}>← Liên kết ứng dụng</Btn>}</header>
    {/* [2026-12-02 08:14 PM Johnny Chu - Chu Hoàng Anh] S007-④ K2 — chủ chốt Q-K-3 = A: k3 chỉ đọc tới 1.0 ⇒ bỏ nút Lưu (không phải "chờ"), nói sửa ở đâu */}
    <p className="bz-hint">Chỉ đọc — thông số khai trong mã hoặc biến môi trường của app; đổi ở đó rồi khởi động lại app.</p>
    <div className="bz-peer-set">
      <section className="bz-card"><h4>Định danh và điểm nhận</h4><dl>
        {self && <><dt>Bản cài này (nguồn)</dt><dd className="bz-mono">{self}</dd></>}
        <dt>Bản cài đích</dt><dd className="bz-mono">{peer.instance}<small>Định danh ổn định — đổi là mất lịch sử gửi.</small></dd>
        <dt>Điểm nhận</dt><dd className="bz-mono">{peer.url ?? '— chưa có'}<small>Chỉ HTTPS, không đi theo chuyển hướng; địa chỉ không bao giờ lấy từ nội dung gói.</small></dd>
        <dt>Gửi đi</dt><dd className="bz-mono">{peer.sends.join(' · ') || '—'}</dd>
        <dt>Nhận về</dt><dd className="bz-mono">{peer.receives.join(' · ') || '—'}</dd></dl></section>
      <section className="bz-card"><h4>Khoá <small>chỉ mã khoá và vân tay — không hiện bí mật</small></h4>
        {peer.keys.length ? <dl>{peer.keys.map((k) => <span key={k.keyId + k.direction} style={{ display: 'contents' }}><dt>{k.direction === 'gui' ? 'Khoá ký gói gửi đi' : 'Khoá nhận gói về'}</dt><dd className="bz-mono">{k.keyId} · vân tay {k.fingerprint}</dd></span>)}</dl>
          : peer.keysError ? null : <p className="bz-hint">Chưa dán khoá kết nối.</p>}
        {/* [2026-12-02 01:30 PM Johnny Chu - Chu Hoàng Anh] S007-I-5 k1 — kho bí mật lỗi: nói thẳng, không đoán là chưa ghép */}
        {peer.keysError && <p className="bz-peer-err" role="alert"><b>{peer.keysError}</b> Cách sửa: kiểm tra kho bí mật của bản cài này rồi đọc lại.</p>}
        <span className="bz-peer-acts"><Locked label="⟲ Xoay khoá" why="Xoay khoá từ màn chưa có ở lõi." how="Chờ ghép cặp ở open-setup (C7)." /></span></section>
      <section className="bz-card"><h4>Nhịp gửi <small>đang dùng · chỉ đọc</small></h4>
        {lane.length ? <dl>{lane.map((r) => <span key={r.key} style={{ display: 'contents' }}><dt>{r.label}</dt><dd><span className="bz-mono">{r.key}</span> · {r.value}</dd></span>)}</dl> : <p className="bz-hint">{peer.sends.length ? 'Lõi không trả thông số.' : 'Bản cài này chỉ nhận từ đây — không có kênh gửi.'}</p>}
        <p className="bz-hint">Gói đầu của một chứng từ hỏng hẳn ⇒ dừng các gói sau của chứng từ đó (bắt buộc khi gửi tới ứng dụng OpenSilk).</p></section>
      {peer.circuit && <section className="bz-card"><h4>Ngắt mạch</h4><dl><dt>Trạng thái</dt><dd>{peer.circuit.state === 'open' ? 'Mở (tạm ngừng gửi)' : peer.circuit.state === 'half_open' ? 'Nửa mở (đang dò một gói)' : 'Đóng (gửi bình thường)'}</dd>
        <dt>Lỗi liên tiếp</dt><dd className="bz-mono">{peer.circuit.fails}</dd>{peer.circuit.openUntil && <><dt>Mở tới</dt><dd className="bz-mono">{shortAt(peer.circuit.openUntil)}</dd></>}</dl></section>}
    </div>
  </div>;
}

/** CSS riêng (chỉ token, không dấu nháy, không mã màu). */
export const SYNC_PEERS_CSS = `
.bz-peer-err{margin:0;padding:var(--space-2) var(--space-3);border:1px solid var(--destructive);background:var(--destructive-soft);border-radius:var(--radius-sm);font-size:var(--fs-sm)}.bz-peer-err b{color:var(--destructive)}
.bz-peers{display:grid;gap:var(--space-4);font-family:var(--font-sans);color:var(--foreground);min-width:0}
.bz-peer-head{display:flex;flex-wrap:wrap;align-items:center;gap:var(--space-2)}.bz-peer-head h3{margin:0}.bz-sp{flex:1}
.bz-peer-self{padding:2px var(--space-2);border-radius:var(--radius-sm);background:var(--muted)}
.bz-peer-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:var(--space-3)}
.bz-peer-kpis .bz-card{display:grid;gap:2px;padding:var(--space-3) var(--space-4)}.bz-peer-kpis small{color:var(--muted-foreground)}
.bz-peer-kpis b{font-family:var(--font-mono);font-size:var(--fs-xl)}.bz-peer-kpis span{font-size:var(--fs-xs);color:var(--muted-foreground)}
.bz-peer-bad{color:var(--destructive)}
.bz-peer-scroll{overflow-x:auto;border:1px solid var(--border);border-radius:var(--radius)}
.bz-peer-table{width:100%;border-collapse:collapse;font-size:var(--fs-sm)}
.bz-peer-table th{text-align:left;font-weight:600;color:var(--muted-foreground);padding:var(--space-2);border-bottom:1px solid var(--border)}
.bz-peer-table td{padding:var(--space-2);border-bottom:1px solid var(--border);vertical-align:top}
.bz-peer-table td small{display:block;font-size:var(--fs-xs);color:var(--muted-foreground)}
.bz-peer-chips{display:flex;flex-wrap:wrap;gap:var(--space-1)}.bz-peer-chips span{font-size:var(--fs-xs);padding:0 var(--space-2);border-radius:var(--radius-sm);background:var(--primary-soft)}
.bz-peer-acts{display:flex;flex-wrap:wrap;gap:var(--space-1);align-items:start}.bz-peer-acts .bz-locked small{display:none}
.bz-peer-ping{display:grid;gap:var(--space-2);padding:var(--space-3);border:1px solid var(--border);border-radius:var(--radius-sm)}.bz-peer-ping p{margin:0}
.bz-peer-ping[data-ok=khong]{border-color:var(--destructive);background:var(--destructive-soft)}
.bz-peer-reason{display:grid;gap:var(--space-1);font-size:var(--fs-sm)}.bz-peer-reason textarea{font:inherit;padding:var(--space-2);border:1px solid var(--input);border-radius:var(--radius-sm);resize:vertical}
.bz-mono{font-family:var(--font-mono);font-size:var(--fs-xs);word-break:break-all}
.bz-peer-set{display:grid;grid-template-columns:repeat(auto-fit,minmax(360px,1fr));gap:var(--space-4);align-items:start}
.bz-peer-set .bz-card{padding:var(--space-4)}.bz-peer-set h4{margin:0 0 var(--space-2)}.bz-peer-set h4 small{font-weight:400;color:var(--muted-foreground)}
.bz-peer-set dl{display:grid;grid-template-columns:max-content minmax(0,1fr);gap:var(--space-2) var(--space-3);margin:0;font-size:var(--fs-sm)}
.bz-peer-set dt{color:var(--muted-foreground)}.bz-peer-set dd{margin:0}.bz-peer-set dd small{display:block;font-family:var(--font-sans);color:var(--muted-foreground)}
`;

/** Chèn SYNC_PEERS_CSS một lần (cạnh UiKitStyles). */
export function SyncPeersStyles(): ReactElement {
  return styleEl('sync-peers', SYNC_PEERS_CSS);
}
