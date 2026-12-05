# Hướng dẫn cài đặt đồ án trên máy khác

Hệ thống quản lý mượn - Trả Thư viện MUCE
(Python 3.11 · Django 5.2 · MySQL 8.0 · Bootstrap 5 · Chart.js)

---

## Bước 0 — Chuẩn bị phần mềm

Cài trước khi bắt đầu (tất cả miễn phí):

| Phần mềm | Link | Ghi chú |
|---|---|---|
| Python 3.11+ | https://www.python.org/downloads/ | Tick chọn **Add python.exe to PATH** khi cài |
| MySQL Server 8.0 | https://dev.mysql.com/downloads/mysql/ | Nhập password `root` tuỳ ý (dưới đây dùng `muce123`) |

## Bước 1 — Lấy mã nguồn

Sao chép toàn bộ thư mục dự án `do-an-thu-vien\` sang máy mới
(có thể bỏ qua `venv\` — sẽ tạo lại nếu chưa có sẵn).

## Bước 2 — Khôi phục cơ sở dữ liệu

Mở Command Prompt / PowerShell:

```powershell
# 1. Tạo database (dùng password root đã đặt lúc cài MySQL)
& "C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe" -u root -pmuce123 -e "CREATE DATABASE IF NOT EXISTS thu_vien CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"

# 2. Nạp dữ liệu từ file backup
& "C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe" -u root -pmuce123 thu_vien < backup\thu_vien_dump.sql
```

## Bước 3 — Cài thư viện Python

```powershell
cd do-an-thu-vien
python -m venv venv                 # tạo môi trường ảo (máy chưa có venv)
.\venv\Scripts\Activate.ps1         # kích hoạt (nếu báo lỗi chạy: Set-ExecutionPolicy -Scope CurrentUser RemoteSigned)
pip install -r requirements.txt     # Django + PyMySQL + ...
```

## Bước 4 — Đổi thông tin MySQL nếu máy khác có password khác

Mở `config\settings.py`, sửa 3 dòng ở khối `DATABASES`:

```python
'HOST': 'localhost',
'NAME': 'thu_vien',
'USER': 'root',
'PASSWORD': 'muce123',   # <-- đổi thành password máy bạn
```

## Bước 5 — Kiểm tra & chạy

```powershell
$env:PYTHONIOENCODING = 'utf-8'      # chỉ cần cho Windows console tiếng Việt
python manage.py check               # "0 issues" là ổn
python manage.py runserver
```

Mở trình duyệt: **http://127.0.0.1:8000**

### Tài khoản quản trị

| Tài khoản | Mật khẩu |
|---|---|
| `admin` | `admin123` |

Cổng cho sinh viên: `http://127.0.0.1:8000/sinh-vien/` (không cần đăng nhập).

## Bước 6 — Các lệnh tiện dụng

| Lệnh | Công dụng |
|---|---|
| `python manage.py test` | Chạy 17 bài kiểm thử tự động (tự tạo DB tạm `test_thu_vien`, không ảnh hưởng dữ liệu) |
| `python manage.py seed_demo` | Nạp lại dữ liệu mẫu MUCE nếu DB trống |
| `python manage.py migrate` | Áp dụng migration (sau khi đổi model) |

## Cấu trúc thư mục chính

```
do-an-thu-vien/
├── config/            # settings (MySQL, ứng dụng)
├── library/
│   ├── models.py      # 4 bảng: Category, Book, Member, Loan
│   ├── views.py       # xử lý mọi trang + xuất Excel
│   ├── recommender.py # thuật toán gợi ý AI
│   ├── tests.py       # 17 bài kiểm thử tự động
│   ├── management/
│   │   └── commands/seed_demo.py   # nạp dữ liệu MUCE
│   └── templates/library/          # giao diện các trang (Django template)
└── backup/
    └── thu_vien_dump.sql           # sao lưu DB dữ liệu thật
```
