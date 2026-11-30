-- [2026-11-30 07:32 PM Johnny Chu - Chu Hoàng Anh] S002-4b — giao tới bản cài khác theo nhận – gửi – chốt (ADR-0003 §2.3, bizcity_sync@1 0.1).
-- =============================================================================
-- 0012 chỉ THÊM cột vào event_deliveries (cho phép rỗng / có mặc định), không đổi dòng nào đang có:
--   locked_until      hạn giữ chỗ của bước ① NHẬN; hết hạn mà chưa chốt (tiến trình chết) ⇒ việc được nhận lại
--   lease_token       mã giữ chỗ; bước ③ CHỐT chỉ ghi khi mã còn khớp (tiến trình khác đã nhận lại thì thôi)
--   started_attempts  số lần đã NHẬN; cùng attempts (số lần đã CHỐT) bắt việc làm tiến trình chết lặp lại
--   error_class       transient · permanent · crash — lớp lỗi lần gần nhất (R-STD-SYNC-8); rỗng khi xong
--   receipt           biên nhận giao nhận (DeliveryReceipt) của điểm nhận; receipt_at lúc nhận biên nhận
-- Subscriber nội bộ không dùng các cột này (vẫn một giao dịch). Chạy lại vô hại. Không cấp quyền cho vai của app (R-PLAT-1).
-- =============================================================================

ALTER TABLE event_deliveries ADD COLUMN IF NOT EXISTS locked_until timestamptz;
ALTER TABLE event_deliveries ADD COLUMN IF NOT EXISTS lease_token uuid;
ALTER TABLE event_deliveries ADD COLUMN IF NOT EXISTS started_attempts integer NOT NULL DEFAULT 0;
ALTER TABLE event_deliveries ADD COLUMN IF NOT EXISTS error_class text;
ALTER TABLE event_deliveries ADD COLUMN IF NOT EXISTS receipt jsonb;
ALTER TABLE event_deliveries ADD COLUMN IF NOT EXISTS receipt_at timestamptz;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'event_deliveries_error_class_check') THEN
    ALTER TABLE event_deliveries ADD CONSTRAINT event_deliveries_error_class_check
      CHECK (error_class IS NULL OR error_class IN ('transient', 'permanent', 'crash'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'event_deliveries_started_attempts_check') THEN
    ALTER TABLE event_deliveries ADD CONSTRAINT event_deliveries_started_attempts_check CHECK (started_attempts >= 0);
  END IF;
END $$;

COMMENT ON COLUMN event_deliveries.locked_until IS 'Hạn giữ chỗ khi giao tới bản cài khác (0012, ADR-0003): hết hạn mà chưa chốt ⇒ nhận lại. Subscriber nội bộ: rỗng.';
COMMENT ON COLUMN event_deliveries.lease_token IS 'Mã giữ chỗ (0012): bước chốt chỉ ghi khi còn khớp.';
COMMENT ON COLUMN event_deliveries.started_attempts IS 'Số lần đã nhận việc (0012). started_attempts − attempts lớn ⇒ tiến trình dừng giữa chừng lặp lại (lớp crash).';
COMMENT ON COLUMN event_deliveries.error_class IS 'Lớp lỗi lần gần nhất (0012): transient (thử lại) · permanent (dead, không thử lại) · crash. Rỗng khi xong.';
COMMENT ON COLUMN event_deliveries.receipt IS 'Biên nhận giao nhận của điểm nhận (bizcity_sync@1 DeliveryReceipt, 0012) — chỉ nghĩa là đã nhận, không phải đã ghi sổ.';
COMMENT ON COLUMN event_deliveries.receipt_at IS 'Lúc nhận biên nhận (0012).';
