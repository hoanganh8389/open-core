// [2026-12-04 05:49 PM Johnny Chu - Chu Hoàng Anh] ZOD4-BETA2 — hồi quy zod 4 (lõi 0.8.0-beta.1, phát hiện khi open-ketoan lên beta.1):
//   (1) manual_journal không gửi invoice phải qua khuôn; (2) khuôn sửa thực thể không áp mặc định cho trường vắng.
import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.DATABASE_URL ??= 'postgres://x@localhost/x';
const { manualJournalDocumentSchema } = await import('../../contracts/dist/documents.js');
const { defineEntity, field } = await import('../dist/entity/entity.js');

test('manual_journal: không có invoice ⇒ qua khuôn trường invoice; gửi invoice ⇒ lỗi', () => {
  const shape = manualJournalDocumentSchema.shape;
  assert.equal(shape.invoice.safeParse(undefined).success, true);
  assert.equal(manualJournalDocumentSchema.pick({ invoice: true }).safeParse({}).success, true);
  assert.equal(manualJournalDocumentSchema.pick({ invoice: true }).safeParse({ invoice: { no: '1' } }).success, false);
});

test('sửa thực thể: trường có mặc định vắng mặt ⇒ không bị đặt lại mặc định', () => {
  const e = defineEntity({ key: 'tz4.ok', label: 'Thử', class: 'record', storage: { table: 't_z4' }, permissions: { read: 'documents:read', write: 'documents:write' }, path: '/api/v1/tz4/ok',
    fields: { name: field.text('Tên'), active: field.bool('Dùng', { default: true }), qty: field.number('SL', { default: 1 }) } });
  const p = e.schemas.patch.parse({ id: '1', name: 'A' });
  assert.deepEqual(p, { id: '1', name: 'A' });
  assert.equal(e.schemas.create.parse({ name: 'A' }).active, true); // khuôn tạo vẫn áp mặc định
});
