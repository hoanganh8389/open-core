// [2026-11-30 05:56 PM Johnny Chu - Chu Hoàng Anh] S007-T-6 — hợp đồng định danh + chủ dữ liệu dưới dạng hàm thuần, chạy bằng vector chung
// (vectors/identity-authority.vectors.json) TRƯỚC khi viết sổ nhận / feed / chuyển chủ (T-10, T-11). Một bản luật, mọi hiện thực (TS, PHP, SQL) chạy cùng vector.
//   resolveCodeAt        ADR-0008 D5: (mã, ngày) ⇒ đúng một khoảng hiệu lực — current · superseded · not_yet · not_found · conflict (vi phạm D4)
//   decideLocalWrite     ADR-0002 §2: ai được ghi một trục ở bản cài này (local + đúng instance)
//   decideIncomingChange ADR-0002 §5 + ADR-0008 D5.5: bản chiếu nhận thay đổi từ chủ — đúng chủ, đúng epoch; sai ⇒ lý do để cách ly, không ghi đè

/** Một khoảng hiệu lực của mã: `ref` là bản ghi mà mã trỏ tới; ngày dạng `YYYY-MM-DD`, `validTo` không gồm (null = đang dùng). */
export interface CodeRange<R = string> { ref: R; validFrom: string; validTo: string | null }
export type CodeAtStatus = 'current' | 'superseded' | 'not_yet' | 'not_found' | 'conflict';
export interface CodeAt<R = string> { status: CodeAtStatus; range: CodeRange<R> | null; refs?: R[] }

const covers = (r: CodeRange<unknown>, day: string) => r.validFrom <= day && (r.validTo === null || r.validTo > day);

/**
 * Tra mã tại ngày `day`:
 * - có khoảng phủ `day` ⇒ `current` (hai khoảng phủ cùng ngày mà khác bản ghi ⇒ `conflict`, kèm `refs` — mã bị cấp lại, trái D4);
 * - mọi khoảng bắt đầu sau `day` ⇒ `not_yet`, trả khoảng bắt đầu sớm nhất;
 * - còn lại ⇒ `superseded`, trả khoảng đã bắt đầu GẦN `day` nhất (không lấy khoảng tương lai, kể cả khi mã tạm ngừng rồi dùng lại).
 */
export function resolveCodeAt<R>(ranges: readonly CodeRange<R>[], day: string): CodeAt<R> {
  if (!ranges.length) return { status: 'not_found', range: null };
  const hits = ranges.filter((r) => covers(r, day));
  if (hits.length) {
    const refs = [...new Set(hits.map((h) => JSON.stringify(h.ref)))];
    const latest = hits.reduce((a, b) => (b.validFrom > a.validFrom ? b : a));
    return refs.length > 1 ? { status: 'conflict', range: latest, refs: hits.map((h) => h.ref) } : { status: 'current', range: latest };
  }
  const started = ranges.filter((r) => r.validFrom <= day);
  if (!started.length) return { status: 'not_yet', range: ranges.reduce((a, b) => (b.validFrom < a.validFrom ? b : a)) };
  return { status: 'superseded', range: started.reduce((a, b) => (b.validFrom > a.validFrom ? b : a)) };
}

/** Chủ một trục như bản cài này thấy (khớp `DataAuthority` của master-data-core). */
export interface AuthorityView { ownerInstance: string; epoch: number; state: 'local' | 'transferring' | 'replica' }
export type LocalWriteReason = 'AXIS_TRANSFERRING' | 'AXIS_READ_ONLY';

/** Bản cài `instance` có được ghi trục này không. Chưa có dòng chủ ⇒ được (app đứng riêng, ensureLocal tạo sau). */
export function decideLocalWrite(a: AuthorityView | undefined, instance: string): { ok: true } | { ok: false; reason: LocalWriteReason } {
  if (!a) return { ok: true };
  if (a.state === 'transferring') return { ok: false, reason: 'AXIS_TRANSFERRING' };
  if (a.state === 'replica' || a.ownerInstance !== instance) return { ok: false, reason: 'AXIS_READ_ONLY' };
  return { ok: true };
}

export type IncomingReason = 'NOT_REPLICA' | 'NOT_OWNER' | 'STALE_EPOCH' | 'EPOCH_AHEAD';

/**
 * Bản chiếu nhận một thay đổi danh mục `{fromInstance, epoch}` (D5.5: mọi thay đổi mang version + epoch).
 * Chỉ nhận khi: trục đang là bản chiếu, người gửi đúng là chủ, epoch bằng epoch đang biết.
 * - `NOT_REPLICA`: mình là chủ (hoặc đang chuyển) ⇒ thay đổi từ ngoài là đề xuất, không phải lệnh ghi;
 * - `NOT_OWNER`: người gửi không phải chủ ⇒ đẩy trái phép;
 * - `STALE_EPOCH`: epoch cũ ⇒ chủ cũ sau khi chuyển, bỏ (ghi bằng chứng);
 * - `EPOCH_AHEAD`: epoch mới hơn mình biết ⇒ chưa nhận bản ghi chuyển chủ, cách ly chờ đối soát — không tự nâng epoch.
 */
export function decideIncomingChange(a: AuthorityView | undefined, change: { fromInstance: string; epoch: number }): { accept: true } | { accept: false; reason: IncomingReason } {
  if (!a || a.state !== 'replica') return { accept: false, reason: 'NOT_REPLICA' };
  if (change.fromInstance !== a.ownerInstance) return { accept: false, reason: 'NOT_OWNER' };
  if (change.epoch < a.epoch) return { accept: false, reason: 'STALE_EPOCH' };
  if (change.epoch > a.epoch) return { accept: false, reason: 'EPOCH_AHEAD' };
  return { accept: true };
}
