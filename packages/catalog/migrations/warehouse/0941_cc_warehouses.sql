-- [2026-11-29 03:49 PM Johnny Chu - Chu Hoàng Anh] S005-CC-3 — Common Catalog, module con catalog-warehouse (MD-4): kho thuộc MỘT chi nhánh có thật; phân kho = kho con
-- [2026-11-29 04:19 PM Johnny Chu - Chu Hoàng Anh] ADR-0008 — khuôn mã theo spine 1.2 (giữ nguyên chữ; chi nhánh / kho branch_code ≤ 20), uid ULID ký tự đầu 0–7, hiệu lực mã theo ngày (S005-ID-2).
-- (ADR-P2 §5), một tầng, cùng chi nhánh với kho cha. Nguồn `catalog-warehouse` (dải 0940–0949), cần catalog-organization. Khoá = uid, mã có phiên bản.
-- Khuôn gần warehouses của kế toán (code, branch, name, address, is_active, is_default). Không có tài khoản kho / tồn (trung lập ngành).
CREATE TABLE IF NOT EXISTS cc_warehouses (
  id          text PRIMARY KEY CHECK (id ~ '^[0-7][0-9A-HJKMNP-TV-Z]{25}$'),
  tenant_id   bigint NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  code        text NOT NULL CHECK (code ~ '^[A-Z0-9_.-]{1,20}$'), -- ADR-0008: khuôn branch_code của spine 1.2
  name        text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 200),
  org_unit_id text NOT NULL,
  parent_id   text,
  address     text NOT NULL DEFAULT '' CHECK (length(address) <= 500),
  is_default  boolean NOT NULL DEFAULT false,
  version     integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  archived_at timestamptz,
  created_by  text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, code),
  CONSTRAINT cc_warehouses_org FOREIGN KEY (tenant_id, org_unit_id) REFERENCES cc_org_units (tenant_id, id),
  CONSTRAINT cc_warehouses_parent FOREIGN KEY (tenant_id, parent_id) REFERENCES cc_warehouses (tenant_id, id),
  CONSTRAINT cc_warehouses_not_self CHECK (parent_id IS NULL OR parent_id <> id)
);
CREATE INDEX IF NOT EXISTS cc_warehouses_org_idx ON cc_warehouses (tenant_id, org_unit_id);
CREATE UNIQUE INDEX IF NOT EXISTS cc_warehouses_default ON cc_warehouses (tenant_id, org_unit_id) WHERE is_default AND archived_at IS NULL;
COMMENT ON TABLE cc_warehouses IS 'Common Catalog · kho và kho con. Kho thuộc một chi nhánh có thật (MD-4). Ghi qua catalog.warehouse.* (trục warehouse).';
ALTER TABLE cc_warehouses ENABLE ROW LEVEL SECURITY;
ALTER TABLE cc_warehouses FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON cc_warehouses;
CREATE POLICY tenant_isolation ON cc_warehouses USING (bizcity_tenant_visible(tenant_id)) WITH CHECK (bizcity_tenant_visible(tenant_id));
