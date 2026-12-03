// [2026-12-03 07:42 PM Johnny Chu - Chu Hoàng Anh] LOI-DA-GAP phân loại — máy kiểm tools/kiem-loi-da-gap.mjs: sổ thật đạt; sổ giả bắt mã trùng, trạng thái lạ,
//   thiếu / sai Loại, mức phòng vượt bằng chứng, "mở" mà P > 0, dòng "đã sửa" MỚI chưa có test; "mở — …" (chữ có dấu) đọc đúng (L-132); mức trưởng thành + chuỗi lặp.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const TOOL = fileURLToPath(new URL('../../../tools/kiem-loi-da-gap.mjs', import.meta.url));
const T = await import(new URL('../../../tools/kiem-loi-da-gap.mjs', import.meta.url).href);
const HEAD = '## A. Lõi\n\n| Mã | Loại | Triệu chứng | Nguyên nhân | Đã làm | Cách phòng | Trạng thái |\n|---|---|---|---|---|---|---|\n';
const row = (id, loai, phong, tt, extra = {}) => `| ${id} | ${loai} | ${extra.tc ?? 'thấy lỗi'} | ${extra.nn ?? 'vì thế'} | sửa | ${phong} | ${tt} |\n`;
const run = (md, debt = []) => {
  const dir = mkdtempSync(path.join(tmpdir(), 'kiem-ldg-'));
  writeFileSync(path.join(dir, 'a.md'), md); writeFileSync(path.join(dir, 'no.json'), JSON.stringify({ fixedNoTest: debt }));
  return spawnSync(process.execPath, [TOOL, '--tep', path.join(dir, 'a.md'), '--no', path.join(dir, 'no.json'), '--check'], { encoding: 'utf8' });
};

test('sổ thật (docs/LOI-DA-GAP.md) đạt --check', () => {
  const r = spawnSync(process.execPath, [TOOL, '--check'], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout);
  assert.match(r.stdout, /lỗi khuôn 0 .* mới 0\) — ĐẠT/);
});

test('mức phòng theo bằng chứng: tên test ⇒ P2, máy kiểm --check ⇒ P3, "thiết kế loại bỏ" ⇒ P4; "mở — …" có dấu đọc đúng (L-132)', () => {
  assert.equal(T.evidenceLevel('nhớ kỹ'), 1);
  assert.equal(T.evidenceLevel('test `money-audit.test.mjs` ca 1'), 2);
  assert.equal(T.evidenceLevel('`node tools/kiem-dem.mjs --check`'), 3);
  assert.equal(T.evidenceLevel('**thiết kế loại bỏ**: kiểu không cho viết; `kiem-tien --check`'), 4);
  assert.equal(T.statusOf('mở — lane R'), 'mở');
  assert.equal(T.statusOf('**mở** — chưa rõ gốc'), 'mở');
  assert.equal(T.statusOf('**đã sửa** (#12)'), 'đã sửa');
  assert.equal(T.statusOf('mởi'), null, 'không nhận một phần chữ');
  assert.equal(T.levelFor('mở', 3), 0); assert.equal(T.levelFor('đường vòng', 2), 1); assert.equal(T.levelFor('đã sửa', 2), 2);
});

test('sổ giả: bắt mã trùng, trạng thái lạ, Loại sai, P vượt bằng chứng, mở mà P > 0, đã sửa mới chưa test', () => {
  const md = HEAD
    + row('L-01', 'HD · P2', '`a.test.mjs`', '**đã sửa**')
    + row('L-01', 'HD · P1', 'nhớ', 'luật')
    + row('L-02', 'XX · P1', 'nhớ', 'luật')
    + row('L-03', 'HD · P3', '`a.test.mjs`', '**đã sửa**')
    + row('L-04', 'QB · P2', '`a.test.mjs`', 'mở — lane T')
    + row('L-05', 'GD · P1', 'nhớ', 'chờ merge #9')
    + row('L-06', 'GD · P1', 'nhớ', '**đã sửa**');
  const r = run(md);
  assert.equal(r.status, 1);
  for (const re of [/L-01 \(dòng 6\): mã trùng/, /L-02 .*Loại "XX · P1"/, /L-03 .*HD · P3 vượt bằng chứng \(P2\)/, /L-04 .*trạng thái mở mà QB · P2/, /L-05 .*trạng thái "chờ merge/, /LDG-2\.da-sua-chua-test ✗ MỚI L-06/])
    assert.match(r.stdout, re);
  assert.match(r.stdout, /KHÔNG ĐẠT/);
  assert.equal(run(HEAD + row('L-06', 'GD · P1', 'nhớ', '**đã sửa**'), ['L-06']).status, 0, 'đã có trong sổ nợ ⇒ không chặn');
  assert.equal(run(HEAD.replace('| Loại ', '').replace('|---', '') + '| L-07 | a | b | c | d | luật |\n').status, 1, 'thiếu cột Loại ⇒ chặn');
});

test('mức trưởng thành + chuỗi lặp', () => {
  const rows = T.parse(HEAD
    + row('L-01', 'HD · P3', '`kiem-x --check`', '**đã sửa**')
    + row('L-02', 'HD · P1', 'nhớ', 'luật', { nn: 'lặp L-01 ở chỗ khác' }));
  T.check(rows);
  assert.deepEqual(T.repeats(rows), [['L-01', 'L-02']]);
  const m = T.maturity(rows);
  assert.equal(m.level, 4, 'M5 hỏng: lần lặp L-02 vẫn P1');
  assert.match(m.steps[4][2], /L-01→L-02/);
});
