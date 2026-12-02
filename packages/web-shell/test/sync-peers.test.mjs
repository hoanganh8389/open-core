// [2026-12-02 09:24 AM Johnny Chu - Chu Hoàng Anh] S007-I-5 k1 / k3 — Liên kết ứng dụng: trạng thái theo biên nhận khớp, năm ô số, trục bản chiếu, thông số
//   Lane chỉ đọc, vẽ (SSR) trên khuôn core.sync.peers.list lane T chốt 2026-12-02. Chưa có test HTTP: action chưa vào main (thêm khi lane T merge).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const M = await import('../dist/sync-peers-model.js');
const V = await import('../dist/sync-peers.js');
const r = (el) => renderToStaticMarkup(el);
const NOW = Date.parse('2026-12-02T03:40:00Z');
const P = (o) => ({ instance: 'kt-a', url: 'ketoan.vi-du.vn', sends: ['cake.order-request.submitted'], receives: ['bizcity.ledger.entry.posted'], keys: [{ keyId: 'k-1', direction: 'gui', fingerprint: '7F2A 91C0' }],
  circuit: { state: 'closed', fails: 0, openUntil: null }, deliveries: { pending: 0, retry: 0, dead: 0, oldestPendingAt: null },
  lastReceiptAt: '2026-12-02T03:38:00Z', lastSentAt: '2026-12-02T03:38:00Z', paused: null, lane: { timeoutMs: 30000, maxAttempts: 12, baseDelayMs: 5000, maxDelayMs: 3600000 }, ...o });

test('peerStatus: đang nối CHỈ khi biên nhận khớp mới nhất; tạm dừng / chưa khoá / mạch mở / gói hỏng / thử lại / chưa khớp / chỉ nhận', () => {
  assert.equal(M.peerStatus(P()).label, 'Đang nối');
  assert.equal(M.peerStatus(P({ lastSentAt: '2026-12-02T03:39:00Z' })).key, 'unconfirmed', 'gửi sau biên nhận khớp cuối ⇒ chưa phải "đang nối"');
  assert.equal(M.peerStatus(P({ lastSentAt: '2026-12-02T03:39:00Z', deliveries: { pending: 2, retry: 2, dead: 0, oldestPendingAt: null } })).label, 'Đang thử lại');
  const loi = M.peerStatus(P({ circuit: { state: 'open', fails: 5, openUntil: '2026-12-02T03:45:00Z' } })); assert.equal(loi.label, 'Lỗi'); assert.match(loi.detail, /ngắt mạch sau 5 lần lỗi/);
  assert.match(M.peerStatus(P({ deliveries: { pending: 0, retry: 0, dead: 3, oldestPendingAt: null } })).detail, /3 gói gửi không được/);
  assert.equal(M.peerStatus(P({ keys: [] })).label, 'Chờ ghép cặp');
  const td = M.peerStatus(P({ paused: { by: 'Lan', at: '2026-12-02T01:15:00Z', reason: 'bảo trì xưởng' }, circuit: { state: 'open', fails: 9, openUntil: null } }));
  assert.equal(td.label, 'Tạm dừng', 'tạm dừng thắng mọi trạng thái khác'); assert.match(td.detail, /bởi Lan.*bảo trì xưởng/);
  assert.equal(M.peerStatus(P({ sends: [], lastSentAt: null, lastReceiptAt: null })).label, 'Chỉ nhận');
  assert.equal(M.peerStatus(P({ lastSentAt: null, lastReceiptAt: null })).label, 'Chưa gửi gói nào');
});

test('peerKpis, peerAxes, laneRows, peersError', () => {
  const ps = [P(), P({ instance: 'kiot', lastSentAt: '2026-12-02T03:39:00Z', deliveries: { pending: 14, retry: 3, dead: 1, oldestPendingAt: '2026-12-02T03:34:00Z' } }), P({ instance: 'mrp', paused: { by: 'Lan', at: '2026-12-02T01:15:00Z', reason: null } }), P({ instance: 'hrm', keys: [] })];
  assert.deepEqual(M.peerKpis(ps, 1, NOW), { connected: 1, total: 4, paused: 1, unpaired: 1, pending: 14, oldestMin: 6, retry: 3, attention: 2, dead: 1, quarantined: 1 });
  assert.deepEqual(M.peerAxes('kt-a', [{ axis: 'item', ownerInstance: 'kt-a' }, { axis: 'partner', ownerInstance: 'self' }, { axis: 'uom', ownerInstance: 'kt-a' }], { item: 'Mặt hàng' }), ['Mặt hàng', 'uom']);
  assert.deepEqual(M.peerAxes('x', undefined), []);
  assert.deepEqual(M.laneRows({ timeoutMs: 30000, maxDelayMs: 3600000, laLa: 7 }).map((x) => [x.key, x.value]), [['timeoutMs', '30 giây'], ['maxDelayMs', '60 phút'], ['laLa', '7']]);
  assert.match(M.peersError({ code: 'NOT_FOUND', status: 0 }).hint, /core.sync.peers.list/);
  assert.match(M.peersError({ code: 'FORBIDDEN' }).hint, /sync:manage/);
});

test('vẽ k1: ô số, bảng kết nối, trục bản chiếu, nút chờ lõi bị khoá nói vì sao; rỗng / chưa có action có lý do', () => {
  const ps = [P(), P({ instance: 'kiot', url: null, lastSentAt: '2026-12-02T03:39:00Z', deliveries: { pending: 14, retry: 3, dead: 0, oldestPendingAt: '2026-12-02T03:34:00Z' } })];
  const doc = r(h(V.LinkedAppsScreen, { call: async () => ({}), initial: { peers: ps }, initialAuthority: [{ axis: 'item', ownerInstance: 'kt-a' }], axisLabels: { item: 'Mặt hàng' },
    labels: [{ instance: 'kt-a', label: 'Open Kế Toán' }], self: 'cake-a', onOpenMailbox: () => {}, onSettings: () => {}, onAdd: () => {}, now: NOW }));
  assert.match(doc, /bản cài này: cake-a/);
  assert.match(doc, /Ứng dụng đang nối<\/small><b>1 \/ 2<\/b>/); assert.match(doc, /Chờ gửi<\/small><b>14<\/b><span>cũ nhất 6 phút/);
  assert.match(doc, /data-peer="kt-a" data-status="ok"><td><b>Open Kế Toán<\/b><small class="bz-mono">kt-a · ketoan.vi-du.vn/);
  assert.match(doc, /data-peer="kiot" data-status="retry">.*chưa có điểm nhận/);
  assert.match(doc, /<span class="bz-peer-chips"><span>Mặt hàng<\/span>/);
  assert.match(doc, /disabled=""[^>]*>Thử kết nối<\/button>/); assert.match(doc, /disabled=""[^>]*>Tạm dừng<\/button>/);
  assert.match(doc, /disabled=""[^>]*>⟳ Đối soát tất cả<\/button>/);
  assert.match(doc, /aria-label="Thông số Open Kế Toán"/);
  assert.match(r(h(V.LinkedAppsScreen, { call: async () => ({}), initial: { peers: [] }, onAdd: () => {} })), /Chưa nối với ứng dụng nào/);
  assert.ok(!/["']/.test(V.SYNC_PEERS_CSS) && !/#[0-9a-fA-F]{3,8}\b/.test(V.SYNC_PEERS_CSS));
});

test('vẽ k3: chỉ đọc — điểm nhận, khoá (mã + vân tay, không bí mật), nhịp gửi có nhãn, ngắt mạch; Lưu / Xoay khoá khoá nói vì sao', () => {
  const doc = r(h(V.PeerSettingsView, { peer: P({ circuit: { state: 'half_open', fails: 3, openUntil: null } }), label: 'Open Kế Toán', self: 'cake-a', onBack: () => {} }));
  assert.match(doc, /Thông số kết nối: Open Kế Toán/);
  assert.match(doc, /k-1 · vân tay 7F2A 91C0/);
  assert.match(doc, /Số lần thử tối đa<\/dt><dd><span class="bz-mono">maxAttempts<\/span> · 12 lần/);
  assert.match(doc, /Nửa mở \(đang dò một gói\)/);
  // [2026-12-02 08:14 PM Johnny Chu - Chu Hoàng Anh] S007-④ K2 — Q-K-3 = A: không có nút Lưu, có câu "Chỉ đọc"; Xoay khoá vẫn khoá kèm lý do
  assert.ok(!/>Lưu<\/button>/.test(doc), 'k3 không có nút Lưu (Q-K-3)'); assert.match(doc, /Chỉ đọc — thông số khai trong mã/);
  assert.match(doc, /disabled=""[^>]*>⟲ Xoay khoá<\/button>/);
  assert.ok(!/<input|<textarea|<select/.test(doc), 'k3 chưa có ô sửa');
});

// [2026-12-02 01:30 PM Johnny Chu - Chu Hoàng Anh] S007-I-5 k1 — khớp #217: kho bí mật lỗi (keysError) ≠ chưa ghép cặp; bản cài chỉ nhận ⇒ lane null
test('keysError ⇒ Lỗi (không phải Chờ ghép cặp), k3 nói thẳng; lane null ⇒ không thông số, câu "chỉ nhận"', () => {
  const e = M.peerStatus(P({ keys: [], keysError: 'Không đọc được khoá kết nối ở kho bí mật' }));
  assert.deepEqual([e.key, e.label, e.detail], ['error', 'Lỗi', 'Không đọc được khoá kết nối ở kho bí mật']);
  assert.deepEqual(M.laneRows(null), []);
  const k3 = r(h(V.PeerSettingsView, { peer: P({ keys: [], keysError: 'Không đọc được khoá kết nối ở kho bí mật' }), label: 'Kho', onBack: () => {} }));
  assert.match(k3, /class="bz-peer-err" role="alert"><b>Không đọc được khoá/); assert.ok(!/Chưa dán khoá kết nối/.test(k3));
  const nhan = r(h(V.PeerSettingsView, { peer: P({ url: null, sends: [], lane: null, circuit: null }), label: 'POS', onBack: () => {} }));
  assert.match(nhan, /chỉ nhận từ đây — không có kênh gửi/);
});
