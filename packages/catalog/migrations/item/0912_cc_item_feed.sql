-- [2026-11-30 07:47 PM Johnny Chu - Chu Hoàng Anh] S007-T-10 phần 3 — feed bizcity_sync@1 của Common Catalog (lõi làm bên phát).
-- Gắn cc_feed_touch (core 0902) vào cc_items + chỉ mục đọc feed theo (updated_at, id).
-- Mã phụ (cc_item_codes) đổi ⇒ chạm mặt hàng. Chạy lại vô hại.
DROP TRIGGER IF EXISTS cc_items_feed_touch ON cc_items;
CREATE TRIGGER cc_items_feed_touch BEFORE UPDATE ON cc_items FOR EACH ROW EXECUTE FUNCTION cc_feed_touch();
CREATE INDEX IF NOT EXISTS cc_items_feed_idx ON cc_items (tenant_id, updated_at, id);
DROP TRIGGER IF EXISTS cc_item_codes_feed_item ON cc_item_codes;
CREATE TRIGGER cc_item_codes_feed_item AFTER INSERT OR UPDATE OR DELETE ON cc_item_codes FOR EACH ROW EXECUTE FUNCTION cc_feed_touch_item();
