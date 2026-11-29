# R-MONEY — bảo toàn số cho kế toán

<!-- [2026-11-29 10:04 PM Johnny Chu - Chu Hoàng Anh] R-MONEY-7…13 — chủ chốt bảy nguyên tắc bảo toàn số (2026-11-29: "đồng ý nguyên tắc này, lưu vào open-ketoan và open-silk"). -->

> **Bản gốc của R-MONEY-7…13 là tệp này.** R-MONEY-1…6 (làm tròn, phân bổ, lịch kỳ) giữ bản gốc ở open-ketoan: [PHASE-030 · 18 — Thư viện tiền](https://github.com/hoanganh8389/open-ketoan/blob/main/docs/phases/PHASE-030-THU-VIEN-NGHIEP-VU-ERP-VN/18-THU-VIEN-TIEN.md); hàm nằm ở `@bizcity/contracts` (`money.ts`).
> open-ketoan giữ một bảng tóm tắt + phần việc riêng của kế toán, trỏ về đây. Sửa luật ở **đây**, không sửa ở hai nơi.

## 1. Vì sao

Kế toán phàn nàn về số ở năm chỗ, và cả năm có cùng một gốc: **một con số được tính lại nhiều lần, ở nhiều nơi, theo nhiều cách**.

| Kế toán thấy | Gốc |
|---|---|
| Tổng dòng ≠ tổng chứng từ, lệch 1–2 đồng | làm tròn từng dòng rồi cộng, hoặc tính lại tổng từ đơn giá × số lượng |
| Phân bổ không khớp tổng | "dòng cuối nhận phần còn lại" tự viết thay vì `allocate` |
| Báo cáo khác sổ | báo cáo tính lại từ dữ liệu gốc; cộng bằng số thực |
| Tồn số lượng 0, giá trị còn vài đồng | phần lẻ của giá vốn bình quân không được kết chuyển |
| Nhập Excel sai số | đoán định dạng `1.000.000`; ô trống thành 0; làm tròn âm thầm |

## 2. Luật

| Mã | Luật | Máy kiểm / chỗ thực hiện |
|---|---|---|
| R-MONEY-1…6 | làm tròn, phân bổ, lịch kỳ — xem bản gốc ở open-ketoan (§ đầu tệp) | `roundMoney`, `allocate`, `schedule`; golden T030-CORE-6 |
| **R-MONEY-7** | **Số đã ghi sổ là nguồn duy nhất.** Thành tiền làm tròn **một lần** lúc ghi rồi lưu. Không nơi nào (màn hình, báo cáo, xuất, feed) tính lại thành tiền từ đơn giá × số lượng. Đơn giá được nhiều chữ số lẻ; thành tiền thì không | quy ước action ghi; kiểm ở R-MONEY-11 |
| **R-MONEY-8** | **Không tính tiền bằng số thực.** Tính bằng số nguyên (xu, `toCents`) trong mã, hoặc `numeric` trong SQL. Cấm trên đại lượng tiền / số lượng: `Math.round`, `toFixed`, `parseFloat`, `Number(...)` rồi cộng dồn, `::float8` / `::real` trong SQL | máy kiểm tĩnh (việc 2 ở §4); đầu vào: `checkDecimal`, đầu ra: `decimalFromDb` |
| **R-MONEY-9** | **Làm tròn đúng một lần, bằng đúng một hàm** (`roundMoney`, nửa xa số 0, bước ghi rõ). Thuế, bảo hiểm, chiết khấu: nhân tỷ lệ rồi làm tròn **một** lần trên đúng cơ sở tính mà quy định yêu cầu | `roundMoney`; golden |
| **R-MONEY-10** | **Chênh lệch làm tròn phải nhìn thấy được.** Khi một tổng được chia hoặc gộp lại mà có chênh lệch do làm tròn, chênh lệch đó nằm ở một chỗ xác định và đọc được (dòng / trường "chênh lệch làm tròn" nếu quy định cho phép), không lặng lẽ dồn vào một dòng nghiệp vụ | `allocate` (Σ = tổng, dư theo thứ tự xác định); cách trình bày do app kế toán quyết |
| **R-MONEY-11** | **Bất biến kiểm ngay khi ghi, không chờ cuối kỳ.** Σ dòng = tổng chứng từ · Nợ = Có · Σ phần phân bổ = tổng gốc · tồn số lượng 0 ⇒ giá trị 0. Sai ⇒ **chặn ghi**, lỗi có trường + cách sửa | trục chứng từ của lõi (việc 3 ở §4); bộ đo bất biến khi nâng cấp (lane R) |
| **R-MONEY-12** | **Báo cáo cộng từ số đã ghi sổ**, bằng `numeric`, đổi sang số JSON qua `decimalFromDb` (vượt độ chính xác ⇒ báo, không trả số sai) | `listEngine` (việc 1 ở §4) |
| **R-MONEY-13** | **Excel / CSV không đoán định dạng.** Xuất xlsx: ô kiểu **số thật**. Nhập: theo mẫu có cột kiểu số; CSV chỉ nhận số dạng máy (`1234567.89`), gặp `1.000.000` / `1,5` ⇒ báo lỗi theo dòng kèm gợi ý, không đoán (`1.000` có thể là một nghìn hoặc một phẩy không). Ô trống ≠ 0. Xuất CSV chặn chèn công thức | `checkDecimal` (#97), `csvCell` (#93) |

**Số trên dây** (ADR-0009): app nghiệp vụ giữ number + chặn (phương án A). Hợp đồng **sang kế toán** (feed chứng từ, sổ, báo cáo) đi **chuỗi thập phân** (C rồi B) — chờ chủ chốt ADR-0009.

## 3. Làm gì khi viết mã

```ts
// ✅ thành tiền: tính một lần, làm tròn một lần, lưu
const amount = roundMoney(qty * unitPrice);           // R-MONEY-7, 9
// ✅ cộng: số nguyên
const total = fromCents(lines.reduce((s, l) => s + toCents(l.amount), 0));   // R-MONEY-8
// ✅ chia: allocate, Σ = tổng
const parts = allocate(total, weights);                // R-MONEY-3, 10
// ✅ đọc numeric từ CSDL
const v = decimalFromDb(row.amount);                   // R-MONEY-12
// ❌ Math.round(a * 1.1) · a.toFixed(2) · parseFloat(s) · sum(x)::float8 · tính lại amount = qty * price ở báo cáo
```

## 4. Việc đang làm (lõi)

| # | Việc | Luật | Trạng thái |
|---|---|---|---|
| 0 | kiểm đầu vào / đầu ra số thập phân (`checkDecimal`, `decimalFromDb`) | 8, 13 | PR #97 |
| 0b | chặn chèn công thức khi xuất CSV (`csvCell`) | 13 | PR #93 |
| 1 | tổng danh sách bằng `numeric` + `decimalFromDb` (bỏ `::float8`) | 12 | đang làm |
| 2 | máy kiểm tĩnh R-MONEY-8 cho lõi + app | 8 | kế tiếp |
| 3 | bất biến khi ghi chứng từ (Σ dòng = tổng; Nợ = Có khi có bút toán) | 11 | kế tiếp |
| 4 | chốt ADR-0009 (chuỗi cho hợp đồng sang kế toán) | — | chờ chủ |

Phần của open-ketoan (dòng chênh lệch làm tròn trên chứng từ, kết chuyển phần lẻ giá vốn, feed chuỗi): ghi ở tài liệu tiền của open-ketoan, theo R-FLOW của repo đó.
