// [2026-11-29 02:28 PM Johnny Chu - Chu Hoàng Anh] S005-ML-1 (PHASE-005 · 50, lane R) — @bizcity/module-sdk rút từ open-ketoan + defineModule mở rộng:
//   semver tối giản; kiểm khai báo (tiền tố thực thể / màn / cài đặt / quyền, requires.core khớp lõi, requires.modules, lifecycle);
//   planModules (phụ thuộc trước, thiếu / sai bản / vòng ⇒ lỗi); dependentsOf (chặn tắt module đang được cần); kiểm cũ của bản gốc vẫn chạy.
import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.DATABASE_URL ??= 'postgres://x@localhost/x';
const S = await import('../../module-sdk/dist/index.js');

const manifest = (key, version = '1.0.0', actions = []) => ({ contract: 'bizcity_module@1', id: `bizcity.${key}`, key, kind: 'module', version, label: key, requires: { capabilities: [] }, actions });
const mod = (key, version, modules) => ({ manifest: { key, version }, requires: modules ? { modules } : {} });

test('semver tối giản: ^ ~ >= < = * và ||; khuôn sai ⇒ không hợp lệ', () => {
  const t = (v, r) => S.satisfies(v, r);
  assert.ok(t('0.8.3', '^0.8')); assert.ok(!t('0.9.0', '^0.8')); assert.ok(!t('0.7.9', '^0.8'));
  assert.ok(t('1.5.0', '^1')); assert.ok(!t('2.0.0', '^1'));
  assert.ok(t('0.0.3', '^0.0.3')); assert.ok(!t('0.0.4', '^0.0.3'));
  assert.ok(t('1.2.9', '~1.2.3')); assert.ok(!t('1.3.0', '~1.2.3'));
  assert.ok(t('3.0.0', '>=1.2')); assert.ok(t('1.9.9', '>=1.0.0 <2')); assert.ok(!t('2.0.0', '>=1.0.0 <2'));
  assert.ok(t('2.1.0', '^1 || ^2')); assert.ok(t('9.9.9', '*')); assert.ok(t('1.2.3', '1.2.3')); assert.ok(!t('1.2.4', '1.2.3'));
  assert.ok(!S.validRange('abc')); assert.ok(S.validRange('^1 || >=2.1 <3'));
});

test('defineModule mở rộng: khai đúng ⇒ trả đủ trường; sai tiền tố / requires / lifecycle ⇒ dừng nạp, nêu từng lỗi', () => {
  const ok = S.defineModule({
    manifest: manifest('catalog-item'),
    requires: { core: `^${S.CORE_VERSION.split('.').slice(0, 2).join('.')}`, modules: { 'catalog-uom': '^1' } },
    entities: [{ key: 'catalog-item.item' }], screens: [{ key: 'catalog-item.items' }],
    settings: ['bizcity.catalog_item.default_uom'], permissions: ['catalog-item:read', 'catalog-item:write'],
    migrations: 'file:///x/migrations', lifecycle: { onInstall: async () => {}, health: () => ({ ok: true }) },
  });
  assert.deepEqual(ok.requires.modules, { 'catalog-uom': '^1' });
  assert.equal(ok.entities.length, 1); assert.equal(typeof ok.lifecycle.onInstall, 'function'); assert.ok(Object.isFrozen(ok));
  const loi = (() => { try { S.defineModule({
    manifest: manifest('catalog-item'),
    requires: { core: '^9', modules: { 'catalog-item': '^1', 'Sai Khuon': 'abc' } },
    entities: [{ key: 'khac.item' }], screens: [{ key: 'catalog-item.a' }, { key: 'catalog-item.a' }],
    settings: ['bizcity.khac.x'], permissions: ['khac:read'], lifecycle: { onFoo: () => {}, onEnable: 'khong-phai-ham' },
  }); return ''; } catch (e) { return e.message; } })();
  for (const s of ['thực thể "khac.item"', 'màn "catalog-item.a" khai hai lần', 'cài đặt "bizcity.khac.x"', 'quyền "khac:read"', 'requires.core "^9" không khớp bản lõi',
    'không phụ thuộc chính nó', 'khoá "Sai Khuon" sai khuôn', '"abc" không phải khoảng semver', 'lifecycle.onFoo không có', 'lifecycle.onEnable phải là hàm']) assert.ok(loi.includes(s), `thiếu lỗi: ${s}\n${loi}`);
});

test('kiểm của bản gốc open-ketoan vẫn chạy: action sai tiền tố / chưa khai trong manifest ⇒ dừng nạp', () => {
  const a = { id: 'khac.x.y' };
  assert.throws(() => S.defineModule({ manifest: manifest('catalog-item'), actions: [a] }), /phải bắt đầu "catalog-item\."[\s\S]*chưa khai trong manifest\.actions/);
});

test('planModules: phụ thuộc trước; thiếu module, sai phiên bản, vòng phụ thuộc ⇒ lỗi và loại khỏi thứ tự', () => {
  const r = S.planModules([mod('catalog-item', '1.0.0', { 'catalog-uom': '^1', 'catalog-category': '^1' }), mod('catalog-uom', '1.2.0'), mod('catalog-category', '1.0.0'), mod('catalog-warehouse', '1.0.0', { 'catalog-organization': '^1' }), mod('catalog-organization', '1.0.0')]);
  assert.deepEqual(r.errors, []);
  const ord = r.order.map((m) => m.manifest.key);
  for (const [a, b] of [['catalog-uom', 'catalog-item'], ['catalog-category', 'catalog-item'], ['catalog-organization', 'catalog-warehouse']]) assert.ok(ord.indexOf(a) < ord.indexOf(b), `${a} trước ${b}: ${ord}`);
  const thieu = S.planModules([mod('a', '1.0.0', { b: '^1' })]);
  assert.match(thieu.errors[0], /a cần module "b"/); assert.deepEqual(thieu.order, []);
  const sai = S.planModules([mod('a', '1.0.0', { b: '^2' }), mod('b', '1.4.0')]);
  assert.match(sai.errors[0], /a cần b \^2, đang có 1\.4\.0/); assert.deepEqual(sai.order.map((m) => m.manifest.key), ['b']);
  const vong = S.planModules([mod('a', '1.0.0', { b: '^1' }), mod('b', '1.0.0', { a: '^1' }), mod('c', '1.0.0')]);
  assert.ok(vong.errors.some((e) => /vòng phụ thuộc: a → b → a/.test(e)), vong.errors.join(' | '));
  assert.deepEqual(vong.order.map((m) => m.manifest.key), ['c']);
});

test('dependentsOf: tắt module đang được module bật khác cần ⇒ nêu tên', () => {
  const on = [mod('catalog-item', '1.0.0', { 'catalog-uom': '^1' }), mod('catalog-uom', '1.0.0'), mod('kho', '1.0.0', { 'catalog-uom': '^1' })];
  assert.deepEqual(S.dependentsOf('catalog-uom', on), ['catalog-item', 'kho']);
  assert.deepEqual(S.dependentsOf('kho', on), []);
});
