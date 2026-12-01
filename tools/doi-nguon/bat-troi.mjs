#!/usr/bin/env node
// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-11-30 05:19 PM Johnny Chu - Chu Hoàng Anh] S004-W1-13 — BẮT TRÔI nền riêng của open-ketoan sang lõi (open-silk) trước khi đổi nguồn.
//   open-ketoan vẫn sửa nền riêng (packages/{platform, contracts, module-sdk}) cho tới ngày đổi nguồn ⇒ mỗi thay đổi ở đó phải có ở lõi, không thì đổi nguồn làm MẤT nó.
//   Chế độ:
//     --do  <ref-cu> <ref-moi>            liệt kê tệp nền riêng đổi giữa hai ref (+ commit), và nơi tương ứng ở lõi
//     --kieu-bang <ref-cu> <ref-moi> --ghi  db/types.ts: interface đổi / mới (so theo TỪNG interface) ⇒ thay thân interface ở tệp lõi đang chứa nó
//                                           (core db/types.ts hoặc khu cách ly ketoan-legacy/db-types.ts); interface mới + dòng bảng mới ⇒ khu cách ly
// Dùng: node tools/doi-nguon/bat-troi.mjs <thư mục open-ketoan> --do 25149f9 origin/main
//        node tools/doi-nguon/bat-troi.mjs <thư mục open-ketoan> --kieu-bang 25149f9 origin/main [--ghi]
import { execFileSync, execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const CORE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const [kt, mode, cu, moi] = process.argv.slice(2);
const ghi = process.argv.includes('--ghi');
const sh = (c) => execSync(c, { cwd: kt, encoding: 'utf8', maxBuffer: 256 << 20 });
// [2026-12-01 06:45 PM Johnny Chu - Chu Hoàng Anh] S004-DG K-4 — git log gọi KHÔNG qua shell (mảng tham số): "--format=%h\ %s" qua cmd của Windows bị tách thành hai tham số ⇒ "bad revision '%s'"
const git = (...args) => execFileSync('git', args, { cwd: kt, encoding: 'utf8', maxBuffer: 256 << 20 });
const show = (ref, f) => { try { return sh(`git show ${ref}:${f}`); } catch { return ''; } };

/** Tệp nền riêng → nơi tương ứng ở lõi. */
export const NOI = {
  'packages/contracts/src/': 'packages/accounting-contracts/src/ (nội dung kế toán) hoặc packages/contracts/src/ (cơ chế chung)',
  'packages/platform/src/db/types.ts': 'packages/platform/src/db/types.ts (bảng lõi) + packages/platform/src/ketoan-legacy/db-types.ts (bảng kế toán) — dùng --kieu-bang',
  'packages/platform/src/': 'packages/platform/src/ (cùng đường) — đọc từng thay đổi: phần kế toán ⇒ khu cách ly',
  'packages/module-sdk/src/': 'packages/module-sdk/src/',
};
const noi = (f) => Object.entries(NOI).find(([k]) => f.startsWith(k))?.[1] ?? '?';

/** Tách các `export interface X { … }` (thân tới dòng `}` đầu dòng). */
export function interfaces(s) {
  const out = new Map();
  for (const m of s.matchAll(/^export interface (\w+)(?:<[^>]*>)? \{\n[\s\S]*?^\}\n/gm)) out.set(m[1], m[0]);
  return out;
}

if (mode === '--do') {
  const files = sh(`git diff --name-only ${cu} ${moi} -- packages/platform packages/contracts packages/module-sdk`).split('\n').filter(Boolean);
  console.log(`nền riêng open-ketoan ${cu}..${moi}: ${files.length} tệp đổi`);
  for (const f of files) console.log(`  ${f}\n    → lõi: ${noi(f)}\n    ${git('log', '--format=%h %s', `${cu}..${moi}`, '--', f).trim().split('\n').map((l) => l.slice(0, 120)).join('\n    ')}`);
  process.exit(files.length ? 1 : 0);
}

if (mode === '--kieu-bang') {
  const F = 'packages/platform/src/db/types.ts';
  const a = interfaces(show(cu, F)), b = interfaces(show(moi, F));
  const coreF = path.join(CORE, 'packages/platform/src/db/types.ts'), legF = path.join(CORE, 'packages/platform/src/ketoan-legacy/db-types.ts');
  let core = readFileSync(coreF, 'utf8'), leg = readFileSync(legF, 'utf8');
  const doi = [], moiTen = [];
  for (const [n, body] of b) {
    if (n === 'Database') continue;
    if (!a.has(n)) { moiTen.push(n); continue; }
    if (a.get(n) !== body) doi.push(n);
  }
  const bao = [];
  for (const n of doi) {
    const old = a.get(n), nw = b.get(n);
    if (core.includes(old)) { core = core.replace(old, () => nw); bao.push(`  ~ ${n} (lõi db/types.ts)`); }
    else if (leg.includes(old)) { leg = leg.replace(old, () => nw); bao.push(`  ~ ${n} (khu cách ly)`); }
    else {
      // thân ở lõi đã khác bản cũ (lõi sửa riêng) ⇒ không tự thay, báo để làm tay
      const where = interfaces(core).has(n) ? 'lõi db/types.ts' : interfaces(leg).has(n) ? 'khu cách ly' : 'KHÔNG THẤY';
      bao.push(`  ! ${n} (${where}): thân ở lõi khác bản ${cu} — sửa tay`);
    }
  }
  // interface mới ⇒ khu cách ly, trước KetoanLegacyTables; dòng bảng mới của Database ⇒ KetoanLegacyTables
  const dbA = show(cu, F).match(/^export interface Database \{[\s\S]*?^\}/m)?.[0] ?? '', dbB = show(moi, F).match(/^export interface Database \{[\s\S]*?^\}/m)?.[0] ?? '';
  const rowsA = new Set(dbA.split('\n').map((l) => l.trim())), rowsNew = dbB.split('\n').map((l) => l.trim()).filter((l) => /^[a-z_]+: .+;$/.test(l) && !rowsA.has(l));
  const anchor = 'export interface KetoanLegacyTables {\n';
  if (moiTen.length) { leg = leg.replace(anchor, () => moiTen.map((n) => b.get(n)).join('\n') + '\n' + anchor); bao.push(...moiTen.map((n) => `  + ${n} (khu cách ly)`)); }
  if (rowsNew.length) { leg = leg.replace(anchor, () => anchor + rowsNew.map((r) => `  ${r}`).join('\n') + '\n'); bao.push(...rowsNew.map((r) => `  + KetoanLegacyTables.${r}`)); }
  console.log(`db/types.ts ${cu}..${moi}: ${doi.length} interface đổi · ${moiTen.length} mới · ${rowsNew.length} dòng bảng mới`);
  console.log(bao.join('\n'));
  if (ghi) { writeFileSync(coreF, core); writeFileSync(legF, leg); console.log('đã ghi'); }
  process.exit(bao.some((l) => l.startsWith('  !')) ? 1 : 0);
}
console.error('Dùng: bat-troi.mjs <open-ketoan> --do <cũ> <mới> | --kieu-bang <cũ> <mới> [--ghi]');
process.exit(2);
