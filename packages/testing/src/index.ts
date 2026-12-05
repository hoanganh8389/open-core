// @bizcity-layer T testing
// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-05 10:05 PM Johnny Chu - Chu Hoàng Anh] UAR-03 (S005-ML-4, ADR-0012 D1) — @bizcity/testing: bộ thử cho app chạy trên Runner. CHỈ devDependencies, không vào runtime.
//   Rút từ hai bản đang trùng: platform/test/_csdl.mjs (csdlMoi) và open-cake apps/api/test/fresh-db.ts (R-CORE-10 đường A).
//   freshDb: một CSDL sạch mỗi tệp test (xoá nếu còn), migration lõi + app qua migrate() của @bizcity/server, vai app KHÔNG đặc quyền được cấp DML,
//   đặt DATABASE_URL và kiểm lõi CHƯA nạp config trước đó (L-159 TEST-ENV-ORDER: nạp sớm ⇒ truy vấn đi vào CSDL mặc định của lõi).
import { createHash } from 'node:crypto';
import pg from 'pg';
import type { CreateServerOptions, ServerHandle } from '@bizcity/server';

/** Lý do bỏ qua test cần CSDL (không có máy chủ thử), hoặc false. Dùng: `test('…', { skip: testDbSkip() }, …)`. */
export const testDbSkip = (source: NodeJS.ProcessEnv = process.env): string | false => (source.TEST_DATABASE_URL ? false : 'TEST_DATABASE_URL is not set');

const NAME_RE = /^[a-z][a-z0-9_]{0,40}$/;
const ROLE_RE = /^[a-z_][a-z0-9_]*$/;

/**
 * Tên CSDL thử thật: `<name>_<6 hex>` — hậu tố theo thư mục làm việc (hai worktree / hai lane dùng chung một máy Postgres thử không xoá CSDL của nhau).
 * TEST_DB_SUFFIX ghi đè (rỗng = không hậu tố).
 */
export function testDbName(name: string, cwd = process.cwd(), source: NodeJS.ProcessEnv = process.env): string {
  if (!NAME_RE.test(name)) throw new Error(`testDbName: "${name}" — use lowercase letters, digits and _ (max 41 chars)`);
  const suffix = (source.TEST_DB_SUFFIX ?? createHash('sha256').update(cwd.toLowerCase()).digest('hex').slice(0, 6)).replace(/[^a-z0-9_]/g, '');
  return suffix ? `${name}_${suffix}` : name;
}

// [2026-12-05 11:05 PM Johnny Chu - Chu Hoàng Anh] UAR-03 — SEC-5: tên đối tượng DDL không truyền tham số được ⇒ trích dẫn phía Postgres bằng format(%I) như ddl() của lõi (db/module-db.ts, site-backup.ts)
async function ddl(c: pg.Client, template: string, ...names: string[]): Promise<void> {
  const q = await c.query<{ q: string }>('SELECT format($1, VARIADIC $2::text[]) AS q', [template, names]);
  await c.query(q.rows[0]!.q);
}

async function createDatabase(admin: pg.Client, name: string, tries = 40): Promise<void> {
  for (let n = 0; ; n += 1) {
    try { await ddl(admin, 'CREATE DATABASE %I', name); return; } catch (e) {
      // 55006: template1 đang bị phiên khác dùng (nhiều lane cùng CREATE DATABASE) — thử lại có giãn nhịp
      if ((e as { code?: string }).code !== '55006' || n >= tries - 1) throw e;
      await new Promise((ok) => setTimeout(ok, Math.min(1500, 50 * 2 ** n) * (0.5 + Math.random() / 2)));
    }
  }
}

export interface FreshDbOptions {
  /** Nguồn migration của app (ngoài lõi). */
  migrations?: readonly { name: string; dir: string }[];
  /** Vai app (NOLOGIN, không superuser, không BYPASSRLS) được cấp DML; đặt DB_SET_ROLE = vai này. Mặc định `app_test`. */
  appRole?: string;
}
export interface FreshDb { url: string; name: string; appRole: string; applied: string[] }

/**
 * Dựng CSDL thử sạch cho MỘT tệp test và trỏ lõi vào đó. Gọi TRƯỚC mọi import lõi / app trong tệp test (lõi đọc DATABASE_URL một lần lúc nạp).
 * Không có TEST_DATABASE_URL ⇒ `undefined` (test tự bỏ qua bằng testDbSkip()).
 */
export async function freshDb(name: string, opts: FreshDbOptions = {}): Promise<FreshDb | undefined> {
  process.env.NODE_ENV ??= 'test';
  process.env.OTEL_SDK_DISABLED ??= 'true';
  const base = process.env.TEST_DATABASE_URL;
  if (!base) return undefined;
  const role = opts.appRole ?? 'app_test';
  if (!ROLE_RE.test(role)) throw new Error(`freshDb: role "${role}" is not a valid role name`);
  const db = testDbName(name);
  const admin = new pg.Client({ connectionString: base });
  await admin.connect();
  try {
    await ddl(admin, 'DROP DATABASE IF EXISTS %I WITH (FORCE)', db);
    await createDatabase(admin, db);
    // vai là của cả máy chủ: hai tệp tạo cùng lúc ⇒ một bên lỗi trùng (23505 / 42710) — đã có là đủ
    const has = (await admin.query('SELECT 1 FROM pg_roles WHERE rolname = $1', [role])).rowCount;
    if (!has) await ddl(admin, 'CREATE ROLE %I NOLOGIN NOSUPERUSER NOBYPASSRLS', role)
      .catch((e: { code?: string }) => { if (e.code !== '23505' && e.code !== '42710') throw e; });
  } finally { await admin.end(); }
  const u = new URL(base); u.pathname = `/${db}`;
  const url = u.toString();
  process.env.DATABASE_URL = url;
  process.env.DB_SET_ROLE = role;

  const { env } = await import('@bizcity/platform/config/env');
  if (env.DATABASE_URL !== url) {
    throw new Error(`freshDb('${name}'): the core configuration was loaded BEFORE the test database was created (env.DATABASE_URL points elsewhere). `
      + 'Queries through `db` would hit that database. Call freshDb(...) before importing the core or your app in this test file.');
  }
  const { migrate } = await import('@bizcity/server');
  const applied = await migrate({ migrations: opts.migrations });
  const c = new pg.Client({ connectionString: url }); await c.connect();
  try {
    await ddl(c, 'GRANT %I TO CURRENT_USER', role).catch(() => {}); // superuser: thừa; chủ bảng thường: cho phép SET ROLE
    for (const t of ['GRANT USAGE ON SCHEMA public TO %I', 'GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO %I', 'GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO %I']) await ddl(c, t, role);
  } finally { await c.end(); }
  return { url, name: db, appRole: role, applied };
}

/** Thêm một đơn vị (tenant) bằng kết nối chủ bảng; trả id dạng chuỗi. */
export async function addTenant(url: string, code: string, name = code): Promise<string> {
  const c = new pg.Client({ connectionString: url }); await c.connect();
  try {
    const r = await c.query('INSERT INTO tenants (id, code, name) VALUES ((SELECT coalesce(max(id), 0) + 1 FROM tenants), $1, $2) RETURNING id', [code, name]);
    return String(r.rows[0].id);
  } finally { await c.end(); }
}

/** createServer hồ sơ dev cho test (inject, không listen). Nhớ `await server.close()` ở after(). */
export async function testServer(opts: CreateServerOptions = {}): Promise<ServerHandle> {
  const { createServer } = await import('@bizcity/server');
  return createServer({ profile: 'dev', ...opts });
}
