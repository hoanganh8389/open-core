// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-11-30 07:54 PM Johnny Chu - Chu Hoàng Anh] S007-V-2 — máy chủ CHẠY THỬ của hai app mẫu (chỉ máy phát triển): migration, khoá dùng thử, gắn action, trang web
/**
 *   pnpm run build
 *   VI_DU_DEV=1 DATABASE_URL=postgres://… node examples/server.mjs        ⇒ http://127.0.0.1:8130
 *
 * Không phải mẫu cho máy thật:
 *   - đăng nhập = MỘT khoá dùng thử sinh mỗi lần chạy (in ra màn hình, chèn vào trang) — app thật dùng phiên / SSO của nó;
 *   - chỉ nghe 127.0.0.1; thiếu VI_DU_DEV=1 ⇒ không chạy;
 *   - phục vụ tệp tĩnh theo DANH SÁCH cố định (không duyệt thư mục).
 * Phần của app (thực thể, màn, action) nằm ở so-tai-san/module.mjs và don-xin-nghi/module.mjs — tệp này chỉ là "khung app" tối thiểu.
 */
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

if (process.env.VI_DU_DEV !== '1') { console.error('Máy chủ chạy thử: đặt VI_DU_DEV=1 (chỉ dùng trên máy phát triển).'); process.exit(2); }
if (!process.env.DATABASE_URL) { console.error('Thiếu DATABASE_URL (CSDL thử, sẽ áp migration lõi + app mẫu).'); process.exit(2); }

// [2026-11-30 08:07 PM Johnny Chu - Chu Hoàng Anh] S007-V-2 — tệp lõi ghi ra (nhật ký kiểm khai báo, đính kèm, bằng chứng niêm phong) vào DATA_DIR, mặc định ./data
//   ⇒ chạy ở gốc repo là ghi vào cây git (lần đầu đã lọt một tệp nhật ký vào commit). Chạy thử: mặc định thư mục tạm của hệ thống.
process.env.DATA_DIR ??= path.join(tmpdir(), 'opensilk-vi-du');
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const P = (f) => new URL(`../packages/platform/dist/${f}`, import.meta.url).href;
const { Fastify, serializerCompiler, validatorCompiler } = await import('./_deps.mjs');
const { runMigrations } = await import(P('db/migrate.js'));
const { PLATFORM_MIGRATIONS_DIR } = await import(P('db/paths.js'));
const { db } = await import(P('db/client.js'));
const { registerRequestContext } = await import(P('core/request-context.js'));
const { registerErrorHandler } = await import(P('core/http.js'));
const { authPlugin, registerApiKeyResolver, rolePermissions } = await import(P('core/auth.js'));
const { mountActions, runAction } = await import(P('core/actions.js'));
const { aboutMetaAction } = await import(P('core/about.js'));
const { screensMetaAction, menuMetaAction } = await import(P('entity/screen.js'));
const { TaiSan } = await import('./so-tai-san/module.mjs');
const { DonNghi, duyetDonNghi } = await import('./don-xin-nghi/module.mjs');

// 1. Lược đồ: lõi rồi tới bảng của từng app mẫu
await runMigrations((m) => console.log(`migration: ${m}`), { sources: [
  { name: 'core', dir: PLATFORM_MIGRATIONS_DIR },
  { name: 'vidu-tai-san', dir: path.join(here, 'so-tai-san', 'migrations') },
  { name: 'vidu-don-nghi', dir: path.join(here, 'don-xin-nghi', 'migrations') },
] });
const t = await db.selectFrom('tenants').select('id').where('code', '=', 'vi-du').executeTakeFirst()
  ?? await db.insertInto('tenants').values({ id: (await db.selectFrom('tenants').select(db.fn.max('id').as('m')).executeTakeFirst())?.m + 1 || 1, code: 'vi-du', name: 'Công ty ví dụ' }).returning('id').executeTakeFirstOrThrow();
const tenantId = String(t.id);

// 2. Khoá dùng thử: vai owner của đơn vị ví dụ (đủ quyền, kể cả Duyệt)
const DEV_KEY = `vidu_${randomBytes(18).toString('hex')}`;
registerApiKeyResolver({ prefix: 'vidu_', async resolve(_req, key) {
  if (key !== DEV_KEY) return null;
  return { tenantId, actor: 'user:1', actorName: 'Chủ thử', kind: 'user', role: 'owner', permissions: rolePermissions('owner') };
} });

// 3. Máy chủ: khung lõi + action của hai app
const ACTIONS = [...Object.values(TaiSan.actions), ...Object.values(DonNghi.actions), duyetDonNghi, screensMetaAction, menuMetaAction, aboutMetaAction];
const app = Fastify({ logger: false });
app.setValidatorCompiler(validatorCompiler);
app.setSerializerCompiler(serializerCompiler);
registerRequestContext(app);
registerErrorHandler(app);
await app.register(authPlugin);
// [2026-11-30 07:59 PM Johnny Chu - Chu Hoàng Anh] S007-V-2 — ĐƯỜNG VÒNG lỗi lõi: core.meta.menu / core.meta.screens khai quyền 'public' ⇒ mountActions gắn route
//   công khai ⇒ authPlugin KHÔNG đọc phiên ⇒ luôn chạy như người lạ (menu rỗng, màn null) dù gửi khoá đúng. Gắn hai action này trên route CÓ xác thực,
//   chạy bằng runAction của lõi. Bỏ khi lõi đọc phiên tuỳ chọn trên route công khai (yêu cầu lane R, LANES §9.4).
const AUTHED_META = [screensMetaAction, menuMetaAction];
mountActions(app, ACTIONS.filter((a) => !AUTHED_META.includes(a)));
for (const a of AUTHED_META) {
  app.get(a.expose.http.path, async (req) => {
    const r = await runAction(a, req.query ?? {}, { auth: req.auth, requestId: String(req.id) });
    return { ok: true, data: r.data, meta: { requestId: String(req.id) } };
  });
}

// bảng tuyến cho action-client của web-shell: mã ⇒ method + đường dẫn (chỉ action đã gắn)
const routes = Object.fromEntries(ACTIONS.filter((a) => a.expose?.http).map((a) => [a.id, { method: a.expose.http.method, path: a.expose.http.path, write: a.effect === 'write' }]));
app.get('/vi-du/tuyen', async () => routes);

// 4. Trang web: danh sách tệp cố định
const UMD = (pkg, f) => path.join(root, 'node_modules', '.pnpm', pkg === 'react' ? 'react@18.3.1' : 'react-dom@18.3.1_react@18.3.1', 'node_modules', pkg, 'umd', f);
const STATIC = {
  '/': [path.join(here, 'web', 'index.html'), 'text/html; charset=utf-8'],
  '/app.mjs': [path.join(here, 'web', 'app.mjs'), 'text/javascript'],
  '/app.css': [path.join(here, 'web', 'app.css'), 'text/css'],
  '/tokens.css': [path.join(root, 'docs', 'ui', 'mockup-src', 'tokens.css'), 'text/css'],
  '/vendor/react.js': [UMD('react', 'react.development.js'), 'text/javascript'],
  '/vendor/react-dom.js': [UMD('react-dom', 'react-dom.development.js'), 'text/javascript'],
  '/vendor/react.mjs': [path.join(here, 'web', 'vendor', 'react.mjs'), 'text/javascript'],
  '/vendor/jsx-runtime.mjs': [path.join(here, 'web', 'vendor', 'jsx-runtime.mjs'), 'text/javascript'],
  '/vendor/react-dom-client.mjs': [path.join(here, 'web', 'vendor', 'react-dom-client.mjs'), 'text/javascript'],
};
for (const [url, [file, type]] of Object.entries(STATIC)) {
  app.get(url, async (_req, reply) => {
    let body = readFileSync(file, 'utf8');
    if (url === '/') body = body.replace('__VI_DU_KEY__', DEV_KEY); // chỉ trang của máy chạy thử
    return reply.type(type).header('cache-control', 'no-store').send(body);
  });
}
const WS = /^[a-z][a-z-]*\.js$/;
app.get('/web-shell/:file', async (req, reply) => {
  const f = req.params.file;
  if (!WS.test(f)) return reply.code(404).send('');
  try { return reply.type('text/javascript').header('cache-control', 'no-store').send(readFileSync(path.join(root, 'packages', 'web-shell', 'dist', f), 'utf8')); }
  catch { return reply.code(404).send(''); }
});

const port = Number(process.env.PORT ?? 8130);
await app.listen({ host: '127.0.0.1', port });
console.log(`App mẫu chạy tại http://127.0.0.1:${port}  ·  khoá dùng thử (chỉ máy này): ${DEV_KEY.slice(0, 9)}…`);
