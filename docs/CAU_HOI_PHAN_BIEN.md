# FAQ phản biện bảo vệ đồ án

*(Đại học Xây dựng Miền Trung — Hệ thống quản lý mượn - Trả Thư viện MUCE + Gợi ý tài liệu thông minh)*

Bộ 30 câu hỏi phản biện hay gặp nhất, kèm gợi ý trả lời theo đúng những gì đồ án đã làm.

---

## A. Về đề tài & dữ liệu thực tế

**Câu 1. Tại sao em chọn đề tài này?**
→ Thư viện trường vẫn quản lý mượn trả bằng sổ tay: sinh viên khó tra, cán bộ thống kê chậm, nội dung vô hình và không có bất kỳ công cụ gợi ý sách nào cho sinh viên ngành mình. Em đóng gói cả quản lý lẫn gợi ý AI vào một hệ web duy nhất.

**Câu 2. Dữ liệu của em gắn với thư viện trường thật ở điểm nào?**
→ 14 khoa/ngành lấy đúng như trên website thư viện điện tử `thuviendientu.muce.edu.vn`, 39 tài liệu là giáo trình ngành xây dựng của trường (kết cấu, đường ô tô...). Phiếu mượn được sinh mẫu để demo vì thư viện chưa có dữ liệu mượn số hoá.

**Câu 3. Hệ thống dùng cho ai?**
→ 2 vai trò: (1) cán bộ thư viện — quản lý qua web (đăng nhập tài khoản), (2) sinh viên — cổng tự mượn không cần mật (khai báo mã SV + khoa + lớp là mượn được).

## B. Về công nghệ

**Câu 4. Tại sao chọn Django mà không phải Flask / PHP / Laravel?**
→ Django "batteries included": ORM, admin, bảo mật CSRF/XSS, migrations có sẵn — một người làm đồ án rút ngắn thời gian nhiều. Flask phải tự lắp từng mảnh, Laravel phải đầu tư học ngôn ngữ mới khi trường chỉ dạy Python.

**Câu 5. Tại sao MySQL thay vì SQLite có sẵn?**
→ SQLite phù hợp demo 1 người; trong thực tế nhiều cán bộ truy cập đồng thời cần MySQL. MySQL 8 hỗ trợ utf8mb4 lưu tiếng Việt chuẩn, phổ biến trong doanh nghiệp, em cũng học được: backup/restore (dump.sql), vẽ ERD bằng Workbench.

**Câu 6. Mô hình 3 lớp trong hệ thống thể hiện thế nào?**
→ Presentation: template Django + Bootstrap 5; Application: `views.py` (luồng nghiệp vụ) + `recommender.py` (AI); Data: ORM điều khiển 4 bảng MySQL.

**Câu 7. Cơ sở dữ liệu gồm những bảng nào? Quan hệ ra sao?**
→ 4 bảng chính: Category (khoa/ngành) 1:N Book; Member (bạn đọc); Loan là bảng trung gian N:M giữa Book và Member, mang thêm borrow_date, due_date, return_date, status.

**Câu 8. ERD vẽ bằng công cụ nào?**
→ MySQL Workbench dùng → vẽ từ schema thật (reverse engineer) — ảnh đặt ở chương CSDL của báo cáo.

**Câu 9. Hệ thống bảo mật những điểm gì?**
→ `login_required` cho vùng cán bộ; CSRF token mọi form POST; chống SQL injection nhờ ORM; chống XSS nhờ escape tự động template; mật khẩu lưu hashed, không plain-text.

**Câu 10. Biểu đồ nào? Lấy số liệu kiểu gì?**
→ Chart.js: (1) bar cột 6 tháng lượt mượn — dữ liệu `TruncMonth` + GROUP BY, (2) bar ngang theo khoa/ngành — `values(...).annotate(Count(...))`.

## C. Về thuật toán AI gợi ý

**Câu 11. Thuật toán gợi ý chạy thế nào?**
→ Kết hợp collaborative filtering + content-based trên vector lịch sử mượn theo khoa/ngành. Điểm tổng:
   `score = 0.7 × collaborative + 0.3 × content` — collaborative mạnh khi dữ liệu mượn cộng đồng tương tự; content trên trọng tình khi vector lịch sử thưa.

**Câu 12. Cosine similarity tính sao?**
→ `A·B / (|A||B|)` — đo góc giữa hai vector lịch sử mượn; 1 = giống hệt, 0 = không liên quan.

**Câu 13. Collaborative filtering nghĩa là gì?**
→ "Tham khảo chéo từ cộng đồng": nếu sinh viên A và B mượn chung nhiều cuốn → B sẽ có khả năng thích cuốn A đã đọc mà B chưa mượn.

**Câu 14. Content-based nghĩa là gì?**
→ Gợi ý dựa trên "nội dung": đang mượn giáo trình ngành CNTT → hệ thống ưu tiên các tài liệu cùng khoa/ngành. Cách này hoạt động tốt ngay cả khi user ít.

**Câu 15. Tại sao cần xử lý cold start?**
→ Bạn đọc mới chưa có lịch sử → vector rỗng → cosine vô nghĩa. Giải pháp: gợi ý sách phổ biến nhất (nhiều lượt mượn nhất) — vẫn hợp lý khi chưa biết gu đọc.

**Câu 16. Giới hạn của thuật toán? Hướng phát triển?**
→ Dữ liệu còn it → ma trận thưa, chính xác trung bình. Cải thiện tương lai: thêm điểm đánh giá 1–5 sao, TF-IDF trên tên sách/tác giả, hoặc SVD / matrix factorization.

## D. Luật nghiệp vụ

**Câu 17. Sinh viên mượn tối đa mấy cuốn?**
→ 3 cuốn / thẻ với sách chưa trả.

**Câu 18. Sinh viên đang quá hạn có được mượn thêm không?**
→ Không. Form mượn và cổng sinh viên đều chặn — phải trả hết sách quá hạn trước.

**Câu 19. Làm sao hệ thống biết phiếu quá hạn?**
→ Khi lưu `Loan.save()`: `due_date < hôm nay` và chưa `return_date` → status tự chuyển `OVERDUE`. Trang `/qua-han/` tổng hợp, 🔴 KHẨN khi trễ ≥ 7 ngày.

**Câu 20. Trả sách thì những gì xảy ra?**
→ Trong 1 giao dịch: gán `return_date` = hôm nay, `Book.available` + 1, status chuyển "Đã trả".

**Câu 21. Nếu 2 cán bộ cùng mượn cuốn cuối cùng ở 2 máy thì sao?**
→ Trong scope đồ án chưa dùng khóa hàng; có thể triển khai `select_for_update()` của ORM để khoá bản ghi khi giao dịch.

## E. Về kiểm thử & chất lượng

**Câu 22. Có test tự động không?**
→ Có, 17 bài `python manage.py test`: đăng nhập sai/đúng, chặn trùng mã sách, giảm kho khi mượn / kho hoàn khi trả, tự OVERDUE, chặn mượn > 3 cuốn, chặn SV quá hạn, gợi ý không lặp sách đã mượn, cold start... Test chạy trên DB riêng `test_thu_vien` không đụng dữ liệu thật.

**Câu 23. Xuất báo cáo Excel chạy thế nào?**
→ GET `/muon-tra/xuat-excel/` — thuộc vùng cán bộ (đăng nhập) — trả CSV BOM `utf-8-sig` mở thẳng bằng Excel, tiếng Việt chuẩn + trạng thái dịch sang tên dễ hiểu.

**Câu 24. Phân trang thế nào?**
→ `Paginator` của Django: 10 bản ghi / trang; bấm trang mà giữ nguyên từ khoá lọc; một paginator dùng chung cho 3 trang Sách / Bạn đọc / Mượn-Trả.

**Câu 25. Mang đồ án chạy máy khác thì cài ra sao?**
→ `docs/HUONG_DAN_CAI_DAT.md`: cài Python + MySQL → tạo CSDL `thu_vien` → nạp `backup/thu_vien_dump.sql` → `pip install -r requirements.txt` → runserver: 6 bước có lệnh cụ thể từng dòng.

## F. Câu "khó"

**Câu 26. Nếu 1.000 người dùng đồng thời hệ thống có chịu nổi?**
→ Số lượng sinh viên MUCE vài nghìn — mức Django xử lý tốt bằng ứng dụng WSGI chuẩn (Gunicorn / uWSGI). Cần tối ưu thêm: đặt index trên Loan.status + due_date, cache dashboard, tách static lên CDN.

**Câu 27. Em làm một mình hay có dùng AI hỗ trợ?**
→ Thẳng thắn: có dùng công cụ AI hỗ trợ viết code nhưng em hiểu từng dòng — có thể giải thích thiết kế, thuật toán và demo từng tính năng nhanh.

**Câu 28. Hướng phát triển tiếp theo nếu có thêm thời gian?**
→ Gửi email tự động nhắc trả; quét mã vạch/QR khi nhập xuất; phân quyền nhiều mức cán bộ (RBAC); thống kê xuất PDF; thêm đánh giá sao làm giàu gợi ý.

**Câu 29. Đang có ai mượn sách gì — cán bộ nhìn ở đâu?**
→ Dashboard có thẻ thống kê "Đang mượn" + biểu đồ; chi tiết từng phiếu lọc bằng `/muon-tra/?status=BORROWING`; sách quá hạn có trang `/qua-han/` riêng.

**Câu 30. Demo 5 phút thì trình tự như thế nào?**
→ Làm theo kịch bản 6 bước trong `docs/DEMO_BAO_VE.md` (st directory này).
