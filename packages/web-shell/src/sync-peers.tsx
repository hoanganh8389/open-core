// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-02 09:24 AM Johnny Chu - Chu Hoàng Anh] S007-I-5 k1 / k3 — Liên kết ứng dụng (mockup chủ duyệt 2026-11-30, `docs/ui/mockup-src/ket-noi.html`):
//   k1 LinkedAppsScreen — năm ô số, bảng kết nối (trạng thái theo BIÊN NHẬN KHỚP, lần gửi cuối, chờ gửi, lỗi, trục bên kia làm chủ, sự kiện gửi · nhận),
//   nút Mở hộp thư / Thông số / Thêm kết nối. k3 PeerSettingsView — thông số kết nối CHỈ ĐỌC (định danh, điểm nhận, khoá: mã + vân tay, nhịp gửi Lane).
//   Dữ liệu: core.sync.peers.list (khuôn lane T chốt 2026-12-02; chưa vào main) + core.authority.list. Tạm dừng / Chạy lại / Thử kết nối / Đối soát /
//   Lưu thông số: lõi chưa có (LANES 2026-12-02, chờ chủ) ⇒ nút khoá nói vì sao, không có bản tạm.
//   [2026-12-02 08:14 PM Johnny Chu - Chu Hoàng Anh] S007-④ K2 — Lưu thông số: chủ chốt Q-K-3 = A ⇒ k3 chỉ đọc, KHÔNG có nút Lưu.
import { useCallback, useEffect, useState, type ReactElement } from 'react';
import type { Call } from './components.js';
import { Badge, Btn, Locked, State, type UiError } from './ui-kit.js';
import { styleEl } from './style-el.js';
import { shortAt } from './sync-mailbox-model.js';
import { laneRows, peerAxes, peerKpis, peerStatus, peersError, type PeerInfo, type PeerList } from './sync-peers-model.js';

export interface LinkedPeerLabel { instance: string; label: string }
type AuthItems = { axis: string; ownerInstance: string | null }[];
const nameOf = (labels: LinkedPeerLabel[], id: string) => labels.find((p) => p.instance === id)?.label ?? id;
const WAIT = 'Lõi chưa có thao tác này (đang chờ chủ duyệt thiết kế).';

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
    <Locked label="⟳ Đối soát tất cả" why="Đối soát dấu băm từng trục chưa có ở lõi." how="Chờ S004-W5-4." />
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
            <Locked label="Thử kết nối" why={WAIT} how="Cần loại gói thử trong hợp đồng bizcity_sync@1." />
            <Locked label={p.paused ? 'Chạy lại' : 'Tạm dừng'} why={WAIT} how="Cần chỗ lưu trạng thái tạm dừng." />
            {onSettings && <Btn size="sm" aria-label={`Thông số ${nameOf(labels, p.instance)}`} onClick={() => onSettings(p.instance)}>⚙</Btn>}
          </span></td></tr>;
      })}</tbody></table></div>
    <p className="bz-hint"><b>Đang nối</b> = lần gửi gần nhất có <b>biên nhận khớp</b> từ bên kia (không phải chỉ "gọi được"). Gói của một ứng dụng lỗi xếp hàng "Chờ gửi", không mất, không làm chậm ứng dụng khác.</p>
  </div>;
}

/** k3 — Thông số kết nối, CHỈ ĐỌC (lõi chưa cho lưu từ màn: peer khai trong mã app). */
export function PeerSettingsView({ peer, label, onBack, self }: { peer: PeerInfo; label?: string; onBack?: () => void; self?: string | null }): ReactElement {
  const s = peerStatus(peer);
  const lane = laneRows(peer.lane);
  return <div className="bz-peers" data-peer={peer.instance}>
    <header className="bz-peer-head"><h3>Thông số kết nối: {label ?? peer.instance}</h3><Badge tone={s.tone}>{s.label}</Badge><span className="bz-sp" />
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
