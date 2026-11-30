#!/usr/bin/env node
// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-11-30 06:16 PM Johnny Chu - Chu Hoàng Anh] S007-A-5 — máy kiểm liên kết tương đối trong tài liệu: mọi [chữ](đích) trỏ tới tệp / thư mục trong repo phải tồn tại.
// Lý do: đổi tên thương hiệu / tách repo đã để lại link gãy nhiều lần (#81 ⇒ #89, ba link trong README của gói) mà không ai thấy.
//   node tools/kiem-lien-ket.mjs            quét mọi .md git theo dõi; có link chết ⇒ thoát 1 (nằm trong pnpm test)
//   node tools/kiem-lien-ket.mjs --goc DIR  quét mọi .md dưới DIR (không cần git) — dùng cho test
// Bỏ qua: http(s) · mailto · chỉ neo (#…) · khối mã ``` · mã trong dòng `…` · chú thích <!-- … -->. Không kiểm neo trong tệp (chỉ kiểm tệp có tồn tại).
// Mỗi dòng báo: <tệp>:<dòng> → <đích> — đích không có; sửa đường dẫn hoặc bỏ link (đích ở repo khác: ghi tên repo + mục, không link tương đối).
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { execSync } from 'node:child_process';
import path from 'node:path';

const here = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const argv = process.argv.slice(2);
const gi = argv.indexOf('--goc');
const root = gi >= 0 ? path.resolve(argv[gi + 1]) : here;

function* walk(dir) {
  for (const n of readdirSync(dir)) {
    if (n === 'node_modules' || n === '.git' || n === 'dist') continue;
    const p = path.join(dir, n);
    if (statSync(p).isDirectory()) yield* walk(p); else if (n.endsWith('.md')) yield path.relative(root, p).split(path.sep).join('/');
  }
}
const files = gi >= 0 ? [...walk(root)] : execSync('git ls-files "*.md"', { cwd: root, encoding: 'utf8' }).trim().split('\n').filter(Boolean);

/** Bỏ phần không phải văn bản, GIỮ số dòng (thay bằng khoảng trắng cùng số dòng xuống). */
const blank = (s) => s.replace(/[^\n]/g, ' ');
const strip = (s) => s.replace(/```[\s\S]*?```/g, blank).replace(/<!--[\s\S]*?-->/g, blank).replace(/`[^`\n]*`/g, blank);

const dead = [];
for (const f of files) {
  const text = strip(readFileSync(path.join(root, f), 'utf8'));
  for (const m of text.matchAll(/\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g)) {
    const raw = m[1];
    if (/^(https?:|mailto:|tel:|#)/i.test(raw)) continue;
    let t = raw.split('#')[0];
    try { t = decodeURIComponent(t); } catch { /* giữ nguyên */ }
    if (!t) continue;
    const target = t.startsWith('/') ? path.join(root, t) : path.join(root, path.dirname(f), t);
    if (!existsSync(target)) dead.push({ file: f, line: text.slice(0, m.index).split('\n').length, raw });
  }
}
for (const d of dead) console.log(`${d.file}:${d.line} → ${d.raw} — đích không có; sửa đường dẫn hoặc bỏ link (đích ở repo khác: ghi tên repo + mục, không link tương đối)`);
console.log(`kiem-lien-ket: ${files.length} tệp · ${dead.length} link chết — ${dead.length ? 'KHÔNG ĐẠT' : 'ĐẠT'}`);
process.exit(dead.length ? 1 : 0);
