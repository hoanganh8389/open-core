// [2026-11-30 11:25 PM Johnny Chu - Chu Hoàng Anh] R-PLAT-6 — bộ duyệt mô hình (tools/kiem-mo-hinh.mjs) phải BẮT được lỗi thật: biến thể "giao_thuc_cu" của mô hình
// chu-du-lieu (lỗi L-96) vi phạm "bản chiếu nhận được thay đổi mới của chủ" kèm vết; biến thể mặc định (giao thức đã sửa) và mô hình nhan-feed giữ mọi bất biến.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { explore } = await import('../../../tools/kiem-mo-hinh.mjs');
const chu = (await import('../../../docs/models/chu-du-lieu.model.mjs')).default;
const nhan = (await import('../../../docs/models/nhan-feed.model.mjs')).default;

test('mô hình chủ dữ liệu: giao thức cũ (L-96) bị bắt kèm vết; giao thức đã sửa giữ mọi bất biến', async () => {
  const old = await explore(chu, chu.variants.giao_thuc_cu);
  assert.equal(old.violation?.invariant, 'bản chiếu nhận được thay đổi mới của chủ');
  assert.match(old.violation.reason, /STALE_EPOCH/);
  assert.deepEqual(old.violation.trace.map((t) => t.action), ['khởi đầu', 'A.freeze→K', 'A.activate(tự +1)'], 'vết ngắn nhất 3 bước');
  const ok = await explore(chu, chu.variants.mac_dinh);
  assert.equal(ok.violation, undefined);
  assert.ok(ok.states > 10);
});

// [2026-12-01 12:29 AM Johnny Chu - Chu Hoàng Anh] S007-T-7 / L-98 — ba bản cài: bản chiếu thứ ba không tham gia chuyển chủ.
// [2026-12-01 02:05 PM Johnny Chu - Chu Hoàng Anh] L-98 — đã sửa (op follow): luật cũ (không follow) vẫn bị bắt kèm vết; mặc định (có R + follow) giữ mọi bất biến.
test('L-98: luật cũ ⇒ bản chiếu thứ ba kẹt (NOT_OWNER, vết 3 bước); có bước follow ⇒ không bao giờ kẹt', async () => {
  const r = await explore(chu, chu.variants.ban_chieu_thu_ba_cu);
  assert.equal(r.violation?.invariant, 'bản chiếu thứ ba không bao giờ kẹt');
  assert.match(r.violation.reason, /NOT_OWNER/);
  assert.deepEqual(r.violation.trace.map((t) => t.action), ['khởi đầu', 'A.freeze→K', 'K.accept', 'A.activate(epoch=2)']);
  const ok = await explore(chu, chu.variants.mac_dinh);
  assert.equal(ok.violation, undefined);
  assert.ok(chu.variants.mac_dinh.thirdReplica, 'mặc định có bản cài thứ ba');
});

test('mô hình phía nhận feed: lặp / sai thứ tự / bia mộ — mọi bất biến giữ', async () => {
  const r = await explore(nhan, {});
  assert.equal(r.violation, undefined);
  assert.ok(r.states >= 10);
});
