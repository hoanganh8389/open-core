// [2026-11-29 02:12 PM Johnny Chu - Chu Hoàng Anh] S005-F3-2 — module mẫu "golden": giao diện Nhóm khách = một defineScreen (máy chủ) + gắn ScreenRenderer (app).
// Trước F3 phần này là React viết tay ≈ 108–118 dòng mỗi thực thể (đo ở open-cake item-table + item-sheet, open-ketoan WarehousesPage).
import { defineScreen } from '../../dist/entity/screen.js';
import './nhom-khach.mjs';

export const NhomKhachScreen = defineScreen({
  entity: 'golden.nhom-khach', views: ['list', 'form', 'detail'], searchable: ['code', 'name'], filters: ['discount', 'archived_at'],
  actions: ['create', 'update', 'archive'], bulk: ['archive'], import: true, export: true, activities: true,
  menu: { group: 'ban-hang', label: 'Nhóm khách', order: 20 },
});

/** Phía app (trình duyệt): lấy metadata rồi vẽ — đây là toàn bộ mã giao diện app phải viết cho màn này. */
export const appMount = (h, ScreenRenderer, meta, call, route, onRoute) => h(ScreenRenderer, { meta, call, route, onRoute });

// [2026-11-29 02:28 PM Johnny Chu - Chu Hoàng Anh] S005-F3-3 — giao diện Phiếu yêu cầu (chứng từ): danh sách lọc sẵn loại, chi tiết có Hoạt động, Chuỗi chứng từ,
// nút workflow theo quyền — trước đây phải viết tay (ước ≈ 175 dòng).
import { defineDocumentScreen } from '../../dist/entity/document-screen.js';
import { PhieuYeuCau, createPhieu } from './phieu-yeu-cau.mjs';

export const PhieuYeuCauScreen = defineDocumentScreen({ type: PhieuYeuCau.type, create: createPhieu, menu: { group: 'ban-hang', order: 30 } });
