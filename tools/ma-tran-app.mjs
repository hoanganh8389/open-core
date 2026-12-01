#!/usr/bin/env node
// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-11-28 04:47 PM Johnny Chu - Chu Hoàng Anh] PHASE-001 S001-1 — ma trận app (D-PLAT-6): open-core đang sửa có còn khớp open-ketoan và open-cake không.
//   Mỗi app: (1) KHỚP TÊN — mọi import tới @bizcity/platform/<đường>, @bizcity/contracts, @ketoan/contracts có đúng tệp + tên export ở open-core;
//            (2) KHỚP KIỂU — tsc của app trên mã lõi đang sửa; báo lỗi MỚI so với mốc (cùng app trên bản lõi nó đang dùng).
//   Không sửa repo app: chép bản git vào thư mục tạm (--work), cài phụ thuộc ở đó, nối gói lõi bằng junction / symlink.
// Dùng: node tools/ma-tran-app.mjs [--ketoan ../open-ketoan] [--ketoan-ref origin/main] [--cake ../open-cake] [--cake-ref HEAD] [--work <tạm>] [--only ketoan|cake] [--strict]
//        [--chay-that]  (open-cake: cài lõi bằng tgz, chạy đủ test — cần CAKE_TEST_DATABASE_URL; open-ketoan: vitest apps/api trên nền riêng và trên lõi — cần KETOAN_TEST_DATABASE_URL)
import { execSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { doiNguon, traLai } from './doi-nguon/ketoan-0.7.mjs';

const CORE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const WORK = path.resolve(arg('work', path.join(tmpdir(), 'open-core-ma-tran')));
const ONLY = arg('only', '');
const RUN = process.argv.includes('--chay-that');
const sh = (cmd, cwd, ok = false) => { try { return execSync(cmd, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 256 << 20 }); } catch (e) { if (ok) return `${e.stdout ?? ''}${e.stderr ?? ''}`; throw new Error(`${cmd}\n${e.stdout ?? ''}${e.stderr ?? ''}`.slice(0, 4000)); } };
const log = (s) => console.log(s);
const link = (target, at) => { rmSync(at, { recursive: true, force: true }); mkdirSync(path.dirname(at), { recursive: true }); symlinkSync(target, at, 'junction'); };

/* ── (1) khớp tên ── */
function walk(d, out = []) {
  if (!existsSync(d)) return out;
  for (const n of readdirSync(d)) { if (n === 'node_modules' || n === 'dist') continue; const p = path.join(d, n); if (statSync(p).isDirectory()) walk(p, out); else if (/\.(ts|tsx|mts|mjs)$/.test(n)) out.push(p); }
  return out;
}
const resolveTs = (base) => [base + '.ts', path.join(base, 'index.ts')].find((c) => existsSync(c)) ?? null;
const namesCache = new Map();
function exportNames(file, seen = new Set()) {
  if (namesCache.has(file)) return namesCache.get(file);
  if (seen.has(file)) return new Set(); seen.add(file);
  const s = readFileSync(file, 'utf8'); const names = new Set();
  for (const m of s.matchAll(/export\s+(?:declare\s+)?(?:async\s+)?(?:const|let|function\*?|class|type|interface|enum|abstract class)\s+([A-Za-z0-9_$]+)/g)) names.add(m[1]);
  for (const m of s.matchAll(/export\s+(?:type\s+)?\{([^}]+)\}/g)) for (const x of m[1].split(',')) { const n = x.trim().split(/\s+as\s+/).pop().replace(/^type\s+/, '').trim(); if (n) names.add(n); }
  for (const m of s.matchAll(/export\s+\*\s+from\s+['"](\.[^'"]+)['"]/g)) { const t = resolveTs(path.resolve(path.dirname(file), m[1].replace(/\.js$/, ''))); if (t) for (const n of exportNames(t, seen)) names.add(n); }
  // [2026-11-29 02:00 PM Johnny Chu - Chu Hoàng Anh] S004-W2-8 — gói kế toán xuất lại toàn bộ gói chung: `export * from '@bizcity/contracts'`
  if (/export\s+\*\s+from\s+['"]@bizcity\/contracts['"]/.test(s)) for (const n of exportNames(resolveTs(path.join(CORE, 'packages/contracts/src/index')), seen)) names.add(n);
  namesCache.set(file, names); return names;
}
/** Gói lõi mà một import trỏ tới: @ketoan/contracts = gói kế toán (alias lúc đổi nguồn, S004-W2-8 · Q-P4-7). */
const corePkgOf = (spec) => (spec === '@bizcity/platform' ? 'platform' : spec === '@ketoan/contracts' ? 'accounting-contracts' : 'contracts');
function nameCheck(root, dirs) {
  let n = 0; const miss = [];
  for (const d of dirs) for (const f of walk(path.join(root, d))) {
    for (const m of readFileSync(f, 'utf8').matchAll(/import\s+(?:type\s+)?(\{[^}]*\})?[^'"]*?from\s+['"](@bizcity\/platform|@bizcity\/contracts|@ketoan\/contracts)(\/[^'"]*)?['"]/g)) {
      n++;
      const pkg = corePkgOf(m[2]);
      const sub = (m[3] ?? '').replace(/^\//, '').replace(/\.js$/, '') || 'index';
      const file = resolveTs(path.join(CORE, 'packages', pkg, 'src', sub));
      if (!file) { miss.push(`${m[2]}/${sub} (không có tệp) ← ${path.relative(root, f)}`); continue; }
      for (const raw of (m[1] ?? '').replace(/[{}]/g, '').split(',')) {
        const name = raw.trim().replace(/^type\s+/, '').split(/\s+as\s+/)[0].trim();
        if (name && !exportNames(file).has(name)) miss.push(`${m[2]}/${sub} → ${name} ← ${path.relative(root, f)}`);
      }
    }
  }
  return { n, miss };
}

/* ── (2) khớp kiểu ── */
const tscErrors = (out) => new Set(out.split('\n').filter((l) => /error TS\d+/.test(l)).map((l) => l.replace(/\\/g, '/').replace(/^.*?((?:apps|packages|modules)\/)/, '$1').trim()));

function prepare(name, repo, ref, install) {
  const dir = path.join(WORK, name);
  const rev = sh(`git -C "${repo}" rev-parse ${ref}`).trim();
  const stamp = path.join(dir, '.ma-tran-rev');
  if (existsSync(stamp) && readFileSync(stamp, 'utf8') === rev) { log(`  ${name}: dùng lại bản tạm @ ${rev.slice(0, 7)}`); return dir; }
  rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
  const tar = path.join(WORK, `${name}.tar`);
  sh(`git -C "${repo}" archive -o "${tar}" ${rev}`); sh(`tar -xf ../${name}.tar`, dir); rmSync(tar, { force: true }); // đường tương đối: GNU tar trên Windows hiểu "C:" là máy ở xa
  log(`  ${name}: chép @ ${rev.slice(0, 7)}, cài phụ thuộc…`); sh(install, dir);
  writeFileSync(stamp, rev); return dir;
}

async function ketoan() {
  const repo = path.resolve(arg('ketoan', path.join(CORE, '..', 'open-ketoan')));
  // [2026-11-29 04:25 PM Johnny Chu - Chu Hoàng Anh] S004-W1-10 (G-5) — mặc định origin/main (main của open-ketoan đi trước dev; đo nhánh cũ bỏ sót mã mới)
  const dir = prepare('open-ketoan', repo, arg('ketoan-ref', 'origin/main'), 'npm ci --ignore-scripts --no-audit --no-fund');
  // [2026-11-30 05:24 PM Johnny Chu - Chu Hoàng Anh] S004-W1-13 — TRÔI nền riêng: open-ketoan còn sửa packages/{platform, contracts, module-sdk} tới ngày đổi nguồn;
  //   thay đổi sau commit đã bắt trôi (docs/scoreboard/troi-ketoan.json) mà lõi chưa có ⇒ đổi nguồn làm mất. Báo tệp + commit; --strict ⇒ không đạt.
  const troi = JSON.parse(readFileSync(path.join(CORE, 'docs/scoreboard/troi-ketoan.json'), 'utf8'));
  const tip = sh(`git -C "${repo}" rev-parse ${arg('ketoan-ref', 'origin/main')}`).trim();
  driftKetoan = sh(`git -C "${repo}" diff --name-only ${troi.da_bat_toi} ${tip} -- packages/platform packages/contracts packages/module-sdk`, CORE, true).split('\n').filter((l) => /^packages\//.test(l));
  log(`  trôi nền riêng sau ${troi.da_bat_toi.slice(0, 7)}: ${driftKetoan.length ? `${driftKetoan.length} tệp — chạy tools/doi-nguon/bat-troi.mjs` : '0 tệp'}`);
  for (const f of driftKetoan.slice(0, 20)) log(`    ✗ ${f}`);
  const build = 'npm run build -w @ketoan/contracts -w @bizcity/mua-hang-domain -w @bizcity/platform -w @bizcity/kernel -w @bizcity/module-sdk';
  restoreApi = () => { const rev = readFileSync(path.join(dir, '.ma-tran-rev'), 'utf8').trim(); const tar = path.join(WORK, 'open-ketoan-api.tar'); sh(`git -C "${repo}" archive -o "${tar}" ${rev} apps/api`); sh('tar -xf ../open-ketoan-api.tar', dir); rmSync(tar, { force: true }); };
  if (!existsSync(path.join(dir, 'apps/api/package.json'))) restoreApi(); // bản tạm hỏng từ lần trước
  // mốc: bản lõi riêng của app
  for (const p of ['platform', 'contracts']) { const keep = path.join(dir, 'packages', p, 'src.app'); if (existsSync(keep)) { rmSync(path.join(dir, 'packages', p, 'src'), { recursive: true, force: true }); cpSync(keep, path.join(dir, 'packages', p, 'src'), { recursive: true }); } else cpSync(path.join(dir, 'packages', p, 'src'), keep, { recursive: true }); }
  rmSync(path.join(dir, 'packages/platform/db'), { recursive: true, force: true }); // migration lõi chỉ có ở lần đo trên lõi
  rmSync(path.join(dir, 'node_modules/@bizcity/contracts'), { recursive: true, force: true });
  sh(build, dir, true); const base = tscErrors(sh('npx tsc -p apps/api --noEmit', dir, true));
  const chay = RUN ? await ketoanRun(dir, 'nen') : null;
  // lõi đang sửa
  // [2026-11-29 02:00 PM Johnny Chu - Chu Hoàng Anh] S004-W2-8 — như lúc ĐỔI NGUỒN thật: @ketoan/contracts (packages/contracts của app) = mã gói kế toán @bizcity/accounting-contracts;
  //   @bizcity/contracts = gói chung đã build của lõi, đặt NGOÀI workspace của app (.ma-tran-core/contracts) để npm không coi là workspace. Lõi và gói kế toán cùng nạp một bản.
  for (const [p, from] of [['platform', 'platform'], ['contracts', 'accounting-contracts']]) { rmSync(path.join(dir, 'packages', p, 'src'), { recursive: true, force: true }); cpSync(path.join(CORE, 'packages', from, 'src'), path.join(dir, 'packages', p, 'src'), { recursive: true }); }
  const coreContracts = path.join(dir, '.ma-tran-core', 'contracts');
  rmSync(coreContracts, { recursive: true, force: true }); mkdirSync(coreContracts, { recursive: true });
  cpSync(path.join(CORE, 'packages/contracts/dist'), path.join(coreContracts, 'dist'), { recursive: true });
  cpSync(path.join(CORE, 'packages/contracts/package.json'), path.join(coreContracts, 'package.json'));
  link(path.join(CORE, 'packages/contracts/node_modules/zod'), path.join(coreContracts, 'node_modules/zod'));
  link(coreContracts, path.join(dir, 'node_modules/@bizcity/contracts'));
  cpSync(path.join(CORE, 'packages/platform/db'), path.join(dir, 'packages/platform/db'), { recursive: true }); // PLATFORM_MIGRATIONS_DIR (nguồn lõi, S004-W1-8)
  // [2026-11-29 12:10 AM Johnny Chu - Chu Hoàng Anh] S004-W2-2 — đo như sau ĐỔI NGUỒN: chạy codemod tools/doi-nguon/ketoan-0.7.mjs trên bản tạm (bước bắt buộc khi kế toán sang lõi 0.7), đo xong trả tệp gốc
  const dn = doiNguon(dir);
  log(`  open-ketoan: codemod đổi nguồn 0.7 — sửa ${dn.changed.size} tệp · thêm ${dn.created.length} tệp (trả lại sau khi đo)`);
  try {
    const names = nameCheck(dir, ['apps/api/src', 'packages/kernel/src', 'packages/module-sdk/src', 'modules']);
    const pkgBuild = sh(build, dir, true); const pkgErr = tscErrors(pkgBuild);
    const now = tscErrors(sh('npx tsc -p apps/api --noEmit', dir, true));
    const runtime = chay ? { ...(await ketoanRun(dir, 'loi')), base: chay } : null;
    return { names, base, now, pkgErr, runtime };
  } finally { traLai(dn); }
}

// [2026-11-29 04:25 PM Johnny Chu - Chu Hoàng Anh] S004-W1-10 (G-4) — làn CHẠY THẬT open-ketoan (--chay-that, KETOAN_TEST_DATABASE_URL): vitest của apps/api
//   chạy hai lần trên CSDL test MỚI — trên nền riêng của app (mốc) và trên lõi đang sửa sau codemod đổi nguồn — so tệp test hỏng MỚI.
//   Gói workspace nạp thẳng mã nguồn (điều kiện 'development' của vitest.config) ⇒ không cần build. Tên CSDL phải chứa "test" (vitest.config của app chặn).
let restoreApi = () => {};
let driftKetoan = [];
async function ketoanRun(dir, label) {
  const url = process.env.KETOAN_TEST_DATABASE_URL;
  if (!url) return { skipped: 'thiếu KETOAN_TEST_DATABASE_URL' };
  const u = new URL(url); const name = `${decodeURIComponent(u.pathname.slice(1)) || 'ketoan_test'}_mt_${label}`;
  if (!/test/i.test(name) || !/^[a-z0-9_]+$/i.test(name)) return { skipped: `tên CSDL ${name} phải có chữ "test"` };
  // [2026-11-29 06:10 PM Johnny Chu - Chu Hoàng Anh] S004-W1-10 — mốc (nền riêng) không phụ thuộc lõi: dùng lại bản ghi cùng bản app (một lần ~35 phút); --chay-lai-moc để chạy lại
  // [2026-11-30 12:20 PM Johnny Chu - Chu Hoàng Anh] S004-W1-6 — kiểm dùng lại TRƯỚC khi xoá CSDL: trước đây xoá rồi mới kiểm ⇒ mỗi lần dùng lại bản ghi là mất CSDL
  //   mốc (dữ liệu nền riêng tạo — nguồn diễn tập nâng cấp trên CSDL dev, S004-W1-6).
  const logFile = path.join(WORK, `open-ketoan-vitest-${label}.log`), revFile = `${logFile}.rev`;
  const rev = readFileSync(path.join(dir, '.ma-tran-rev'), 'utf8').trim();
  if (label === 'nen' && !process.argv.includes('--chay-lai-moc') && existsSync(revFile) && readFileSync(revFile, 'utf8') === rev) { log(`  open-ketoan: mốc chạy thật dùng lại bản ghi @ ${rev.slice(0, 7)}`); return { ...parseVitest(readFileSync(logFile, 'utf8')), damaged: false, reused: true }; }
  const { default: pg } = await import(pathToFileURL(createRequire(path.join(CORE, 'packages/platform/package.json')).resolve('pg')).href);
  const admin = new URL(u); admin.pathname = '/postgres';
  const c = new pg.Client({ connectionString: admin.toString() }); await c.connect();
  try { await c.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`); await c.query(`CREATE DATABASE "${name}"`); } finally { await c.end(); }
  u.pathname = `/${name}`;
  // [2026-11-29 08:00 PM Johnny Chu - Chu Hoàng Anh] S004-W1-12 (G-10) — DATA_DIR RIÊNG, MỚI mỗi lần: CSDL dựng lại ⇒ id đơn vị lặp lại từ 1, mà nhật ký JSONL (DATA_DIR/nhat-ky:
  //   Kiểm chuẩn, số đếm thư viện, khai báo…) của lần trước còn ⇒ test đọc dữ liệu lần trước (đếm gấp đôi, "đơn vị mới" đã có lượt Kiểm chuẩn). Mặc định của app là ./data.
  const dataDir = path.join(WORK, `open-ketoan-data-${label}`); rmSync(dataDir, { recursive: true, force: true }); mkdirSync(dataDir, { recursive: true });
  let out = '';
  try { out = execSync(`npx vitest run${label === 'loi' && arg('vitest-loc', '') ? ` ${arg('vitest-loc', '')}` : ''}`, { cwd: path.join(dir, 'apps/api'), encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 512 << 20, env: { ...process.env, DATABASE_URL: u.toString(), DATA_DIR: dataDir } }); }
  catch (e) { out = `${e.stdout ?? ''}${e.stderr ?? ''}`; }
  out = out.replace(/\x1b\[[0-9;]*m/g, '');
  writeFileSync(logFile, out); // bản ghi đủ để xem lý do hỏng
  // [2026-11-29 05:10 PM Johnny Chu - Chu Hoàng Anh] S004-W1-10 — lần chạy đầu: sau bộ test của app, apps/api của bản tạm mất hết (trừ node_modules) ⇒ lần đo trên lõi
  //   "No test files found". Kiểm sau mỗi lần chạy; mất ⇒ báo + chép lại apps/api từ git (bản tạm sạch cho lần sau).
  const damaged = !existsSync(path.join(dir, 'apps/api/package.json'));
  if (damaged) { restoreApi(); log(`  ✗ open-ketoan: sau bộ test (${label}) apps/api của bản tạm bị xoá — đã chép lại từ git; xem ${path.join(WORK, `open-ketoan-vitest-${label}.log`)}`); }
  if (!damaged && /^\s*Tests\s+/m.test(out)) writeFileSync(revFile, rev);
  return { ...parseVitest(out), damaged };
}

/** Số liệu từ đầu ra vitest (đã bỏ mã màu): dòng tổng + tệp hỏng (dòng "❯ tệp (… | n failed)" hoặc "FAIL tệp"). */
function parseVitest(out) {
  const files = /^\s*Test Files\s+(?:(\d+) failed \| )?(?:(\d+) passed)?/m.exec(out);
  const t = /^\s*Tests\s+(?:(\d+) failed \| )?(?:(\d+) passed)?(?: \| (\d+) skipped)?/m.exec(out);
  const failedFiles = [...new Set([...out.matchAll(/^\s*FAIL\s+(\S+\.test\.ts)/gm), ...out.matchAll(/^\s*❯\s+(\S+\.test\.ts)\s+\([^)]*\d+ failed/gm)].map((m) => m[1]))].sort();
  return { failed: Number(t?.[1] ?? 0), passed: Number(t?.[2] ?? 0), skipped: Number(t?.[3] ?? 0), filesFailed: Number(files?.[1] ?? 0), filesPassed: Number(files?.[2] ?? 0), failedFiles, total: Boolean(t), tail: out.trim().split('\n').filter((l) => !/^Sourcemap for /.test(l)).slice(-8) };
}

// [2026-11-29 09:41 PM Johnny Chu - Chu Hoàng Anh] S004 cổng ② (PHASE-004 · 10 §7) — làn TGZ (--chay-that --tgz): open-ketoan cài lõi như lúc đổi nguồn thật —
//   gói lõi đóng tgz (tools/dong-goi.mjs, mã lõi đang sửa), BỎ ba gói nền riêng khỏi workspace (packages/{platform, contracts, module-sdk}), codemod + package.json
//   trỏ file:<tgz>, `npm install`; rồi tsc apps/api + vitest apps/api, so với mốc nền riêng. Bản tạm riêng (open-ketoan-tgz) — không đụng bản tạm của làn mã nguồn.
//   Khác làn mã nguồn: gói lõi nằm trong node_modules (dist + exports thật, nạp một lần mỗi worker) — đúng như bản cài sau đổi nguồn.
async function ketoanTgz() {
  const repo = path.resolve(arg('ketoan', path.join(CORE, '..', 'open-ketoan')));
  const dir = prepare('open-ketoan-tgz', repo, arg('ketoan-ref', 'origin/main'), 'npm ci --ignore-scripts --no-audit --no-fund');
  const rev = readFileSync(path.join(dir, '.ma-tran-rev'), 'utf8').trim();
  restoreApi = () => { const tar = path.join(WORK, 'open-ketoan-api.tar'); sh(`git -C "${repo}" archive -o "${tar}" ${rev} apps/api`); sh('tar -xf ../open-ketoan-api.tar', dir); rmSync(tar, { force: true }); };
  const moc = RUN ? await ketoanRun(dir, 'nen') : null; // bản tạm còn nguyên nền riêng ⇒ mốc hợp lệ (thường dùng lại bản ghi)
  // [2026-11-30 11:06 PM Johnny Chu - Chu Hoàng Anh] làn tgz: MỐC KIỂU trên bản tạm còn nguyên nền riêng (trước đây mốc rỗng ⇒ 3 lỗi có sẵn của app bị tính MỚI, --strict hỏng oan)
  sh('npm run build -w @ketoan/contracts -w @bizcity/mua-hang-domain -w @bizcity/platform -w @bizcity/kernel -w @bizcity/module-sdk', dir, true);
  const baseTgz = tscErrors(sh('npx tsc -p apps/api --noEmit', dir, true));
  const ver = JSON.parse(readFileSync(path.join(CORE, 'package.json'), 'utf8')).version;
  const out = path.join(WORK, 'tgz'); rmSync(out, { recursive: true, force: true });
  const goc = `file:${out.split(path.sep).join('/')}/`;
  sh(`node tools/dong-goi.mjs ${ver} "${out}" --goc "${goc}"`, CORE); // gói trỏ nhau bằng file: (không tải bản Release cũ về làm bản lồng)
  const file = (n) => `${goc}bizcity-${n}-${ver}.tgz`;
  const FILE = { '@bizcity/contracts': file('contracts'), '@bizcity/platform': file('platform'), '@bizcity/module-sdk': file('module-sdk'), '@ketoan/contracts': file('accounting-contracts') };
  const bo = path.join(dir, '.ma-tran-bo'); mkdirSync(bo, { recursive: true });
  for (const p of ['platform', 'contracts', 'module-sdk']) { const at = path.join(dir, 'packages', p); if (existsSync(at)) { rmSync(path.join(bo, p), { recursive: true, force: true }); cpSync(at, path.join(bo, p), { recursive: true }); rmSync(at, { recursive: true, force: true }); } }
  const dn = doiNguon(dir, { spec: (dep) => FILE[dep] });
  // KHOÁ: package-lock còn mục liên kết workspace cũ của ba gói nền ⇒ npm KHÔNG kéo gói tgz lên gốc mà chép một bản vào MỖI workspace (đo: 10+ bản @bizcity/platform —
  //   sổ đăng ký trong bộ nhớ tách rời: Kernel ghi vào bản của nó, API đọc bản khác). Bỏ mọi mục khoá của gói lõi ⇒ một bản ở gốc. Khi đổi nguồn thật open-ketoan cũng phải làm.
  const NAMES = Object.keys(FILE); const WS = ['packages/platform', 'packages/contracts', 'packages/module-sdk'];
  const lockF = path.join(dir, 'package-lock.json'); const lock = JSON.parse(readFileSync(lockF, 'utf8')); let bot = 0;
  for (const k of Object.keys(lock.packages ?? {})) if (WS.includes(k) || NAMES.some((x) => k === `node_modules/${x}` || k.endsWith(`/node_modules/${x}`))) { delete lock.packages[k]; bot++; }
  writeFileSync(lockF, JSON.stringify(lock, null, 2) + '\n');
  for (const k of Object.keys(lock.packages ?? {})) if (k === '' || (!k.includes('node_modules') && existsSync(path.join(dir, k)))) for (const x of NAMES) rmSync(path.join(dir, k, 'node_modules', x), { recursive: true, force: true });
  log(`  open-ketoan (tgz): bỏ nền riêng khỏi workspace, codemod sửa ${dn.changed.size} tệp · thêm ${dn.created.length}; bỏ ${bot} mục khoá của gói lõi; cài lõi từ tgz…`);
  const inst = sh('npm install --ignore-scripts --no-audit --no-fund', dir, true);
  // đúng MỘT bản mỗi gói lõi, ở gốc
  const after = Object.keys(JSON.parse(readFileSync(lockF, 'utf8')).packages ?? {});
  const copies = Object.fromEntries(NAMES.map((x) => [x, after.filter((k) => k === `node_modules/${x}` || k.endsWith(`/node_modules/${x}`)).length]));
  const okInst = existsSync(path.join(dir, 'node_modules/@bizcity/platform/dist/core/auth.js')) && existsSync(path.join(dir, 'node_modules/@ketoan/contracts/dist/index.js'));
  const pkgErr = new Set(okInst ? [] : [`npm install không cài được gói lõi từ tgz: ${inst.split('\n').filter((l) => /ERR|error/i.test(l)).slice(0, 4).join(' | ')}`]);
  for (const [x, n] of Object.entries(copies)) if (n !== 1) pkgErr.add(`${x}: ${n} bản trong node_modules (phải đúng 1 — sổ đăng ký trong bộ nhớ sẽ tách rời)`);
  log(`  open-ketoan (tgz): số bản gói lõi — ${Object.entries(copies).map(([x, n]) => `${x} ${n}`).join(' · ')}`);
  const buildRest = okInst ? tscErrors(sh('npm run build -w @bizcity/mua-hang-domain -w @bizcity/kernel', dir, true)) : new Set();
  for (const e of buildRest) pkgErr.add(e);
  const now = okInst ? tscErrors(sh('npx tsc -p apps/api --noEmit', dir, true)) : new Set();
  const chay = RUN && okInst ? await ketoanRun(dir, 'tgz') : null;
  // bản tạm đã đổi hẳn (node_modules cài lại) ⇒ lần sau dựng lại từ đầu
  rmSync(path.join(dir, '.ma-tran-rev'), { force: true });
  return { names: { n: 0, miss: [] }, base: baseTgz, now, pkgErr, runtime: chay && moc ? { ...chay, base: moc } : chay };
}

function cake() {
  const repo = path.resolve(arg('cake', path.join(CORE, '..', 'open-cake')));
  const dir = prepare('open-cake', repo, arg('cake-ref', 'HEAD'), 'pnpm install --frozen-lockfile');
  const names = nameCheck(dir, ['apps/api/src', 'packages']);
  const tc = 'pnpm run -s typecheck';
  const api = path.join(dir, 'apps/api/node_modules/@bizcity');
  // mốc: đúng bản lõi app đang cài (liên kết pnpm gốc); đo xong trả lại liên kết gốc để lần sau mốc vẫn đúng
  const orig = Object.fromEntries(['platform', 'contracts'].map((p) => [p, realpathSync(path.join(api, p))]));
  const base = tscErrors(sh(tc, dir, true));
  for (const p of ['platform', 'contracts']) link(path.join(CORE, 'packages', p), path.join(api, p));
  let now;
  try { now = tscErrors(sh(tc, dir, true)); } finally { for (const p of ['platform', 'contracts']) link(orig[p], path.join(api, p)); }
  const runtime = process.argv.includes('--chay-that') ? cakeRuntime(dir) : null;
  return { names, base, now, pkgErr: new Set(), runtime };
}

// [2026-11-28 05:39 PM Johnny Chu - Chu Hoàng Anh] PHASE-001 S001-5 — làn CHẠY THẬT (--chay-that): đóng lõi đang sửa thành tgz (tools/dong-goi.mjs), cài vào bản tạm
//   của open-cake bằng file: + overrides, chạy đủ test của app trên Postgres (CAKE_TEST_DATABASE_URL). Không nối junction vào thư mục lõi: junction kéo zod / fastify
//   của open-core ⇒ hai bản, instanceof ZodError sai (PHASE-001 nhật ký S001-2). Xong trả package.json / lockfile gốc của bản tạm.
function cakeRuntime(dir) {
  const url = process.env.CAKE_TEST_DATABASE_URL;
  if (!url) return { skipped: 'thiếu CAKE_TEST_DATABASE_URL' };
  const ver = JSON.parse(readFileSync(path.join(CORE, 'package.json'), 'utf8')).version;
  const out = path.join(WORK, 'tgz'); rmSync(out, { recursive: true, force: true });
  sh(`node tools/dong-goi.mjs ${ver} "${out}"`, CORE);
  const files = ['apps/api/package.json', 'package.json', 'pnpm-lock.yaml'];
  const saved = Object.fromEntries(files.map((f) => [f, readFileSync(path.join(dir, f), 'utf8')]));
  const tgz = (p) => `file:${path.join(out, `bizcity-${p}-${ver}.tgz`).split(path.sep).join('/')}`;
  try {
    const api = JSON.parse(saved['apps/api/package.json']); api.dependencies['@bizcity/contracts'] = tgz('contracts'); api.dependencies['@bizcity/platform'] = tgz('platform');
    writeFileSync(path.join(dir, 'apps/api/package.json'), JSON.stringify(api, null, 2) + '\n');
    const root = JSON.parse(saved['package.json']); root.pnpm = { ...(root.pnpm ?? {}), overrides: { ...(root.pnpm?.overrides ?? {}), '@bizcity/contracts': tgz('contracts') } };
    writeFileSync(path.join(dir, 'package.json'), JSON.stringify(root, null, 2) + '\n');
    sh('pnpm install --no-frozen-lockfile', dir);
    process.env.TEST_DATABASE_URL = url; // test của app đọc TEST_DATABASE_URL; thiếu ⇒ test CSDL bị bỏ qua âm thầm
    const r = sh(`pnpm exec vitest run`, dir, true).replace(/\x1b\[[0-9;]*m/g, '');
    const m = /Tests\s+(?:(\d+) failed \| )?(\d+) passed(?: \| (\d+) skipped)?/.exec(r);
    return { failed: Number(m?.[1] ?? (m ? 0 : NaN)), passed: Number(m?.[2] ?? 0), skipped: Number(m?.[3] ?? 0), tail: m ? r.split('\n').filter((l) => /FAIL|Tests /.test(l)).slice(0, 12) : r.trim().split('\n').slice(-8) }; // [2026-11-28 07:52 PM Johnny Chu - Chu Hoàng Anh] S003-14 — vitest dừng trước dòng tổng ⇒ in đuôi để thấy lý do
  } finally {
    for (const f of files) writeFileSync(path.join(dir, f), saved[f]);
    sh('pnpm install --frozen-lockfile', dir, true);
  }
}

mkdirSync(WORK, { recursive: true });
log(`open-core @ ${sh('git rev-parse --short HEAD', CORE).trim()} — dựng gói lõi…`);
// [2026-12-01 06:45 PM Johnny Chu - Chu Hoàng Anh] S004-DG K-5 — cài lại theo pnpm-lock.yaml trước khi dựng: node_modules cũ (lock đã đổi, vd zod 3 → 4) cho lỗi kiểu giả ở chính lõi
sh('pnpm install --frozen-lockfile', CORE);
sh('pnpm run -s build', CORE);
let fail = 0;
for (const [name, fn] of [['open-ketoan', ketoan], ...(process.argv.includes('--tgz') ? [['open-ketoan-tgz', ketoanTgz]] : []), ['open-cake', cake]]) {
  if (ONLY && !name.includes(ONLY)) continue;
  log(`\n── ${name}`);
  try {
    const r = await fn();
    const fresh = [...r.now].filter((e) => !r.base.has(e));
    const fixed = [...r.base].filter((e) => !r.now.has(e));
    log(`  khớp tên: ${r.n ?? r.names.n} import · thiếu ${r.names.miss.length}`); for (const m of r.names.miss.slice(0, 30)) log(`    ✗ ${m}`);
    if (r.pkgErr.size) { log(`  ✗ gói lõi không dựng được trong app (${r.pkgErr.size} lỗi)`); for (const e of [...r.pkgErr].slice(0, 10)) log(`    ${e}`); }
    log(`  khớp kiểu: mốc ${r.base.size} lỗi · trên lõi đang sửa ${r.now.size} · MỚI ${fresh.length} · hết ${fixed.length}`);
    for (const e of fresh.slice(0, 40)) log(`    ✗ ${e}`);
    if (typeof r.runtime?.skipped === 'string') log(`  chạy thật: bỏ qua (${r.runtime.skipped})`);
    else if (r.runtime?.base) {
      // [2026-11-29 04:25 PM Johnny Chu - Chu Hoàng Anh] S004-W1-10 — open-ketoan: so với mốc nền riêng; chặn khi có tệp test hỏng MỚI hoặc vitest dừng trước dòng tổng
      const b = r.runtime.base, n = r.runtime;
      const moi = n.failedFiles.filter((x) => !(b.failedFiles ?? []).includes(x)), het = (b.failedFiles ?? []).filter((x) => !n.failedFiles.includes(x));
      if (b.skipped && typeof b.skipped === 'string') log(`  chạy thật: bỏ qua (${b.skipped})`);
      else {
        log(`  chạy thật: nền riêng ${b.passed} qua · ${b.failed} hỏng · ${b.skipped} bỏ qua (${b.filesFailed} tệp hỏng) | trên lõi ${n.passed} qua · ${n.failed} hỏng · ${n.skipped} bỏ qua (${n.filesFailed} tệp hỏng) · tệp hỏng MỚI ${moi.length} · hết ${het.length}`);
        for (const x of moi.slice(0, 40)) log(`    ✗ ${x}`);
        if (!n.total) { log('    vitest dừng trước dòng tổng:'); for (const l of n.tail) log(`    ${l.trim()}`); }
        if (moi.length || !n.total) fail++;
        r.runtimeRes = { base: b, now: n, moi, het };
      }
    } else if (r.runtime) { log(`  chạy thật (tgz): ${r.runtime.passed} test qua · ${r.runtime.failed} hỏng · ${r.runtime.skipped} bỏ qua`); if (r.runtime.failed !== 0) { fail++; for (const l of r.runtime.tail) log(`    ${l.trim()}`); } }
    const res = { app: name, at: new Date().toISOString(), core: sh('git rev-parse HEAD', CORE).trim(), names: r.names.n, namesMissing: r.names.miss.length, base: r.base.size, now: r.now.size, fresh, fixed, runtime: r.runtimeRes ?? null };
    writeFileSync(path.join(WORK, `${name}.json`), JSON.stringify(res, null, 2));
    if (r.names.miss.length || r.pkgErr.size) fail++;
    if (name === 'open-ketoan' && driftKetoan.length && process.argv.includes('--strict')) fail++; // S004-W1-13
    if (fresh.length) fail += process.argv.includes('--strict') ? 1 : 0;
  } catch (e) { fail++; log(`  ✗ không chạy được: ${String(e.message).split('\n').slice(0, 6).join(' | ')}`); }
}
log(`\nKẾT LUẬN: ${fail ? 'KHÔNG ĐẠT' : 'ĐẠT'} (bản ghi: ${WORK})${process.argv.includes('--strict') ? '' : ' — lỗi kiểu mới chỉ báo, chặn khi --strict'}`);
process.exitCode = fail ? 1 : 0;
