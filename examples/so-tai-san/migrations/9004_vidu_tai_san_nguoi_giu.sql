-- [2026-11-30 10:23 PM Johnny Chu - Chu Hoàng Anh] LOI-DA-GAP L-33 — Sổ tài sản: thêm "Người giữ" (tham chiếu vidu.nhan-vien). Migration MỚI, không sửa 9001 đã áp.
-- Cột tham chiếu là text (mã bản ghi đích); lõi kiểm bản ghi đích có, cùng đơn vị, chưa lưu trữ, người ghi đọc được (field.ref).
ALTER TABLE vd_tai_san ADD COLUMN IF NOT EXISTS nguoi_giu text;
