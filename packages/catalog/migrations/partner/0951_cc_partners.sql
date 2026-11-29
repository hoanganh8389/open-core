-- [2026-11-29 03:49 PM Johnny Chu - Chu Hoàng Anh] S005-CC-3 — Common Catalog, module con catalog-partner (PHASE-005 · 35 §4): đối tác (khách / nhà cung cấp) theo
-- [2026-11-29 04:19 PM Johnny Chu - Chu Hoàng Anh] ADR-0008 — khuôn mã theo spine 1.2 (giữ nguyên chữ; chi nhánh / kho branch_code ≤ 20), uid ULID ký tự đầu 0–7, hiệu lực mã theo ngày (S005-ID-2).
-- `code` + uid (ADR-P2 §1). Nguồn `catalog-partner` (dải 0950–0959). Không tự gộp theo tên / mã số thuế (ADR-P2 §8): mã số thuế trùng được phép, chỉ mã là duy nhất.
-- Khuôn gần partners của kế toán (code, name, kind, tax_code, address, email, phone, is_active). Không có hạn mức nợ / điều khoản thanh toán (của kế toán).
-- Khách đa kênh vẫn là contact của open-cake, không phải ở đây.
CREATE TABLE IF NOT EXISTS cc_partners (
  id          text PRIMARY KEY CHECK (id ~ '^[0-7][0-9A-HJKMNP-TV-Z]{25}$'),
  tenant_id   bigint NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  code        text NOT NULL CHECK (code ~ '^[A-Za-z0-9_.-]{1,40}$'), -- ADR-0008: giữ nguyên chữ (spine partner_code)
  name        text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 300),
  kind        text NOT NULL CHECK (kind IN ('customer', 'supplier', 'both')),
  tax_code    text NOT NULL DEFAULT '' CHECK (tax_code ~ '^([0-9]{10}(-[0-9]{3})?)?$'),
  phone       text NOT NULL DEFAULT '' CHECK (length(phone) <= 30),
  email       text NOT NULL DEFAULT '' CHECK (length(email) <= 200),
  address     text NOT NULL DEFAULT '' CHECK (length(address) <= 500),
  version     integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  archived_at timestamptz,
  created_by  text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, code)
);
CREATE INDEX IF NOT EXISTS cc_partners_tax_idx ON cc_partners (tenant_id, tax_code) WHERE tax_code <> '';
COMMENT ON TABLE cc_partners IS 'Common Catalog · đối tác (khách / nhà cung cấp). Mã duy nhất; không gộp theo tên / mã số thuế (ADR-P2 §8). Ghi qua catalog.partner.* (trục partner).';
ALTER TABLE cc_partners ENABLE ROW LEVEL SECURITY;
ALTER TABLE cc_partners FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON cc_partners;
CREATE POLICY tenant_isolation ON cc_partners USING (bizcity_tenant_visible(tenant_id)) WITH CHECK (bizcity_tenant_visible(tenant_id));
