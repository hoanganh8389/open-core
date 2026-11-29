-- [2026-11-29 10:14 AM Johnny Chu - Chu Hoàng Anh] S005-F1-3 — giá trị trường mở rộng của thực thể (PHASE-005 · 20 / 30 / 70, ADR-0002 Domain Extensions).
-- =============================================================================
-- 0008 entity_field_values — lưu `storage: 'meta'` của registerField / extendEntity (≈ wp_postmeta), có PHẠM VI để làm "trường phụ thuộc tổ chức"
--      (Odoo company-dependent, PHASE-005 · 70 §3): cùng một bản ghi, giá trị khác nhau theo chi nhánh / nút tổ chức.
--   Tên bảng KHÁC `entity_meta` của open-cake (0103) CÓ CHỦ Ý: trình chạy migration sắp mọi nguồn theo tên tệp ⇒ 0008 của lõi chạy TRƯỚC 0103 của Cake
--   trên CSDL mới; nếu lõi tạo `entity_meta`, lệnh CREATE TABLE của Cake (không IF NOT EXISTS) sẽ hỏng ⇒ Cake vỡ khi nâng lõi (trái LANES §7 T-2).
--   open-cake dời dữ liệu entity_meta sang bảng này theo khuôn expand → backfill → so khớp → chuyển → bỏ (NC-008 ADR-P7), ở repo open-cake.
--   Cột:
--     entity_type  khoá thực thể (`<module>.<thực-thể>`, vd masterdata.item) — trùng key của defineEntity.
--     entity_id    ID bản ghi (ULID / id dạng chuỗi) — không bằng tên / mã (R-DATA-3).
--     field        `<app>.<cột>` đã đăng ký (registerField) — kiểm ở tầng mã, không ở DB.
--     scope_type   'tenant' | 'org' | 'branch' (+ bậc app khai); scope_id = '' khi tenant.
--   KHÔNG đặt ở đây (SC-ENT-5): tiền, số lượng, thuế suất, trạng thái chứng từ, quyền, bí mật.
-- Chạy lại vô hại. Không cấp quyền cho vai của app (R-PLAT-1).
-- =============================================================================

CREATE TABLE IF NOT EXISTS entity_field_values (
  tenant_id   bigint NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  entity_type text NOT NULL CHECK (entity_type ~ '^[a-z][a-z0-9]*\.[a-z][a-z0-9-]*$'),
  entity_id   text NOT NULL CHECK (entity_id <> '' AND length(entity_id) <= 64),
  field       text NOT NULL CHECK (field ~ '^[a-z][a-z0-9-]{0,30}\.[a-z][a-z0-9_]{0,62}$'),
  scope_type  text NOT NULL DEFAULT 'tenant' CHECK (scope_type ~ '^[a-z][a-z0-9_]{0,30}$'),
  scope_id    text NOT NULL DEFAULT '',
  value       jsonb NOT NULL,
  updated_at  timestamptz NOT NULL DEFAULT now(),
  updated_by  text NOT NULL,
  PRIMARY KEY (tenant_id, entity_type, entity_id, field, scope_type, scope_id),
  CONSTRAINT entity_field_values_scope CHECK ((scope_type = 'tenant') = (scope_id = ''))
);
CREATE INDEX IF NOT EXISTS entity_field_values_field_idx ON entity_field_values (tenant_id, entity_type, field);
COMMENT ON TABLE entity_field_values IS 'Giá trị trường mở rộng (storage meta) của thực thể, theo phạm vi tenant / org / branch (0008, PHASE-005 · 20 / 70). Khác entity_meta của open-cake (xem đầu tệp 0008).';

ALTER TABLE entity_field_values ENABLE ROW LEVEL SECURITY;
ALTER TABLE entity_field_values FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON entity_field_values;
CREATE POLICY tenant_isolation ON entity_field_values USING (bizcity_tenant_visible(tenant_id)) WITH CHECK (bizcity_tenant_visible(tenant_id));
