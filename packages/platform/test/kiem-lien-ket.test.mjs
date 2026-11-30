// [2026-11-30 06:16 PM Johnny Chu - Chu Hoàng Anh] S007-A-5 — máy kiểm liên kết tools/kiem-lien-ket.mjs chạy thật trên repo giả: bắt link tương đối trỏ tới tệp
// không có (báo tệp:dòng + đích + cách sửa, thoát 1); KHÔNG bắt link ngoài, chỉ neo, link trong khối mã / mã trong dòng / chú thích, link có neo tới tệp có thật.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const TOOL = fileURLToPath(new URL('../../../tools/kiem-lien-ket.mjs', import.meta.url));
const run = (dir) => spawnSync(process.execPath, [TOOL, '--goc', dir], { encoding: 'utf8' });
function repo(files) {
  const dir = mkdtempSync(path.join(tmpdir(), 'kiem-lien-ket-'));
  for (const [f, body] of Object.entries(files)) { mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); writeFileSync(path.join(dir, f), body); }
  return dir;
}

test('link chết ⇒ báo tệp:dòng + đích + cách sửa, thoát 1', () => {
  const r = run(repo({
    'docs/a.md': ['# A', '', 'Xem [B](b.md) và [chuẩn](../standard/tru-cot.json).', 'Gói [sdk](../packages/sdk/README.md#cai-dat).'].join('\n'),
    'docs/b.md': '# B',
  }));
  assert.equal(r.status, 1);
  assert.match(r.stdout, /docs\/a\.md:3 → \.\.\/standard\/tru-cot\.json — đích không có/);
  assert.match(r.stdout, /docs\/a\.md:4 → \.\.\/packages\/sdk\/README\.md#cai-dat/);
  assert.doesNotMatch(r.stdout, /→ b\.md/, 'đích có thật không báo');
  assert.match(r.stdout, /2 link chết — KHÔNG ĐẠT/);
});

test('không báo nhầm: link ngoài, chỉ neo, khối mã, mã trong dòng, chú thích, neo tới tệp có thật, đường dẫn có dấu cách mã hoá', () => {
  const r = run(repo({
    'README.md': [
      '[web](https://example.com/x.md) · [thư](mailto:a@b.c) · [neo](#muc)',
      '`[mã](khong-co.md)` trong dòng',
      '```md', '[trong khối](khong-co.md)', '```',
      '<!-- [chú thích](khong-co.md) -->',
      '[có neo](docs/thu%20muc/c.md#phan-2) · [thư mục](docs)',
    ].join('\n'),
    'docs/thu muc/c.md': '# C',
  }));
  assert.equal(r.status, 0, r.stdout);
  assert.match(r.stdout, /0 link chết — ĐẠT/);
});
