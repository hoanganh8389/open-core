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

test('mô hình phía nhận feed: lặp / sai thứ tự / bia mộ — mọi bất biến giữ', async () => {
  const r = await explore(nhan, {});
  assert.equal(r.violation, undefined);
  assert.ok(r.states >= 10);
});
