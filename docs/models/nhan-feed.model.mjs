// [2026-11-30 11:25 PM Johnny Chu - Chu Hoàng Anh] R-PLAT-6 — mô hình phía nhận feed (decideApply, ADR-0003 §2.6), đặc tả TLA+ đi cùng: NhanFeed.tla.
// Một bản ghi ở chủ đi qua: v1 thêm · v2 sửa · v3 xoá · v4 khôi phục. Kênh KHÔNG thứ tự và CÓ LẶP: bên nhận có thể nhận bất kỳ dòng nào đã phát, bao nhiêu lần.
// Bất biến: version bản chiếu không lùi; bản chiếu luôn bằng đúng một dòng chủ đã phát (không trộn); đã thấy xoá v3 thì chỉ v4 mới hồi sinh được.
const C = await import('../../packages/contracts/dist/index.js');
const AUTH = { ownerInstance: 'ketoan-1', epoch: 2, state: 'replica' };
const OWNER = { instance: 'ketoan-1', epoch: 2 };
const ROWS = [{ version: 1, deleted: false }, { version: 2, deleted: false }, { version: 3, deleted: true }, { version: 4, deleted: false }];

export const variants = { mac_dinh: {} };
const init = () => [{ published: 0, local: null, maxSeen: 0 }];

function next(s) {
  const out = [];
  if (s.published < ROWS.length) out.push({ action: `chủ.phát(v${s.published + 1})`, state: { ...s, published: s.published + 1 } });
  for (const row of ROWS.slice(0, s.published)) {
    const d = C.decideApply(AUTH, OWNER, s.local, row);
    const local = d.action === 'insert' || d.action === 'update' || d.action === 'tombstone' ? { version: row.version, deleted: row.deleted } : s.local;
    out.push({ action: `nhận(v${row.version})⇒${d.action}${d.reason ? ':' + d.reason : ''}`, state: { ...s, local, maxSeen: Math.max(s.maxSeen, local?.version ?? 0) } });
  }
  return out;
}

const invariants = {
  'version bản chiếu không lùi': (s) => (s.local?.version ?? 0) === s.maxSeen || `bản chiếu v${s.local?.version} < đã từng có v${s.maxSeen}`,
  'bản chiếu = đúng một dòng chủ đã phát': (s) => !s.local || ROWS.some((r) => r.version === s.local.version && r.deleted === s.local.deleted && r.version <= s.published) || `trạng thái lạ ${JSON.stringify(s.local)}`,
  'đã xoá thì chỉ bản mới hơn hồi sinh': (s) => !s.local || s.local.deleted || s.local.version !== 3 || 'v3 là xoá mà bản chiếu còn sống',
};

export default { name: 'nhan-feed', variants, init, next, invariants };
