// [2026-11-30 08:36 PM Johnny Chu - Chu Hoàng Anh] S002-0 — mã bản cài (Node Identity, NC-009 #1): khuôn, nguồn (configureInstance → BIZCITY_INSTANCE),
//   không đổi khi đang chạy, chế độ nhiều site không tự ghép, registerPeer báo lỗi ngay lúc khai khi chưa có mã. Không cần CSDL.
import { test } from 'node:test';
import assert from 'node:assert/strict';

delete process.env.BIZCITY_INSTANCE; // tệp này kiểm trường hợp CHƯA đặt biến
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL ??= 'postgres://x@localhost/x';
const I = await import('../dist/core/instance.js');
const { checkEnv } = await import('../dist/config/env.js');
const { setSiteModeForTest } = await import('../dist/db/site.js');
const P = await import('../dist/core/peer-delivery.js');

test('BIZCITY_INSTANCE: đúng khuôn thì nhận; sai khuôn ⇒ cấu hình lỗi; trống = chưa đặt', () => {
  const base = { DATABASE_URL: 'postgres://x@localhost/x' };
  assert.equal(checkEnv({ ...base, BIZCITY_INSTANCE: 'kt-cong-ty-a' }).data?.BIZCITY_INSTANCE, 'kt-cong-ty-a');
  assert.equal(checkEnv({ ...base, BIZCITY_INSTANCE: '  ' }).data?.BIZCITY_INSTANCE, undefined);
  for (const bad of ['KT-HOA', 'kt_a', 'a', '-kt', 'kt.cong-ty', 'x'.repeat(64)]) assert.equal(checkEnv({ ...base, BIZCITY_INSTANCE: bad }).success, false, bad);
});

test('chưa đặt mã: selfInstance báo cách đặt; registerPeer không truyền from ⇒ lỗi ngay lúc khai', () => {
  I.resetInstanceForTest();
  assert.equal(I.instanceOrUndefined(), undefined);
  assert.throws(() => I.selfInstance(), /BIZCITY_INSTANCE/);
  assert.throws(() => P.registerPeer({ instance: 'p-khong-ma', url: 'http://127.0.0.1:9/x', on: ['thu.x.da-tao'], key: async () => ({ keyId: 'k', secret: 's' }) }), /Chưa đặt mã bản cài/);
  // truyền from tường minh thì vẫn khai được (app tự quản mã)
  P.registerPeer({ instance: 'p-co-from', from: 'oc-tu-dat', url: 'http://127.0.0.1:9/x', on: ['thu.x.da-tao'], key: async () => ({ keyId: 'k', secret: 's' }) });
});

test('configureInstance: kiểm khuôn; đặt rồi không đổi sang giá trị khác; đặt lại cùng giá trị thì được', () => {
  I.resetInstanceForTest();
  assert.throws(() => I.configureInstance('Sai Khuon'), /phải dạng/);
  I.configureInstance('pos-chi-nhanh-1');
  assert.equal(I.selfInstance(), 'pos-chi-nhanh-1');
  I.configureInstance('pos-chi-nhanh-1');
  assert.throws(() => I.configureInstance('pos-chi-nhanh-2'), /không đổi/);
  I.resetInstanceForTest();
});

test('nhiều site: không tự ghép mã từ slug — báo chờ open-setup; configureInstance vẫn dùng được', () => {
  I.resetInstanceForTest();
  setSiteModeForTest('multi');
  try {
    assert.equal(I.instanceOrUndefined(), undefined);
    assert.throws(() => I.selfInstance(), /nhiều site/);
    I.configureInstance('site-mot');
    assert.equal(I.selfInstance(), 'site-mot');
  } finally { setSiteModeForTest('single'); I.resetInstanceForTest(); }
});
