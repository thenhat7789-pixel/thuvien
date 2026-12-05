# 📚 Đồ án tốt nghiệp: Hệ thống quản lý mượn - trả Thư viện MUCE (Đại học Xây dựng Miền Trung)

**Công nghệ:** Python 3.11 · Django 5 · SQLite (dev) / MySQL (bàn giao) · scikit-learn
**Đơn vị tham khảo:** Thư viện Trường ĐH Xây dựng Miền Trung (MUCE) — 195 Hà Huy Tập, tỉnh Đắk Lắk
**Thư viện số của trường:** https://thuviendientu.muce.edu.vn/ (nền tảng dlib.vn, ~3.762 tài liệu)

Dữ liệu mẫu được "trường hoá" theo thư viện MUCE:
- **14 danh mục khoa/ngành** y hệt Thư viện số atrás (Kỹ thuật xây dựng, Công nghệ thông tin, Quản trị kinh doanh, Kế toán, Tài chính - Ngân hàng, Kiến trúc, Cấp thoát nước, Hạ tầng đô thị, XD CT giao thông, Cơ - Điện điện tử, Ô tô, Khoa cơ bản, Kinh tế - Thương mại, Tài liệu tham khảo khác)
- **39 giáo trình/bài giảng** thật của các khoa (Kết cấu bê tông cốt thép, Cơ sở dữ liệu, Quy hoạch đô thị, Tài chính - Tiền tệ...) kèm nhà xuất bản + năm xuất bản
- **12 bạn đọc** là sinh viên MUCE: mã `SV209xxxx`, kèm **Khoa** và **Lớp** (CNTT 47A, XD 47B...)

## Chức năng dự kiến

### A. Cốt lõi (bắt buộc) — ✅ HOÀN THÀNH
- ✅ Đăng nhập quản lý (vùng cán bộ yêu cầu tài khoản)
- ✅ Quản lý sách: thêm/sửa/xoá/tìm kiếm, lọc khoa/ngành, **phân trang 10 dòng/trang**
- ✅ Quản lý bạn đọc (thẻ thư viện), phân trang
- ✅ Mượn/trả sách, trạng thái tự động (Đang mượn → Quá hạn → Đã trả), phân trang
- ✅ **Trang "⚠ Quá hạn"** riêng (`/qua-han/`): xếp theo ngày trễ, badge KHẨN ≥ 7 ngày, hiện SĐT nhắc, nút "Xác nhận đã trả" tại chỗ
- ✅ **Xuất Excel** (`/muon-tra/xuat-excel/`): CSV utf-8-sig mở chuẩn tiếng Việt bằng Excel
- ✅ Trang thống kê dashboard: 4 thẻ số + 2 biểu đồ Chart.js (6 tháng + theo khoa/ngành)

### B. Điểm nhấn AI ✅ (thư viện `library/recommender.py`)
- ✅ Tab "Gợi ý sách" chọn bạn đọc trong combobox, trả về danh sách đề xuất có điểm số + lý do
- ✅ **Lọc cộng tác (collaborative filtering)**: tìm bạn đọc (~12 SV) có lịch sử mượn tương tự qua **cosine similarity** trên vector mượn theo khoa/ngành, hạng sách họ đã mượn
- ✅ **Content-based**: cộng thêm tín hiệu "cùng khoa/ngành với sách đã mượn"
- ✅ Trọng số: `score = 0.7 * điểm cộng tác + 0.3 * điểm content` (chuẩn hoá về thang 0-10)
- ✅ Xử lý cold start: bạn đọc chưa mượn cuốn nào → gợi ý sách phổ biến nhất thư viện

## Cấu trúc dự án

```
do-an-thu-vien/
├── config/          # Cấu hình Django (settings, urls)
├── library/         # App chính: Sách, Bạn đọc, Phiếu mượn
│   ├── models.py    # 4 bảng: Category, Book, Member, Loan
│   ├── views.py     # Xử lý mọi trang + xuất Excel + phân trang
│   ├── recommender.py     # Thuật toán gợi ý AI
│   ├── tests.py           # 19 bài kiểm thử tự động
│   ├── management/commands/seed_demo.py  # Lệnh tạo dữ liệu demo
│   └── templates/library/ # Giao diện các trang
├── docs/            # HƯỚNG_DAN_CAI_DAT, DEMO_BAO_VE, CAU_HOI_PHAN_BIEN
├── backup/thu_vien_dump.sql  # Sao lưu MySQL dữ liệu thật
├── requirements.txt # Danh sách thư viện Python
└── manage.py
```

## Cách chạy

```powershell
cd C:\Users\ntn78\do-an-thu-vien
.\venv\Scripts\Activate.ps1       # kích hoạt môi trường
python manage.py runserver        # mở http://127.0.0.1:8000
```

Tài khoản demo: **admin / admin123** · CSDL MySQL: database `thu_vien`, user `root`, driver PyMySQL (đã khai báo trong `config/__init__.py`).

Chạy 19 bài kiểm thử tự động (tự tạo DB riêng `test_thu_vien`, không ảnh hưởng dữ liệu thật):

```powershell
$env:PYTHONIOENCODING = 'utf-8'
python manage.py test
```

Tạo dữ liệu mẫu (60 phiếu mượn):

```powershell
python manage.py seed_demo
```

## Kế hoạch 4 tháng

| Tháng | Việc cần làm |
|---|---|
| **1** | Chốt đồ án với GVHD, học Django (tutorial blog), xây models + quản lý sách/bạn đọc |
| **2** | Mượn/trả sách + cảnh báo quá hạn, thống kê, dữ liệu mẫu, viết tài liệu phân tích |
| **3** | Phần AI gợi ý sách, tinh chỉnh giao diện front-end (Bootstrap), viết báo cáo chương 1-3 |
| **4** | Viết tiếp chương 4-5 (cài đặt, thử nghiệm, kết luận), chuẩn bị slide, tập phản biện |

## Trả lời hội đồng - ôn nhanh

- *Tại sao dùng Django?* — Framework MVC, có sẵn admin + bảo mật (CSRF, SQL injection), viết bằng Python nên dễ mở rộng phần AI.
- *Thuật toán gợi ý?* — So sánh độ tương đồng giữa lịch sử mượn của bạn đọc (cosine similarity), khuyến nghị sách cùng khoa/ngành hoặc được bạn đọc "tương tự" mượn.
- *Liên hệ thực tế trường?* — Chức năng và danh mục mô phỏng theo Thư viện số MUCE (thuviendientu.muce.edu.vn): phân loại theo khoa/ngành, mục "Giới thiệu sách mới", bạn đọc là sinh viên quản lý theo khoa/lớp.
- *Chuyển sang MySQL?* — Chỉ sửa khối DATABASES trong `config/settings.py` (đã ghi chú sẵn).

## Tài liệu đi kèm (thư mục `docs/`)

| File | Nội dung |
|---|---|
| `HUONG_DAN_CAI_DAT.md` | 6 bước cài đồ án trên máy khác (từ dump.sql) |
| `DEMO_BAO_VE.md` | Kịch bản demo 5 phút 6 bước, kèm lời thoại |
| `CAU_HOI_PHAN_BIEN.md` | 30 câu phản biện + gợi ý trả lời |
