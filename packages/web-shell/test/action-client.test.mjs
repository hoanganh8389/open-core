// [2026-11-30 07:54 PM Johnny Chu - Chu Hoàng Anh] S007-V-2 — action-client HTTP: dựng yêu cầu đúng, trả đầu ra action, ném phong bì lỗi của lõi, khoá chống gửi lặp mỗi lần ghi
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { buildRequest, createHttpCall } = await import('../dist/action-client.js');
const routes = {
  'vidu.tai-san.list': { method: 'GET', path: '/api/v1/vidu/tai-san' },
  'vidu.tai-san.get': { method: 'GET', path: '/api/v1/vidu/tai-san/:id' },
  'vidu.tai-san.update': { method: 'PATCH', path: '/api/v1/vidu/tai-san/:id' },
  'vidu.tai-san.create': { method: 'POST', path: '/api/v1/vidu/tai-san' },
};
const fake = (status, body) => { const calls = []; const f = async (url, init) => { calls.push({ url, ...init }); return { status, ok: status < 400, json: async () => { if (typeof body === 'string') throw new Error('không phải JSON'); return body; } }; }; f.calls = calls; return f; };

test('dựng yêu cầu: tham số đường dẫn, truy vấn giữ khoá f.<cột>.<phép>, thân JSON bỏ tham số đã dùng', () => {
  assert.deepEqual(buildRequest(routes['vidu.tai-san.get'], { id: '7' }), { url: '/api/v1/vidu/tai-san/7', method: 'GET' });
  assert.equal(buildRequest(routes['vidu.tai-san.list'], { q: 'máy', 'f.loai.eq': 'xe', cursor: '', x: null }).url, '/api/v1/vidu/tai-san?q=m%C3%A1y&f.loai.eq=xe');
  assert.deepEqual(buildRequest(routes['vidu.tai-san.update'], { id: 'a/b', trang_thai: 'sua-chua' }, 'https://x'), { url: 'https://x/api/v1/vidu/tai-san/a%2Fb', method: 'PATCH', body: '{"trang_thai":"sua-chua"}' });
  assert.throws(() => buildRequest(routes['vidu.tai-san.get'], {}), (e) => e.code === 'VALIDATION_ERROR' && e.details.field === 'id');
});

test('trả ĐẦU RA action (phần data); lệnh ghi có Idempotency-Key mới mỗi lần; header của app được gửi', async () => {
  const f = fake(200, { ok: true, data: { data: [{ id: '1' }], meta: { nextCursor: 'c2' } }, meta: { requestId: 'r1' } });
  let n = 0;
  const call = createHttpCall(routes, { fetch: f, headers: () => ({ 'x-api-key': 'k' }), idempotencyKey: () => `k${++n}` });
  assert.deepEqual(await call('vidu.tai-san.list', {}), { data: [{ id: '1' }], meta: { nextCursor: 'c2' } });
  await call('vidu.tai-san.create', { code: 'TS-0001' });
  await call('vidu.tai-san.create', { code: 'TS-0001' });
  assert.equal(f.calls[0].headers['idempotency-key'], undefined, 'GET không có khoá');
  assert.deepEqual([f.calls[1].headers['idempotency-key'], f.calls[2].headers['idempotency-key']], ['k1', 'k2'], 'mỗi lần bấm một khoá');
  assert.equal(f.calls[1].headers['x-api-key'], 'k');
  assert.equal(f.calls[1].body, '{"code":"TS-0001"}');
});

test('lỗi: ném phong bì lỗi của lõi (code, message, details, requestId, status); không phải JSON ⇒ NETWORK_ERROR; mã lạ ⇒ không đoán', async () => {
  const call = createHttpCall(routes, { fetch: fake(409, { ok: false, error: { code: 'CONFLICT', message: 'Mã đã có', details: { field: 'code' }, requestId: 'r9' } }) });
  await assert.rejects(call('vidu.tai-san.create', { code: 'TS-0001' }), (e) => e.code === 'CONFLICT' && e.message === 'Mã đã có' && e.details.field === 'code' && e.requestId === 'r9' && e.status === 409);
  await assert.rejects(createHttpCall(routes, { fetch: fake(502, '<html>Bad gateway</html>') })('vidu.tai-san.list', {}), (e) => e.code === 'NETWORK_ERROR' && e.status === 502 && /Cách sửa/.test(e.message));
  await assert.rejects(createHttpCall(routes, { fetch: fake(200, {}) })('khong.co.action', {}), (e) => e.code === 'NOT_FOUND');
});
