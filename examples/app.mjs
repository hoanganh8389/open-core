// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-11-30 08:35 PM Johnny Chu - Chu Hoàng Anh] LOI-DA-GAP L-62 — khung app của hai app mẫu tách khỏi server.mjs để test gọi QUA HTTP thật (Fastify inject),
//   không chỉ runAction: migration (lõi + app, thứ tự theo tên — L-06), đơn vị, khoá dùng thử, authPlugin, mountActions, bảng tuyến.
/**
 *   const { app, routes, key } = await buildViDuApp();   // DATABASE_URL phải đặt TRƯỚC khi nạp tệp này (lõi đọc lúc nạp)
 *   await app.inject({ method: 'GET', url: '/api/v1/meta/menu', headers: { 'x-api-key': key } });
 */
import { randomBytes } from 'node:crypto';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// L-07: tệp lõi ghi ra (nhật ký, đính kèm, bằng chứng niêm phong) vào DATA_DIR, mặc định ./data ⇒ ra thư mục tạm, không vào cây git
process.env.DATA_DIR ??= path.join(tmpdir(), 'opensilk-vi-du');
const here = path.dirname(fileURLToPath(import.meta.url));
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
// [2026-11-30 10:23 PM Johnny Chu - Chu Hoàng Anh] LOI-DA-GAP L-33 — danh mục nhân viên (đích tham chiếu) nạp TRƯỚC sổ tài sản (field.ref cần thực thể đích)
const { NhanVien } = await import('./nhan-vien/module.mjs');
const { TaiSan } = await import('./so-tai-san/module.mjs');
const { DonNghi, duyetDonNghi } = await import('./don-xin-nghi/module.mjs');

export const ACTIONS = [...Object.values(NhanVien.actions), ...Object.values(TaiSan.actions), ...Object.values(DonNghi.actions), duyetDonNghi, screensMetaAction, menuMetaAction, aboutMetaAction];
/** L-01 (lỗi lõi, lane R): hai action này khai 'public' ⇒ route công khai không đọc phiên ⇒ qua HTTP luôn rỗng. Gắn trên route CÓ xác thực tới khi lõi sửa. */
export const AUTHED_META = [screensMetaAction, menuMetaAction];

export async function buildViDuApp({ log = () => {}, tenantCode = 'vi-du', workaround = true } = {}) {
  // 1. Lược đồ: lõi rồi tới bảng của từng app mẫu (số 9xxx — sau dải của lõi, L-06)
  await runMigrations(log, { sources: [
    { name: 'core', dir: PLATFORM_MIGRATIONS_DIR },
    { name: 'vidu-tai-san', dir: path.join(here, 'so-tai-san', 'migrations') },
    { name: 'vidu-don-nghi', dir: path.join(here, 'don-xin-nghi', 'migrations') },
    { name: 'vidu-nhan-vien', dir: path.join(here, 'nhan-vien', 'migrations') },
  ] });
  const t = await db.selectFrom('tenants').select('id').where('code', '=', tenantCode).executeTakeFirst()
    ?? await db.insertInto('tenants').values({ id: Number((await db.selectFrom('tenants').select(db.fn.max('id').as('m')).executeTakeFirst())?.m ?? 0) + 1, code: tenantCode, name: 'Công ty ví dụ' }).returning('id').executeTakeFirstOrThrow();
  const tenantId = String(t.id);

  // 2. Khoá dùng thử: vai owner THẬT (rolePermissions — L-10), sinh mỗi lần dựng
  const key = `vidu_${randomBytes(18).toString('hex')}`;
  registerApiKeyResolver({ prefix: 'vidu_', async resolve(_req, k) {
    if (k !== key) return null;
    return { tenantId, actor: 'user:1', actorName: 'Chủ thử', kind: 'user', role: 'owner', permissions: rolePermissions('owner') };
  } });

  // 3. Khung lõi + action của hai app
  const app = Fastify({ logger: false });
  app.setValidatorCompiler(validatorCompiler); // L-05: mountActions dùng schema zod
  app.setSerializerCompiler(serializerCompiler);
  registerRequestContext(app);
  registerErrorHandler(app);
  await app.register(authPlugin);
  if (workaround) {
    mountActions(app, ACTIONS.filter((a) => !AUTHED_META.includes(a)));
    for (const a of AUTHED_META) {
      app.get(a.expose.http.path, async (req) => {
        const r = await runAction(a, req.query ?? {}, { auth: req.auth, requestId: String(req.id) });
        return { ok: true, data: r.data, meta: { requestId: String(req.id) } };
      });
    }
  } else {
    mountActions(app, ACTIONS); // đúng như lõi tự gắn — dùng để đo L-01
  }
  // bảng tuyến cho action-client của web-shell: mã ⇒ method + đường dẫn (chỉ action đã gắn)
  const routes = Object.fromEntries(ACTIONS.filter((a) => a.expose?.http).map((a) => [a.id, { method: a.expose.http.method, path: a.expose.http.path, write: a.effect === 'write' }]));
  app.get('/vi-du/tuyen', async () => routes);
  return { app, routes, key, tenantId, db };
}
