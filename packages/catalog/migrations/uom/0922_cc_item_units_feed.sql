-- [2026-11-30 07:47 PM Johnny Chu - Chu Hoàng Anh] S007-T-10 phần 3 — feed bizcity_sync@1 của Common Catalog (lõi làm bên phát).
-- Gắn cc_feed_touch (core 0902) vào cc_item_units (updated_at luôn tăng; không có feed riêng — ĐVT đi cùng mặt hàng).
-- ĐVT quy đổi đổi ⇒ chạm mặt hàng (ĐVT đi cùng mặt hàng trên dây). Chạy lại vô hại.
DROP TRIGGER IF EXISTS cc_item_units_feed_touch ON cc_item_units;
CREATE TRIGGER cc_item_units_feed_touch BEFORE UPDATE ON cc_item_units FOR EACH ROW EXECUTE FUNCTION cc_feed_touch();
DROP TRIGGER IF EXISTS cc_item_units_feed_item ON cc_item_units;
CREATE TRIGGER cc_item_units_feed_item AFTER INSERT OR UPDATE OR DELETE ON cc_item_units FOR EACH ROW EXECUTE FUNCTION cc_feed_touch_item();
