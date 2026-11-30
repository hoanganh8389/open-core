// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-11-30 07:40 PM Johnny Chu - Chu Hoàng Anh] S007-V-2 — app mẫu 2/2: ĐƠN XIN NGHỈ viết bằng khung OpenSilk (đường vàng)
/**
 * Đơn xin nghỉ: thực thể + màn + MỘT action nghiệp vụ "Duyệt" (nút trên màn chi tiết, cũng là thao tác hàng loạt).
 * Thực thể sinh thêm / sửa / lưu trữ / đọc / danh sách / xuất. "Duyệt" là defineAction thường: quyền riêng, chống gửi lặp, bằng chứng — màn chỉ
 * hiện nút khi người xem có quyền (máy chủ lọc metadata), giao diện không tự kiểm.
 * Người duyệt là tham chiếu tới nhân viên khi lõi có field.ref (PR #122); bản này ghi tên người duyệt khi duyệt.
 *
 * Tạm import theo đường dẫn: `examples/*` chưa nằm trong workspace pnpm (tệp chung của lane R). Khi có ⇒ đổi sang '@bizcity/platform/…'.
 */
import { sql, z } from '../_deps.mjs';
import { defineAction } from '../../packages/platform/dist/core/actions.js';
import { Errors } from '../../packages/platform/dist/core/errors.js';
import { registerModulePermissions } from '../../packages/platform/dist/core/auth.js';
import { defineEntity, field, logActivity } from '../../packages/platform/dist/entity/entity.js';
import { defineScreen } from '../../packages/platform/dist/entity/screen.js';

export const LOAI_NGHI = ['phep-nam', 'om', 'viec-rieng', 'khong-luong'];
export const TRANG_THAI = ['cho-duyet', 'da-duyet', 'tu-choi'];

export const DonNghi = defineEntity({
  key: 'vidu.don-nghi', label: 'Đơn xin nghỉ', class: 'record', storage: { table: 'vd_don_nghi' }, lifecycle: 'archive',
  permissions: { read: 'documents:read', write: 'documents:write' }, path: '/api/v1/vidu/don-nghi',
  fields: {
    code: field.code('Số đơn', { upper: true, unique: true, pattern: /^DN-[0-9]{4,8}$/, patternMessage: 'Số đơn dạng DN-0001' }),
    nhan_vien: field.text('Nhân viên', { max: 200, search: true }),
    // [2026-11-30 09:12 PM Johnny Chu - Chu Hoàng Anh] LOI-DA-GAP L-13 — nhãn giá trị enum (lõi #133)
    loai: field.enum('Loại nghỉ', LOAI_NGHI, { valueLabels: { 'phep-nam': 'Phép năm', om: 'Ốm', 'viec-rieng': 'Việc riêng', 'khong-luong': 'Không lương' } }),
    tu_ngay: field.date('Từ ngày'),
    den_ngay: field.date('Đến ngày'),
    so_ngay: field.number('Số ngày', { min: 0.5, max: 60, scale: 1 }),
    ly_do: field.text('Lý do', { max: 1000, default: '', list: false }),
    trang_thai: field.enum('Trạng thái', TRANG_THAI, { default: 'cho-duyet', valueLabels: { 'cho-duyet': 'Chờ duyệt', 'da-duyet': 'Đã duyệt', 'tu-choi': 'Từ chối' } }),
    nguoi_duyet: field.text('Người duyệt', { max: 200, default: '' }),
  },
});

// [2026-11-30 08:00 PM Johnny Chu - Chu Hoàng Anh] S007-V-2 — quyền của app khai qua registerModulePermissions (`<module>:<việc>`); bản trước dùng nhầm
//   'payments:approve' — không phải quyền của lõi, chạy thật qua HTTP thì nút Duyệt không bao giờ hiện. Vai quản trị tự có mọi quyền module.
registerModulePermissions('vidu', [{ key: 'vidu:duyet-nghi', label: 'Duyệt đơn xin nghỉ', risk: 'low' }]);

// Hành động nghiệp vụ: chỉ đơn đang chờ mới duyệt được; ghi người duyệt + dòng hoạt động. Quyền riêng của app.
export const duyetDonNghi = defineAction({
  id: 'vidu.don-nghi.duyet', title: 'Duyệt', permission: 'vidu:duyet-nghi', effect: 'write', idempotency: 'required', sideEffects: ['documents'],
  // [2026-11-30 08:37 PM Johnny Chu - Chu Hoàng Anh] LOI-DA-GAP L-35 — bản trước 'expose: {}' ⇒ không có route HTTP ⇒ nút Duyệt hiện nhưng bấm thì lỗi; test HTTP (L-62) bắt được
  input: z.object({ id: z.string() }), output: z.object({ id: z.string(), trang_thai: z.string() }),
  expose: { http: { method: 'POST', path: '/api/v1/vidu/don-nghi/:id/duyet' }, mcp: true },
  evidence: { objectType: 'vidu.don-nghi', objectId: (i) => i.id },
  async handler(ctx, { id }) {
    const r = await sql`UPDATE vd_don_nghi SET trang_thai = 'da-duyet', nguoi_duyet = ${ctx.actor.name || ctx.actor.id}, updated_at = now()
                         WHERE tenant_id = ${ctx.tenant.id} AND id = ${id} AND archived_at IS NULL AND trang_thai = 'cho-duyet' RETURNING id`.execute(ctx.data.tx);
    if (!r.rows.length) {
      const co = await sql`SELECT trang_thai FROM vd_don_nghi WHERE tenant_id = ${ctx.tenant.id} AND id = ${id}`.execute(ctx.data.tx);
      if (!co.rows.length) throw Errors.notFound(`đơn nghỉ ${id}`);
      throw Errors.conflict(`Đơn đang ở trạng thái "${co.rows[0].trang_thai}" — chỉ duyệt được đơn chờ duyệt`, { reason: 'NOT_PENDING' });
    }
    await logActivity(ctx.data.tx, ctx.tenant.id, 'vidu.don-nghi', id, 'update', ctx.actor.id, { data: { trang_thai: 'da-duyet' } });
    return { id, trang_thai: 'da-duyet' };
  },
});

export const ManDonNghi = defineScreen({
  entity: 'vidu.don-nghi', views: ['list', 'form', 'detail'],
  searchable: ['code', 'nhan_vien'], filters: ['loai', 'trang_thai', 'tu_ngay'],
  actions: ['create', 'update', 'archive', duyetDonNghi], bulk: [duyetDonNghi], export: true, activities: true,
  menu: { group: 'vidu', label: 'Đơn xin nghỉ', order: 20 },
});
