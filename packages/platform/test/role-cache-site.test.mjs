// [2026-11-29 03:37 PM Johnny Chu - Chu Hoàng Anh] HOTFIX — đệm vai trò bổ sung (core/security/role-assignments.ts) phải tách theo site:
// SITE_MODE=multi, cùng user_id ở hai site, cùng authz_version ⇒ site B không được nhận vai trò của site A từ đệm. Trong cùng site giữ hành vi cũ.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { Kysely, PostgresDialect, sql } from 'kysely';
import { csdlMoi, themDonVi, skip } from './_csdl.mjs';

const url = await csdlMoi('oc_t_role_cache_site');
const { extraAuthz, forgetRoles, forgetAllRoles } = await import('../dist/core/security/role-assignments.js');
const { withRequestContext } = await import('../dist/core/request-context.js');
const { db } = await import('../dist/db/client.js');
// kết nối chủ bảng (không RLS) — cùng một CSDL đóng vai hai site; đệm không biết CSDL nào, chỉ biết khoá
const k = url ? new Kysely({ dialect: new PostgresDialect({ pool: new pg.Pool({ connectionString: url }) }) }) : null;
after(async () => { await k?.destroy(); await db.destroy(); });

const site = (id, t, fn) => withRequestContext({ requestId: `r-${id}-00001`, correlationId: `c-${id}-00001`, siteId: id, tenantId: t }, fn);

test('cùng user_id, cùng authz_version, khác site ⇒ không dùng chung đệm', { skip }, async () => {
  forgetAllRoles();
  const t = await themDonVi(url, 'role-site');
  await sql`INSERT INTO users (id, tenant_id, email, full_name, password_hash, role) VALUES (1, ${t}, 'a@x.vn', 'A', 'x', 'viewer')`.execute(k);
  await sql`INSERT INTO user_role_assignments (id, tenant_id, user_id, role, reason, granted_by) VALUES (1, ${t}, 1, 'owner', 'ca kiem site', 'test')`.execute(k);
  const a = await site('site-a', t, () => extraAuthz('1', k, 0));
  assert.deepEqual(a.roles, ['owner']);
  // site B: cùng user_id 1 nhưng không có vai trò (giả lập bằng thu hồi trên cùng CSDL, không xoá đệm)
  await sql`UPDATE user_role_assignments SET revoked_at = now(), revoked_by = 'test', revoke_reason = 'site b khong co' WHERE id = 1`.execute(k);
  const b = await site('site-b', t, () => extraAuthz('1', k, 0));
  assert.deepEqual(b.roles, [], 'site B nhận vai trò của site A từ đệm');
  // trong cùng site A: hành vi cũ — cùng version thì đệm còn dùng; xoá đệm của người đó thì đọc lại
  assert.deepEqual((await site('site-a', t, () => extraAuthz('1', k, 0))).roles, ['owner']);
  await site('site-a', t, () => forgetRoles('1'));
  assert.deepEqual((await site('site-a', t, () => extraAuthz('1', k, 0))).roles, []);
});
