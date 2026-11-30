// @bizcity-layer P events
// [2026-11-30 07:32 PM Johnny Chu - Chu Hoàng Anh] S002-4b — hình trên dây bizcity_sync@1 0.1 (bizcity-platform #48): JSON chuẩn hoá, băm nội dung,
//   phân lớp phản hồi của điểm nhận. Hàm thuần; test bằng vector chung (test/fixtures/sync-delivery.vectors.json, chép nguyên từ bizcity-platform d559874).
import { createHash, createHmac } from 'node:crypto';

// [2026-11-30 07:58 PM Johnny Chu - Chu Hoàng Anh] S002-4b phần 2 — chữ ký dời về đây (apps.signWebhook gọi lại hàm này): một khuôn cho webhook app ngoài
//   và giao tới bản cài khác (BIZCITY-SYNC §4); peer-delivery không phải import apps.ts.
/** `t=<giây>,v1=<hex HMAC-SHA256(bí mật, "<t>.<thân>")>`. Bên nhận so trong thời gian hằng, từ chối t lệch quá 5 phút. */
export function signHmac(secret: string, body: string, at = Math.floor(Date.now() / 1000)): string {
  return `t=${at},v1=${createHmac('sha256', secret).update(`${at}.${body}`).digest('hex')}`;
}

export const SYNC_CONTRACT = 'bizcity_sync@1' as const;

/** `SyncEvent` (BIZCITY-SYNC §3): phong bì sự kiện trên dây giữa các bản cài. */
export interface SyncEvent {
  id: string;
  type: string;
  version: number;
  /** slug đơn vị (spine) — không dùng mã số nội bộ. */
  tenant: string;
  occurredAt: string;
  source: { module: string; instance: string };
  subject: string;
  actor: { kind: 'user' | 'apikey' | 'ai' | 'system'; id: string };
  correlationId?: string | null;
  causationId?: string | null;
  entity?: { ref: string; version: number };
  authorityEpoch?: number;
  docRef?: string;
  data: Record<string, unknown>;
}

export interface SyncTarget { instance: string; tenant: string }
export interface DeliveryEnvelope { contract: typeof SYNC_CONTRACT; event: SyncEvent; target: SyncTarget }

/** `DeliveryReceipt` (BIZCITY-SYNC §5): điểm nhận trả sau khi sổ nhận đã commit. */
export interface DeliveryReceipt {
  contract: typeof SYNC_CONTRACT;
  kind: 'delivery';
  eventId: string;
  source: string;
  target: SyncTarget;
  bodyHash: string;
  receivedAt: string;
  duplicate?: boolean;
  inbox: 'received' | 'processed' | 'buffered' | 'quarantined' | 'failed';
}

/** JSON chuẩn hoá: khoá sắp theo điểm mã ở mọi cấp, không khoảng trắng, chuỗi / số như JSON.stringify, bỏ undefined. */
export function canonicalJson(v: unknown): string {
  if (v === null || typeof v === 'boolean' || typeof v === 'string') return JSON.stringify(v);
  if (typeof v === 'number') { if (!Number.isFinite(v)) throw new Error('số không hữu hạn'); return JSON.stringify(v); }
  if (Array.isArray(v)) return `[${v.map(canonicalJson).join(',')}]`;
  if (typeof v === 'object') {
    const o = v as Record<string, unknown>;
    const keys = Object.keys(o).filter((k) => o[k] !== undefined).sort();
    return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalJson(o[k])}`).join(',')}}`;
  }
  throw new Error(`kiểu không hỗ trợ: ${typeof v}`);
}

/** `bodyHash` = sha256 trên JSON chuẩn hoá của `event` (không gồm `target`). */
export const bodyHash = (event: unknown): string => `sha256:${createHash('sha256').update(canonicalJson(event), 'utf8').digest('hex')}`;

export type SendResponse =
  | { status: number; receipt?: unknown; retryAfter?: number }
  | { network: 'timeout' | 'refused' | 'reset' | 'error' };

export type SendClass =
  | { class: 'done' }
  | { class: 'retry'; reason: string; retryAfterSec?: number }
  | { class: 'permanent'; reason: string };

/** Phân lớp phản hồi ở bên gửi (BIZCITY-SYNC §6, R-STD-SYNC-6 / 8): 2xx chỉ xong khi biên nhận khớp (eventId, target). */
export function classifyResponse(response: SendResponse, expect: { eventId: string; target: SyncTarget }, opts: { maxRetryAfterSec?: number } = {}): SendClass {
  const maxRetryAfterSec = opts.maxRetryAfterSec ?? 3600;
  if ('network' in response) return { class: 'retry', reason: `network:${response.network}` };
  const s = response.status;
  if (s >= 200 && s < 300) {
    const r = response.receipt as Partial<DeliveryReceipt> | undefined;
    if (!r || r.eventId !== expect.eventId || r.target?.instance !== expect.target.instance || r.target?.tenant !== expect.target.tenant) {
      return { class: 'retry', reason: 'receipt-mismatch' };
    }
    return { class: 'done' };
  }
  if (s === 429 || s === 503) {
    const ra = typeof response.retryAfter === 'number' && Number.isFinite(response.retryAfter) ? Math.min(Math.max(0, response.retryAfter), maxRetryAfterSec) : undefined;
    return ra === undefined ? { class: 'retry', reason: `http:${s}` } : { class: 'retry', reason: `http:${s}`, retryAfterSec: ra };
  }
  if (s >= 500) return { class: 'retry', reason: `http:${s}` };
  return { class: 'permanent', reason: `http:${s}` };
}
