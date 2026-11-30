-- [2026-11-30 07:47 PM Johnny Chu - Chu Hoàng Anh] S007-T-10 phần 3 — feed bizcity_sync@1 của Common Catalog (lõi làm bên phát).
-- =============================================================================
-- 0902 hai hàm trigger dùng chung cho feed (bảng của module con gắn trigger ở migration của module con đó):
--   cc_feed_touch()       BEFORE UPDATE: updated_at = max(clock_timestamp(), cũ + 1 ms) — luôn tăng, kể cả khi mã quên đặt, hai lần sửa trong cùng 1 ms,
--                         hay một câu UPDATE chỉ đổi cột phụ (vd bỏ cờ kho mặc định). version trên dây = epoch ms của updated_at ⇒ tăng nghiêm ngặt theo dòng,
--                         bên nhận không coi lần sửa sau là "trùng".
--   cc_feed_touch_item()  AFTER INSERT / UPDATE / DELETE trên bảng con của mặt hàng (mã phụ, ĐVT quy đổi) ⇒ chạm cc_items để feed mặt hàng
--                         thấy thay đổi của bảng con (data của mặt hàng mang codes + units). Chỉ đẩy updated_at, không tăng version nghiệp vụ.
-- Chạy lại vô hại.
-- =============================================================================
CREATE OR REPLACE FUNCTION cc_feed_touch() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := greatest(clock_timestamp(), OLD.updated_at + interval '1 millisecond');
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION cc_feed_touch_item() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE t bigint; i text;
BEGIN
  IF TG_OP = 'DELETE' THEN t := OLD.tenant_id; i := OLD.item_id; ELSE t := NEW.tenant_id; i := NEW.item_id; END IF;
  UPDATE cc_items SET updated_at = updated_at WHERE tenant_id = t AND id = i; -- chỉ chạm: cc_feed_touch đẩy updated_at lên; KHÔNG đổi version nghiệp vụ
  RETURN NULL;
END $$;
