// [2026-12-01 02:07 PM Johnny Chu - Chu Hoàng Anh] LOI-DA-GAP L-97 — công cụ dọn CSDL thử mồ côi tools/don-csdl-thu.mjs: hậu tố khớp _csdl.mjs,
//   luật xếp loại (thuần), và chạy thật trên máy thử: chỉ xoá đúng hậu tố được chọn, giữ CSDL đang có phiên nối.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { base, skip, HAU_TO } from './_csdl.mjs';
import { hauToCua, worktrees, xepLoai } from '../../../tools/don-csdl-thu.mjs';

const TOOL = fileURLToPath(new URL('../../../tools/don-csdl-thu.mjs', import.meta.url));
const GOC = fileURLToPath(new URL('../../..', import.meta.url));

test('hậu tố của công cụ = hậu tố _csdl.mjs dùng cho worktree này; worktree này có trong danh sách', { skip: process.env.TEST_DB_SUFFIX ? 'TEST_DB_SUFFIX ghi đè hậu tố' : false }, () => {
  assert.equal(hauToCua(GOC), HAU_TO);
  assert.ok(worktrees().some((w) => w.hauTo === HAU_TO));
});

test('xepLoai: chỉ xoá mồ côi đủ cũ không ai nối; --hau-to xoá đúng hậu tố đó; tên lạ bị bỏ qua', () => {
  const now = new Date('2026-12-01T12:00:00Z');
  const cu = new Date('2026-11-28T12:00:00Z'); const moi = new Date('2026-12-01T10:00:00Z');
  const rows = [
    { name: 'oc_t_a_aaaaaa', bytes: 1, conns: 0, created: cu },   // worktree còn
    { name: 'oc_t_a_bbbbbb', bytes: 1, conns: 0, created: cu },   // mồ côi, cũ ⇒ xoá
    { name: 'oc_t_b_bbbbbb', bytes: 1, conns: 2, created: cu },   // mồ côi nhưng đang nối
    { name: 'oc_t_a_cccccc', bytes: 1, conns: 0, created: moi },  // mồ côi nhưng mới (bản sao repo khác đang chạy?)
    { name: 'oc_t_a_dddddd', bytes: 1, conns: 0, created: null }, // không biết tuổi
    { name: 'oc_t_a_eeeeee', bytes: 1, conns: 0, created: cu },   // --giu
    { name: 'postgres', bytes: 1, conns: 0, created: cu }, { name: 'oc_t_"; drop', bytes: 1, conns: 0, created: cu },
  ];
  const song = new Map([['aaaaaa', 'D:/x']]);
  const loai = (o) => Object.fromEntries(xepLoai(rows, { song, now, ...o }).map((r) => [r.name, r.loai]));
  assert.deepEqual(loai({ giu: new Set(['eeeeee']) }), { oc_t_a_aaaaaa: 'giu', oc_t_a_bbbbbb: 'xoa', oc_t_b_bbbbbb: 'giu', oc_t_a_cccccc: 'giu', oc_t_a_dddddd: 'giu', oc_t_a_eeeeee: 'giu' });
  assert.equal(loai({ cuHonGio: 0 }).oc_t_a_cccccc, 'xoa');
  assert.deepEqual(loai({ chi: 'aaaaaa' }), { oc_t_a_aaaaaa: 'xoa', oc_t_a_bbbbbb: 'giu', oc_t_b_bbbbbb: 'giu', oc_t_a_cccccc: 'giu', oc_t_a_dddddd: 'giu', oc_t_a_eeeeee: 'giu' });
  assert.equal(loai({ chi: 'bbbbbb' }).oc_t_b_bbbbbb, 'giu', 'đang có phiên nối ⇒ giữ cả khi chọn đích danh');
});

test('chạy thật: liệt kê không xoá; --xoa --hau-to xoá đúng hậu tố, giữ CSDL đang có phiên nối và hậu tố khác', { skip }, async () => {
  const h = 'f0f0f1'; const khac = 'f0f0f2';
  const ten = [`oc_t_don_a_${h}`, `oc_t_don_b_${h}`, `oc_t_don_a_${khac}`];
  const admin = new pg.Client({ connectionString: base }); await admin.connect();
  const co = async () => (await admin.query('SELECT datname FROM pg_database WHERE datname = ANY($1) ORDER BY 1', [ten])).rows.map((r) => r.datname);
  const u = new URL(base); u.pathname = `/${ten[1]}`;
  let giu;
  try {
    for (const n of ten) { await admin.query(`DROP DATABASE IF EXISTS ${n} WITH (FORCE)`); await admin.query(`CREATE DATABASE ${n}`); }
    giu = new pg.Client({ connectionString: u.toString() }); await giu.connect();
    const chay = (...a) => execFileSync(process.execPath, [TOOL, ...a], { encoding: 'utf8', env: { ...process.env, TEST_DATABASE_URL: base } });
    assert.match(chay('--hau-to', h), /Chưa xoá gì/);
    assert.equal((await co()).length, 3, 'không --xoa ⇒ không xoá');
    assert.match(chay('--xoa', '--hau-to', h), /Đã xoá 1 CSDL/);
    assert.deepEqual(await co(), [ten[2], ten[1]].sort(), 'giữ CSDL đang nối và hậu tố khác');
  } finally {
    await giu?.end();
    for (const n of ten) await admin.query(`DROP DATABASE IF EXISTS ${n} WITH (FORCE)`);
    await admin.end();
  }
});
