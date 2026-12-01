// [2026-11-29 04:20 PM Johnny Chu - Chu Hoàng Anh] S004-W1-9 (G-2, G-7) — codemod đổi nguồn open-ketoan: tệp nạp ở ĐỦ 7 điểm vào, package.json trỏ URL tgz của Release lõi, trả lại nguyên vẹn.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const { doiNguon, traLai, DIEM_VAO, tgzUrl } = await import('../../../tools/doi-nguon/ketoan-0.7.mjs');

const put = (root, rel, s) => { const p = path.join(root, rel); mkdirSync(path.dirname(p), { recursive: true }); writeFileSync(p, s); return p; };

test('đổi nguồn: 7 điểm vào nạp ketoan-legacy-nap; package.json gói lõi → URL tgz; nền riêng không đụng; trả lại nguyên vẹn', async () => {
  const d = mkdtempSync(path.join(tmpdir(), 'doi-nguon-'));
  for (const rel of Object.keys(DIEM_VAO)) put(d, `apps/api/${rel}`, `import { x } from '@bizcity/platform/db/migrate';\nx();\n`);
  const pkgApi = put(d, 'apps/api/package.json', JSON.stringify({ name: '@ketoan/api', dependencies: { '@bizcity/platform': '0.1.0', '@bizcity/module-sdk': '1.0.0', '@ketoan/contracts': '0.1.0', zod: '3.0.0' } }, null, 2));
  const pkgMod = put(d, 'modules/pos/package.json', JSON.stringify({ name: 'pos', peerDependencies: { '@bizcity/module-sdk': '1.0.0' } }, null, 2));
  const pkgNen = put(d, 'packages/platform/package.json', JSON.stringify({ name: '@bizcity/platform', version: '0.1.0', dependencies: { '@bizcity/contracts': '0.1.0' } }, null, 2));
  const goc = new Map([pkgApi, pkgMod, pkgNen, ...Object.keys(DIEM_VAO).map((r) => path.join(d, 'apps/api', r))].map((f) => [f, readFileSync(f, 'utf8')]));

  const r = doiNguon(d, { ban: '0.7.0' });
  for (const [rel, imp] of Object.entries(DIEM_VAO)) assert.ok(readFileSync(path.join(d, 'apps/api', rel), 'utf8').startsWith(`import '${imp}';`), rel);
  assert.ok(existsSync(path.join(d, 'apps/api/src/ketoan-legacy-nap.ts')));
  const api = JSON.parse(readFileSync(pkgApi, 'utf8')).dependencies;
  assert.equal(api['@bizcity/platform'], tgzUrl('@bizcity/platform', '0.7.0'));
  assert.equal(api['@ketoan/contracts'], 'https://github.com/hoanganh8389/open-silk/releases/download/v0.7.0/bizcity-accounting-contracts-0.7.0.tgz');
  assert.equal(api.zod, (await import('../../../tools/doi-nguon/ketoan-0.7.mjs')).sharedVersions().zod, 'zod dùng chung ⇒ về bản lõi ghim');
  assert.equal(JSON.parse(readFileSync(pkgMod, 'utf8')).peerDependencies['@bizcity/module-sdk'], tgzUrl('@bizcity/module-sdk', '0.7.0'));
  assert.equal(readFileSync(pkgNen, 'utf8'), goc.get(pkgNen), 'nền riêng packages/platform không đụng (sẽ bỏ)');

  // chạy lại không chèn hai lần
  const lai = doiNguon(d, { ban: '0.7.0' });
  assert.equal(readFileSync(path.join(d, 'apps/api/src/main.ts'), 'utf8').match(/ketoan-legacy-nap/g).length, 1);
  traLai(lai); traLai(r);
  for (const [f, s] of goc) assert.equal(readFileSync(f, 'utf8'), s, f);
  assert.ok(!existsSync(path.join(d, 'apps/api/src/ketoan-legacy-nap.ts')));
});

test('không --ban ⇒ không đụng package.json (ma trận đo trên bản tạm)', () => {
  const d = mkdtempSync(path.join(tmpdir(), 'doi-nguon-'));
  const p = put(d, 'apps/api/package.json', JSON.stringify({ dependencies: { '@bizcity/platform': '0.1.0' } }));
  put(d, 'apps/api/src/main.ts', 'export {};\n');
  const r = doiNguon(d);
  assert.equal(JSON.parse(readFileSync(p, 'utf8')).dependencies['@bizcity/platform'], '0.1.0');
  traLai(r);
});

// [2026-11-29 08:01 PM Johnny Chu - Chu Hoàng Anh] S004-W1-12 (G-11) — PERMISSIONS của open-ketoan ⇒ KETOAN_PERMISSIONS (danh sách 0.1: quyền lõi + quyền kế toán), chỉ đổi import
test('G-11: import PERMISSIONS từ lõi ⇒ KETOAN_PERMISSIONS as PERMISSIONS; tên khác giữ ở lõi; mã dùng không đổi', async () => {
  const { knownPermission } = await import('../../../tools/doi-nguon/ketoan-0.7.mjs');
  const src = "import { PERMISSIONS, type AuthContext } from '@bizcity/platform/core/auth';\nconst x = [...p].filter((p) => (PERMISSIONS as readonly string[]).includes(p));\n";
  const a = knownPermission(src);
  assert.match(a, /^import \{ type AuthContext \} from '@bizcity\/platform\/core\/auth';\nimport \{ KETOAN_PERMISSIONS as PERMISSIONS \} from '@bizcity\/platform\/ketoan-legacy\/index';/);
  assert.ok(a.endsWith(src.split('\n').slice(1).join('\n')), 'thân tệp giữ nguyên');
  assert.match(knownPermission("import { PERMISSIONS } from '@bizcity/platform/core/auth';\n"), /^import \{ KETOAN_PERMISSIONS as PERMISSIONS \}/);
  const khac = "import { PERMISSIONS } from './auth.js';\n";
  assert.equal(knownPermission(khac), khac, 'chỉ import từ @bizcity/platform/core/auth');
});

test('KETOAN_PERMISSIONS: mọi quyền đều có thật sau ketoanAuthzPreset (quyền lõi + quyền module kế toán), không trùng', async () => {
  const { KETOAN_PERMISSIONS } = await import('../dist/ketoan-legacy/index.js');
  const { PERMISSIONS, isKnownPermission } = await import('../dist/core/auth.js');
  const { ketoanAuthzPreset } = await import('../dist/core/authz-ketoan-legacy.js');
  ketoanAuthzPreset();
  assert.equal(new Set(KETOAN_PERMISSIONS).size, KETOAN_PERMISSIONS.length);
  for (const p of KETOAN_PERMISSIONS) assert.ok(isKnownPermission(p), p);
  for (const p of PERMISSIONS) assert.ok(KETOAN_PERMISSIONS.includes(p), `quyền lõi ${p} phải có trong danh sách 0.1 của kế toán`);
});

// [2026-11-30 10:48 PM Johnny Chu - Chu Hoàng Anh] BẢO MẬT (fastify 5.12.8) — đổi nguồn: phụ thuộc dùng chung với lõi (fastify, kysely, zod…) về cùng bản lõi ghim
test('đổi nguồn: fastify / kysely / zod của app về đúng bản lõi ghim; gói khác không đụng; peer giữ', async () => {
  const { doiNguon, traLai, sharedVersions } = await import('../../../tools/doi-nguon/ketoan-0.7.mjs');
  const v = sharedVersions();
  assert.ok(v.fastify && v.kysely && v.zod, 'lõi ghim fastify, kysely, zod');
  const d = mkdtempSync(path.join(tmpdir(), 'doi-nguon-chung-'));
  const p = put(d, 'apps/api/package.json', JSON.stringify({ dependencies: { fastify: '5.1.0', kysely: '0.27.4', zod: '3.0.0', 'left-pad': '1.0.0' }, peerDependencies: { fastify: '^5' } }));
  const r = doiNguon(d, { ban: '0.7.3' });
  const j = JSON.parse(readFileSync(p, 'utf8'));
  assert.equal(j.dependencies.fastify, v.fastify); assert.equal(j.dependencies.kysely, v.kysely); assert.equal(j.dependencies.zod, v.zod);
  assert.equal(j.dependencies['left-pad'], '1.0.0'); assert.equal(j.peerDependencies.fastify, '^5');
  traLai(r);
});

// [2026-12-01 09:22 PM Johnny Chu - Chu Hoàng Anh] S004-DG K-14 — điểm vào có nhãn lớp ở dòng đầu: nhãn giữ dòng 1, import tệp nạp ở dòng 2 (SC-LAYER-1 của open-ketoan)
test('đổi nguồn: điểm vào có "// @bizcity-layer" ở dòng đầu ⇒ nhãn giữ nguyên dòng 1, import tệp nạp ngay sau', () => {
  const d = mkdtempSync(path.join(tmpdir(), 'doi-nguon-nhan-'));
  for (const rel of Object.keys(DIEM_VAO)) put(d, `apps/api/${rel}`, '// @bizcity-layer P cli\n// [dấu cũ]\nimport { x } from "y";\n');
  put(d, 'apps/api/package.json', JSON.stringify({ name: '@ketoan/api', dependencies: {} }));
  doiNguon(d, {});
  for (const [rel, imp] of Object.entries(DIEM_VAO)) {
    const ls = readFileSync(path.join(d, 'apps/api', rel), 'utf8').split('\n');
    assert.equal(ls[0], '// @bizcity-layer P cli', rel);
    assert.ok(ls[1].startsWith(`import '${imp}';`), rel);
    assert.equal(ls[2], '// [dấu cũ]', rel);
  }
});

// [2026-12-01 10:02 PM Johnny Chu - Chu Hoàng Anh] K-14b — tệp nạp do codemod tạo: dòng 1 nhãn lớp, dòng 2 dấu chủ đúng khuôn R-SIG (SC-LAYER-1 / SC-SIG-1 / SC-SIG-2 của open-ketoan)
test('đổi nguồn: tệp nạp tạo mới có nhãn lớp ở dòng 1 và dấu chủ đúng khuôn ở dòng 2', () => {
  const d = mkdtempSync(path.join(tmpdir(), 'doi-nguon-nap-'));
  for (const rel of Object.keys(DIEM_VAO)) put(d, `apps/api/${rel}`, 'x();\n');
  put(d, 'apps/api/package.json', JSON.stringify({ name: '@ketoan/api', dependencies: {} }));
  doiNguon(d, {});
  const ls = readFileSync(path.join(d, 'apps/api/src/ketoan-legacy-nap.ts'), 'utf8').split('\n');
  assert.equal(ls[0], '// @bizcity-layer P apps/api');
  assert.match(ls[1], /^\/\/ \[\d{4}-\d{2}-\d{2} \d{2}:\d{2} (AM|PM) Johnny Chu - Chu Hoàng Anh\] DOI-NGUON — \S/);
});
