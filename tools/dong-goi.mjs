// [2026-11-24 06:31 PM Johnny Chu - Chu Hoàng Anh] P2b-5 — đóng gói @bizcity/contracts + @bizcity/platform thành tệp .tgz để đính kèm GitHub Release (chủ chốt 2026-11-24:
//   phát hành bằng Release, giữ tên @bizcity/*, không cần tổ chức / token; đổi sang registry sau chỉ sửa dòng phiên bản ở app).
// Dùng: node tools/dong-goi.mjs <phiên-bản> [thư-mục-ra]   (vd 0.2.0 dist-release) — chạy SAU pnpm run build.
// - Phiên bản phải khớp package.json của mọi gói (tag v0.2.0 ⇒ 0.2.0).
// - Lúc đóng gói, phụ thuộc @bizcity/* của mỗi gói trỏ sang URL tệp của CÙNG bản Release (không có registry); xong trả lại nguyên tệp.
// Không phụ thuộc gói ngoài (R-PLAT-5).
// [2026-11-29 03:15 PM Johnny Chu - Chu Hoàng Anh] S004-W2-6 (phát hành 0.7.0) — đóng đủ 5 gói theo thứ tự phụ thuộc: contracts → accounting-contracts, platform → module-sdk;
//   web-shell (lane T, chỉ phụ thuộc react làm peer). Thay phụ thuộc @bizcity/* (kể cả workspace:*) bằng URL cùng bản.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

// [2026-11-27 11:31 PM Johnny Chu - Chu Hoàng Anh] C2 — dời từ bizcity-platform sang open-core; Release ở repo open-core
const REPO = 'hoanganh8389/open-silk'; // [2026-11-29 09:38 PM Johnny Chu - Chu Hoàng Anh] BRAND — repo đổi tên open-core → open-silk (tên cũ GitHub tự chuyển hướng)
const [ver, outArg = 'dist-release'] = process.argv.slice(2);
if (!/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(ver ?? '')) { console.error('Cần phiên bản dạng 0.2.0'); process.exit(2); }

/** Thứ tự đóng gói = thứ tự phụ thuộc (gói sau chỉ cần URL của gói trước). */
const PACKAGES = ['contracts', 'accounting-contracts', 'platform', 'module-sdk', 'web-shell'];

const out = path.resolve(outArg);
mkdirSync(out, { recursive: true });
const pkgPath = (name) => path.join('packages', name, 'package.json');
const read = (name) => JSON.parse(readFileSync(pkgPath(name), 'utf8'));
for (const n of PACKAGES) {
  const v = read(n).version;
  if (v !== ver) { console.error(`packages/${n}/package.json đang ${v}, tag là ${ver} — nâng phiên bản trước.`); process.exit(2); }
  if (!existsSync(path.join('packages', n, 'dist'))) { console.error(`Chưa build packages/${n} (thiếu dist) — chạy pnpm run build.`); process.exit(2); }
}

const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const pack = (name) => execFileSync(npm, ['pack', '--pack-destination', out, '--json'], { cwd: path.join('packages', name), encoding: 'utf8', shell: process.platform === 'win32' });
const url = (file) => `https://github.com/${REPO}/releases/download/v${ver}/${file}`;

const originals = Object.fromEntries(PACKAGES.map((n) => [n, readFileSync(pkgPath(n), 'utf8')]));
const files = {};
try {
  for (const n of PACKAGES) {
    const p = JSON.parse(originals[n]);
    for (const field of ['dependencies', 'peerDependencies']) {
      for (const dep of Object.keys(p[field] ?? {})) {
        if (!dep.startsWith('@bizcity/')) continue;
        const src = dep.slice('@bizcity/'.length);
        if (!files[src]) throw new Error(`${n} phụ thuộc ${dep} nhưng ${dep} chưa đóng gói trước (sửa thứ tự PACKAGES)`);
        p[field][dep] = url(files[src]);
      }
    }
    writeFileSync(pkgPath(n), JSON.stringify(p, null, 2) + '\n');
    files[n] = JSON.parse(pack(n))[0].filename;
  }
  console.log(`Đã đóng gói vào ${out}:\n${PACKAGES.map((n) => `  ${files[n]}`).join('\n')}\nApp cài:\n${['contracts', 'platform', 'module-sdk', 'web-shell'].map((n) => `  "@bizcity/${n}": "${url(files[n])}",`).join('\n')}\nopen-ketoan (đổi nguồn, Q-P4-7): "@ketoan/contracts": "${url(files['accounting-contracts'])}"`);
} finally {
  for (const [n, s] of Object.entries(originals)) writeFileSync(pkgPath(n), s); // trả lại nguyên tệp dù lỗi
}
