// [2026-12-05 05:25 PM Johnny Chu - Chu Hoàng Anh] UAR-01 — ca production riêng tệp: từ chối thì server đóng pool dùng chung của tiến trình (một app mỗi tiến trình).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { csdlMoi, skip } from '../../platform/test/_csdl.mjs';

const S = await import('../dist/index.js');
await csdlMoi('oc_t_server_prod');

test('production: module chưa cài ⇒ UAR_MODULE_NOT_INSTALLED (start không cài thay)', { skip }, async () => {
  const m = { manifest: { key: 'srv-chua-cai', version: '1.0.0' } };
  await assert.rejects(S.createServer({ modules: [m], profile: 'production' }), (e) => e.code === 'UAR_MODULE_NOT_INSTALLED' && e.details.some((d) => /srv-chua-cai: not installed/.test(d)));
});
