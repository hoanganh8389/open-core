// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-02 09:24 AM Johnny Chu - Chu Hoàng Anh] S007-I-5 k1 / k3 — Liên kết ứng dụng (mockup chủ duyệt 2026-11-30): phần THUẦN trên khuôn
//   core.sync.peers.list mà lane T chốt 2026-12-02 (GET /api/v1/sync/peers, sync:manage, chỉ đọc; chưa vào main — màn dựng trên khuôn, nối thật khi có).
//   "Đang nối" tính theo BIÊN NHẬN KHỚP cuối (ADR-0003), không phải "gọi được". Tạm dừng / Thử kết nối / Đối soát / Lưu thông số: chờ lõi (LANES 2026-12-02).
import type { UiError } from './ui-kit.js';
import type { Tone } from './sync-mailbox-model.js';

export interface PeerKey { keyId: string; direction: 'gui' | 'nhan'; fingerprint: string }
export interface PeerLane { baseDelayMs?: number; maxDelayMs?: number; timeoutMs?: number; maxAttempts?: number; breakerAfter?: number; breakerBaseMs?: number; breakerMaxMs?: number; [k: string]: number | undefined }
/** Một dòng của core.sync.peers.list. */
export interface PeerInfo {
  instance: string; url: string | null; sends: string[]; receives: string[]; keys: PeerKey[];
  // [2026-12-02 01:30 PM Johnny Chu - Chu Hoàng Anh] S007-I-5 k1 — khớp #217: kho bí mật lỗi ⇒ keys rỗng + một câu; bản cài chỉ nhận ⇒ lane null
  keysError?: string | null;
  circuit: { state: 'closed' | 'open' | 'half_open'; fails: number; openUntil: string | null } | null;
  deliveries: { pending: number; retry: number; dead: number; oldestPendingAt: string | null };
  lastReceiptAt: string | null; lastSentAt: string | null;
  paused: { by: string; at: string; reason: string | null } | null;
  lane: PeerLane | null;
}
export interface PeerList { peers: PeerInfo[] }

const t = (s: string | null | undefined) => (s ? Date.parse(s) : NaN);
const hm = (iso: string) => { const d = new Date(iso); const p = (x: number) => String(x).padStart(2, '0'); return `${p(d.getHours())}:${p(d.getMinutes())}`; };

/** Trạng thái một kết nối (k1). Thứ tự: tạm dừng › chưa có khoá › lỗi (mạch mở / gói hỏng hẳn) › đang nối (biên nhận khớp mới nhất) › đang thử lại › chưa khớp › chưa gửi. */
export function peerStatus(p: PeerInfo): { key: string; label: string; tone: Tone; detail: string | null } {
  if (p.paused) return { key: 'paused', label: 'Tạm dừng', tone: 'warning', detail: `bởi ${p.paused.by}, ${hm(p.paused.at)}${p.paused.reason ? ` — "${p.paused.reason}"` : ''}` };
  // [2026-12-02 01:30 PM Johnny Chu - Chu Hoàng Anh] S007-I-5 k1 — kho bí mật lỗi KHÔNG phải "chưa ghép cặp"
  if (p.keysError) return { key: 'error', label: 'Lỗi', tone: 'danger', detail: p.keysError };
  if (p.keys.length === 0) return { key: 'unpaired', label: 'Chờ ghép cặp', tone: undefined, detail: 'chưa dán khoá kết nối' };
  if (p.circuit?.state === 'open') return { key: 'error', label: 'Lỗi', tone: 'danger', detail: `ngắt mạch sau ${p.circuit.fails} lần lỗi${p.circuit.openUntil ? ` · thử lại lúc ${hm(p.circuit.openUntil)}` : ''}` };
  if (p.deliveries.dead > 0) return { key: 'error', label: 'Lỗi', tone: 'danger', detail: `${p.deliveries.dead} gói gửi không được` };
  const r = t(p.lastReceiptAt); const s = t(p.lastSentAt);
  if (!Number.isNaN(r) && (Number.isNaN(s) || r >= s)) return { key: 'ok', label: 'Đang nối', tone: 'success', detail: 'biên nhận khớp' };
  if (p.deliveries.retry > 0 || p.circuit?.state === 'half_open') return { key: 'retry', label: 'Đang thử lại', tone: 'warning', detail: `${p.deliveries.retry} gói chờ lần thử tới` };
  if (!Number.isNaN(s)) return { key: 'unconfirmed', label: 'Chưa có biên nhận khớp', tone: 'warning', detail: 'đã gửi, bên kia chưa trả biên nhận khớp' };
  if (p.sends.length === 0) return { key: 'receive', label: 'Chỉ nhận', tone: 'info', detail: 'bản cài này không gửi gì tới đây' };
  return { key: 'idle', label: 'Chưa gửi gói nào', tone: undefined, detail: null };
}

/** Năm ô số đầu trang (k1). "Cần người xem" = gói gửi không được (cách ly nằm ở hộp thư, truyền `quarantined` nếu có). */
export function peerKpis(peers: PeerInfo[], quarantined = 0, now = Date.now()) {
  const st = peers.map(peerStatus);
  const pending = peers.reduce((a, p) => a + p.deliveries.pending, 0);
  const retry = peers.reduce((a, p) => a + p.deliveries.retry, 0);
  const dead = peers.reduce((a, p) => a + p.deliveries.dead, 0);
  const oldest = peers.map((p) => t(p.deliveries.oldestPendingAt)).filter((x) => !Number.isNaN(x)).sort((a, b) => a - b)[0];
  return {
    connected: st.filter((s) => s.key === 'ok').length, total: peers.length,
    paused: st.filter((s) => s.key === 'paused').length, unpaired: st.filter((s) => s.key === 'unpaired').length,
    pending, oldestMin: oldest === undefined ? null : Math.max(0, Math.round((now - oldest) / 60000)),
    retry, attention: dead + quarantined, dead, quarantined,
  };
}

/** Ghép trục chủ dữ liệu (core.authority.list) vào từng kết nối: trục bên kia làm chủ ⇒ "bản chiếu" ở đây. */
export function peerAxes(instance: string, items: { axis: string; ownerInstance: string | null }[] | undefined, labels: Record<string, string> = {}): string[] {
  return (items ?? []).filter((i) => i.ownerInstance === instance).map((i) => labels[i.axis] ?? i.axis);
}

const LANE: [string, string, (v: number) => string][] = [
  ['timeoutMs', 'Chờ trả lời tối đa', (v) => sec(v)],
  ['maxAttempts', 'Số lần thử tối đa', (v) => `${v} lần — hết lượt thì gói vào "Lỗi"`],
  ['baseDelayMs', 'Chờ trước lần thử lại đầu', (v) => `${sec(v)}, gấp đôi mỗi lần`],
  ['maxDelayMs', 'Chờ tối đa giữa hai lần thử', (v) => sec(v)],
  ['breakerAfter', 'Ngắt mạch sau', (v) => `${v} lần lỗi liên tiếp`],
  ['breakerBaseMs', 'Mạch mở lần đầu', (v) => sec(v)],
  ['breakerMaxMs', 'Mạch mở lâu nhất', (v) => sec(v)],
];
function sec(ms: number): string { if (ms < 1000) return `${ms} ms`; const s = ms / 1000; if (s < 120) return `${+s.toFixed(1)} giây`; const m = s / 60; return m < 120 ? `${+m.toFixed(1)} phút` : `${+(m / 60).toFixed(1)} giờ`; }
/** Thông số Lane (k3, chỉ đọc) ⇒ dòng có nhãn; khoá lạ vẫn hiện (không giấu). */
export function laneRows(lane: PeerLane | null | undefined): { key: string; label: string; value: string }[] {
  if (!lane) return []; // [2026-12-02 01:30 PM Johnny Chu - Chu Hoàng Anh] S007-I-5 k1 — bản cài chỉ nhận: không có kênh gửi
  const known = LANE.filter(([k]) => typeof lane[k] === 'number').map(([k, label, f]) => ({ key: k, label, value: f(lane[k] as number) }));
  const extra = Object.entries(lane).filter(([k, v]) => typeof v === 'number' && !LANE.some(([x]) => x === k)).map(([k, v]) => ({ key: k, label: k, value: String(v) }));
  return [...known, ...extra];
}

/** Lỗi đọc danh sách ⇒ câu + gợi ý. */
export function peersError(e: unknown): UiError {
  const x = (e ?? {}) as { code?: string; message?: string; requestId?: string };
  if (x.code === 'FORBIDDEN') return { message: 'Bạn không có quyền xem liên kết ứng dụng', hint: 'Nhờ chủ đơn vị cấp quyền sync:manage.', code: 'FORBIDDEN', ...(x.requestId ? { requestId: x.requestId } : {}) };
  if (x.code === 'NOT_FOUND' || x.code === 'UNKNOWN_ACTION') return { message: 'Bản lõi này chưa có danh sách liên kết', hint: 'Nâng lõi lên bản có core.sync.peers.list.', code: x.code };
  return { message: x.message ?? 'Không đọc được danh sách liên kết', code: x.code ?? 'INTERNAL_ERROR', ...(x.requestId ? { requestId: x.requestId } : {}) };
}
