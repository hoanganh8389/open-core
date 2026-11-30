-- [2026-11-30 09:42 PM Johnny Chu - Chu Hoàng Anh] S002-4e — xử lý nghiệp vụ từ sổ nhận + biên nhận nghiệp vụ (ADR-0003 §2.4–§2.5, bizcity_sync@1 0.1 §7).
-- =============================================================================
-- 0015 chỉ THÊM cột (cho phép rỗng), không đổi dòng nào:
--   event_inbox.next_check_at       gói đệm / gói lỗi tạm: lúc kiểm lại (rỗng = xử lý ngay)
--   event_inbox.last_error          lỗi xử lý gần nhất (đã cắt ngắn, không dữ liệu cá nhân) — chuyện vận hành, khác `reason` nghiệp vụ
--   event_inbox.business_receipt    BusinessReceipt bản cài này đã phát cho gói (processed / pending_approval / posted / rejected / buffered / quarantined)
--   event_deliveries.business_receipt  bên GỬI: biên nhận nghiệp vụ bản cài đích trả về cho việc giao này (khác `receipt` = biên nhận giao nhận)
-- Trigger chặn sửa nội dung của 0013 vẫn giữ: các cột mới là trạng thái, được cập nhật. Chạy lại vô hại.
-- =============================================================================

ALTER TABLE event_inbox ADD COLUMN IF NOT EXISTS next_check_at timestamptz;
ALTER TABLE event_inbox ADD COLUMN IF NOT EXISTS last_error text;
ALTER TABLE event_inbox ADD COLUMN IF NOT EXISTS business_receipt jsonb;
ALTER TABLE event_inbox ADD COLUMN IF NOT EXISTS business_receipt_at timestamptz;
CREATE INDEX IF NOT EXISTS event_inbox_due_idx ON event_inbox (next_check_at, id) WHERE state IN ('received', 'buffered');

ALTER TABLE event_deliveries ADD COLUMN IF NOT EXISTS business_receipt jsonb;
ALTER TABLE event_deliveries ADD COLUMN IF NOT EXISTS business_receipt_at timestamptz;

COMMENT ON COLUMN event_inbox.next_check_at IS 'Lúc kiểm lại gói đệm / gói lỗi tạm (0015). Rỗng = xử lý ngay.';
COMMENT ON COLUMN event_inbox.last_error IS 'Lỗi xử lý gần nhất (0015) — vận hành; quá số lần ⇒ state failed. Khác reason (nghiệp vụ / cách ly).';
COMMENT ON COLUMN event_inbox.business_receipt IS 'Biên nhận nghiệp vụ bản cài này phát cho gói (0015, bizcity_sync@1 BusinessReceipt).';
COMMENT ON COLUMN event_deliveries.business_receipt IS 'Bên gửi: biên nhận nghiệp vụ bản cài đích trả về (0015). Khác receipt (chỉ nghĩa là đã nhận).';
