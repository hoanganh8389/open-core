-- [2026-11-30 07:47 PM Johnny Chu - Chu Hoàng Anh] S007-T-10 phần 3 — feed bizcity_sync@1 của Common Catalog (lõi làm bên phát).
-- Gắn cc_feed_touch (core 0902) vào cc_warehouses + chỉ mục đọc feed theo (updated_at, id). Chạy lại vô hại.
DROP TRIGGER IF EXISTS cc_warehouses_feed_touch ON cc_warehouses;
CREATE TRIGGER cc_warehouses_feed_touch BEFORE UPDATE ON cc_warehouses FOR EACH ROW EXECUTE FUNCTION cc_feed_touch();
CREATE INDEX IF NOT EXISTS cc_warehouses_feed_idx ON cc_warehouses (tenant_id, updated_at, id);

