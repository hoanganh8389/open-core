// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-01 05:29 PM Johnny Chu - Chu Hoàng Anh] S007-I-6 — logic thuần của màn Chủ dữ liệu (mockup c1…c8, chủ duyệt 2026-12-01; docs/ui/CHU-DU-LIEU.md):
//   loại dòng (chủ · đang chuyển · bản chiếu), nút được phép, lịch sử đọc được, câu lỗi cho từng lý do CONFLICT, xác nhận bằng MÃ TRỤC (tên chỉ gợi ý).
//   Không gọi mạng, không React — test được bằng node:test.

/** Khuôn đầu ra `core.authority.get` (packages/platform/src/entity/authority.ts). */
export interface AuthorityView { axis: string; ownerInstance: string; epoch: number; state: 'local' | 'transferring' | 'replica'; since: string }
export interface AuthorityGet { self: string | null; authority: AuthorityView | null; history: Record<string, unknown>[] }

/** Trục app khai cho màn: mã (xuyên suốt) + tên gợi ý. */
export interface AxisDef { axis: string; label: string; count?: number }

export type RowKind = 'own' | 'transferring' | 'replica' | 'other-owner' | 'none';

/**
 * Loại dòng nhìn từ bản cài NÀY.
 *   local + chủ là mình ⇒ own · transferring ⇒ transferring · replica ⇒ replica
 *   local nhưng chủ là bản cài khác (bản ghi cũ chưa theo kịp) ⇒ other-owner · chưa có bản ghi ⇒ none
 */
export function rowKind(g: AuthorityGet | undefined): RowKind {
  const a = g?.authority;
  if (!a) return 'none';
  if (a.state === 'replica') return 'replica';
  if (a.state === 'transferring') return 'transferring';
  return g!.self && a.ownerInstance !== g!.self ? 'other-owner' : 'own';
}

export const KIND_LABEL: Record<RowKind, string> = { own: 'Chủ', transferring: 'Đang chuyển', replica: 'Bản chiếu', 'other-owner': 'Chủ khác', none: 'Chưa khai' };

/** Đích đang chuyển tới (bước freeze gần nhất trong lịch sử). */
export function transferTarget(history: Record<string, unknown>[]): string | null {
  for (let i = history.length - 1; i >= 0; i--) { const h = history[i]!; if (h.op === 'freeze') return typeof h.to === 'string' ? h.to : null; if (h.op === 'cancel' || h.op === 'activate') return null; }
  return null;
}

/** Nút được phép trên một dòng. `canWrite` = người xem có settings:write (app biết từ phiên). */
export function rowActions(kind: RowKind, canWrite: boolean): { freeze: boolean; cancel: boolean; locked?: string } {
  if (kind === 'own') return canWrite ? { freeze: true, cancel: false } : { freeze: false, cancel: false, locked: 'Cần quyền settings:write. Nhờ chủ cửa hàng cấp ở Cài đặt › Vai & quyền.' };
  if (kind === 'transferring') return canWrite ? { freeze: false, cancel: true } : { freeze: false, cancel: false, locked: 'Cần quyền settings:write để huỷ chuyển.' };
  return { freeze: false, cancel: false };
}

const OP: Record<string, string> = { freeze: 'Đóng băng', cancel: 'Huỷ chuyển', activate: 'Kích hoạt chủ mới', accept: 'Nhận chủ', follow: 'Theo chủ mới', decline: 'Từ chối nhận chủ', init: 'Bắt đầu làm chủ' };
const STATE: Record<string, string> = { local: 'chủ', transferring: 'đang chuyển', replica: 'bản chiếu' };

/** Lịch sử trục ⇒ dòng đọc được, mới nhất trước. */
export function historyLines(history: Record<string, unknown>[]): { title: string; detail: string; from?: string }[] {
  return [...history].reverse().map((h) => {
    const op = String(h.op ?? '');
    const target = typeof h.to === 'string' ? ` → ${h.to}` : typeof h.from === 'string' && op === 'accept' ? ` ← ${h.from}` : '';
    const at = typeof h.at === 'string' ? h.at.slice(0, 16).replace('T', ' ') : '';
    const bits = [at, typeof h.actor === 'string' ? h.actor : '', typeof h.reason === 'string' ? `"${h.reason}"` : ''].filter(Boolean);
    const f = h.from && typeof h.from === 'object' ? (h.from as { state?: string; epoch?: number }) : null;
    return { title: `${OP[op] ?? op}${target}`, detail: bits.join(' · '), ...(f ? { from: `từ: ${STATE[f.state ?? ''] ?? f.state} · epoch ${f.epoch}` } : {}) };
  });
}

/** Câu cho người dùng + cách sửa theo lý do CONFLICT (mockup c7). Lý do lạ ⇒ dùng câu của máy chủ. */
const REASON: Record<string, { message: string; hint: string }> = {
  AXIS_TRANSFERRING: { message: 'Danh mục đang chuyển chủ: tạm dừng sửa.', hint: 'Chờ kích hoạt chủ mới, hoặc nhờ quản trị huỷ chuyển.' },
  AXIS_READ_ONLY: { message: 'Danh mục do bản cài khác quản lý.', hint: 'Gửi đề xuất cho chủ, hoặc sửa ở bản cài chủ.' },
  NOT_LOCAL: { message: 'Bản cài này không đang là chủ của trục.', hint: 'Đọc lại màn — có thể vừa có người đóng băng hoặc chuyển.' },
  SAME_OWNER: { message: 'Bản cài nhận đã là chủ của trục.', hint: 'Chọn bản cài khác.' },
  NOT_OWNER: { message: 'Bản cài này không phải chủ của trục.', hint: 'Làm ở bản cài đang là chủ.' },
  REPLICA_FINAL: { message: 'Bản chiếu không chuyển chủ được.', hint: 'Làm ở bản cài đang là chủ.' },
  NOT_TRANSFERRING: { message: 'Trục không còn đang chuyển (có người vừa huỷ?).', hint: 'Đọc lại lịch sử trục.' },
  TARGET_MISMATCH: { message: 'Bản cài nhận khác bản cài đã chọn lúc đóng băng.', hint: 'Huỷ chuyển rồi đóng băng lại với đúng bản cài.' },
  EPOCH_NOT_AHEAD: { message: 'Epoch của bên nhận không mới hơn epoch ở đây.', hint: 'Nhờ bên nhận đồng ý lại; màn tự đọc epoch mới.' },
  OUTBOX_NOT_DRAINED: { message: 'Còn sự kiện của trục chưa giao xong.', hint: 'Mở Hộp thư kết nối, chờ gửi hết hoặc xử lý gói lỗi, rồi thử lại.' },
  NOT_REPLICA: { message: 'Chỉ bản chiếu mới theo chủ mới.', hint: 'Đọc lại màn.' },
  NO_AUTHORITY: { message: 'Trục chưa có chủ ở bản cài này.', hint: 'Khai trục trong ứng dụng trước.' },
};
export type ScreenError = { code?: string; message?: string; requestId?: string; details?: { reason?: string; remedy?: { hint?: string } } & Record<string, unknown> };
export function authorityError(e: ScreenError): { message: string; hint?: string; code: string; requestId?: string } {
  const reason = typeof e.details?.reason === 'string' ? e.details.reason : undefined;
  const known = reason ? REASON[reason] : undefined;
  const code = [e.code ?? 'INTERNAL_ERROR', reason].filter(Boolean).join(' · ');
  const hint = known?.hint ?? e.details?.remedy?.hint;
  return { message: known?.message ?? e.message ?? 'Không làm được', ...(hint ? { hint } : {}), code, ...(e.requestId ? { requestId: e.requestId } : {}) };
}

/** Chủ chốt 2026-12-01: xác nhận bằng MÃ TRỤC (xuyên suốt) — đúng từng ký tự, bỏ khoảng trắng hai đầu. */
export const confirmMatches = (typed: string, axis: string) => typed.trim() === axis;
