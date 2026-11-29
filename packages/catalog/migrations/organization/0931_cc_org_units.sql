-- [2026-11-29 03:49 PM Johnny Chu - Chu Hoàng Anh] S005-CC-3 — Common Catalog, module con catalog-organization (PHASE-005 · 35 §4, MD-4): cây đơn vị
-- [2026-11-29 04:19 PM Johnny Chu - Chu Hoàng Anh] ADR-0008 — khuôn mã theo spine 1.2 (giữ nguyên chữ; chi nhánh / kho branch_code ≤ 20), uid ULID ký tự đầu 0–7, hiệu lực mã theo ngày (S005-ID-2).
-- pháp nhân → chi nhánh → phòng ban. Nguồn `catalog-organization` (dải 0930–0939). Khoá = uid (ULID ổn định, ADR-P2 §1), mã có phiên bản ở cc_code_history.
-- Khuôn gần org_units của kế toán (code, name, parent, is_active) để chế độ B nhận feed. Luật ở service: cây không vòng, pháp nhân là gốc, cha không "nhỏ" hơn con.
CREATE TABLE IF NOT EXISTS cc_org_units (
  id          text PRIMARY KEY CHECK (id ~ '^[0-7][0-9A-HJKMNP-TV-Z]{25}$'),
  tenant_id   bigint NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  kind        text NOT NULL CHECK (kind IN ('legal_entity', 'branch', 'department')),
  code        text NOT NULL CHECK (code ~ '^[A-Za-z0-9_.-]{1,40}$'), -- ADR-0008: giữ nguyên chữ; chi nhánh thêm khuôn branch_code (service)
  name        text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 200),
  parent_id   text,
  version     integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  archived_at timestamptz,
  created_by  text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, code),
  CONSTRAINT cc_org_units_parent FOREIGN KEY (tenant_id, parent_id) REFERENCES cc_org_units (tenant_id, id),
  CONSTRAINT cc_org_units_not_self CHECK (parent_id IS NULL OR parent_id <> id),
  CONSTRAINT cc_org_units_root CHECK ((kind = 'legal_entity') = (parent_id IS NULL))
);
CREATE INDEX IF NOT EXISTS cc_org_units_parent_idx ON cc_org_units (tenant_id, parent_id);
COMMENT ON TABLE cc_org_units IS 'Common Catalog · cây đơn vị (pháp nhân / chi nhánh / phòng ban). Ghi qua catalog.org-unit.* sau cổng chủ dữ liệu (trục org_unit).';
ALTER TABLE cc_org_units ENABLE ROW LEVEL SECURITY;
ALTER TABLE cc_org_units FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON cc_org_units;
CREATE POLICY tenant_isolation ON cc_org_units USING (bizcity_tenant_visible(tenant_id)) WITH CHECK (bizcity_tenant_visible(tenant_id));
