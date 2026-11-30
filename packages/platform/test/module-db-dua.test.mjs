// [2026-11-30 08:05 PM Johnny Chu - Chu Hoàng Anh] PHASE-039 — nhiều site (nhiều CSDL) cùng máy chủ cài cùng module MỘT LÚC: vai mod_<khoá>_* là của cả máy chủ, khoá advisory
//   chỉ trong một CSDL ⇒ trước đây đua, một bên lỗi trùng vai 23505 (đo 20 / 30). Test chạy thật: 3 CSDL × 5 lượt, ensureModuleDb song song ⇒ không lượt nào lỗi.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { csdlTrong, HAU_TO, skip } from './_csdl.mjs';

process.env.DATABASE_URL ??= process.env.TEST_DATABASE_URL ?? 'postgres://x@localhost/x';
const { ensureModuleDb, moduleRoles } = await import('../dist/db/module-db.js');

test('ensureModuleDb ở 3 CSDL cùng máy chủ, cùng lúc, cùng khoá ⇒ không lỗi trùng vai', { skip }, async () => {
  const urls = [await csdlTrong('oc_t_dua_a'), await csdlTrong('oc_t_dua_b'), await csdlTrong('oc_t_dua_c')];
  const key = `dua-${HAU_TO || 'x'}`; // vai là của cả máy chủ ⇒ khoá riêng theo worktree, các lane không giẫm nhau
  const { owner, rw, schema } = moduleRoles(key);
  const admin = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL }); await admin.connect();
  const xoaVai = async () => {
    for (const u of urls) { const c = new pg.Client({ connectionString: u }); await c.connect(); try { await c.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`); await c.query(`DROP OWNED BY ${owner}, ${rw}`).catch(() => {}); } finally { await c.end(); } }
    await admin.query(`DROP ROLE IF EXISTS ${rw}`); await admin.query(`DROP ROLE IF EXISTS ${owner}`);
  };
  const cai = async (u) => { const c = new pg.Client({ connectionString: u }); await c.connect(); try { await c.query('BEGIN'); await ensureModuleDb(c, key); await c.query('COMMIT'); return 'ok'; } catch (e) { await c.query('ROLLBACK').catch(() => {}); return e.code ?? e.message; } finally { await c.end(); } };
  try {
    for (let i = 0; i < 5; i++) {
      await xoaVai();
      assert.deepEqual(await Promise.all(urls.map(cai)), ['ok', 'ok', 'ok'], `lượt ${i + 1}`);
    }
    assert.equal((await admin.query('SELECT count(*)::int AS n FROM pg_roles WHERE rolname = ANY($1)', [[owner, rw]])).rows[0].n, 2);
  } finally { await xoaVai().catch(() => {}); await admin.end(); }
});
