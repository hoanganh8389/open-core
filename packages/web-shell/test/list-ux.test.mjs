// [2026-12-04 10:47 AM Johnny Chu - Chu Hoàng Anh] DX-UI — what the owner reported on the real screen: the primary button went pale on hover, export did nothing,
//   the empty-labelled "null" filter option looked broken. Browser proof: examples/personal-assets/test/browser-check.mjs (hover-visible, export-downloads).
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { SCREEN_CSS } = await import('../dist/screen-css.js');
const { downloadExport } = await import('../dist/components.js');
const { shellT } = await import('../dist/i18n-core.js');

test('primary button keeps its colour on hover (generic hover excludes .bz-primary; primary hover = --primary-hover)', () => {
  assert.match(SCREEN_CSS, /\.bz-list button:not\(\.bz-primary\):hover/);
  assert.doesNotMatch(SCREEN_CSS, /\.bz-list button:hover/, 'a bare button:hover would out-rank .bz-primary again');
  assert.match(SCREEN_CSS, /\.bz-list \.bz-primary:hover:not\(:disabled\)[^{]*\{background:var\(--primary-hover/);
});

test('downloadExport: text formats as text, xlsx decoded from base64, file name from the core', () => {
  const made = []; const clicked = [];
  globalThis.document = { body: { appendChild() {} }, createElement: () => ({ click() { clicked.push(this.download); }, remove() {} }) };
  const realURL = globalThis.URL;
  globalThis.URL = Object.assign(function U() {}, { createObjectURL: (b) => { made.push(b); return 'blob:x'; }, revokeObjectURL() {} });
  try {
    downloadExport({ format: 'csv', filename: 'a.csv', contentType: 'text/csv', content: '﻿Tên\nMáy' });
    downloadExport({ format: 'xlsx', filename: 'a.xlsx', contentType: 'application/x', encoding: 'base64', content: Buffer.from('PK\u0003\u0004xyz', 'latin1').toString('base64') });
    downloadExport({ format: 'json', content: '' }); // nothing to save ⇒ no download
  } finally { delete globalThis.document; globalThis.URL = realURL; }
  assert.deepEqual(clicked, ['a.csv', 'a.xlsx']);
  assert.equal(made[0].type, 'text/csv');
  return made[1].arrayBuffer().then((buf) => assert.equal(Buffer.from(buf).subarray(0, 2).toString('latin1'), 'PK', 'xlsx bytes, not base64 text'));
});

test('the "empty / has a value" filter has a labelled first option', () => {
  assert.equal(shellT('filter.null_any'), 'tất cả');
});
