// [2026-11-29 08:56 PM Johnny Chu - Chu Hoàng Anh] FOOTER-1 — chân trang "Open Silk phiên bản x": chữ nhỏ, góc dưới phải, số lấy từ core.meta.about thật
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

process.env.DATABASE_URL ??= 'postgres://x@localhost/x';
process.env.NODE_ENV = 'test';
const { OpenSilkFooter, openSilkLabel } = await import('../dist/footer.js');
const { readAbout } = await import('../../platform/dist/core/about.js');

test('nhãn: "Open Silk phiên bản x"; thiếu số ⇒ rỗng, không hiện undefined', () => {
  assert.equal(openSilkLabel({ openSilk: { version: '0.7.0' } }), 'Open Silk phiên bản 0.7.0');
  assert.equal(openSilkLabel({}), '');
  assert.equal(openSilkLabel(null), '');
});

test('vẽ: một dòng chữ nhỏ, căn phải, đúng số của lõi đang chạy (khớp core.meta.about)', () => {
  const about = readAbout();
  const out = renderToStaticMarkup(h(OpenSilkFooter, { call: async () => ({}), initial: about }));
  assert.match(out, /^<footer class="bz-footer"/);
  assert.match(out, /justify-content:flex-end/);
  assert.match(out, /font-size:12px/);
  assert.ok(out.includes(`Open Silk phiên bản ${about.openSilk.version}`));
  assert.ok(!/Open Cake|Phiên bản [0-9]/.test(out), 'không ghi tên / phiên bản app — chủ chốt chỉ Open Silk');
});

test('chưa có số ⇒ giữ chỗ, không chữ lỗi', () => {
  const out = renderToStaticMarkup(h(OpenSilkFooter, { call: async () => { throw new Error('x'); } }));
  assert.ok(out.includes('bz-footer'));
  assert.ok(!/lỗi|undefined|error/i.test(out));
});
