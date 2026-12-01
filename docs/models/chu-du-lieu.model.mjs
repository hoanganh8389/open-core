// [2026-11-30 11:25 PM Johnny Chu - Chu Hoàng Anh] R-PLAT-6 — mô hình trục chủ dữ liệu qua hai bản cài (S004-DB-4 + bizcity_sync@1), đặc tả TLA+ đi cùng: ChuDuLieu.tla.
// A = app (Cake) đang là chủ local; K = kế toán, bản cài khác, cũng có dòng data_authority của riêng nó (local, chủ = K). Chuyển chủ A ⇒ K.
// K phát thay đổi kèm meta.owner = { K, epoch của K }; A nhận bằng decideIncomingChange. Kênh không thứ tự, có lặp (thông điệp ở lại trong tập).
// Hàm luật lấy từ @bizcity/contracts đã build — mô hình kiểm CHÍNH mã đang chạy.
const C = await import('../../packages/contracts/dist/index.js');

const A = 'cake-1', K = 'ketoan-1';
const MAX_VER = 2;      // số thay đổi K phát
const MAX_EPOCH = 3;    // trần epoch để không gian hữu hạn

/**
 * Biến thể:
 *  - mac_dinh       giao thức đúng: K NHẬN chủ trước (acceptOwnership: epoch K = max(epoch K, epoch A) + 1), A kích hoạt với ĐÚNG epoch K công bố.
 *  - giao_thuc_cu   giao thức trước bản sửa (#141): A kích hoạt tự đặt epoch = epoch A + 1, K không đổi epoch ⇒ tái hiện lỗi L-96.
 *  - mac_dinh có thêm bản cài thứ ba R (bản chiếu của A từ đầu, KHÔNG tham gia chuyển chủ) theo chủ mới bằng bước follow (L-98 đã sửa).
 *  - ban_chieu_thu_ba_cu  R không có bước follow (luật trước bản sửa) ⇒ tái hiện lỗi L-98.
 */
// [2026-12-01 12:29 AM Johnny Chu - Chu Hoàng Anh] S007-T-7 / L-98 — biến thể ba bản cài: R chỉ đi theo các bước luật thật cho phép (decideTransition); bất biến
//   "mọi bản chiếu nhận được thay đổi mới của chủ" bắt lỗi kèm vết. Khi L-98 được sửa (chủ chọn giao thức), gộp R vào mac_dinh.
// [2026-12-01 02:05 PM Johnny Chu - Chu Hoàng Anh] L-98 — đã sửa (decideTransition op follow): R vào mac_dinh; biến thể _cu tắt follow để tái hiện lỗi
export const variants = { mac_dinh: { accept: true, thirdReplica: true, follow: true }, giao_thuc_cu: { accept: false }, ban_chieu_thu_ba_cu: { accept: true, thirdReplica: true, follow: false } };
const R = 'kiot-1';

const init = (o = {}) => [{
  ...(o.thirdReplica ? { r: { ownerInstance: A, epoch: 1, state: 'replica' } } : {}),
  a: { ownerInstance: A, epoch: 1, state: 'local' },
  k: { ownerInstance: K, epoch: 1, state: 'local' },
  target: null,                // chủ mới A đã ghi lúc đóng băng
  sent: [],                    // thông điệp K đã phát: [epoch, ver] (tập, sắp xếp)
  applied: 0,                  // version cao nhất A đã nhận
  kVer: 0,                     // version K đã phát tới
}];

const add = (set, m) => (set.some((x) => x[0] === m[0] && x[1] === m[1]) ? set : [...set, m].sort((x, y) => x[0] - y[0] || x[1] - y[1]));

function next(s, o) {
  const out = [];
  const put = (action, patch) => out.push({ action, state: { ...s, ...patch } });
  // A đóng băng để chuyển cho K
  const f = C.decideTransition(s.a, { op: 'freeze', instance: A, to: K });
  if (f.ok) put('A.freeze→K', { a: f.next, target: K });
  // A huỷ
  const c = C.decideTransition(s.a, { op: 'cancel', instance: A });
  if (c.ok) put('A.cancel', { a: c.next, target: null });
  if (o.accept) {
    // K nhận chủ: nâng epoch vượt epoch của A (K thấy epoch A qua bắt tay chuyển chủ)
    const acc = C.decideTransition(s.k, { op: 'accept', instance: K, fromEpoch: s.a.epoch });
    if (s.a.state === 'transferring' && s.target === K && s.k.epoch <= s.a.epoch && acc.ok && acc.next.epoch <= MAX_EPOCH) put('K.accept', { k: acc.next });
    // A kích hoạt với epoch K công bố (phải lớn hơn epoch A)
    const g = C.decideTransition(s.a, { op: 'activate', instance: A, to: K, epoch: s.k.epoch }, s.target);
    if (g.ok) put(`A.activate(epoch=${s.k.epoch})`, { a: g.next });
  } else {
    // giao thức cũ: A tự đặt epoch + 1, không hỏi K
    if (s.a.state === 'transferring' && s.target === K && s.a.epoch + 1 <= MAX_EPOCH) put('A.activate(tự +1)', { a: { ownerInstance: K, epoch: s.a.epoch + 1, state: 'replica' } });
  }
  // R (bản chiếu thứ ba) chỉ đổi được bằng bước luật cho phép: thử mọi bước có thể với thông tin R thấy được (chủ mới, epoch mới)
  if (s.r) for (const op of [{ op: 'accept', instance: R, fromEpoch: s.k.epoch }, { op: 'activate', instance: R, to: K, epoch: s.k.epoch },
    ...(o.follow ? [{ op: 'follow', instance: R, to: s.a.ownerInstance, epoch: s.a.epoch }] : [])]) {
    // follow: người quản trị R đọc chủ + epoch mà A đã công bố khi kích hoạt (core.authority.get) — R chỉ biết thông tin này sau khi A thành bản chiếu
    if (op.op === 'follow' && s.a.state !== 'replica') continue;
    const t = C.decideTransition(s.r, op, K);
    if (t.ok && t.next.epoch <= MAX_EPOCH) put(`R.${op.op}`, { r: t.next });
  }
  // K phát một thay đổi mới với epoch hiện tại của K
  if (s.k.state === 'local' && s.kVer < MAX_VER) put(`K.publish(v${s.kVer + 1})`, { kVer: s.kVer + 1, sent: add(s.sent, [s.k.epoch, s.kVer + 1]) });
  // A nhận một thông điệp bất kỳ đã phát (lặp / sai thứ tự được)
  for (const [e, v] of s.sent) {
    const d = C.decideIncomingChange(s.a, { fromInstance: K, epoch: e });
    if (d.accept && v > s.applied) put(`A.receive(e${e},v${v})`, { applied: v });
  }
  return out;
}

const invariants = {
  /** Sau khi A thành bản chiếu, A không còn ghi được (một chủ ghi). */
  'A là bản chiếu ⇒ A không ghi': (s) => s.a.state !== 'replica' || !C.decideLocalWrite(s.a, A).ok || 'A vẫn ghi được',
  /** Bản chiếu chỉ theo đúng chủ đã đóng băng. */
  'chủ của bản chiếu = chủ đã đóng băng': (s) => s.a.state !== 'replica' || s.a.ownerInstance === s.target || `chủ ${s.a.ownerInstance} ≠ ${s.target}`,
  /** Sau khi chuyển xong, A NHẬN được thay đổi mới của chủ mới (nếu không: mọi thay đổi của kế toán bị cách ly vĩnh viễn). */
  'bản chiếu nhận được thay đổi mới của chủ': (s) => s.a.state !== 'replica' || C.decideIncomingChange(s.a, { fromInstance: K, epoch: s.k.epoch }).accept
    || `A (epoch ${s.a.epoch}) từ chối thay đổi mới của K (epoch ${s.k.epoch}): ${C.decideIncomingChange(s.a, { fromInstance: K, epoch: s.k.epoch }).reason}`,
  /** Bản chiếu thứ ba (nếu có) KHÔNG BAO GIỜ KẸT (L-98): sau khi A đã giao chủ, R hoặc đã nhận được thay đổi của chủ mới, hoặc còn một bước luật cho phép
   *  (follow, người quản trị xác nhận) đưa R tới chỗ nhận được. Bước thủ công ⇒ có khoảng chờ; điều cấm là không còn đường nào. */
  // [2026-12-01 02:05 PM Johnny Chu - Chu Hoàng Anh] L-98 — bất biến "không kẹt" thay cho "nhận ngay" (bước follow là thủ công)
  'bản chiếu thứ ba không bao giờ kẹt': (s, o = {}) => {
    if (!s.r || s.a.state !== 'replica') return true;
    const ok = (r) => C.decideIncomingChange(r, { fromInstance: K, epoch: s.k.epoch }).accept;
    if (ok(s.r)) return true;
    const f = o.follow ? C.decideTransition(s.r, { op: 'follow', instance: R, to: s.a.ownerInstance, epoch: s.a.epoch }) : { ok: false, reason: 'REPLICA_FINAL' };
    if (f.ok && ok(f.next)) return true;
    return `R (chủ ${s.r.ownerInstance}, epoch ${s.r.epoch}) từ chối thay đổi của K (epoch ${s.k.epoch}): ${C.decideIncomingChange(s.r, { fromInstance: K, epoch: s.k.epoch }).reason}, và không còn bước nào theo chủ mới (${f.ok ? 'theo xong vẫn từ chối' : f.reason})`;
  },
  /** Epoch của A không giảm và không vượt trần. */
  'epoch hợp lệ': (s) => (s.a.epoch >= 1 && s.a.epoch <= MAX_EPOCH && s.k.epoch >= 1) || 'epoch ngoài khoảng',
};

export default { name: 'chu-du-lieu', variants, init, next, invariants };
