// [2026-12-05 06:30 PM Johnny Chu - Chu Hoàng Anh] USERS-CORE-DRIFT — R-USER-30: log yêu cầu không chứa mã một lần / vé / mật khẩu ở query (GET /auth/invite?token=…).
//   Hàm thuần redactLogUrl + Fastify thật với luồng ghi log bắt từng dòng: giá trị mã không xuất hiện ở bất kỳ dòng nào; đường dẫn và tham số khác còn nguyên.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Writable } from 'node:stream';
import Fastify from 'fastify';

const { redactLogUrl, loggerWithRedaction, REDACTED } = await import('../dist/core/log-redact.js');
const TOKEN = 'AbCdEfGhIjKlMnOpQrStUvWxYz0123456789_-abcde'; // 43 ký tự

test('redactLogUrl: che giá trị tham số nhạy cảm, giữ phần còn lại từng ký tự', () => {
  assert.equal(redactLogUrl('/api/v1/auth/invite?token=abc&x=1'), `/api/v1/auth/invite?token=${REDACTED}&x=1`);
  assert.equal(redactLogUrl('/a?x=1&TOKEN=abc'), `/a?x=1&TOKEN=${REDACTED}`, 'không phân biệt hoa thường');
  assert.equal(redactLogUrl('/a?%74oken=abc'), `/a?%74oken=${REDACTED}`, 'khoá mã hoá %xx');
  assert.equal(redactLogUrl('/a?refresh=r1&password=p&refreshToken=r2&access_token=a'), `/a?refresh=${REDACTED}&password=${REDACTED}&refreshToken=${REDACTED}&access_token=${REDACTED}`);
  assert.equal(redactLogUrl('/a?token=abc#frag'), `/a?token=${REDACTED}#frag`);
  assert.equal(redactLogUrl('/a?token&x=1'), `/a?token=${REDACTED}&x=1`, 'tham số không giá trị cũng được che đồng nhất');
  assert.equal(redactLogUrl('/a?page=2&q=token'), '/a?page=2&q=token', 'giá trị chứa chữ token không bị che');
  assert.equal(redactLogUrl('/a/b'), '/a/b');
  assert.equal(redactLogUrl('/a?'), '/a?');
});

test('Fastify thật: dòng log yêu cầu không chứa giá trị token; vẫn có method + đường dẫn', async () => {
  const lines = [];
  const stream = new Writable({ write(chunk, _e, cb) { lines.push(String(chunk)); cb(); } });
  const app = Fastify({ logger: loggerWithRedaction({ level: 'info', stream }) });
  app.get('/api/v1/auth/invite', async () => ({ ok: true }));
  app.get('/boom', async () => { throw new Error('hỏng'); });
  await app.ready();
  const r = await app.inject({ method: 'GET', url: `/api/v1/auth/invite?token=${TOKEN}&refresh=${TOKEN}&page=2` });
  assert.equal(r.statusCode, 200);
  await app.inject({ method: 'GET', url: `/boom?token=${TOKEN}` }); // đường lỗi cũng ghi log
  await app.close();
  const all = lines.join('');
  assert.ok(all.includes('/api/v1/auth/invite'), 'có dòng log yêu cầu');
  assert.ok(all.includes('"method":"GET"'));
  assert.ok(!all.includes(TOKEN), 'giá trị token không bao giờ vào log');
  assert.ok(all.includes(`token=${REDACTED}`) && all.includes('page=2'));
});

test('loggerWithRedaction: tắt giữ tắt; app tự đặt serializer req vẫn bị thay bằng bản đã che', async () => {
  assert.equal(loggerWithRedaction(undefined), false);
  assert.equal(loggerWithRedaction(false), false);
  const lines = [];
  const stream = new Writable({ write(chunk, _e, cb) { lines.push(String(chunk)); cb(); } });
  const app = Fastify({ logger: loggerWithRedaction({ stream, serializers: { req: (r) => ({ url: r.url }) } }) });
  app.get('/x', async () => 'ok');
  await app.ready();
  await app.inject({ method: 'GET', url: `/x?token=${TOKEN}` });
  await app.close();
  assert.ok(!lines.join('').includes(TOKEN));
});
