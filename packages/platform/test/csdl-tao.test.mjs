// [2026-11-30 11:36 PM Johnny Chu - Chu Hoàng Anh] HOTFIX-TEST — CREATE DATABASE gặp 55006 (template1 đang bận) ⇒ taoCsdl thử lại; lỗi khác không bị nuốt.
//   KHÔNG tái hiện bằng cách giữ template1 thật trong bộ test chung: giữ > 5 giây sẽ gây đúng lỗi này cho lane khác đang chạy cùng máy thử.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { base, skip, taoCsdl, tenCsdl } from './_csdl.mjs';

const ket = (db) => { const u = new URL(base); u.pathname = `/${db}`; return new pg.Client({ connectionString: u.toString() }); };


test('lỗi khác 55006 không bị nuốt (vd tên CSDL đã có)', { skip }, async () => {
  const name = tenCsdl('oc_t_tao_csdl_2');
  const admin = ket('postgres'); await admin.connect();
  try {
    await admin.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
    await taoCsdl(admin, name);
    await assert.rejects(taoCsdl(admin, name), (e) => e.code === '42P04');
  } finally { await admin.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`); await admin.end(); }
});

test('taoCsdl: 55006 ⇒ thử lại có nghỉ, tới khi được; hết lượt ⇒ ném 55006 (kết nối giả lập, không cần máy thử)', async () => {
  const gia = (loi) => { let n = 0; return { calls: () => n, query: async () => { n += 1; if (n <= loi) throw Object.assign(new Error('template1 bận'), { code: '55006' }); } }; };
  const a = gia(2); const nghi = [];
  await taoCsdl(a, 'x', { nghi: (i) => { nghi.push(i); return 1; } });
  assert.equal(a.calls(), 3);
  assert.deepEqual(nghi, [0, 1], 'nghỉ giữa các lần');
  const b = gia(99);
  await assert.rejects(taoCsdl(b, 'x', { tries: 4, nghi: () => 1 }), (e) => e.code === '55006');
  assert.equal(b.calls(), 4);
});
