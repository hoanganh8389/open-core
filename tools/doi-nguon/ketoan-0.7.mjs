#!/usr/bin/env node
// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-11-29 12:10 AM Johnny Chu - Chu Hoàng Anh] S004-W2-2 (PHASE-004 · 10 bản đồ tương thích) — codemod ĐỔI NGUỒN cho open-ketoan khi chuyển sang lõi 0.7:
//   kiểu bảng kế toán đã ra khỏi Database của lõi (khu cách ly @bizcity/platform/ketoan-legacy/*). Codemod làm đúng ba việc, không đụng logic:
//   (1) `import type { Account, … } from '@bizcity/platform/db/types'` — tên thuộc khu cách ly chuyển sang '@bizcity/platform/ketoan-legacy/db-types';
//   (2) tệp chuyển tiếp `export * from '@bizcity/platform/db/types'` thêm dòng xuất lại khu cách ly;
//   (3) mỗi gói có src dùng lõi: thêm `src/ketoan-legacy-nap.ts` nạp kiểu bảng (gộp khai báo vào AppDatabase); apps/api còn gọi installKetoanLegacy()
//       (móc khoá cài đặt open-pos `okti_`) và main.ts import tệp nạp ở dòng đầu.
// [2026-11-29 04:12 PM Johnny Chu - Chu Hoàng Anh] S004-W1-9 (G-2, G-7) — (4) tệp nạp vào ĐỦ 7 điểm vào của apps/api (main, test setup / global-setup, db setup / migrate / seed,
//   cli module) — trước chỉ main.ts; (5) --ban <x.y.z>: package.json trỏ gói lõi (@bizcity/platform, contracts, module-sdk, @ketoan/contracts) sang URL tgz của Release lõi — trước ghim 0.1.0 / 1.0.0.
// Dùng: node tools/doi-nguon/ketoan-0.7.mjs <thư mục open-ketoan> [--ban 0.7.0] [--thu]   (--thu: chỉ in, không ghi)
//   Ma trận app (tools/ma-tran-app.mjs) gọi doiNguon() trên bản tạm rồi trả lại tệp gốc.
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const CORE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const LEGACY = path.join(CORE, 'packages/platform/src/ketoan-legacy/db-types.ts');
const FROM = '@bizcity/platform/db/types';
const TO = '@bizcity/platform/ketoan-legacy/db-types';
const REPO = 'hoanganh8389/open-silk'; // như tools/dong-goi.mjs
/** Dấu chủ R-SIG theo giờ máy lúc chạy: `[YYYY-MM-DD hh:mm AM/PM Johnny Chu - Chu Hoàng Anh]`. */
const dauChu = (d = new Date()) => {
  const p = (n) => String(n).padStart(2, '0');
  const h = d.getHours() % 12 || 12;
  return `[${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(h)}:${p(d.getMinutes())} ${d.getHours() < 12 ? 'AM' : 'PM'} Johnny Chu - Chu Hoàng Anh]`;
};
/** Gói lõi → tên tệp tgz trong Release (npm pack). @ketoan/contracts = gói kế toán của lõi (Q-P4-7). */
const TGZ = { '@bizcity/contracts': 'bizcity-contracts', '@bizcity/platform': 'bizcity-platform', '@bizcity/module-sdk': 'bizcity-module-sdk', '@ketoan/contracts': 'bizcity-accounting-contracts' };
export const tgzUrl = (dep, ver) => `https://github.com/${REPO}/releases/download/v${ver}/${TGZ[dep]}-${ver}.tgz`;
/** Điểm vào của apps/api chạy mã lõi (tệp → đường import tệp nạp). Thiếu tệp nạp ⇒ không vai kế toán, BOOK_MODE, MASTERDATA, nguồn migration lõi (G-2). */
export const DIEM_VAO = {
  'src/main.ts': './ketoan-legacy-nap.js',
  'test/setup.ts': '../src/ketoan-legacy-nap.js',
  'test/global-setup.ts': '../src/ketoan-legacy-nap.js',
  'src/db/setup.ts': '../ketoan-legacy-nap.js',
  'src/db/migrate.ts': '../ketoan-legacy-nap.js',
  'src/db/seed.ts': '../ketoan-legacy-nap.js',
  'src/cli/module.ts': '../ketoan-legacy-nap.js',
};
const GOI = ['apps/api', 'packages/kernel', 'packages/module-sdk']; // gói có tsc riêng và dùng Database của lõi

/** Tên kiểu khu cách ly xuất ra (interface / type). */
export function legacyNames(file = LEGACY) {
  const s = readFileSync(file, 'utf8');
  return new Set([...s.matchAll(/^export (?:interface|type) ([A-Za-z0-9_]+)/gm)].map((m) => m[1]));
}

function walk(d, out = []) {
  if (!existsSync(d)) return out;
  for (const n of readdirSync(d)) { if (n === 'node_modules' || n === 'dist') continue; const p = path.join(d, n); if (statSync(p).isDirectory()) walk(p, out); else if (/\.(ts|tsx|mts)$/.test(n) && !n.endsWith('.d.ts')) out.push(p); }
  return out;
}

/**
 * [2026-11-29 08:01 PM Johnny Chu - Chu Hoàng Anh] S004-W1-12 (G-11) — `PERMISSIONS` mà open-ketoan import từ lõi ⇒ `KETOAN_PERMISSIONS` của khu cách ly (đúng danh sách
 *   0.1: quyền lõi + catalog:*, ledger:read, payments:*, periods:lock). Từ P2b-3 các quyền kế toán là quyền MODULE đăng ký lúc chạy, không còn trong mảng của lõi ⇒
 *   vé iframe mất `catalog:read` (apps.service lọc theo mảng), kiểm ánh xạ TGS báo ledger:read không có thật. Không đổi sang isKnownPermission: hàm đó nhận MỌI
 *   quyền module (ban-hang:*…) ⇒ vé sẽ mang quá nhiều quyền. Cùng cách SYSTEM_ROLES (E-7). Chỉ đổi import; tên dùng trong tệp giữ nguyên.
 */
export function knownPermission(s) {
  const imp = /import\s+\{([^}]*\bPERMISSIONS\b[^}]*)\}\s*from\s*(['"])@bizcity\/platform\/core\/auth\2;?/;
  return s.replace(imp, (m, list, q) => {
    const keep = list.split(',').map((x) => x.trim()).filter((x) => x && x !== 'PERMISSIONS');
    return [keep.length ? `import { ${keep.join(', ')} } from ${q}@bizcity/platform/core/auth${q};` : null,
      `import { KETOAN_PERMISSIONS as PERMISSIONS } from ${q}@bizcity/platform/ketoan-legacy/index${q}; // đổi nguồn lõi 0.7 (G-11): danh sách quyền 0.1`].filter(Boolean).join('\n');
  });
}

/** Trả { changed: Map<tệp, nội dung gốc>, created: tệp mới }. Không ghi khi dry. */
export function doiNguon(dir, { dry = false, ban = null, spec = null } = {}) {
  // spec(dep): chuỗi cài gói lõi thay URL Release (ma trận làn tgz: file:<tgz> của lõi đang sửa — S004 cổng ②)
  const specOf = spec ?? ((dep) => tgzUrl(dep, ban));
  const names = legacyNames();
  const changed = new Map(); const created = [];
  const put = (f, s) => { if (!changed.has(f) && existsSync(f)) changed.set(f, readFileSync(f, 'utf8')); if (!dry) writeFileSync(f, s); };
  const files = [...GOI.map((g) => path.join(dir, g, 'src')), path.join(dir, 'modules'), path.join(dir, 'apps/api/test')].flatMap((d) => walk(d));
  const reImport = /import\s+(type\s+)?\{([^}]*)\}\s*from\s*(['"])@bizcity\/platform\/db\/types\3;?/g;
  for (const f of files) {
    const s = readFileSync(f, 'utf8');
    let o = s.replace(reImport, (m, typeKw, list, q) => {
      const items = list.split(',').map((x) => x.trim()).filter(Boolean);
      const base = (x) => x.replace(/^type\s+/, '').split(/\s+as\s+/)[0].trim();
      const leg = items.filter((x) => names.has(base(x))); const keep = items.filter((x) => !names.has(base(x)));
      if (!leg.length) return m;
      const kw = typeKw ? 'type ' : '';
      return [keep.length ? `import ${kw}{ ${keep.join(', ')} } from ${q}${FROM}${q};` : null, `import ${kw}{ ${leg.join(', ')} } from ${q}${TO}${q};`].filter(Boolean).join('\n');
    });
    if (/^export \* from ['"]@bizcity\/platform\/db\/types['"];?\s*$/m.test(o) && !o.includes(TO)) o = o.replace(/^(export \* from (['"])@bizcity\/platform\/db\/types\2;?)\s*$/m, `$1\nexport * from $2${TO}$2; // đổi nguồn lõi 0.7 (S004-W2-2): kiểu bảng kế toán ở khu cách ly`);
    // [2026-11-29 12:45 AM Johnny Chu - Chu Hoàng Anh] S004-W1-7a (E-7) — SYSTEM_ROLES (danh sách vai tĩnh của kế toán) không còn ở core/authz/legacy ⇒ lấy từ khu cách ly
    o = o.replace(/import\s+\{([^}]*\bSYSTEM_ROLES\b[^}]*)\}\s*from\s*(['"])@bizcity\/platform\/core\/authz\/legacy\2;?/, (m, list, q) => {
      const keep = list.split(',').map((x) => x.trim()).filter((x) => x && x !== 'SYSTEM_ROLES');
      return [keep.length ? `import { ${keep.join(', ')} } from ${q}@bizcity/platform/core/authz/legacy${q};` : null, `import { SYSTEM_ROLES } from ${q}@bizcity/platform/ketoan-legacy/index${q}; // đổi nguồn lõi 0.7 (E-7)`].filter(Boolean).join('\n');
    });
    // (E-5, E-6) Role của lõi là string; Role của @ketoan/contracts là union vai kế toán ⇒ ép kiểu vai bổ sung đọc từ lõi (chỉ kiểu, không đổi logic)
    if (/import\s+type\s+\{[^}]*\bRole\b[^}]*\}\s*from\s*['"]@ketoan\/contracts['"]/.test(o) && /\bextraAuthz\b/.test(o)) o = o.replace(/\.\.\.extra\.roles\]/g, '...(extra.roles as Role[])]');
    o = knownPermission(o);
    if (o !== s) put(f, o);
  }
  for (const g of GOI) {
    const src = path.join(dir, g, 'src'); if (!existsSync(src)) continue;
    const nap = path.join(src, 'ketoan-legacy-nap.ts');
    const api = g === 'apps/api';
    // [2026-12-01 10:02 PM Johnny Chu - Chu Hoàng Anh] K-14b — tệp nạp do codemod TẠO mang sẵn nhãn lớp dòng đầu + dấu chủ (SC-LAYER-1 / SC-SIG-1 của open-ketoan), giờ lấy lúc chạy
    const body = `// @bizcity-layer P apps/api\n// ${dauChu()} DOI-NGUON — tệp nạp khu cách ly kế toán của lõi open-silk (sinh bằng codemod tools/doi-nguon/ketoan-0.7.mjs)\n` +
      `// Đổi nguồn lõi 0.7 (open-core tools/doi-nguon/ketoan-0.7.mjs, S004-W2-2): nạp kiểu bảng kế toán vào Database (khu cách ly ketoan-legacy).\nimport '${TO}';\n` +
      (api ? `import '@ketoan/contracts'; // S004-W2-8: gói kế toán (= @bizcity/accounting-contracts) đăng ký luật nhắc / mã đầu vào / căn cứ VN vào lõi TRƯỚC mọi mã khác\nimport { installKetoanLegacy } from '@bizcity/platform/ketoan-legacy/index';\n\ninstallKetoanLegacy(); // vai / quyền, khoá open-pos okti_, cổng MASTERDATA, BOOK_MODE, bậc accounting_unit…\n` : `export {};\n`);
    if (!existsSync(nap)) { created.push(nap); if (!dry) writeFileSync(nap, body); }
    if (api) {
      for (const [rel, imp] of Object.entries(DIEM_VAO)) {
        const p = path.join(dir, g, rel);
        if (!existsSync(p)) continue;
        const cur = readFileSync(p, 'utf8');
        // [2026-12-01 09:22 PM Johnny Chu - Chu Hoàng Anh] S004-DG K-14 — giữ nhãn lớp ở DÒNG ĐẦU ("// @bizcity-layer …", SC-LAYER-1 của open-ketoan): chèn import ngay SAU nhãn, vẫn trước mọi import khác
        const imp1 = `import '${imp}'; // đổi nguồn lõi 0.7 — nạp trước mọi import khác\n`;
        const nhan = /^(\/\/ @bizcity-layer[^\n]*\n)/.exec(cur);
        if (!cur.includes('ketoan-legacy-nap.js')) put(p, nhan ? nhan[1] + imp1 + cur.slice(nhan[1].length) : imp1 + cur);
      }
    }
  }
  if (ban || spec) {
    const chung = sharedVersions();
    for (const p of walkPkg(dir)) {
      const j = JSON.parse(readFileSync(p, 'utf8')); let n = 0;
      for (const field of ['dependencies', 'devDependencies', 'peerDependencies']) for (const dep of Object.keys(TGZ)) if (j[field]?.[dep] !== undefined) { j[field][dep] = specOf(dep); n++; }
      // [2026-11-30 10:48 PM Johnny Chu - Chu Hoàng Anh] BẢO MẬT (fastify 5.12.8) — phụ thuộc DÙNG CHUNG với lõi phải CÙNG BẢN: app ghim fastify 5.1.0 còn lõi 5.12.8
      //   ⇒ hai bản fastify, kiểu FastifyRequest / FastifyInstance không gán được cho nhau (đo ở open-cake: 25 lỗi kiểu). Chỉ đổi gói app đã khai; peer giữ nguyên.
      for (const field of ['dependencies', 'devDependencies']) for (const [dep, v] of Object.entries(chung)) if (j[field]?.[dep] !== undefined && j[field][dep] !== v) { j[field][dep] = v; n++; }
      if (n) put(p, JSON.stringify(j, null, 2) + '\n');
    }
  }
  return { changed, created };
}

/** Phụ thuộc lõi và app dùng CHUNG (kiểu đi qua ranh giới) — bản ghim ở package.json của @bizcity/platform đang đổi nguồn. */
export const CHUNG = ['fastify', 'fastify-plugin', 'fastify-type-provider-zod', 'kysely', 'zod', 'pg'];
export function sharedVersions() {
  const p = JSON.parse(readFileSync(path.join(CORE, 'packages/platform/package.json'), 'utf8'));
  return Object.fromEntries(CHUNG.filter((d) => p.dependencies?.[d]).map((d) => [d, p.dependencies[d]]));
}

/** package.json của mọi gói (bỏ node_modules và nền riêng sắp bỏ: packages/{platform, contracts, module-sdk}). */
function walkPkg(dir) {
  const out = []; const skip = new Set(['packages/platform', 'packages/contracts', 'packages/module-sdk'].map((x) => path.join(dir, x)));
  const go = (d, depth) => {
    if (depth > 3 || skip.has(d)) return;
    const p = path.join(d, 'package.json'); if (existsSync(p)) out.push(p);
    for (const n of readdirSync(d)) { if (n === 'node_modules' || n === 'dist' || n.startsWith('.')) continue; const c = path.join(d, n); if (statSync(c).isDirectory()) go(c, depth + 1); }
  };
  go(dir, 0); return out;
}

/** Trả lại tệp gốc (ma trận dùng sau khi đo). */
export function traLai({ changed, created }) {
  for (const [f, s] of changed) writeFileSync(f, s);
  for (const f of created) rmSync(f, { force: true });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dir = process.argv[2];
  if (!dir) { console.error('Dùng: node tools/doi-nguon/ketoan-0.7.mjs <thư mục open-ketoan> [--thu]'); process.exit(2); }
  const dry = process.argv.includes('--thu');
  const i = process.argv.indexOf('--ban'); const ban = i > 0 ? process.argv[i + 1] : null;
  if (i > 0 && !/^\d+\.\d+\.\d+$/.test(ban ?? '')) { console.error('--ban cần dạng 0.7.0'); process.exit(2); }
  const r = doiNguon(path.resolve(dir), { dry, ban });
  console.log(`${dry ? '(thử) ' : ''}sửa ${r.changed.size} tệp · thêm ${r.created.length} tệp`);
  for (const f of [...r.changed.keys(), ...r.created]) console.log('  ' + path.relative(dir, f).split(path.sep).join('/'));
}
