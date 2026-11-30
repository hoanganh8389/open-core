// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-11-30 10:23 PM Johnny Chu - Chu Hoàng Anh] LOI-DA-GAP L-33 — danh mục nhân viên nhỏ cho app mẫu: đích của trường tham chiếu (field.ref, lõi #122)
/**
 * Thực thể lớp `config` (có thêm / sửa / lưu trữ) — để Sổ tài sản tham chiếu "Người giữ". Ô chọn tham chiếu của web-shell gọi
 * `vidu.nhan-vien.list` với `q` + `cursor` (tải lười, phân trang, quyền do action kiểm) và đọc nhãn bằng `vidu.nhan-vien.get`.
 */
import { defineEntity, field } from '../../packages/platform/dist/entity/entity.js';
import { defineScreen } from '../../packages/platform/dist/entity/screen.js';

export const NhanVien = defineEntity({
  key: 'vidu.nhan-vien', label: 'Nhân viên', class: 'config', storage: { table: 'vd_nhan_vien' }, lifecycle: 'archive',
  permissions: { read: 'documents:read', write: 'documents:write' }, path: '/api/v1/vidu/nhan-vien',
  fields: {
    code: field.code('Mã nhân viên', { upper: true, unique: true, pattern: /^NV-[0-9]{3,6}$/, patternMessage: 'Mã dạng NV-001' }),
    name: field.text('Họ tên', { max: 200, search: true }),
    phong_ban: field.text('Phòng ban', { max: 200, default: '' }),
  },
});

export const ManNhanVien = defineScreen({
  entity: 'vidu.nhan-vien', views: ['list', 'form', 'detail'], searchable: ['code', 'name'],
  actions: ['create', 'update', 'archive'], menu: { group: 'vidu', label: 'Nhân viên', order: 30 },
});
