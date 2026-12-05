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

// [2026-12-03 09:08 PM Johnny Chu - Chu Hoàng Anh] TE-5 (Trust Engine — Engineering Memory, TE-AT-29 / TE-AT-30) — bản ghi tri thức SINH từ sổ:
//   round-trip không mất ô, mã có tiền tố phạm vi (trùng mã cũ giữa hai nhóm vẫn tách được), vòng đời suy từ bằng chứng, tìm tất định.
test('TE-AT-29: sổ thật ⇒ bản ghi tri thức round-trip: đủ số dòng, mã duy nhất, mỗi trường lấy đúng ô của sổ', async () => {
  const { readFileSync } = await import('node:fs');
  const md = readFileSync(new URL('../../../docs/LOI-DA-GAP.md', import.meta.url), 'utf8');
  const rows = T.parse(md); T.check(rows);
  const ks = T.knowledge(rows);
  assert.equal(ks.length, rows.length);
  assert.equal(new Set(ks.map((k) => k.id)).size, ks.length, 'mã có tiền tố phạm vi là duy nhất');
  const plain = (s) => s.replace(/<!--.*?-->/g, '').replace(/\s+/g, ' ').trim();
  for (const [i, k] of ks.entries()) {
    const r = rows[i];
    assert.equal(k.legacyId, r.id); assert.equal(k.symptom, plain(r.trieuChung)); assert.equal(k.rootCause, plain(r.nguyenNhan));
    assert.ok(k.symptom && k.rootCause && k.preventionRule && k.category, `${k.id} đủ trường`);
  }
  assert.ok(ks.find((k) => k.id === 'core.L-11').tests.includes('loi-core-0-7-4.test.mjs'));
  assert.deepEqual(ks.find((k) => k.id === 'web-shell.L-133').repeatOf, ['L-99']);
});

test('TE-AT-29: cùng mã cũ ở hai nhóm ⇒ hai mã có tiền tố khác nhau (check vẫn báo trùng để sửa sổ)', () => {
  const md = HEAD + row('L-05', 'HD · P1', 'nhớ', 'luật') + '\n## B. web-shell\n\n' + HEAD.replace('## A. Lõi\n\n', '') + row('L-05', 'GD · P1', 'nhớ', 'luật');
  const rows = T.parse(md); const { errors } = T.check(rows);
  assert.ok(errors.some((e) => /mã trùng/.test(e)));
  assert.deepEqual(T.knowledge(rows).map((k) => k.id), ['core.L-05', 'web-shell.L-05']);
});

test('TE-AT-30: vòng đời từ bằng chứng (đã sửa + test ⇒ VERIFIED; đã sửa chưa test ⇒ REVIEWED; mở ⇒ TRIAGED; gốc chưa rõ ⇒ CANDIDATE); tìm tất định, VERIFIED xếp trước', () => {
  const rows = T.parse(HEAD
    + row('L-01', 'CU · P2', '`a.test.mjs`', '**đã sửa**', { tc: 'đệm cũ sau commit', nn: 'xoá đệm trước commit' })
    + row('L-02', 'CU · P1', 'nhớ', '**đã sửa**', { tc: 'đệm cũ khi tắt phân hệ', nn: 'xoá đệm trước commit' })
    + row('L-03', 'CU · P0', 'nhớ', 'mở — lane R', { nn: 'thiếu máy kiểm' })
    + row('L-04', 'KG · P0', 'nhớ', 'mở', { nn: '**Chưa chứng minh.** nghi máy thử' }));
  T.check(rows);
  const ks = T.knowledge(rows);
  assert.deepEqual(ks.map((k) => k.lifecycle), ['VERIFIED', 'REVIEWED', 'TRIAGED', 'CANDIDATE']);
  assert.deepEqual(T.search(ks, 'L-02').map((k) => k.id), ['core.L-02'], 'mã chính xác');
  assert.deepEqual(T.search(ks, 'core.L-01').map((k) => k.id), ['core.L-01']);
  assert.deepEqual(T.search(ks, 'dem truoc COMMIT').map((k) => k.id), ['core.L-01', 'core.L-02'], 'không dấu, không phân biệt hoa thường; VERIFIED trước');
  assert.deepEqual(T.search(ks, 'a.test.mjs').map((k) => k.id), ['core.L-01'], 'tìm theo tên test');
  assert.deepEqual(T.search(ks, 'CU').map((k) => k.id), ['core.L-01', 'core.L-02', 'core.L-03'], 'theo mã gốc');
  assert.deepEqual(T.search(ks, 'không có gì như vậy'), []);
});

// [2026-12-05 02:10 PM Johnny Chu - Chu Hoàng Anh] TE-1 đợt 8 (Trust A09) — bài học của một app: "đã sửa" phải P ≥ 2 và tệp test được nêu CÒN tồn tại; mở = đã ghi nhận
test('A09 appCoverage: test bị xoá / không nêu test / P < 2 ⇒ hỏng; mở ⇒ đã ghi nhận; dòng không nhắc app ⇒ không tính; sổ thật personal-assets ĐẠT', () => {
  const md = HEAD
    + row('L-01', 'HD · P2', 'test `con.test.mjs` cho personal-assets', '**đã sửa**')
    + row('L-02', 'HD · P2', 'test `da-xoa.test.mjs` cho personal-assets', '**đã sửa**')
    + row('L-03', 'HD · P1', 'nhớ kỹ (personal-assets)', '**đường vòng** — chờ')
    + row('L-04', 'HD · P0', 'chưa (personal-assets)', '**mở** — lane T')
    + row('L-05', 'HD · P2', 'test `con.test.mjs` cho app khác', '**đã sửa**');
  const res = T.appCoverage(T.parse(md), 'personal-assets', (n) => n === 'con.test.mjs');
  assert.deepEqual(res.rows.map((x) => `${x.id}:${x.ok}`), ['L-01:true', 'L-02:false', 'L-03:true', 'L-04:true']);
  assert.match(res.bad[0].why, /không còn tệp test nào được nêu: da-xoa\.test\.mjs/);
  assert.equal(res.documented, 2);
  const p1 = T.appCoverage(T.parse(HEAD + row('L-09', 'HD · P1', 'nhớ (personal-assets)', '**đã sửa**')), 'personal-assets', () => true);
  assert.match(p1.bad[0].why, /đã sửa mà P1/);
  const r = spawnSync(process.execPath, [TOOL, '--app', 'personal-assets'], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout); assert.match(r.stdout, /0 hỏng — ĐẠT/);
  assert.equal(spawnSync(process.execPath, [TOOL, '--app', 'khong-co-app-nay'], { encoding: 'utf8' }).status, 1, 'không có bài học nào ⇒ không đạt (không có bằng chứng)');
});
