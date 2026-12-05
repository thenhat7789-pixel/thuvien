/**
 * Dữ liệu mẫu Thư viện ĐH Xây dựng Miền Trung (MUCE)
 * Chuyển đổi từ seed_demo.py & update_covers.py sang JavaScript thuần.
 */
(function (global) {
  'use strict';

  const CATEGORY_STYLES = {
    'Kỹ thuật xây dựng': { icon: 'bi-bricks', gradient: 'linear-gradient(135deg, #c2410c 0%, #ea580c 100%)', color: '#ea580c' },
    'Công nghệ thông tin': { icon: 'bi-cpu-fill', gradient: 'linear-gradient(135deg, #1d4ed8 0%, #3b82f6 100%)', color: '#2563eb' },
    'Quản trị kinh doanh': { icon: 'bi-briefcase-fill', gradient: 'linear-gradient(135deg, #0f766e 0%, #14b8a6 100%)', color: '#0d9488' },
    'Kế toán': { icon: 'bi-calculator-fill', gradient: 'linear-gradient(135deg, #047857 0%, #10b981 100%)', color: '#059669' },
    'Tài chính - Ngân hàng': { icon: 'bi-bank2', gradient: 'linear-gradient(135deg, #b45309 0%, #f59e0b 100%)', color: '#d97706' },
    'Kiến trúc': { icon: 'bi-compass-fill', gradient: 'linear-gradient(135deg, #6d28d9 0%, #8b5cf6 100%)', color: '#7c3aed' },
    'Cấp thoát nước': { icon: 'bi-droplet-half', gradient: 'linear-gradient(135deg, #0369a1 0%, #0ea5e9 100%)', color: '#0284c7' },
    'Kỹ thuật hạ tầng đô thị': { icon: 'bi-buildings-fill', gradient: 'linear-gradient(135deg, #334155 0%, #64748b 100%)', color: '#475569' },
    'Kỹ thuật XD CT giao thông': { icon: 'bi-signpost-2-fill', gradient: 'linear-gradient(135deg, #b91c1c 0%, #ef4444 100%)', color: '#dc2626' },
    'Cơ - Điện điện tử': { icon: 'bi-lightning-charge-fill', gradient: 'linear-gradient(135deg, #d97706 0%, #fbbf24 100%)', color: '#f59e0b' },
    'Công nghệ ô tô': { icon: 'bi-car-front-fill', gradient: 'linear-gradient(135deg, #374151 0%, #6b7280 100%)', color: '#4b5563' },
    'Khoa cơ bản': { icon: 'bi-diagram-3-fill', gradient: 'linear-gradient(135deg, #4338ca 0%, #6366f1 100%)', color: '#4f46e5' },
    'Kinh tế - Thương mại': { icon: 'bi-shop-window', gradient: 'linear-gradient(135deg, #be185d 0%, #ec4899 100%)', color: '#db2777' },
    'Tài liệu tham khảo khác': { icon: 'bi-bookmark-star-fill', gradient: 'linear-gradient(135deg, #475569 0%, #64748b 100%)', color: '#64748b' },
  };

  const DEFAULT_STYLE = {
    icon: 'bi-book-half',
    gradient: 'linear-gradient(135deg, #4338ca 0%, #3b82f6 100%)',
    color: '#4f46e5',
  };

  const CATEGORIES = [
    { id: 1, name: 'Kỹ thuật xây dựng' },
    { id: 2, name: 'Công nghệ thông tin' },
    { id: 3, name: 'Quản trị kinh doanh' },
    { id: 4, name: 'Kế toán' },
    { id: 5, name: 'Tài chính - Ngân hàng' },
    { id: 6, name: 'Kiến trúc' },
    { id: 7, name: 'Cấp thoát nước' },
    { id: 8, name: 'Kỹ thuật hạ tầng đô thị' },
    { id: 9, name: 'Kỹ thuật XD CT giao thông' },
    { id: 10, name: 'Cơ - Điện điện tử' },
    { id: 11, name: 'Công nghệ ô tô' },
    { id: 12, name: 'Khoa cơ bản' },
    { id: 13, name: 'Kinh tế - Thương mại' },
    { id: 14, name: 'Tài liệu tham khảo khác' },
  ];

  const COVERS = {
    'Giáo trình Kết cấu bê tông cốt thép': 'https://images.unsplash.com/photo-1590381105924-c72589b9ef3f?auto=format&fit=crop&w=400&q=80',
    'Giáo trình Địa chất công trình': 'https://images.unsplash.com/photo-1578328819058-b69f3a3b0f6b?auto=format&fit=crop&w=400&q=80',
    'Giáo trình Vật liệu xây dựng': 'https://images.unsplash.com/photo-1504307651254-35680f356dfd?auto=format&fit=crop&w=400&q=80',
    'Giáo trình Thi công công trình': 'https://images.unsplash.com/photo-1541888946425-d0fbb186f5f7?auto=format&fit=crop&w=400&q=80',
    'Giáo trình Cơ sở dữ liệu': 'https://images.unsplash.com/photo-1544383835-bda2bc66a55d?auto=format&fit=crop&w=400&q=80',
    'Bài giảng Lập trình Python cơ bản': 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?auto=format&fit=crop&w=400&q=80',
    'Giáo trình Cấu trúc dữ liệu và Thuật toán': 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=400&q=80',
    'Học máy thực hành với Python': 'https://images.unsplash.com/photo-1620712943543-bcc4688e7485?auto=format&fit=crop&w=400&q=80',
    'Giáo trình Quản trị học': 'https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?auto=format&fit=crop&w=400&q=80',
    'Quản trị chuỗi cung ứng': 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&w=400&q=80',
    'Cẩm nang Bí quyết quản trị chiến lược': 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=400&q=80',
    'Giáo trình Kế toán tài chính': 'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?auto=format&fit=crop&w=400&q=80',
    'Giáo trình Kế toán quản trị': 'https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=400&q=80',
    'Chuẩn mực kế toán Việt Nam': 'https://images.unsplash.com/photo-1554224154-26032ffc0d07?auto=format&fit=crop&w=400&q=80',
    'Giáo trình Ngân hàng thương mại': 'https://images.unsplash.com/photo-1501167786227-4cba60f6d58f?auto=format&fit=crop&w=400&q=80',
    'Giáo trình Tài chính - Tiền tệ': 'https://images.unsplash.com/photo-1565372195458-9de0b320ef04?auto=format&fit=crop&w=400&q=80',
    'Tài chính doanh nghiệp hiện đại': 'https://images.unsplash.com/photo-1559526324-4b87b5e36e44?auto=format&fit=crop&w=400&q=80',
    'Tập thiết kế điển hình trung tâm dưỡng lão': 'https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=400&q=80',
    'Cẩm nang Thiết kế đô thị thích ứng với nước (WAUD)': 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=400&q=80',
    'Giáo trình Vẽ tái hiện kiến trúc': 'https://images.unsplash.com/photo-1503387762-592deb58ef4e?auto=format&fit=crop&w=400&q=80',
    'Giáo trình Cấp nước': 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=400&q=80',
    'Giáo trình Thoát nước': 'https://images.unsplash.com/photo-1527525443983-6e60c75fff46?auto=format&fit=crop&w=400&q=80',
    'Trắc nghiệm môn Cấp thoát nước': 'https://images.unsplash.com/photo-1584467735815-f778f274e296?auto=format&fit=crop&w=400&q=80',
    'Quy hoạch, quỹ đất và hạ tầng kỹ thuật đô thị': 'https://images.unsplash.com/photo-1477959858617-67f30bc75b82?auto=format&fit=crop&w=400&q=80',
    'Giáo trình Quy hoạch xây dựng đô thị': 'https://images.unsplash.com/photo-1480714378408-67cf0d13bc1b?auto=format&fit=crop&w=400&q=80',
    'Giáo trình Đường ô tô': 'https://images.unsplash.com/photo-1506521781263-d8422e82f27a?auto=format&fit=crop&w=400&q=80',
    'Giáo trình Cầu bê tông cốt thép': 'https://images.unsplash.com/photo-1545459720-aac8509eb02c?auto=format&fit=crop&w=400&q=80',
    'Giáo trình Cơ học kỹ thuật': 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=400&q=80',
    '14 mạch điện cơ bản dùng trong công nghiệp hiện nay': 'https://images.unsplash.com/photo-1517077304055-6e89abbf09b0?auto=format&fit=crop&w=400&q=80',
    'Giáo trình Hệ thống điện thông minh': 'https://images.unsplash.com/photo-1509391365360-2e959784a276?auto=format&fit=crop&w=400&q=80',
    'Giáo trình Cơ sở động cơ đốt trong': 'https://images.unsplash.com/photo-1486006920555-c77dce18193b?auto=format&fit=crop&w=400&q=80',
    'Giáo trình Bảo dưỡng và sửa chữa ô tô': 'https://images.unsplash.com/photo-1619642751034-765dfdf7c58e?auto=format&fit=crop&w=400&q=80',
    'Giáo trình Toán cao cấp 1, 2': 'https://images.unsplash.com/photo-1635070041078-e363dbe005cb?auto=format&fit=crop&w=400&q=80',
    'Giáo trình Vật lý kỹ thuật': 'https://images.unsplash.com/photo-1507668077129-56e32842fceb?auto=format&fit=crop&w=400&q=80',
    'Ngân hàng câu hỏi Cơ lưu chất': 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=400&q=80',
    'Giáo trình Kinh tế vi mô': 'https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?auto=format&fit=crop&w=400&q=80',
    'Giáo trình Quản trị bán hàng': 'https://images.unsplash.com/photo-1556742049-0a67c5574f73?auto=format&fit=crop&w=400&q=80',
    'Cẩm nang Khởi nghiệp': 'https://images.unsplash.com/photo-1519389950473-47ba0277781c?auto=format&fit=crop&w=400&q=80',
    'Giáo trình Tiếng Anh chuyên ngành xây dựng': 'https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?auto=format&fit=crop&w=400&q=80',
  };

  const RAW_BOOKS = [
    [1, 'Giáo trình Kết cấu bê tông cốt thép', 'GS. TS. Nguyễn Tiến Ngài', 'NXB Xây dựng', 2018, 8],
    [1, 'Giáo trình Địa chất công trình', 'GS. TS. Trần Quang Tiến', 'NXB Xây dựng', 2016, 6],
    [1, 'Giáo trình Vật liệu xây dựng', 'GS. TS. Trần Mỗi', 'NXB Xây dựng', 2014, 7],
    [1, 'Giáo trình Thi công công trình', 'GS. TS. Phạm Vịnh', 'NXB Xây dựng', 2015, 5],
    [2, 'Giáo trình Cơ sở dữ liệu', 'TS. Trần Thị Thanh Bình', 'NXB Khoa học TN-XH', 2020, 9],
    [2, 'Bài giảng Lập trình Python cơ bản', 'Khoa KTCN - MUCE', 'Bài giảng MUCE', 2024, 10],
    [2, 'Giáo trình Cấu trúc dữ liệu và Thuật toán', 'TS. Lê Bá Long', 'NXB ĐH Cần Thơ', 2019, 8],
    [2, 'Học máy thực hành với Python', 'Aurélien Géron', 'NXB Kim Đồng', 2022, 6],
    [3, 'Giáo trình Quản trị học', 'GS. Nguyễn Thị Liên Diệp', 'NXB ĐH Kinh tế TP.HCM', 2017, 7],
    [3, 'Quản trị chuỗi cung ứng', 'ThS. Nguyễn Bình Phương Duy', 'NXB Lao động', 2024, 5],
    [3, 'Cẩm nang Bí quyết quản trị chiến lược', 'Phạm Ngọc Anh', 'NXB Lao động', 2026, 4],
    [4, 'Giáo trình Kế toán tài chính', 'GS. TS. Trần Thị Mộc', 'NXB Lao động', 2016, 8],
    [4, 'Giáo trình Kế toán quản trị', 'PGS. TS. Đào Thị Thu Giang', 'NXB ĐH Kinh tế Quốc dân', 2019, 6],
    [4, 'Chuẩn mực kế toán Việt Nam', 'Bộ Tài chính', 'NXB Tài chính', 2020, 5],
    [5, 'Giáo trình Ngân hàng thương mại', 'TS. Đoàn Thanh Tùng', 'NXB ĐH Kinh tế Quốc dân', 2018, 6],
    [5, 'Giáo trình Tài chính - Tiền tệ', 'TS. Văn Đức Thanh', 'NXB ĐH Kinh tế Quốc dân', 2021, 7],
    [5, 'Tài chính doanh nghiệp hiện đại', 'PGS. TS. Nguyễn Minh Kiều', 'NXB Lao động', 2015, 5],
    [6, 'Tập thiết kế điển hình trung tâm dưỡng lão', 'TS. CKTS. Đinh Quang Tam', 'Bài giảng MUCE', 2021, 1],
    [6, 'Cẩm nang Thiết kế đô thị thích ứng với nước (WAUD)', 'Bộ Xây dựng', 'NXB Xây dựng', 2023, 5],
    [6, 'Giáo trình Vẽ tái hiện kiến trúc', 'GS. Nguyễn Văn Tất', 'NXB Xây dựng', 2012, 6],
    [7, 'Giáo trình Cấp nước', 'GS. TS. Lê Diên Hy', 'NXB Xây dựng', 2013, 6],
    [7, 'Giáo trình Thoát nước', 'PGS. TS. Trần Anh Lương', 'NXB Xây dựng', 2013, 5],
    [7, 'Trắc nghiệm môn Cấp thoát nước', 'Khoa Xây dựng - MUCE', 'Bài giảng MUCE', 2025, 8],
    [8, 'Quy hoạch, quỹ đất và hạ tầng kỹ thuật đô thị', 'PGS. TS. Nguyễn Thế Đương', 'NXB Xây dựng', 2016, 5],
    [8, 'Giáo trình Quy hoạch xây dựng đô thị', 'PGS. TS. Đào Ngọc Nghiễm', 'NXB Xây dựng', 2014, 6],
    [9, 'Giáo trình Đường ô tô', 'GS. TS. Bùi Xuân Cầu', 'NXB Giao thông vận tải', 2015, 6],
    [9, 'Giáo trình Cầu bê tông cốt thép', 'GS. TS. Nguyễn Tiến Nghi', 'NXB Giao thông vận tải', 2016, 5],
    [10, 'Giáo trình Cơ học kỹ thuật', 'PGS. TS. Nguyễn Văn Hải', 'NXB ĐH Xây dựng Hà Nội', 2013, 7],
    [10, '14 mạch điện cơ bản dùng trong công nghiệp hiện nay', 'Tập thể giảng viên', 'Bài giảng MUCE', 2026, 8],
    [10, 'Giáo trình Hệ thống điện thông minh', 'TS. Ngô Đình Cường', 'NXB Khoa học TN-XH', 2024, 5],
    [11, 'Giáo trình Cơ sở động cơ đốt trong', 'TS. Nguyễn Trí Hiếu', 'NXB ĐH Nông Lâm', 2017, 6],
    [11, 'Giáo trình Bảo dưỡng và sửa chữa ô tô', 'Tập thể giảng viên KKTÔ', 'NXB Khoa học TN-XH', 2019, 5],
    [12, 'Giáo trình Toán cao cấp 1, 2', 'GS. Nguyễn Đình Huy', 'NXB ĐH Xây dựng Hà Nội', 2018, 10],
    [12, 'Giáo trình Vật lý kỹ thuật', 'PGS. TS. Trần Văn Bo', 'NXB ĐH Sư phạm KTHH', 2015, 8],
    [12, 'Ngân hàng câu hỏi Cơ lưu chất', 'Khoa KHCB - MUCE', 'Bài giảng MUCE', 2026, 7],
    [13, 'Giáo trình Kinh tế vi mô', 'GS. Nguyễn Đình Tứ', 'NXB ĐH Kinh tế Quốc dân', 2016, 7],
    [13, 'Giáo trình Quản trị bán hàng', 'TS. Nguyễn Thành Trung', 'NXB Lao động', 2019, 6],
    [14, 'Cẩm nang Khởi nghiệp', 'Phạm Ngọc Anh', 'NXB Công thương', 2026, 6],
    [14, 'Giáo trình Tiếng Anh chuyên ngành xây dựng', 'ThS. Ngô Hồng Châu', 'NXB ĐH Công đoàn', 2022, 9],
  ];

  const FACULTY_CHOICES = [
    'Khoa Xây dựng',
    'Khoa Kiến trúc',
    'Khoa Kỹ thuật công nghệ',
    'Khoa Kinh tế',
    'Khoa Khoa học cơ bản',
  ];

  const RAW_MEMBERS = [
    ['SV20990101', 'Nguyễn Văn An', 'Khoa Kỹ thuật công nghệ', 'CNTT 47A', '0912345601', 'sv101@muce.edu.vn'],
    ['SV20990102', 'Trần Thị Bình', 'Khoa Kỹ thuật công nghệ', 'CNTT 47B', '0912345602', 'sv102@muce.edu.vn'],
    ['SV20990103', 'Lê Quốc Cường', 'Khoa Xây dựng', 'XD 47A', '0912345603', 'sv103@muce.edu.vn'],
    ['SV20990104', 'Phạm Mỹ Duyên', 'Khoa Kinh tế', 'KH 47A', '0912345604', 'sv104@muce.edu.vn'],
    ['SV20990105', 'Hoàng Minh Đức', 'Khoa Xây dựng', 'XD 47B', '0912345605', 'sv105@muce.edu.vn'],
    ['SV20990106', 'Vũ Thu Hà', 'Khoa Kiến trúc', 'KT 47A', '0912345606', 'sv106@muce.edu.vn'],
    ['SV20990107', 'Đặng Gia Huy', 'Khoa Kỹ thuật công nghệ', 'CNTT 47A', '0912345607', 'sv107@muce.edu.vn'],
    ['SV20990108', 'Bùi Ngọc Lan', 'Khoa Kinh tế', 'QKD 47A', '0912345608', 'sv108@muce.edu.vn'],
    ['SV20990109', 'Tạ Trung Kiên', 'Khoa Xây dựng', 'XDCTGT 47A', '0912345609', 'sv109@muce.edu.vn'],
    ['SV20990110', 'Đinh Bảo Trâm', 'Khoa Kiến trúc', 'KTN 47A', '0912345610', 'sv110@muce.edu.vn'],
    ['SV20990111', 'Ngô Thành Đạt', 'Khoa Kỹ thuật công nghệ', 'OT 47A', '0912345611', 'sv111@muce.edu.vn'],
    ['SV20990112', 'Đỗ Khánh Linh', 'Khoa Khoa học cơ bản', 'CB 47A', '0912345612', 'sv112@muce.edu.vn'],
  ];

  function toISODate(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function addDays(isoDate, days) {
    const parts = isoDate.split('-').map(Number);
    const dt = new Date(parts[0], parts[1] - 1, parts[2]);
    dt.setDate(dt.getDate() + days);
    return toISODate(dt);
  }

  function buildSeedData() {
    const today = toISODate(new Date());

    const categories = CATEGORIES.map((c) => ({ ...c }));

    const books = RAW_BOOKS.map((row, index) => {
      const [categoryId, title, author, publisher, year, quantity] = row;
      const code = `TL${String(index + 1).padStart(4, '0')}`;
      return {
        id: index + 1,
        code,
        title,
        author,
        categoryId,
        publisher,
        year,
        quantity,
        available: quantity,
        description: '',
        coverUrl: COVERS[title] || '',
        createdAt: addDays(today, -(190 - index * 2)),
      };
    });

    const members = RAW_MEMBERS.map((row, index) => ({
      id: index + 1,
      code: row[0],
      name: row[1],
      faculty: row[2],
      className: row[3],
      phone: row[4],
      email: row[5],
      address: '195 Hà Huy Tập, Đắk Lắk',
      joinedAt: addDays(today, -(200 - index * 5)),
    }));

    // 60 phiếu mượn mô phỏng thực tế 6 tháng gần nhất + nhóm sở thích theo ngành để AI gợi ý chuẩn
    // Tuple: [bookId, memberId, daysAgoBorrowed, returned]
    const loanSpecs = [
      // SV 1 & 2 & 7: nhóm CNTT + Khoa cơ bản (để AI Collaborative Filtering hoạt động rõ)
      [5, 1, 160, true], [6, 1, 140, true], [7, 1, 110, true], [33, 1, 80, true], [5, 1, 10, false],
      [5, 2, 155, true], [6, 2, 120, true], [8, 2, 95, true], [33, 2, 60, true], [39, 2, 5, false],
      [6, 7, 145, true], [7, 7, 100, true], [8, 7, 50, true], [34, 7, 25, false], // quá hạn > 7 ngày

      // SV 3 & 5 & 9: nhóm Xây dựng + Giao thông + Cấp thoát nước
      [1, 3, 165, true], [2, 3, 135, true], [3, 3, 105, true], [21, 3, 70, true], [4, 3, 22, false], // quá hạn
      [1, 5, 150, true], [3, 5, 115, true], [4, 5, 85, true], [26, 5, 45, true], [2, 5, 6, false],
      [26, 9, 130, true], [27, 9, 90, true], [1, 9, 55, true], [22, 9, 18, false], // quá hạn 4 ngày

      // SV 4 & 8: nhóm Kinh tế - Kế toán - Quản trị
      [9, 4, 158, true], [12, 4, 128, true], [15, 4, 88, true], [36, 4, 48, true], [16, 4, 8, false],
      [9, 8, 148, true], [10, 8, 112, true], [11, 8, 75, true], [13, 8, 40, true], [37, 8, 12, false],

      // SV 6 & 10: nhóm Kiến trúc + Hạ tầng đô thị
      [18, 6, 152, true], [19, 6, 118, true], [20, 6, 78, true], [24, 6, 38, true], [18, 6, 7, false],
      [19, 10, 142, true], [20, 10, 98, true], [24, 10, 62, true], [21, 10, 28, false], // quá hạn

      // SV 11: Cơ điện & Ô tô
      [28, 11, 138, true], [29, 11, 92, true], [31, 11, 52, true], [32, 11, 16, false], // quá hạn 2 ngày

      // SV 12: Bạn đọc mới chưa mượn cuốn nào nhiều? Để vài phiếu gần đây hoặc giữ SV12 mới hoàn toàn để test cold start!
      // Giữ SV12 (Đỗ Khánh Linh) chưa có phiếu mượn nào để test Cold Start trên tab Gợi ý AI!

      // Thêm các phiếu trong 6 tháng để biểu đồ đầy đặn (tổng 60 phiếu)
      [5, 3, 170, true], [14, 4, 162, true], [17, 8, 154, true], [23, 5, 146, true],
      [25, 6, 132, true], [28, 1, 124, true], [30, 11, 114, true], [34, 3, 102, true],
      [35, 5, 86, true],
    ];

    const loans = loanSpecs.map((spec, idx) => {
      const [bookId, memberId, daysAgo, returned] = spec;
      const borrowDate = addDays(today, -daysAgo);
      const dueDate = addDays(borrowDate, 14);
      let returnDate = null;
      let status = 'BORROWING';
      if (returned) {
        returnDate = addDays(borrowDate, Math.min(12, Math.max(2, daysAgo - 1)));
        status = 'RETURNED';
      } else {
        if (today > dueDate) {
          status = 'OVERDUE';
        }
        const book = books.find((b) => b.id === bookId);
        if (book && book.available > 0) {
          book.available -= 1;
        }
      }
      return {
        id: idx + 1,
        bookId,
        memberId,
        borrowDate,
        dueDate,
        returnDate,
        status,
      };
    });

    return {
      categories,
      books,
      members,
      loans,
      reservations: [],
      nextIds: {
        category: categories.length + 1,
        book: books.length + 1,
        member: members.length + 1,
        loan: loans.length + 1,
        reservation: 1,
      },
    };
  }

  function getCategoryStyle(categoryName) {
    return CATEGORY_STYLES[categoryName] || DEFAULT_STYLE;
  }

  global.MuceData = {
    CATEGORY_STYLES,
    FACULTY_CHOICES,
    buildSeedData,
    getCategoryStyle,
    toISODate,
    addDays,
  };
})(window);
