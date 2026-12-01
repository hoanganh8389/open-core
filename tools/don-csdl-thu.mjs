#!/usr/bin/env node
// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-01 02:07 PM Johnny Chu - Chu Hoàng Anh] LOI-DA-GAP L-97 — dọn CSDL thử mồ côi trên máy Postgres thử.
// Lý do: mỗi worktree để lại ~75 CSDL `oc_t_<tên>_<6 hex>` (hậu tố = SHA-256 đường dẫn worktree, xem packages/platform/test/_csdl.mjs);
//   xoá worktree KHÔNG xoá CSDL ⇒ máy thử dùng chung tích 847 CSDL (9 GB) rồi sập (PANIC) giữa lúc test.
//   node tools/don-csdl-thu.mjs                 chỉ LIỆT KÊ theo hậu tố (không xoá gì)
//   node tools/don-csdl-thu.mjs --xoa           xoá CSDL MỒ CÔI: hậu tố không thuộc worktree nào đang có, tạo quá 24 giờ, không ai đang nối
//   node tools/don-csdl-thu.mjs --xoa --cu-hon 0     bỏ ngưỡng tuổi
//   node tools/don-csdl-thu.mjs --xoa --hau-to ab12cd   xoá đúng một hậu tố (kể cả của worktree đang có — dọn chính mình)
//   --giu ab12cd[,…]   luôn giữ các hậu tố này (worktree của bản sao repo KHÁC cùng dùng máy thử: công cụ không thấy được chúng)
// An toàn: chỉ đụng tên khớp ^oc_t_[a-z0-9_]+$; CSDL đang có phiên nối luôn được giữ (không dùng WITH (FORCE)); cần TEST_DATABASE_URL.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Hậu tố CSDL thử của một worktree — PHẢI khớp HAU_TO trong packages/platform/test/_csdl.mjs (đường dẫn gốc repo, có dấu phân cách cuối, chữ thường). */
export const hauToCua = (dir) => createHash('sha256').update((path.resolve(dir) + path.sep).toLowerCase()).digest('hex').slice(0, 6);

/** Các worktree của bản sao repo này: [{ dir, hauTo }]. */
export function worktrees(root = ROOT) {
  const out = execFileSync('git', ['worktree', 'list', '--porcelain'], { cwd: root, encoding: 'utf8' });
  return out.split('\n').filter((l) => l.startsWith('worktree ')).map((l) => l.slice(9).trim()).map((dir) => ({ dir, hauTo: hauToCua(dir) }));
}

/**
 * Xếp loại từng CSDL thử. Thuần — không chạm máy chủ.
 * @param rows  [{ name, bytes, conns, created: Date|null }]
 * @param opt   { song: Map<hauTo, dir>, giu: Set<hauTo>, chi: string|null, cuHonGio: number, now: Date }
 * @returns     [{ ...row, hauTo, loai: 'xoa' | 'giu', vi }]
 */
export function xepLoai(rows, { song, giu = new Set(), chi = null, cuHonGio = 24, now = new Date() }) {
  return rows.filter((r) => /^oc_t_[a-z0-9_]+$/.test(r.name)).map((r) => {
    const hauTo = /_([0-9a-f]{6})$/.exec(r.name)?.[1] ?? '';
    const tuoiGio = r.created ? (now - r.created) / 3_600_000 : null;
    let vi = null;
    if (chi !== null && hauTo !== chi) vi = 'ngoài hậu tố được chọn';
    else if (giu.has(hauTo)) vi = 'trong danh sách --giu';
    else if (r.conns > 0) vi = `đang có ${r.conns} phiên nối`;
    else if (chi === null && song.has(hauTo)) vi = `worktree còn: ${song.get(hauTo)}`;
    else if (chi === null && tuoiGio === null) vi = 'không đọc được thời điểm tạo';
    else if (chi === null && tuoiGio < cuHonGio) vi = `mới tạo ${tuoiGio.toFixed(1)} giờ (< ${cuHonGio})`;
    return { ...r, hauTo, loai: vi ? 'giu' : 'xoa', vi: vi ?? (chi !== null ? 'hậu tố được chọn' : 'mồ côi: không worktree nào có hậu tố này') };
  });
}

const mb = (b) => `${(b / 1048576).toFixed(0)} MB`;

async function main() {
  const argv = process.argv.slice(2);
  const val = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : undefined; };
  const base = process.env.TEST_DATABASE_URL;
  if (!base) { console.error('Thiếu TEST_DATABASE_URL (máy Postgres thử). Không làm gì.'); process.exit(2); }
  const xoa = argv.includes('--xoa');
  const chi = val('--hau-to') ?? null;
  if (chi !== null && !/^[0-9a-f]{6}$/.test(chi)) { console.error('--hau-to cần đúng 6 ký tự hex.'); process.exit(2); }
  const cuHonGio = Number(val('--cu-hon') ?? 24);
  if (!Number.isFinite(cuHonGio) || cuHonGio < 0) { console.error('--cu-hon cần một số giờ ≥ 0.'); process.exit(2); }
  const giu = new Set((val('--giu') ?? '').split(',').filter(Boolean));
  const song = new Map(worktrees().map((w) => [w.hauTo, w.dir]));

  const pg = createRequire(pathToFileURL(path.join(ROOT, 'packages/platform/package.json')))('pg');
  const c = new pg.Client({ connectionString: base });
  await c.connect();
  try {
    // thời điểm tạo = mtime của tệp PG_VERSION trong thư mục CSDL (cần quyền superuser; không đọc được ⇒ null ⇒ giữ)
    const q = (voiTuoi) => c.query(`SELECT d.datname AS name, pg_database_size(d.datname)::float8 AS bytes,
        (SELECT count(*)::int FROM pg_stat_activity a WHERE a.datname = d.datname) AS conns,
        ${voiTuoi ? "(pg_stat_file('base/' || d.oid || '/PG_VERSION')).modification" : 'NULL::timestamptz'} AS created
      FROM pg_database d WHERE d.datname LIKE 'oc\\_t\\_%' AND NOT d.datistemplate ORDER BY 1`);
    const { rows } = await q(true).catch(() => q(false));
    const ds = xepLoai(rows, { song, giu, chi, cuHonGio });

    const nhom = new Map();
    for (const r of ds) { const g = nhom.get(r.hauTo) ?? { n: 0, bytes: 0, xoa: 0, vi: new Set() }; g.n++; g.bytes += r.bytes; if (r.loai === 'xoa') g.xoa++; else g.vi.add(r.vi.replace(/^(mới tạo) .*/, '$1').replace(/^đang có .*/, 'đang có phiên nối')); nhom.set(r.hauTo, g); }
    console.log(`Máy thử: ${new URL(base).host} · ${ds.length} CSDL thử · ${mb(ds.reduce((s, r) => s + r.bytes, 0))}`);
    for (const [h, g] of [...nhom].sort((a, b) => b[1].bytes - a[1].bytes))
      console.log(`  ${h || '(không hậu tố)'}  ${String(g.n).padStart(4)} CSDL  ${mb(g.bytes).padStart(8)}  ${g.xoa ? `XOÁ ĐƯỢC ${g.xoa}` : 'giữ'}${g.vi.size ? ` — giữ vì: ${[...g.vi].join('; ')}` : ''}`);

    const canXoa = ds.filter((r) => r.loai === 'xoa');
    if (!xoa) { console.log(`\nXoá được: ${canXoa.length} CSDL, ${mb(canXoa.reduce((s, r) => s + r.bytes, 0))}. Chưa xoá gì — thêm --xoa để xoá.`); return; }
    let ok = 0; let loi = 0;
    for (const r of canXoa) {
      // không FORCE: có phiên vừa nối vào ⇒ Postgres từ chối ⇒ giữ, báo
      try { await c.query(`DROP DATABASE IF EXISTS "${r.name}"`); ok++; } catch (e) { loi++; console.error(`  giữ ${r.name}: ${e.message}`); }
    }
    console.log(`\nĐã xoá ${ok} CSDL${loi ? `, ${loi} không xoá được (xem trên)` : ''}.`);
    if (loi) process.exitCode = 1;
  } finally { await c.end(); }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
