// [2026-12-01 12:15 AM Johnny Chu - Chu Hoàng Anh] LOI-DA-GAP L-02 · L-11 · L-12 — ba lỗi lõi mở, sửa cho bản 0.7.4 (L-01 kiểm qua HTTP ở web-shell/test/app-mau-http.test.mjs).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import pg from 'pg';
import { z } from 'zod';
import { csdlMoi, themDonVi, nguoi, skip } from './_csdl.mjs';

const url = await csdlMoi('oc_t_loi_074');
const { runAction, defineAction, redactSecrets } = await import('../dist/core/actions.js');
const { BUILD_VERSION } = await import('../dist/core/version.js');
const { db } = await import('../dist/db/client.js');

let t, c;
before(async () => { if (!url) return; t = await themDonVi(url, 'loi-074'); c = new pg.Client({ connectionString: url }); await c.connect(); });
after(async () => { await c?.end(); await db.destroy(); });
const ghi = () => nguoi(t, 1, 'documents:read', 'documents:write');

test('L-02 redactSecrets: che chuỗi / số bí mật, GIỮ object trùng tên và che tiếp bên trong', () => {
  const out = redactSecrets({ key: { keyId: 'k1', prefix: 'kc_ab', secret: 'kc_ab_rat-dai' }, token: 'abc', password: 12345, apiKey: '', note: 'x', ds: [{ token: 't' }] });
  assert.deepEqual(out, { key: { keyId: 'k1', prefix: 'kc_ab', secret: '***' }, token: '***', password: '***', apiKey: '', note: 'x', ds: [{ token: '***' }] });
});

const taoKhoa = defineAction({
  id: 'thu.khoa.tao', title: 'Tạo khoá (thử)', permission: 'documents:write', effect: 'write', idempotency: 'required', sideEffects: ['documents'], evidence: false, expose: {},
  input: z.object({ name: z.string() }), output: z.object({ key: z.object({ keyId: z.string(), prefix: z.string() }), secret: z.string() }),
  async handler(_ctx, input) { return { key: { keyId: `id-${input.name}`, prefix: 'kc_ab' }, secret: 'kc_ab_bi-mat-chi-tra-mot-lan' }; },
});

test('L-02 gửi lặp lệnh có đầu ra lồng object tên "key": trả lại kết quả cũ (bí mật đã che), không VALIDATION_ERROR', { skip }, async () => {
  const goi = () => runAction(taoKhoa, { name: 'a' }, { auth: ghi(), requestId: 'r-l02', idempotencyKey: 'l02-khoa-0000001' });
  const lan1 = await goi();
  assert.equal(lan1.data.secret, 'kc_ab_bi-mat-chi-tra-mot-lan', 'lần đầu nhận đủ');
  const lan2 = await goi();
  assert.equal(lan2.meta.idempotency, 'replayed');
  assert.deepEqual(lan2.data, { key: { keyId: 'id-a', prefix: 'kc_ab' }, secret: '***' });
});

const dem = { chay: 0, sauCommit: 0 };
const ghiSo = defineAction({
  id: 'thu.so.ghi', title: 'Ghi rồi báo sau commit (thử)', permission: 'documents:write', effect: 'write', idempotency: 'required', sideEffects: ['documents'], evidence: false, dryRun: true, expose: {},
  input: z.object({ hong: z.boolean().optional(), mocHong: z.boolean().optional() }), output: z.object({ ok: z.boolean() }),
  async handler(ctx, input) {
    dem.chay++;
    ctx.afterCommit(async () => { dem.sauCommit++; if (input.mocHong) throw new Error('móc hỏng'); });
    if (input.hong) throw new Error('handler hỏng');
    return { ok: true };
  },
});

test('L-11 afterCommit: chạy đúng một lần sau commit; huỷ giao dịch / chạy thử / gửi lặp ⇒ không chạy; móc lỗi không làm hỏng kết quả', { skip }, async () => {
  let k = 0;
  const goi = (input, extra = {}) => runAction(ghiSo, input, { auth: ghi(), requestId: `r-l11-${++k}`, idempotencyKey: `l11-tu-dong-${String(k).padStart(6, '0')}`, ...extra });
  await goi({});
  assert.deepEqual(dem, { chay: 1, sauCommit: 1 });
  await assert.rejects(goi({ hong: true }));
  assert.deepEqual(dem, { chay: 2, sauCommit: 1 }, 'giao dịch huỷ ⇒ móc không chạy');
  assert.equal((await goi({}, { dryRun: true })).meta.dryRun, true);
  assert.deepEqual(dem, { chay: 3, sauCommit: 1 }, 'chạy thử ⇒ móc không chạy');
  await goi({}, { idempotencyKey: 'l11-khoa-0000001' });
  const lap = await goi({}, { idempotencyKey: 'l11-khoa-0000001' });
  assert.equal(lap.meta.idempotency, 'replayed');
  assert.deepEqual(dem, { chay: 4, sauCommit: 2 }, 'gửi lặp ⇒ handler và móc đều không chạy lại');
  const r = await goi({ mocHong: true });
  assert.deepEqual(r.data, { ok: true }, 'móc lỗi: dữ liệu đã lưu, kết quả giữ nguyên');
});

test('L-12 BUILD_VERSION.kernel = phiên bản gói @bizcity/platform đang chạy (không phải package.json gốc app)', () => {
  const goi = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version;
  assert.equal(BUILD_VERSION.kernel, goi);
  assert.match(BUILD_VERSION.kernel, /^\d+\.\d+\.\d+/);
});
