# Kịch bản demo 5 phút — Bảo vệ đồ án

*(Chuẩn bị trước: chạy `python manage.py runserver` → mở http://127.0.0.1:8000, đăng nhập `admin / admin123`; mở thêm 1 tab cho Cổng sinh viên)*

| Thứ tự | Trang | Thao tác | Nói gì (chú ý hội đồng nhìn màn hình) |
|---|---|---|---|
| 0 (30 giây) | Đăng nhập `admin / admin123` | Đăng nhập | "Em xin phép demo luồng cán bộ thư viện. Vùng quản lý yêu cầu đăng nhập để bảo mật." |
| 1 (1 phút) | **Dashboard — Trang chủ** | Giữ nguyên, chỉ rê chuột vào 4 thẻ số + 2 biểu đồ | "Trang chủ gồm 4 thống kê tức thời — tổng tài liệu, bạn đọc, đang mượn, quá hạn — và 2 biểu đồ Chart.js: lượt mượn 6 tháng gần nhất cho thấy xu hướng theo thời gian; biểu đồ theo khoa / ngành cho biết ngành nào mượn nhiều nhất — phục vụ công tác mua sắm tài liệu." |
| 2 (1 phút) | **Sách** | Tìm "CNTT", đổi bộ lọc khoa | "39 tài liệu chia theo 14 khoa / ngành thực của trường. Tìm kiếm tức thời theo tên / tác giả / mã, thêm / sửa / xoá đầy đủ, phân trang 10 dòng / trang để dữ liệu to vẫn chạy mượt." |
| 3 (1 phút) | **Mượn - Trả** → nút ⬇ Xuất Excel | Tải file, mở bằng Excel | "Mỗi phiếu có trạng thái tự động: Đang mượn / Quá hạn / Đã trả. Nút Xuất Excel tải CSV chuẩn utf-8 — cán bộ dùng làm báo cáo tháng gửi phòng." |
| 4 (1 phút) | **⚠ Quá hạn** | Chỉ badge KHẨN + nút Xác nhận đã trả | "Trang chuyên xử lý quá hạn: phiếu trễ lâu nhất xếp đầu, hiện số điện thoại để cán bộ gọi nhắc ngay tại đây. Quá hạn trên 7 ngày đánh dấu KHẨN đỏ. Nút Xác nhận đã trả xử lý tại chỗ: cộng kho lại, đổi trạng thái." |
| 5 (1 phút) | **Gợi ý sách (AI)** | Mở trang, chỉ % khớp + lý do | "Trang trọng điểm: thuật toán kết hợp collaborative filtering và content-based — điểm = 0.7 × điểm cộng đồng + 0.3 × điểm nội dung. Mỗi gợi ý có tỉ lệ % độ khớp và lý do diễn giải, không phải hộp đen." |
| 6 (45 giây) | **Cổng sinh viên** `/sinh-vien/` (tab 2) | Khai báo SV mới → chọn sách mượn | "Sinh viên không cần tài khoản: vào cổng khai báo mã SV + khoa + lớp — lần sau hệ thống tự nhận diện. Luật nghiệp vụ áp dụng: tối đa 3 cuốn đang mượn và chặn mượn khi còn sách quá hạn." |
| kết (30 giây) | Quay lại Dashboard | Màn hình chờ | "Nền tảng gồm Django 5 + MySQL 8, 17 bài kiểm thử tự động chạy `python manage.py test` — toàn bộ PASS trên DB thử nghiệm tách biệt, bảo đảm nghiệp vụ chạy đúng." |

## Mẹo trình bày

- **Kiểm tra server trước giờ G**: gõ `Get-NetTCPConnection -LocalPort 8000` trong PowerShell — có PID là đang chạy.
- Nếu thời gian gấp: chỉ demo **Dashboard → Quá hạn → Gợi ý AI → Cổng SV** (4 điểm, ~3 phút) — đủ thể hiện tính năng + AI.
- Câu hỏi khó về thuật toán: tra ngay `docs/CAU_HOI_PHAN_BIEN.md` — 30 câu đã có sẵn câu trả lời.
- Chuẩn bị dự phòng: chụp sẵn ảnh từng trang để trình bày nếu mạng/server trục trặc.

## Chuẩn bị dữ liệu "đẹp" trước demo

```powershell
# Nếu dữ liệu demo bị xáo trộn sau khi thử nghiệm, nạp lại sạch (mất ~10 giây):
python manage.py seed_demo
```
