// [2026-12-01 05:51 PM Johnny Chu - Chu Hoàng Anh] S007-I-6 — màn Chủ dữ liệu QUA HTTP thật: action-client của web-shell ⇒ Fastify (inject) ⇒ authPlugin ⇒ mountActions
//   (AUTHORITY_ACTIONS + SYNC_RECEIVER_ACTIONS) ⇒ Postgres. Gửi đúng các lời gọi màn gửi (cùng khuôn đầu vào) và dùng chính hàm thuần của màn để quyết định:
//   danh sách ⇒ đọc trục + pendingOutbox ⇒ đóng băng ⇒ huỷ chuyển; bản chiếu bị cách ly ⇒ followSuggestion ⇒ theo chủ mới; lỗi CONFLICT ra câu đúng.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { csdlMoi, skip } from '../../platform/test/_csdl.mjs';

const pg = createRequire(new URL('../../platform/package.json', import.meta.url))('pg'); // web-shell không phụ thuộc pg — mượn của gói lõi trong repo
const url = await csdlMoi('oc_t_chu_du_lieu_http');
const { buildViDuApp } = await import('../../../examples/app.mjs');
const { AUTHORITY_ACTIONS } = await import('../../platform/dist/entity/authority.js');
const { SYNC_RECEIVER_ACTIONS } = await import('../../platform/dist/core/sync/receiver-actions.js');
const { configureInstance } = await import('../../platform/dist/core/instance.js');
const { createHttpCall } = await import('../dist/action-client.js');
const m = await import('../dist/authority-model.js');

const built = url ? await buildViDuApp({ extraActions: [...AUTHORITY_ACTIONS, ...SYNC_RECEIVER_ACTIONS] }) : null;
const c = url ? new pg.Client({ connectionString: url }) : null;
after(async () => { await c?.end(); await built?.app.close(); await built?.db.destroy(); });

const fetchVia = (app) => async (u, init = {}) => {
  const r = await app.inject({ method: init.method ?? 'GET', url: u, headers: init.headers, payload: init.body });
  return { status: r.statusCode, ok: r.statusCode < 400, json: async () => r.json() };
};
const call = () => createHttpCall(built.routes, { fetch: fetchVia(built.app), headers: () => ({ 'x-api-key': built.key }) });
const loi = async (p) => { try { await p; return null; } catch (e) { return e; } };

test('qua HTTP: danh sách ⇒ đọc trục (+ gói chờ gửi) ⇒ đóng băng ⇒ huỷ chuyển — cùng lời gọi màn gửi, cùng hàm thuần màn dùng', { skip }, async () => {
  await c.connect();
  configureInstance('cake-tiem-banh-a');
  const t = built.tenantId;
  await c.query("INSERT INTO data_authority (tenant_id, axis, owner_instance) VALUES ($1, 'item', 'cake-tiem-banh-a')", [t]);
  await c.query("INSERT INTO data_authority (tenant_id, axis, owner_instance, epoch, state) VALUES ($1, 'supplier', 'kiot-q1', 4, 'replica')", [t]);
  const k = call();

  const list = await k('core.authority.list', {});
  assert.deepEqual(m.mergeAxes([{ axis: 'item', label: 'Mặt hàng' }], list.items).map((d) => d.axis), ['item', 'supplier']);
  const g = await k('core.authority.get', { axis: 'item', eventPrefix: 'catalog.item.' });
  assert.equal(m.rowKind(g), 'own'); assert.equal(g.pendingOutbox, 0);
  assert.deepEqual(m.rowActions(m.rowKind(g), true), { freeze: true, cancel: false });

  await k('core.authority.freeze', { axis: 'item', to: 'kt-tiem-banh-a', reason: 'Kế toán quản lý danh mục' });
  const g2 = await k('core.authority.get', { axis: 'item' });
  assert.equal(m.rowKind(g2), 'transferring');
  assert.equal(m.transferTarget(g2.history), 'kt-tiem-banh-a');
  assert.match(m.historyLines(g2.history)[0].title, /^Đóng băng → kt-tiem-banh-a$/);

  // đóng băng lần nữa ⇒ CONFLICT NOT_LOCAL ⇒ câu cho người đúng
  const e = await loi(k('core.authority.freeze', { axis: 'item', to: 'kt-tiem-banh-a' }));
  assert.equal(e?.code, 'CONFLICT');
  assert.equal(m.authorityError(e).message, 'Bản cài này không đang là chủ của trục.');

  await k('core.authority.cancel', { axis: 'item' });
  assert.equal(m.rowKind(await k('core.authority.get', { axis: 'item' })), 'own');
});

test('qua HTTP: bản chiếu bị cách ly ⇒ followSuggestion từ core.sync.quarantine ⇒ core.authority.follow; epoch không vượt ⇒ câu EPOCH_NOT_AHEAD', { skip }, async () => {
  const t = built.tenantId;
  const q = (id, owner, epoch) => c.query(`INSERT INTO sync_quarantine (tenant_id, peer_instance, axis, remote_id, version, reason, page_owner, row_data)
    VALUES ($1, 'kt-tiem-banh-a', 'supplier', $2, 1, 'NOT_OWNER', $3, '{}')`, [t, id, JSON.stringify({ instance: owner, epoch })]);
  await q('S1', 'kt-tiem-banh-a', 5); await q('S2', 'kt-tiem-banh-a', 5);
  const k = call();
  const g = await k('core.authority.get', { axis: 'supplier' });
  assert.equal(m.rowKind(g), 'replica');
  const sg = m.followSuggestion(g, (await k('core.sync.quarantine', { axis: 'supplier' })).items);
  assert.deepEqual([sg.to, sg.ownerEpoch, sg.count], ['kt-tiem-banh-a', 5, 2]);

  const cu = await loi(k('core.authority.follow', { axis: 'supplier', to: sg.to, ownerEpoch: 4 }));
  assert.equal(m.authorityError(cu).message, 'Epoch của bên nhận không mới hơn epoch ở đây.');

  await k('core.authority.follow', { axis: 'supplier', to: sg.to, ownerEpoch: sg.ownerEpoch, reason: 'Kiot giao danh mục NCC cho kế toán' });
  const g2 = await k('core.authority.get', { axis: 'supplier' });
  assert.deepEqual([g2.authority.ownerInstance, g2.authority.epoch, g2.authority.state], ['kt-tiem-banh-a', 5, 'replica']);
  assert.equal(m.followSuggestion(g2, (await k('core.sync.quarantine', { axis: 'supplier' })).items), null, 'đã theo ⇒ hết đề xuất');
});
