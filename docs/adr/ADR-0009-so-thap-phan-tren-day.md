# ADR-0009 — Số thập phân trên dây: giữ number hay chuyển sang chuỗi

<!-- [2026-11-29 09:54 PM Johnny Chu - Chu Hoàng Anh] ADR-0009 — đề xuất; chờ chủ chọn phương án. -->

**Trạng thái:** Đề xuất — **chờ chủ chọn** (Q-DEC-1).
**Ngày:** 2026-11-29 · **Lane:** T · **Liên quan:** `packages/contracts/src/money.ts` (R-MONEY), `packages/contracts/src/decimal.ts`, vector `packages/contracts/vectors/decimal.vectors.json`.

## 1. Bối cảnh

Hợp đồng hiện hành (`money.ts`): *"Khi trao đổi qua JSON, số tiền là number (đồng). Không gửi chuỗi định dạng."* Cột lưu là `numeric(18,2)`.

Number của JSON là số thực 64 bit, giữ đúng **15 chữ số có nghĩa**. Cột `numeric(18,2)` chứa được 18. Vậy có hai lớp rủi ro:

| Lớp | Rủi ro | Tình trạng |
|---|---|---|
| Đầu vào | ô trống ⇒ 0; `true` ⇒ 1; hex, số mũ; quá số lẻ để CSDL làm tròn âm thầm; quá 15 chữ số bị cắt âm thầm | **đã sửa** ở PR này, không đổi hợp đồng: `checkDecimal` từ chối |
| Đầu ra | số trong CSDL vượt 15 chữ số có nghĩa (ghi bởi đường khác) đọc ra số sai | **đã chặn** ở `defineEntity`: `decimalFromDb` báo lỗi thay vì trả số sai |
| Tổng trong danh sách | `sum(…)::float8` ở `listEngine` | **chưa sửa** — tổng nhiều dòng có thể vượt 15 chữ số |

Câu hỏi còn lại là của chủ: **có chuyển số thập phân trên dây sang chuỗi không.**

## 2. Phương án

| | A. Giữ number + chặn (hiện tại sau PR này) | B. Chuỗi thập phân trên dây | C. Hai dạng song song |
|---|---|---|---|
| Hợp đồng | không đổi | đổi: `"1234.50"` thay `1234.5` | thêm trường `<tên>_text` cạnh `<tên>` |
| Trần giá trị | 15 chữ số có nghĩa (≈ 10 nghìn tỷ đồng nếu có xu; ≈ 1 triệu tỷ đồng nếu chẵn đồng) | 18 chữ số (đủ cột) | 18 chữ số ở `_text` |
| App đang dùng | không phải sửa | open-cake, open-ketoan, web-shell, MCP, bộ xuất phải sửa cùng lúc | không phải sửa ngay; dọn dần |
| Tính toán phía khách | cộng trừ bằng `toCents` như nay | cần thư viện thập phân hoặc BigInt | như B khi dùng `_text` |
| Chuẩn chung | giữ | sửa chuẩn ở bizcity-platform + vector PHP / SQL | sửa chuẩn, giai đoạn chuyển tiếp |

## 3. Đề xuất

**A ngay bây giờ** (đã làm trong PR này: không vỡ gì, hết sai âm thầm), cộng:

1. sửa tổng danh sách: tính `sum` bằng `numeric` rồi đổi qua `decimalFromDb` (vượt ⇒ báo, không trả sai);
2. **B chỉ khi có nhu cầu thật**: một app cần quá 15 chữ số có nghĩa (vd sổ hợp nhất tập đoàn tính bằng đồng có xu). Khi đó đi theo C (thêm `_text`) để không vỡ app đang chạy, rồi bỏ dạng number ở bản lớn kế tiếp.

## 4. Câu hỏi cho chủ

| Mã | Câu hỏi | Đề xuất |
|---|---|---|
| Q-DEC-1 | Chọn A, B hay C cho số thập phân trên dây? | A; mở B / C khi có app cần |
| Q-DEC-2 | Số lượng (`qty`) mặc định mấy chữ số lẻ? | 4 (`numeric(18,4)`), khai bằng `scale` trên trường |
