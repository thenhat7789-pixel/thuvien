/**
 * Render giao diện HTML cho toàn bộ các trang của Thư viện MUCE.
 */
(function (global) {
  'use strict';

  const PER_PAGE = 10;

  function esc(val) {
    return String(val === null || val === undefined ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatDateVN(iso) {
    if (!iso) return '—';
    const parts = iso.split('-');
    if (parts.length !== 3) return esc(iso);
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }

  function daysBetween(olderISO, newerISO) {
    const [y1, m1, d1] = olderISO.split('-').map(Number);
    const [y2, m2, d2] = newerISO.split('-').map(Number);
    const t1 = Date.UTC(y1, m1 - 1, d1);
    const t2 = Date.UTC(y2, m2 - 1, d2);
    return Math.floor((t2 - t1) / 86400000);
  }

  function bookThumbHtml(book, catName) {
    const style = global.MuceData.getCategoryStyle(catName);
    const fallback = `<div class="book-thumb-fallback" style="background: ${style.gradient};"><i class="bi ${style.icon} fs-5"></i></div>`;
    if (book.coverUrl) {
      return `
        <div class="book-thumb-3d">
          <img src="${esc(book.coverUrl)}" alt="${esc(book.title)}" loading="lazy"
               onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">
          <div class="book-thumb-fallback" style="display:none; background: ${style.gradient};">
            <i class="bi ${style.icon} fs-5"></i>
          </div>
        </div>
      `;
    }
    return `<div class="book-thumb-3d">${fallback}</div>`;
  }

  function paginate(items, page, perPage = PER_PAGE) {
    const total = items.length;
    const totalPages = Math.max(1, Math.ceil(total / perPage));
    const current = Math.min(Math.max(1, Number(page) || 1), totalPages);
    const start = (current - 1) * perPage;
    return {
      items: items.slice(start, start + perPage),
      page: current,
      totalPages,
      total,
    };
  }

  function paginationHtml(pageInfo, onPagePrefix) {
    if (pageInfo.totalPages <= 1) return '';
    const { page, totalPages } = pageInfo;
    const pages = [];
    for (let p = 1; p <= totalPages; p++) {
      pages.push(`
        <li class="page-item ${p === page ? 'active' : ''}">
          <button type="button" class="page-link" data-page-target="${esc(onPagePrefix)}" data-page="${p}">${p}</button>
        </li>
      `);
    }
    return `
      <nav aria-label="Phân trang" class="mt-4 d-flex justify-content-between align-items-center flex-wrap gap-2">
        <div class="small text-muted">Trang <b>${page}</b> / ${totalPages} (tổng ${pageInfo.total} dòng)</div>
        <ul class="pagination mb-0">
          <li class="page-item ${page <= 1 ? 'disabled' : ''}">
            <button type="button" class="page-link" data-page-target="${esc(onPagePrefix)}" data-page="${page - 1}">&laquo; Trước</button>
          </li>
          ${pages.join('')}
          <li class="page-item ${page >= totalPages ? 'disabled' : ''}">
            <button type="button" class="page-link" data-page-target="${esc(onPagePrefix)}" data-page="${page + 1}">Sau &raquo;</button>
          </li>
        </ul>
      </nav>
    `;
  }

  function rankBadgeStyle(rank) {
    if (rank === 1) return 'background: #fef3c7; color: #b45309;';
    if (rank === 2) return 'background: #f1f5f9; color: #475569;';
    if (rank === 3) return 'background: #ffedd5; color: #c2410c;';
    return 'background: #f8fafc; color: #94a3b8;';
  }

  function renderQrSvg(text, label) {
    let svgHtml = '';
    if (typeof global.qrcode === 'function') {
      try {
        const qr = global.qrcode(0, 'M');
        qr.addData(String(text));
        qr.make();
        svgHtml = qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
      } catch (e) {
        svgHtml = '';
      }
    }
    if (!svgHtml) {
      svgHtml = `
        <div class="p-3 bg-light rounded border text-center font-monospace small fw-bold">
          <i class="bi bi-qr-code fs-1 d-block text-primary mb-1"></i>
          ${esc(text)}
        </div>
      `;
    }
    return `
      <div class="qr-box">
        ${svgHtml}
        <div class="small font-monospace fw-bold text-dark mt-2">${esc(label || text)}</div>
      </div>
    `;
  }

  function bookModalCoverHtml(book, catName) {
    const style = global.MuceData.getCategoryStyle(catName);
    const fallback = `<div class="w-100 h-100 d-flex align-items-center justify-content-center text-white" style="background: ${style.gradient};"><i class="bi ${style.icon}" style="font-size: 3.5rem;"></i></div>`;
    if (book.coverUrl) {
      return `
        <div class="book-cover-modal">
          <img src="${esc(book.coverUrl)}" alt="${esc(book.title)}"
               onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">
          <div class="w-100 h-100 align-items-center justify-content-center text-white" style="display:none; background: ${style.gradient};">
            <i class="bi ${style.icon}" style="font-size: 3.5rem;"></i>
          </div>
        </div>
      `;
    }
    return `<div class="book-cover-modal">${fallback}</div>`;
  }

  // ---------- 1. Login / Register (OTP) / Reset Password ----------
  function renderLogin(opts) {
    const o = typeof opts === 'string' ? { error: opts } : (opts || {});
    const tab = o.tab || 'login';
    const errorMsg = o.error || '';
    const successMsg = o.success || '';
    const isFile = global.MuceFirebase && global.MuceFirebase.isFileProtocol();
    const fbReady = global.MuceFirebase && global.MuceFirebase.isAvailable();
    const pendingOtp = global.MuceFirebase && global.MuceFirebase.getPendingOtp ? global.MuceFirebase.getPendingOtp() : null;
    const emailJsReady = global.MuceFirebase && global.MuceFirebase.hasEmailJsConfigured ? global.MuceFirebase.hasEmailJsConfigured() : false;
    const regVals = o.values || {};

    return `
      <div class="row justify-content-center mt-2 mt-md-3 fade-in-view">
        <div class="col-md-7 col-lg-5">
          <div class="text-center mb-4">
            <div class="d-inline-flex align-items-center justify-content-center rounded-4 mb-3"
                 style="width: 68px; height: 68px; background: linear-gradient(135deg, #1e1b4b, #4338ca); color: white; font-size: 2rem; box-shadow: var(--shadow-md);">
              <i class="bi bi-book-half"></i>
            </div>
            <h3 class="fw-bold text-dark mb-1">Cổng Thư viện số MUCE</h3>
            <p class="text-muted small">Đăng nhập chung cho Sinh viên &amp; Cán bộ · Chỉ dùng email <b>@muce.edu.vn</b></p>
          </div>

          <div class="card shadow-lg border-0" style="border-radius: var(--radius-lg);">
            <div class="card-body p-4 p-md-5">
              ${isFile ? `
                <div class="alert alert-warning py-2 px-3 mb-3 small">
                  <i class="bi bi-exclamation-triangle-fill"></i>
                  Bạn đang mở qua <code>file://</code>. Để dùng đầy đủ Firebase Auth &amp; Google Sign-In, hãy mở qua <code>http://127.0.0.1:5500</code> (hoặc bấm F5 trong VS Code).
                </div>
              ` : ''}

              ${errorMsg ? `
                <div class="alert alert-danger py-2 px-3 mb-3 small">
                  <i class="bi bi-exclamation-circle-fill"></i> ${esc(errorMsg)}
                </div>
              ` : ''}

              ${successMsg ? `
                <div class="alert alert-success py-2 px-3 mb-3 small">
                  <i class="bi bi-check-circle-fill"></i> ${esc(successMsg)}
                </div>
              ` : ''}

              <ul class="nav nav-pills nav-fill mb-4 gap-2">
                <li class="nav-item">
                  <button type="button" class="nav-link ${tab === 'login' ? 'active' : ''}" data-auth-tab="login">Đăng nhập</button>
                </li>
                <li class="nav-item">
                  <button type="button" class="nav-link ${tab === 'register' ? 'active' : ''}" data-auth-tab="register">Đăng ký (OTP)</button>
                </li>
                <li class="nav-item">
                  <button type="button" class="nav-link ${tab === 'reset' ? 'active' : ''}" data-auth-tab="reset">Quên MK</button>
                </li>
              </ul>

              ${tab === 'login' ? `
                <form id="loginForm">
                  <div class="mb-3">
                    <label class="form-label" for="loginUsername">
                      <i class="bi bi-envelope text-primary me-1"></i> Email MUCE (<code>@muce.edu.vn</code>) <span class="text-danger">*</span>
                    </label>
                    <input class="form-control" id="loginUsername" type="email" name="username"
                           value="${esc(regVals.username || '')}"
                           placeholder="sv_hoac_canbo@muce.edu.vn"
                           pattern="[^\\s@]+@muce\\.edu\\.vn"
                           title="Chỉ chấp nhận email có đuôi @muce.edu.vn" autofocus required>
                  </div>

                  <div class="mb-4">
                    <label class="form-label" for="loginPassword">
                      <i class="bi bi-key text-primary me-1"></i> Mật khẩu <span class="text-danger">*</span>
                    </label>
                    <input class="form-control" id="loginPassword" type="password" name="password" placeholder="Nhập mật khẩu..." required>
                  </div>

                  <button class="btn btn-primary w-100 py-2 fs-6 mb-2" type="submit">
                    <i class="bi bi-box-arrow-in-right me-1"></i> Đăng nhập hệ thống
                  </button>
                </form>

                ${fbReady ? `
                  <button type="button" class="btn btn-outline-danger w-100 py-2 mt-2" id="btnGoogleLogin">
                    <i class="bi bi-google me-1"></i> Đăng nhập bằng Google (@muce.edu.vn)
                  </button>
                ` : ''}
              ` : tab === 'register' ? (pendingOtp ? `
                <div class="p-3 rounded-3 mb-3 small" style="background: #eef2ff; border: 1px solid #c7d2fe;">
                  <div class="fw-bold text-primary mb-1"><i class="bi bi-shield-check me-1"></i> Bước 2/2: Xác nhận mã OTP</div>
                  <div class="text-muted">Đang xác thực cho email: <b class="text-dark">${esc(pendingOtp.email)}</b></div>
                  ${pendingOtp.sentMode === 'simulated' ? `
                    <div class="mt-2 p-2 rounded bg-white border text-center">
                      <span class="small text-muted">Mã OTP mô phỏng (chưa gắn EmailJS):</span>
                      <div class="fs-4 fw-bold font-monospace text-primary">${esc(pendingOtp.otp)}</div>
                    </div>
                  ` : `
                    <div class="mt-1 text-success fw-semibold">Mã OTP 6 số đã được gửi tới hộp thư ${esc(pendingOtp.email)}.</div>
                  `}
                </div>

                <form id="firebaseVerifyOtpForm">
                  <div class="mb-3">
                    <label class="form-label"><i class="bi bi-123 text-primary me-1"></i> Nhập mã OTP (6 chữ số) <span class="text-danger">*</span></label>
                    <input class="form-control text-center fs-5 font-monospace" name="otp" maxlength="6" inputmode="numeric" pattern="\\d{6}" placeholder="______" autofocus required>
                  </div>
                  <button class="btn btn-primary w-100 py-2 fs-6 mb-2" type="submit">
                    <i class="bi bi-check2-circle me-1"></i> Xác nhận OTP &amp; Đăng ký
                  </button>
                </form>

                <div class="d-flex justify-content-between align-items-center mt-2">
                  <button type="button" class="btn btn-sm btn-outline-secondary" id="btnCancelOtp">
                    <i class="bi bi-arrow-left"></i> Đổi thông tin
                  </button>
                  <button type="button" class="btn btn-sm btn-outline-primary" id="btnResendOtp">
                    <i class="bi bi-arrow-repeat"></i> Gửi lại OTP
                  </button>
                </div>
              ` : `
                <div class="alert alert-info py-2 px-3 small mb-3">
                  <i class="bi bi-mortarboard-fill"></i>
                  <span>Đăng ký dành cho <b>Sinh viên MUCE</b>. Quyền Cán bộ / Quản trị viên do Quản trị viên cấp trong hệ thống.</span>
                </div>
                <form id="firebaseRegisterForm">
                  <div class="row g-2 mb-3">
                    <div class="col-md-5">
                      <label class="form-label"><i class="bi bi-upc-scan text-primary me-1"></i> Mã SV <span class="text-danger">*</span></label>
                      <input class="form-control" name="studentCode" value="${esc(regVals.studentCode || '')}" placeholder="SV20990101" required>
                    </div>
                    <div class="col-md-7">
                      <label class="form-label"><i class="bi bi-person text-primary me-1"></i> Họ và tên <span class="text-danger">*</span></label>
                      <input class="form-control" name="name" value="${esc(regVals.name || '')}" placeholder="Nguyễn Văn A" required>
                    </div>
                  </div>
                  <div class="row g-2 mb-3">
                    <div class="col-md-7">
                      <label class="form-label"><i class="bi bi-building text-primary me-1"></i> Khoa <span class="text-danger">*</span></label>
                      <select class="form-select" name="faculty" required>
                        <option value="">-- Chọn khoa --</option>
                        ${global.MuceData.FACULTY_CHOICES.map((f) => `
                          <option value="${esc(f)}" ${regVals.faculty === f ? 'selected' : ''}>${esc(f)}</option>
                        `).join('')}
                      </select>
                    </div>
                    <div class="col-md-5">
                      <label class="form-label"><i class="bi bi-people text-primary me-1"></i> Lớp <span class="text-danger">*</span></label>
                      <input class="form-control" name="className" value="${esc(regVals.className || '')}" placeholder="CNTT 47A" required>
                    </div>
                  </div>
                  <div class="mb-3">
                    <label class="form-label"><i class="bi bi-telephone text-primary me-1"></i> Số điện thoại</label>
                    <input class="form-control" name="phone" value="${esc(regVals.phone || '')}" placeholder="09xxxxxxxx (tuỳ chọn)">
                  </div>
                  <div class="mb-3">
                    <label class="form-label"><i class="bi bi-envelope text-primary me-1"></i> Email MUCE (<code>@muce.edu.vn</code>) <span class="text-danger">*</span></label>
                    <input class="form-control" type="email" name="email" value="${esc(regVals.email || '')}"
                           placeholder="sv20990101@muce.edu.vn"
                           pattern="[^\\s@]+@muce\\.edu\\.vn"
                           title="Chỉ chấp nhận email có đuôi @muce.edu.vn" required>
                  </div>
                  <div class="mb-3">
                    <label class="form-label"><i class="bi bi-key text-primary me-1"></i> Mật khẩu (≥ 6 ký tự) <span class="text-danger">*</span></label>
                    <input class="form-control" type="password" name="password" minlength="6" required>
                  </div>
                  <button class="btn btn-primary w-100 py-2 fs-6" type="submit">
                    <i class="bi bi-send-check me-1"></i> Gửi mã OTP xác nhận
                  </button>
                </form>

                <div class="text-center mt-3">
                  <button type="button" class="btn btn-sm btn-link text-decoration-none p-0" id="btnOpenEmailJsConfig">
                    <i class="bi bi-gear"></i> ${emailJsReady ? 'Đã bật gửi OTP thật qua EmailJS (Chỉnh sửa)' : 'Cấu hình EmailJS để gửi OTP qua email thật'}
                  </button>
                </div>
              `) : `
                <form id="firebaseResetForm">
                  <div class="mb-3">
                    <label class="form-label"><i class="bi bi-envelope text-primary me-1"></i> Email MUCE đã đăng ký (<code>@muce.edu.vn</code>) <span class="text-danger">*</span></label>
                    <input class="form-control" type="email" name="email"
                           placeholder="ten_can_bo@muce.edu.vn"
                           pattern="[^\\s@]+@muce\\.edu\\.vn"
                           title="Chỉ hỗ trợ khôi phục email có đuôi @muce.edu.vn" required>
                    <small class="text-muted d-block mt-1">Firebase sẽ gửi trực tiếp liên kết đặt lại mật khẩu vào hộp thư <b>@muce.edu.vn</b> của bạn.</small>
                  </div>
                  <button class="btn btn-primary w-100 py-2 fs-6" type="submit">
                    <i class="bi bi-send me-1"></i> Gửi mail khôi phục mật khẩu
                  </button>
                </form>
              `}

              <div class="p-3 rounded-3 mt-4 text-center" style="background: #f8fafc; border: 1px dashed var(--border-color);">
                <div class="small text-muted mb-1"><i class="bi bi-info-circle text-primary me-1"></i> Dùng thử offline (không cần Firebase):</div>
                <button type="button" class="btn btn-sm btn-outline-primary" id="btnQuickDemoLogin">
                  <i class="bi bi-lightning-charge"></i> Đăng nhập Demo Quản trị viên
                </button>
              </div>

              <div class="text-center mt-4 pt-3 border-top">
                <a href="#student-register" class="small text-decoration-none text-muted">
                  <i class="bi bi-mortarboard me-1"></i> Mượn nhanh không cần tài khoản? <b>Khai báo thẻ SV</b>
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // ---------- 2. Dashboard ----------
  function renderDashboard(state) {
    const today = global.MuceStore.todayISO();
    const monthPrefix = today.slice(0, 7);
    const catMap = global.MuceStore.getCategoryMap(state);
    const bookMap = global.MuceStore.getBookMap(state);
    const memberMap = global.MuceStore.getMemberMap(state);

    const totalBooks = state.books.length;
    const totalMembers = state.members.length;
    const borrowing = state.loans.filter((l) => l.status === 'BORROWING' || l.status === 'OVERDUE').length;
    const overdue = state.loans.filter((l) => !l.returnDate && l.dueDate && l.dueDate < today).length;
    const loansThisMonth = state.loans.filter((l) => l.borrowDate && l.borrowDate.startsWith(monthPrefix)).length;

    // Top 5 sách & Top 5 bạn đọc tích cực
    const bookCounts = new Map();
    const memberCounts = new Map();
    const catCounts = new Map();
    const monthCounts = new Map();

    for (const loan of state.loans) {
      bookCounts.set(loan.bookId, (bookCounts.get(loan.bookId) || 0) + 1);
      memberCounts.set(loan.memberId, (memberCounts.get(loan.memberId) || 0) + 1);
      const book = bookMap.get(loan.bookId);
      if (book) {
        const catName = catMap.get(book.categoryId)?.name || 'Khác';
        catCounts.set(catName, (catCounts.get(catName) || 0) + 1);
      }
      if (loan.borrowDate) {
        const ym = loan.borrowDate.slice(0, 7);
        monthCounts.set(ym, (monthCounts.get(ym) || 0) + 1);
      }
    }

    const topBooks = [...bookCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([bookId, times]) => ({
        bookId,
        title: bookMap.get(bookId)?.title || '—',
        times,
      }));

    const topMembers = [...memberCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([memberId, times]) => {
        const m = memberMap.get(memberId);
        return {
          memberId,
          name: m?.name || '—',
          code: m?.code || '',
          className: m?.className || m?.faculty || '—',
          times,
        };
      });

    const byCat = [...catCounts.entries()].sort((a, b) => b[1] - a[1]);

    // 6 tháng gần nhất
    const sortedMonths = [...monthCounts.keys()].sort().slice(-6);
    const chartMonthly = {
      labels: sortedMonths.map((ym) => `${ym.slice(5, 7)}/${ym.slice(0, 4)}`),
      data: sortedMonths.map((ym) => monthCounts.get(ym)),
    };
    const chartCat = {
      labels: byCat.map((r) => r[0]),
      data: byCat.map((r) => r[1]),
    };

    const newBooks = [...state.books].sort((a, b) => b.id - a.id).slice(0, 5);

    const html = `
      <div class="fade-in-view">
        <div class="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3 mb-4">
          <div>
            <h2 class="page-title">Bảng điều khiển Thư viện</h2>
            <p class="page-subtitle">Tổng quan hoạt động mượn - trả và thống kê tài liệu số Thư viện MUCE</p>
          </div>
          <div class="d-flex gap-2 flex-wrap">
            <a class="btn btn-outline-primary" href="#recommend">
              <i class="bi bi-stars text-warning"></i> Khám phá Gợi ý AI
            </a>
            <a class="btn btn-primary" href="#loans/new">
              <i class="bi bi-plus-circle"></i> Tạo phiếu mượn
            </a>
          </div>
        </div>

        <div class="row g-3 mb-4">
          <div class="col-sm-6 col-xl-3">
            <div class="stat-card card-hover">
              <div class="d-flex justify-content-between align-items-start">
                <div>
                  <div class="stat-label">Tổng đầu tài liệu</div>
                  <div class="stat-value text-indigo mt-1">${totalBooks}</div>
                  <span class="badge badge-soft-primary mt-2">
                    <i class="bi bi-journal-check"></i> Đang quản lý
                  </span>
                </div>
                <div class="stat-icon" style="background: #eef2ff; color: #4f46e5;">
                  <i class="bi bi-book"></i>
                </div>
              </div>
            </div>
          </div>

          <div class="col-sm-6 col-xl-3">
            <div class="stat-card card-hover">
              <div class="d-flex justify-content-between align-items-start">
                <div>
                  <div class="stat-label">Tổng thẻ bạn đọc</div>
                  <div class="stat-value mt-1">${totalMembers}</div>
                  <span class="badge badge-soft-info mt-2">
                    <i class="bi bi-mortarboard"></i> Sinh viên &amp; GV
                  </span>
                </div>
                <div class="stat-icon" style="background: #f0fdfa; color: #0d9488;">
                  <i class="bi bi-person-vcard"></i>
                </div>
              </div>
            </div>
          </div>

          <div class="col-sm-6 col-xl-3">
            <div class="stat-card card-hover">
              <div class="d-flex justify-content-between align-items-start">
                <div>
                  <div class="stat-label">Đang mượn đọc</div>
                  <div class="stat-value text-primary mt-1">${borrowing}</div>
                  <span class="badge badge-soft-warning mt-2">
                    <i class="bi bi-arrow-repeat"></i> ${loansThisMonth} lượt trong tháng
                  </span>
                </div>
                <div class="stat-icon" style="background: #eff6ff; color: #2563eb;">
                  <i class="bi bi-journal-arrow-up"></i>
                </div>
              </div>
            </div>
          </div>

          <div class="col-sm-6 col-xl-3">
            <div class="stat-card card-hover">
              <div class="d-flex justify-content-between align-items-start">
                <div>
                  <div class="stat-label">Tài liệu quá hạn</div>
                  <div class="stat-value text-danger mt-1">${overdue}</div>
                  ${overdue > 0 ? `
                    <a href="#overdue" class="badge badge-soft-danger text-decoration-none mt-2">
                      <i class="bi bi-exclamation-octagon-fill"></i> Cần nhắc nhở ngay
                    </a>
                  ` : `
                    <span class="badge badge-soft-success mt-2">
                      <i class="bi bi-check-circle-fill"></i> Trả đúng hạn 100%
                    </span>
                  `}
                </div>
                <div class="stat-icon" style="background: #fff1f2; color: #e11d48;">
                  <i class="bi bi-clock-history"></i>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="row g-4">
          <div class="col-lg-7">
            <div class="card mb-4">
              <div class="card-header-clean">
                <div class="d-flex align-items-center gap-2">
                  <i class="bi bi-bar-chart-fill text-primary"></i>
                  <span>Xu hướng lượt mượn (6 tháng gần nhất)</span>
                </div>
                <span class="text-muted small">Đơn vị: Phiếu mượn</span>
              </div>
              <div class="card-body">
                <canvas id="chartMonthly" height="120"></canvas>
              </div>
            </div>

            <div class="card mb-4">
              <div class="card-header-clean">
                <div class="d-flex align-items-center gap-2">
                  <i class="bi bi-pie-chart-fill text-success"></i>
                  <span>Phân bố mượn theo Khoa / Ngành</span>
                </div>
                <span class="text-muted small">Xếp hạng nhu cầu</span>
              </div>
              <div class="card-body">
                <canvas id="chartByCat" height="170"></canvas>
              </div>
            </div>

            <div class="card">
              <div class="card-header-clean">
                <div class="d-flex align-items-center gap-2">
                  <i class="bi bi-stars text-warning"></i>
                  <span>Tài liệu mới nhập về</span>
                </div>
                <a class="btn btn-sm btn-outline-secondary" href="#books">Xem tất cả</a>
              </div>
              <div class="card-body p-0">
                <div class="list-group list-group-flush">
                  ${newBooks.map((b) => {
                    const catName = catMap.get(b.categoryId)?.name || '—';
                    return `
                      <div class="list-group-item d-flex justify-content-between align-items-center p-3 border-bottom gap-2">
                        <div class="d-flex align-items-center gap-3">
                          ${bookThumbHtml(b, catName)}
                          <div>
                            <div class="fw-bold text-dark book-detail-link" data-book-detail="${b.id}">${esc(b.title)}</div>
                            <div class="small text-muted">
                              <i class="bi bi-person"></i> ${esc(b.author)}
                              ${b.publisher ? ` · <i class="bi bi-building"></i> ${esc(b.publisher)}` : ''}
                              ${b.year ? ` (${esc(b.year)})` : ''}
                            </div>
                          </div>
                        </div>
                        <div class="text-end flex-shrink-0">
                          <span class="badge badge-soft-primary">${esc(catName)}</span>
                          <small class="d-block text-muted mt-1">Còn lại: <b>${b.available}</b>/${b.quantity}</small>
                        </div>
                      </div>
                    `;
                  }).join('')}
                </div>
              </div>
            </div>
          </div>

          <div class="col-lg-5">
            <div class="card mb-4">
              <div class="card-header-clean">
                <div class="d-flex align-items-center gap-2">
                  <i class="bi bi-trophy-fill text-warning"></i>
                  <span>Top sách mượn nhiều nhất</span>
                </div>
                <span class="badge badge-soft-warning">Thịnh hành</span>
              </div>
              <div class="card-body p-0">
                <div class="list-group list-group-flush">
                  ${topBooks.length ? topBooks.map((row, idx) => `
                    <div class="list-group-item d-flex align-items-center gap-3 p-3">
                      <div class="fw-bold rounded-circle d-flex align-items-center justify-content-center flex-shrink-0"
                           style="width: 32px; height: 32px; ${rankBadgeStyle(idx + 1)} font-size: 0.85rem;">
                        ${idx + 1}
                      </div>
                      <div class="flex-grow-1">
                        <div class="fw-semibold text-dark book-detail-link" data-book-detail="${row.bookId}">${esc(row.title)}</div>
                      </div>
                      <div class="flex-shrink-0">
                        <span class="badge badge-soft-primary">
                          <i class="bi bi-fire text-danger"></i> ${row.times} lượt
                        </span>
                      </div>
                    </div>
                  `).join('') : '<div class="text-center text-muted py-4">Chưa có dữ liệu mượn sách</div>'}
                </div>
              </div>
            </div>

            <div class="card mb-4">
              <div class="card-header-clean">
                <div class="d-flex align-items-center gap-2">
                  <i class="bi bi-award-fill text-primary"></i>
                  <span>Top bạn đọc tích cực</span>
                </div>
                <span class="badge badge-soft-info">Chăm đọc</span>
              </div>
              <div class="card-body p-0">
                <div class="list-group list-group-flush">
                  ${topMembers.length ? topMembers.map((row, idx) => `
                    <div class="list-group-item d-flex align-items-center gap-3 p-3">
                      <div class="fw-bold rounded-circle d-flex align-items-center justify-content-center flex-shrink-0"
                           style="width: 32px; height: 32px; ${rankBadgeStyle(idx + 1)} font-size: 0.85rem;">
                        ${idx + 1}
                      </div>
                      <div class="flex-grow-1">
                        <div class="fw-semibold text-dark">${esc(row.name)}</div>
                        <div class="small text-muted font-monospace">${esc(row.code)} · ${esc(row.className)}</div>
                      </div>
                      <div class="flex-shrink-0">
                        <span class="badge badge-soft-success">${row.times} lượt</span>
                      </div>
                    </div>
                  `).join('') : '<div class="text-center text-muted py-4">Chưa có dữ liệu bạn đọc</div>'}
                </div>
              </div>
            </div>

            <div class="card">
              <div class="card-header-clean">
                <div class="d-flex align-items-center gap-2">
                  <i class="bi bi-tags-fill text-indigo"></i>
                  <span>Danh mục Khoa / Ngành MUCE</span>
                </div>
                <a class="btn btn-sm btn-outline-primary py-0 px-2" href="#categories">
                  <i class="bi bi-sliders"></i> Quản lý (${state.categories.length})
                </a>
              </div>
              <div class="card-body">
                <p class="text-muted small mb-3">Bấm vào khoa/ngành để lọc tài liệu chuyên ngành tương ứng:</p>
                <div class="d-flex flex-wrap gap-2">
                  ${state.categories.map((c) => `
                    <a class="badge badge-soft-primary text-decoration-none p-2 card-hover" href="#books?category=${c.id}">
                      <i class="bi bi-folder2-open me-1"></i> ${esc(c.name)}
                    </a>
                  `).join('')}
                </div>
              </div>
            </div>

            <div class="card mt-4 p-4 text-white" style="background: linear-gradient(135deg, #1e1b4b 0%, #312e81 100%);">
              <div class="d-flex gap-3 align-items-center">
                <div class="fs-1 text-warning"><i class="bi bi-robot"></i></div>
                <div>
                  <div class="fw-bold fs-5">Hệ thống gợi ý thông minh</div>
                  <div class="text-white-50 small mt-1">
                    Ứng dụng thuật toán <b>Cosine Similarity</b> trên không gian vector mượn để gợi ý sách phù hợp nhất cho từng bạn đọc.
                  </div>
                  <a href="#recommend" class="btn btn-sm btn-light mt-3">
                    Thử nghiệm ngay <i class="bi bi-arrow-right"></i>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    return { html, chartMonthly, chartCat };
  }

  // ---------- 3. Books List ----------
  function renderBookList(state, params) {
    const q = (params.q || '').trim();
    const catId = params.category ? String(params.category) : '';
    const page = Number(params.page) || 1;
    const catMap = global.MuceStore.getCategoryMap(state);

    let filtered = [...state.books].sort((a, b) => a.title.localeCompare(b.title, 'vi'));
    if (q) {
      const ql = q.toLowerCase();
      filtered = filtered.filter(
        (b) =>
          b.title.toLowerCase().includes(ql) ||
          b.author.toLowerCase().includes(ql) ||
          b.code.toLowerCase().includes(ql)
      );
    }
    if (catId) {
      filtered = filtered.filter((b) => String(b.categoryId) === catId);
    }

    const pageInfo = paginate(filtered, page);

    return `
      <div class="fade-in-view">
        <div class="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3 mb-4">
          <div>
            <h2 class="page-title">Kho Tài liệu &amp; Giáo trình</h2>
            <p class="page-subtitle">Quản lý ${filtered.length} đầu tài liệu thư viện MUCE</p>
          </div>
          <div class="d-flex gap-2 flex-wrap">
            <a class="btn btn-outline-primary" href="#categories">
              <i class="bi bi-tags"></i> Khoa / Ngành
            </a>
            <a class="btn btn-primary" href="#books/new">
              <i class="bi bi-plus-lg"></i> Thêm tài liệu mới
            </a>
          </div>
        </div>

        <div class="card mb-4">
          <div class="card-body p-3">
            <form class="row g-2 align-items-center" id="bookFilterForm">
              <div class="col-md-5">
                <div class="input-group">
                  <span class="input-group-text bg-white border-end-0 text-muted">
                    <i class="bi bi-search"></i>
                  </span>
                  <input class="form-control border-start-0 ps-0" name="q" value="${esc(q)}" placeholder="Tìm theo tên sách, tác giả, mã tài liệu...">
                </div>
              </div>
              <div class="col-md-4">
                <select class="form-select" name="category">
                  <option value="">-- Tất cả Khoa / Ngành --</option>
                  ${state.categories.map((c) => `
                    <option value="${c.id}" ${catId === String(c.id) ? 'selected' : ''}>${esc(c.name)}</option>
                  `).join('')}
                </select>
              </div>
              <div class="col-auto d-flex gap-2">
                <button class="btn btn-primary" type="submit">
                  <i class="bi bi-funnel"></i> Lọc
                </button>
                ${(q || catId) ? `
                  <a class="btn btn-outline-secondary" href="#books" title="Xoá bộ lọc">
                    <i class="bi bi-x-circle"></i> Xoá lọc
                  </a>
                ` : ''}
              </div>
            </form>
          </div>
        </div>

        <div class="card">
          <div class="table-responsive">
            <table class="table table-hover align-middle">
              <thead>
                <tr>
                  <th>Mã số</th>
                  <th>Tên tài liệu &amp; Tác giả</th>
                  <th>Khoa / Ngành</th>
                  <th>Nhà XB</th>
                  <th class="text-center">Năm</th>
                  <th class="text-center">Tổng</th>
                  <th class="text-center">Khả dụng</th>
                  <th class="text-end">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                ${pageInfo.items.length ? pageInfo.items.map((b) => {
                  const catName = catMap.get(b.categoryId)?.name || '—';
                  return `
                    <tr>
                      <td><span class="badge badge-soft-primary font-monospace">${esc(b.code)}</span></td>
                      <td>
                        <div class="d-flex align-items-center gap-3">
                          ${bookThumbHtml(b, catName)}
                          <div>
                            <div class="fw-bold text-dark book-detail-link" data-book-detail="${b.id}">${esc(b.title)}</div>
                            <div class="small text-muted"><i class="bi bi-person"></i> ${esc(b.author)}</div>
                          </div>
                        </div>
                      </td>
                      <td><span class="badge badge-soft-info">${esc(catName)}</span></td>
                      <td><span class="text-muted small">${esc(b.publisher || '—')}</span></td>
                      <td class="text-center"><span class="text-muted small">${esc(b.year || '—')}</span></td>
                      <td class="text-center fw-semibold text-secondary">${b.quantity}</td>
                      <td class="text-center">
                        ${b.available > 0 ? `
                          <span class="badge badge-soft-success"><i class="bi bi-check-circle-fill me-1"></i> Còn ${b.available}</span>
                        ` : `
                          <span class="badge badge-soft-danger"><i class="bi bi-x-circle-fill me-1"></i> Đã hết</span>
                        `}
                      </td>
                      <td class="text-end text-nowrap">
                        <a class="btn btn-sm btn-outline-primary py-1 px-2" href="#books/edit/${b.id}" title="Chỉnh sửa thông tin">
                          <i class="bi bi-pencil-square"></i> Sửa
                        </a>
                        <button type="button" class="btn btn-sm btn-outline-danger py-1 px-2 ms-1" data-delete-book="${b.id}" data-title="${esc(b.title)}" title="Xoá tài liệu">
                          <i class="bi bi-trash3"></i> Xoá
                        </button>
                      </td>
                    </tr>
                  `;
                }).join('') : `
                  <tr>
                    <td colspan="8" class="text-center py-5">
                      <div class="text-muted">
                        <i class="bi bi-inbox fs-1 d-block mb-2 text-secondary"></i>
                        Không tìm thấy tài liệu nào phù hợp với từ khoá tìm kiếm.
                      </div>
                    </td>
                  </tr>
                `}
              </tbody>
            </table>
          </div>
        </div>

        ${paginationHtml(pageInfo, 'books')}
      </div>
    `;
  }

  // ---------- 4. Book Form ----------
  function renderBookForm(state, book, values, errors) {
    const isEdit = Boolean(book);
    const title = isEdit ? 'Sửa sách' : 'Thêm sách';
    const v = values || book || { quantity: 1, available: 1 };
    const errs = errors || {};

    return `
      <div class="row justify-content-center fade-in-view">
        <div class="col-lg-8">
          <div class="card shadow-sm border-0">
            <div class="card-header-clean bg-light">
              <div class="d-flex align-items-center gap-2">
                <i class="bi bi-journal-plus text-primary fs-4"></i>
                <div>
                  <h4 class="mb-0 fw-bold">${title}</h4>
                  <small class="text-muted">Nhập đầy đủ thông tin ấn phẩm để quản lý kho sách</small>
                </div>
              </div>
              <a class="btn btn-sm btn-outline-secondary" href="#books">
                <i class="bi bi-arrow-left"></i> Quay lại
              </a>
            </div>
            <div class="card-body p-4">
              ${errs._form ? `<div class="alert alert-danger mb-4">${esc(errs._form)}</div>` : ''}
              <form id="bookForm" data-edit-id="${isEdit ? book.id : ''}">
                <div class="row g-3">
                  <div class="col-md-4">
                    <label class="form-label">Mã tài liệu <span class="text-danger">*</span></label>
                    <input class="form-control" name="code" value="${esc(v.code || '')}" placeholder="VD: TL0040" required>
                    ${errs.code ? `<div class="text-danger small mt-1">${esc(errs.code)}</div>` : ''}
                  </div>
                  <div class="col-md-8">
                    <label class="form-label">Tên tài liệu / Giáo trình <span class="text-danger">*</span></label>
                    <input class="form-control" name="title" value="${esc(v.title || '')}" required>
                    ${errs.title ? `<div class="text-danger small mt-1">${esc(errs.title)}</div>` : ''}
                  </div>

                  <div class="col-md-6">
                    <label class="form-label">Tác giả <span class="text-danger">*</span></label>
                    <input class="form-control" name="author" value="${esc(v.author || '')}" required>
                    ${errs.author ? `<div class="text-danger small mt-1">${esc(errs.author)}</div>` : ''}
                  </div>
                  <div class="col-md-6">
                    <label class="form-label">Khoa / Ngành <span class="text-danger">*</span></label>
                    <select class="form-select" name="categoryId" required>
                      <option value="">-- Chọn khoa / ngành --</option>
                      ${state.categories.map((c) => `
                        <option value="${c.id}" ${Number(v.categoryId) === c.id ? 'selected' : ''}>${esc(c.name)}</option>
                      `).join('')}
                    </select>
                    ${errs.categoryId ? `<div class="text-danger small mt-1">${esc(errs.categoryId)}</div>` : ''}
                  </div>

                  <div class="col-md-6">
                    <label class="form-label">Nhà xuất bản</label>
                    <input class="form-control" name="publisher" value="${esc(v.publisher || '')}">
                  </div>
                  <div class="col-md-6">
                    <label class="form-label">Năm xuất bản</label>
                    <input class="form-control" type="number" name="year" value="${esc(v.year || '')}" min="1900" max="2100">
                  </div>

                  <div class="col-md-6">
                    <label class="form-label">Tổng số lượng bản in <span class="text-danger">*</span></label>
                    <input class="form-control" type="number" name="quantity" value="${esc(v.quantity ?? 1)}" min="0" required>
                    ${errs.quantity ? `<div class="text-danger small mt-1">${esc(errs.quantity)}</div>` : ''}
                  </div>
                  <div class="col-md-6">
                    <label class="form-label">Số lượng có thể mượn <span class="text-danger">*</span></label>
                    <input class="form-control" type="number" name="available" value="${esc(v.available ?? 1)}" min="0" required>
                    ${errs.available ? `<div class="text-danger small mt-1">${esc(errs.available)}</div>` : ''}
                  </div>

                  <div class="col-12">
                    <label class="form-label">Tóm tắt nội dung / Ghi chú</label>
                    <textarea class="form-control" name="description" rows="3">${esc(v.description || '')}</textarea>
                  </div>

                  <div class="col-12">
                    <label class="form-label">Link ảnh bìa sách (URL tuỳ chọn)</label>
                    <input class="form-control" name="coverUrl" value="${esc(v.coverUrl || '')}" placeholder="https://... (tuỳ chọn)">
                    <small class="text-muted d-block mt-1">Nếu để trống, hệ thống sẽ tự sinh bìa đồ hoạ thông minh theo Khoa / Ngành.</small>
                  </div>
                </div>

                <div class="d-flex justify-content-end gap-2 mt-4 pt-3 border-top">
                  <a class="btn btn-outline-secondary" href="#books">
                    <i class="bi bi-x-lg"></i> Huỷ bỏ
                  </a>
                  <button class="btn btn-primary" type="submit">
                    <i class="bi bi-check-lg"></i> Lưu tài liệu
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // ---------- 5. Members List ----------
  function renderMemberList(state, params) {
    const q = (params.q || '').trim();
    const page = Number(params.page) || 1;
    let filtered = [...state.members].sort((a, b) => a.code.localeCompare(b.code));
    if (q) {
      const ql = q.toLowerCase();
      filtered = filtered.filter(
        (m) => m.name.toLowerCase().includes(ql) || m.code.toLowerCase().includes(ql)
      );
    }
    const pageInfo = paginate(filtered, page);

    return `
      <div class="fade-in-view">
        <div class="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3 mb-4">
          <div>
            <h2 class="page-title">Hồ sơ Bạn đọc &amp; Thẻ Thư viện</h2>
            <p class="page-subtitle">Quản lý ${filtered.length} sinh viên và giảng viên trường ĐH Xây dựng Miền Trung</p>
          </div>
          <div>
            <a class="btn btn-primary" href="#members/new">
              <i class="bi bi-person-plus-fill"></i> Cấp thẻ bạn đọc mới
            </a>
          </div>
        </div>

        <div class="card mb-4">
          <div class="card-body p-3">
            <form class="row g-2 align-items-center" id="memberFilterForm">
              <div class="col-md-6">
                <div class="input-group">
                  <span class="input-group-text bg-white border-end-0 text-muted">
                    <i class="bi bi-search"></i>
                  </span>
                  <input class="form-control border-start-0 ps-0" name="q" value="${esc(q)}" placeholder="Tìm theo họ tên, mã sinh viên/thẻ thư viện...">
                </div>
              </div>
              <div class="col-auto d-flex gap-2">
                <button class="btn btn-primary" type="submit">
                  <i class="bi bi-search"></i> Tìm kiếm
                </button>
                ${q ? `
                  <a class="btn btn-outline-secondary" href="#members">
                    <i class="bi bi-x-circle"></i> Xoá lọc
                  </a>
                ` : ''}
              </div>
            </form>
          </div>
        </div>

        <div class="card">
          <div class="table-responsive">
            <table class="table table-hover align-middle">
              <thead>
                <tr>
                  <th>Mã thẻ / SV</th>
                  <th>Họ và tên</th>
                  <th>Khoa chuyên ngành</th>
                  <th>Lớp</th>
                  <th>Thông tin liên hệ</th>
                  <th>Ngày cấp thẻ</th>
                  <th class="text-end">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                ${pageInfo.items.length ? pageInfo.items.map((m) => `
                  <tr>
                    <td><span class="badge badge-soft-primary font-monospace fs-6">${esc(m.code)}</span></td>
                    <td>
                      <div class="d-flex align-items-center gap-2">
                        <div class="rounded-circle d-flex align-items-center justify-content-center text-white fw-bold flex-shrink-0"
                             style="width: 38px; height: 38px; background: linear-gradient(135deg, #6366f1, #3b82f6); font-size: 0.85rem;">
                          ${esc((m.name || '?').slice(0, 1).toUpperCase())}
                        </div>
                        <div>
                          <div class="fw-bold text-dark">${esc(m.name)}</div>
                          <a href="#recommend?member=${m.id}" class="small text-decoration-none text-primary">
                            <i class="bi bi-stars"></i> Xem gợi ý sách AI
                          </a>
                        </div>
                      </div>
                    </td>
                    <td><span class="badge badge-soft-info">${esc(m.faculty || 'Chưa phân khoa')}</span></td>
                    <td><span class="fw-semibold text-secondary">${esc(m.className || '—')}</span></td>
                    <td>
                      <div class="small">
                        ${m.phone ? `<div><i class="bi bi-telephone text-muted me-1"></i> <a href="tel:${esc(m.phone)}" class="text-decoration-none">${esc(m.phone)}</a></div>` : ''}
                        ${m.email ? `<div><i class="bi bi-envelope text-muted me-1"></i> <a href="mailto:${esc(m.email)}" class="text-muted text-decoration-none">${esc(m.email)}</a></div>` : ''}
                        ${!m.phone && !m.email ? '<span class="text-muted">—</span>' : ''}
                      </div>
                    </td>
                    <td>
                      <span class="text-muted small"><i class="bi bi-calendar3 me-1"></i> ${formatDateVN(m.joinedAt)}</span>
                    </td>
                    <td class="text-end text-nowrap">
                      <button type="button" class="btn btn-sm btn-outline-secondary py-1 px-2" data-member-card="${m.id}" title="Xem & In thẻ QR bạn đọc">
                        <i class="bi bi-qr-code"></i> Thẻ QR
                      </button>
                      <a class="btn btn-sm btn-outline-primary py-1 px-2 ms-1" href="#members/edit/${m.id}" title="Sửa thông tin bạn đọc">
                        <i class="bi bi-pencil-square"></i> Sửa
                      </a>
                      <button type="button" class="btn btn-sm btn-outline-danger py-1 px-2 ms-1" data-delete-member="${m.id}" data-name="${esc(m.name)}" title="Xoá bạn đọc">
                        <i class="bi bi-trash3"></i> Xoá
                      </button>
                    </td>
                  </tr>
                `).join('') : `
                  <tr>
                    <td colspan="7" class="text-center py-5">
                      <div class="text-muted">
                        <i class="bi bi-people fs-1 d-block mb-2 text-secondary"></i>
                        Không tìm thấy hồ sơ bạn đọc nào.
                      </div>
                    </td>
                  </tr>
                `}
              </tbody>
            </table>
          </div>
        </div>

        ${paginationHtml(pageInfo, 'members')}
      </div>
    `;
  }

  // ---------- 6. Member Form ----------
  function renderMemberForm(member, values, errors) {
    const isEdit = Boolean(member);
    const title = isEdit ? 'Sửa bạn đọc' : 'Thêm bạn đọc';
    const v = values || member || {};
    const errs = errors || {};

    return `
      <div class="row justify-content-center fade-in-view">
        <div class="col-lg-8">
          <div class="card shadow-sm border-0">
            <div class="card-header-clean bg-light">
              <div class="d-flex align-items-center gap-2">
                <i class="bi bi-person-badge text-primary fs-4"></i>
                <div>
                  <h4 class="mb-0 fw-bold">${title}</h4>
                  <small class="text-muted">Cập nhật thông tin thẻ bạn đọc MUCE</small>
                </div>
              </div>
              <a class="btn btn-sm btn-outline-secondary" href="#members">
                <i class="bi bi-arrow-left"></i> Quay lại
              </a>
            </div>
            <div class="card-body p-4">
              <form id="memberForm" data-edit-id="${isEdit ? member.id : ''}">
                <div class="row g-3">
                  <div class="col-md-4">
                    <label class="form-label">Mã bạn đọc <span class="text-danger">*</span></label>
                    <input class="form-control" name="code" value="${esc(v.code || '')}" placeholder="VD: SV2099123" required>
                    ${errs.code ? `<div class="text-danger small mt-1">${esc(errs.code)}</div>` : ''}
                  </div>
                  <div class="col-md-8">
                    <label class="form-label">Họ tên <span class="text-danger">*</span></label>
                    <input class="form-control" name="name" value="${esc(v.name || '')}" required>
                    ${errs.name ? `<div class="text-danger small mt-1">${esc(errs.name)}</div>` : ''}
                  </div>
                  <div class="col-md-6">
                    <label class="form-label">Khoa</label>
                    <input class="form-control" name="faculty" value="${esc(v.faculty || '')}" placeholder="VD: Khoa Kỹ thuật công nghệ">
                  </div>
                  <div class="col-md-6">
                    <label class="form-label">Lớp</label>
                    <input class="form-control" name="className" value="${esc(v.className || '')}" placeholder="VD: CNTT 47A">
                  </div>
                  <div class="col-md-6">
                    <label class="form-label">Số điện thoại</label>
                    <input class="form-control" name="phone" value="${esc(v.phone || '')}">
                    ${errs.phone ? `<div class="text-danger small mt-1">${esc(errs.phone)}</div>` : ''}
                  </div>
                  <div class="col-md-6">
                    <label class="form-label">Email</label>
                    <input class="form-control" type="email" name="email" value="${esc(v.email || '')}">
                  </div>
                  <div class="col-12">
                    <label class="form-label">Địa chỉ</label>
                    <input class="form-control" name="address" value="${esc(v.address || '')}">
                  </div>
                </div>
                <div class="d-flex justify-content-end gap-2 mt-4 pt-3 border-top">
                  <a class="btn btn-outline-secondary" href="#members"><i class="bi bi-x-lg"></i> Huỷ bỏ</a>
                  <button class="btn btn-primary" type="submit"><i class="bi bi-check-lg"></i> Lưu bạn đọc</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // ---------- 7. AI Recommend ----------
  function renderRecommend(state, params, auth) {
    const isStudent = auth && auth.role === 'student';
    const members = [...state.members].sort((a, b) => a.code.localeCompare(b.code));
    const studentSid = isStudent ? global.MuceStore.getStudentId() : null;
    const selectedId = isStudent
      ? studentSid
      : (params.member ? Number(params.member) : (members[0]?.id || null));
    const currentMember = selectedId ? members.find((m) => m.id === selectedId) : null;
    const catMap = global.MuceStore.getCategoryMap(state);
    const recs = selectedId ? global.MuceRecommender.recommendForMember(selectedId, state) : [];

    return `
      <div class="fade-in-view">
        <div class="card mb-4 border-0 text-white overflow-hidden"
             style="background: linear-gradient(135deg, #312e81 0%, #4338ca 50%, #6366f1 100%); box-shadow: var(--shadow-md);">
          <div class="card-body p-4 p-md-5 position-relative">
            <div class="row align-items-center">
              <div class="col-lg-8">
                <span class="badge bg-white text-primary mb-2 px-3 py-1 fw-bold">
                  <i class="bi bi-stars text-warning me-1"></i> Trí tuệ Nhân tạo &amp; Máy học
                </span>
                <h2 class="fw-bold mb-2 text-white">Gợi ý Tài liệu Thông minh (Recommender System)</h2>
                <p class="text-white-50 mb-0">
                  Kết hợp thuật toán <b>Lọc cộng tác (Collaborative Filtering 70%)</b> dựa trên độ tương đồng Cosine giữa lịch sử mượn của các sinh viên, và <b>Lọc theo nội dung (Content-Based 30%)</b> theo danh mục Khoa / Ngành.
                </p>
              </div>
              <div class="col-lg-4 text-end d-none d-lg-block">
                <i class="bi bi-cpu text-white-50" style="font-size: 6rem; opacity: 0.35;"></i>
              </div>
            </div>
          </div>
        </div>

        ${isStudent ? `
          <div class="card mb-4 shadow-sm border-0">
            <div class="card-body p-3 d-flex flex-column flex-sm-row justify-content-between align-items-sm-center gap-2">
              <div>
                <i class="bi bi-person-check-fill text-primary me-1"></i>
                Đề xuất sách AI dành riêng cho: <b>${esc(currentMember ? `${currentMember.name} (${currentMember.code})` : (auth.username || 'Bạn'))}</b>
              </div>
              <a class="btn btn-sm btn-outline-primary" href="#student-books">
                <i class="bi bi-journal-bookmark"></i> Quay lại mượn sách
              </a>
            </div>
          </div>
        ` : `
          <div class="card mb-4 shadow-sm border-0">
            <div class="card-body p-3">
              <form class="row g-2 align-items-center" id="recommendForm">
                <div class="col-auto">
                  <label class="form-label fw-bold mb-0">
                    <i class="bi bi-person-circle text-primary me-1"></i> Chọn bạn đọc trải nghiệm:
                  </label>
                </div>
                <div class="col-md-5">
                  <select class="form-select" name="member" id="recommendMemberSelect">
                    <option value="">-- Chọn bạn đọc trong danh sách --</option>
                    ${members.map((m) => `
                      <option value="${m.id}" ${selectedId === m.id ? 'selected' : ''}>
                        ${esc(m.code)} - ${esc(m.name)} (${esc(m.className || m.faculty || '—')})
                      </option>
                    `).join('')}
                  </select>
                </div>
                <div class="col-auto">
                  <button class="btn btn-primary" type="submit">
                    <i class="bi bi-magic"></i> Phân tích &amp; Đề xuất
                  </button>
                </div>
              </form>
            </div>
          </div>
        `}

        ${recs.length ? `
          <div class="card shadow-sm border-0">
            <div class="card-header-clean bg-light">
              <div class="d-flex align-items-center gap-2">
                <i class="bi bi-lightbulb-fill text-warning fs-5"></i>
                <span class="fw-bold">Danh sách ấn phẩm được hệ thống AI chấm điểm cao nhất</span>
              </div>
              <span class="badge badge-soft-primary">Tìm thấy ${recs.length} gợi ý</span>
            </div>
            <div class="table-responsive">
              <table class="table table-hover align-middle">
                <thead>
                  <tr>
                    <th class="text-center" style="width: 60px;">#</th>
                    <th>Tài liệu đề xuất</th>
                    <th>Khoa / Ngành</th>
                    <th style="min-width: 140px;">Điểm tương thích</th>
                    <th>Lý do đề xuất (AI Explainability)</th>
                  </tr>
                </thead>
                <tbody>
                  ${recs.map((r, idx) => {
                    const catName = catMap.get(r.book.categoryId)?.name || '—';
                    const pct = Math.min(100, Math.round((r.score / 10) * 100));
                    return `
                      <tr>
                        <td class="text-center">
                          <span class="fw-bold rounded-circle d-inline-flex align-items-center justify-content-center"
                                style="width: 32px; height: 32px; ${rankBadgeStyle(idx + 1)} font-size: 0.85rem;">
                            ${idx + 1}
                          </span>
                        </td>
                        <td>
                          <div class="d-flex align-items-center gap-3">
                            ${bookThumbHtml(r.book, catName)}
                            <div>
                              <div class="fw-bold text-dark book-detail-link" data-book-detail="${r.book.id}">${esc(r.book.title)}</div>
                              <div class="small text-muted font-monospace"><i class="bi bi-person"></i> ${esc(r.book.author)} · Mã: ${esc(r.book.code)}</div>
                            </div>
                          </div>
                        </td>
                        <td><span class="badge badge-soft-info">${esc(catName)}</span></td>
                        <td>
                          <div class="d-flex align-items-center gap-2">
                            <span class="badge badge-soft-primary fs-6">${esc(r.score)}</span>
                            <div class="progress flex-grow-1" style="height: 6px; width: 70px;">
                              <div class="progress-bar bg-primary" role="progressbar" style="width: ${pct}%;" aria-valuenow="${esc(r.score)}" aria-valuemin="0" aria-valuemax="10"></div>
                            </div>
                          </div>
                        </td>
                        <td>
                          <span class="badge badge-soft-success">
                            <i class="bi bi-check2-circle me-1"></i> ${esc(r.reason)}
                          </span>
                        </td>
                      </tr>
                    `;
                  }).join('')}
                </tbody>
              </table>
            </div>
          </div>
        ` : `
          <div class="card p-5 text-center border-0 shadow-sm">
            <div class="text-muted mb-3">
              <i class="bi bi-search-heart fs-1 text-primary"></i>
            </div>
            <h4 class="fw-bold text-dark">Hãy chọn một bạn đọc ở trên</h4>
            <p class="text-muted mb-0">Hệ thống sẽ đối chiếu vector sở thích mượn của bạn đọc đó với toàn bộ cộng đồng độc giả để đưa ra khuyến nghị chính xác nhất.</p>
          </div>
        `}
      </div>
    `;
  }

  // ---------- 8. Student Register ----------
  function renderStudentRegister(values, errors) {
    const v = values || {};
    const errs = errors || {};
    return `
      <div class="row justify-content-center mt-2 fade-in-view">
        <div class="col-lg-6 col-md-8">
          <div class="text-center mb-4">
            <div class="d-inline-flex align-items-center justify-content-center rounded-4 mb-3"
                 style="width: 70px; height: 70px; background: linear-gradient(135deg, #4f46e5, #3b82f6); color: white; font-size: 2rem; box-shadow: var(--shadow-md);">
              <i class="bi bi-mortarboard-fill"></i>
            </div>
            <h3 class="fw-bold text-dark mb-1">Cổng Sinh viên Mượn sách Tự phục vụ</h3>
            <p class="text-muted small">
              Khai báo thông tin thẻ sinh viên để duyệt danh mục và mượn tài liệu trực tuyến.<br>
              Thời hạn mượn tiêu chuẩn: <b>14 ngày / lượt mượn</b> (tối đa 3 cuốn cùng lúc).
            </p>
          </div>

          <div class="card shadow-sm border-0">
            <div class="card-body p-4 p-md-5">
              <form id="studentRegisterForm">
                <div class="mb-3">
                  <label class="form-label">
                    <i class="bi bi-upc-scan text-primary me-1"></i> Mã sinh viên <span class="text-danger">*</span>
                  </label>
                  <input class="form-control" name="code" value="${esc(v.code || '')}" placeholder="VD: SV20990101" required>
                  ${errs.code ? `<div class="text-danger small mt-1">${esc(errs.code)}</div>` : ''}
                </div>

                <div class="mb-3">
                  <label class="form-label">
                    <i class="bi bi-person text-primary me-1"></i> Họ và tên <span class="text-danger">*</span>
                  </label>
                  <input class="form-control" name="name" value="${esc(v.name || '')}" required>
                  ${errs.name ? `<div class="text-danger small mt-1">${esc(errs.name)}</div>` : ''}
                </div>

                <div class="row g-3 mb-3">
                  <div class="col-md-6">
                    <label class="form-label">
                      <i class="bi bi-building text-primary me-1"></i> Khoa <span class="text-danger">*</span>
                    </label>
                    <select class="form-select" name="faculty" required>
                      <option value="">--- Chọn khoa ---</option>
                      ${global.MuceData.FACULTY_CHOICES.map((f) => `
                        <option value="${esc(f)}" ${v.faculty === f ? 'selected' : ''}>${esc(f)}</option>
                      `).join('')}
                    </select>
                    ${errs.faculty ? `<div class="text-danger small mt-1">${esc(errs.faculty)}</div>` : ''}
                  </div>
                  <div class="col-md-6">
                    <label class="form-label">
                      <i class="bi bi-people text-primary me-1"></i> Lớp <span class="text-danger">*</span>
                    </label>
                    <input class="form-control" name="className" value="${esc(v.className || '')}" placeholder="VD: CNTT 47A" required>
                    ${errs.className ? `<div class="text-danger small mt-1">${esc(errs.className)}</div>` : ''}
                  </div>
                </div>

                <div class="mb-4">
                  <label class="form-label">
                    <i class="bi bi-telephone text-primary me-1"></i> Số điện thoại
                  </label>
                  <input class="form-control" name="phone" value="${esc(v.phone || '')}" placeholder="Để thư viện nhắc trả sách">
                  <small class="text-muted d-block mt-1">Dùng để nhận tin nhắn thông báo khi sách sắp đến hạn trả</small>
                  ${errs.phone ? `<div class="text-danger small mt-1">${esc(errs.phone)}</div>` : ''}
                </div>

                <button class="btn btn-primary w-100 py-2 fs-6" type="submit">
                  <i class="bi bi-arrow-right-circle me-1"></i> Tiếp tục chọn tài liệu mượn
                </button>
              </form>

              <div class="text-center mt-4 pt-3 border-top">
                <small class="text-muted">
                  <i class="bi bi-shield-check text-success me-1"></i>
                  Nếu bạn đã từng mượn, hệ thống sẽ tự động nhận diện và cập nhật thông tin mới nhất.
                </small>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // ---------- 9. Student Books ----------
  function renderStudentBooks(state, member, params) {
    const today = global.MuceStore.todayISO();
    const q = (params.q || '').trim();
    const catId = params.category ? String(params.category) : '';
    const catMap = global.MuceStore.getCategoryMap(state);
    const bookMap = global.MuceStore.getBookMap(state);
    const limit = global.MuceStore.MAX_ACTIVE_LOANS;
    const maxRenewals = global.MuceStore.MAX_RENEWALS;
    const auth = global.MuceStore.getAuth();
    const isFbStudent = auth && auth.loggedIn && auth.role === 'student';

    const myLoans = state.loans.filter((l) => l.memberId === member.id && !l.returnDate);
    const myHistory = state.loans
      .filter((l) => l.memberId === member.id && l.returnDate)
      .sort((a, b) => (b.returnDate || '').localeCompare(a.returnDate || ''));
    const myReservations = (state.reservations || []).filter(
      (r) => r.memberId === member.id && r.status === 'WAITING'
    );
    const overdueCount = myLoans.filter((l) => l.dueDate && today > l.dueDate).length;

    let books = [...state.books].sort((a, b) => b.available - a.available || a.title.localeCompare(b.title, 'vi'));
    if (q) {
      const ql = q.toLowerCase();
      books = books.filter(
        (b) =>
          b.title.toLowerCase().includes(ql) ||
          b.author.toLowerCase().includes(ql) ||
          b.code.toLowerCase().includes(ql)
      );
    }
    if (catId) {
      books = books.filter((b) => String(b.categoryId) === catId);
    }

    const quotaPct = Math.min(100, Math.round((myLoans.length / limit) * 100));

    return `
      <div class="fade-in-view">
        <div class="card mb-4 border-0 shadow-sm" style="background: linear-gradient(135deg, #1e1b4b 0%, #312e81 100%); color: white;">
          <div class="card-body p-4">
            <div class="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3">
              <div class="d-flex align-items-center gap-3">
                <div class="rounded-circle d-flex align-items-center justify-content-center fw-bold flex-shrink-0"
                     style="width: 54px; height: 54px; background: rgba(255, 255, 255, 0.2); border: 2px solid rgba(255, 255, 255, 0.3); font-size: 1.3rem;">
                  ${esc((member.name || '?').slice(0, 1).toUpperCase())}
                </div>
                <div>
                  <div class="d-flex align-items-center gap-2 flex-wrap">
                    <h4 class="mb-0 fw-bold text-white">${esc(member.name)}</h4>
                    <span class="badge bg-light text-primary font-monospace">${esc(member.code)}</span>
                  </div>
                  <div class="text-white-50 small mt-1">
                    <i class="bi bi-building"></i> ${esc(member.faculty)} · Lớp: <b>${esc(member.className)}</b>
                    ${member.phone ? ` · <i class="bi bi-telephone"></i> ${esc(member.phone)}` : ''}
                  </div>
                </div>
              </div>

              <div class="d-flex gap-2 align-items-center flex-wrap">
                <button type="button" class="btn btn-sm btn-outline-light" data-member-card="${member.id}">
                  <i class="bi bi-qr-code"></i> Thẻ QR của tôi
                </button>
                <a class="btn btn-sm btn-outline-light" href="#recommend?member=${member.id}">
                  <i class="bi bi-stars text-warning"></i> Sách AI gợi ý
                </a>
                <button type="button" class="btn btn-sm btn-light" id="btnStudentLogout">
                  <i class="bi bi-box-arrow-right"></i> ${isFbStudent ? 'Đăng xuất' : 'Kết thúc phiên'}
                </button>
              </div>
            </div>

            <div class="mt-3 pt-3 border-top border-white border-opacity-10 d-flex flex-column flex-sm-row justify-content-between align-items-sm-center gap-2">
              <div class="small text-white-50">
                Hạn mức mượn: <b>${myLoans.length} / ${limit} cuốn</b>
                ${overdueCount > 0 ? `<span class="badge bg-danger ms-2"><i class="bi bi-exclamation-triangle-fill"></i> Có ${overdueCount} cuốn đã QUÁ HẠN</span>` : ''}
              </div>
              <div class="progress" style="height: 8px; width: 140px; background: rgba(255, 255, 255, 0.2);">
                <div class="progress-bar ${overdueCount > 0 ? 'bg-danger' : 'bg-warning'}" role="progressbar" style="width: ${quotaPct}%;"></div>
              </div>
            </div>
          </div>
        </div>

        <div class="card mb-4 shadow-sm border-0">
          <div class="card-header-clean bg-light">
            <div class="d-flex align-items-center gap-2">
              <i class="bi bi-bookmark-check-fill text-primary"></i>
              <span class="fw-bold">Tài liệu bạn đang giữ (chưa hoàn trả)</span>
            </div>
            <span class="badge badge-soft-primary">${myLoans.length} tài liệu</span>
          </div>
          <div class="card-body p-0">
            ${myLoans.length ? `
              <div class="list-group list-group-flush">
                ${myLoans.map((l) => {
                  const book = bookMap.get(l.bookId);
                  if (!book) return '';
                  const catName = catMap.get(book.categoryId)?.name || '—';
                  const isLate = l.dueDate && today > l.dueDate;
                  const canRenew = !isLate && (l.renewCount || 0) < maxRenewals;
                  return `
                    <div class="list-group-item d-flex justify-content-between align-items-center p-3 border-bottom gap-2 flex-wrap">
                      <div class="d-flex align-items-center gap-3">
                        ${bookThumbHtml(book, catName)}
                        <div>
                          <div class="fw-bold text-dark book-detail-link" data-book-detail="${book.id}">${esc(book.title)}</div>
                          <div class="small text-muted">
                            <i class="bi bi-calendar-event me-1"></i> Ngày mượn: ${formatDateVN(l.borrowDate)} · Ngành: ${esc(catName)}
                            ${l.renewCount ? ` · <span class="text-primary fw-semibold">Đã gia hạn ${l.renewCount} lần</span>` : ''}
                          </div>
                        </div>
                      </div>
                      <div class="text-end d-flex align-items-center gap-2 flex-wrap justify-content-end">
                        <div>
                          ${isLate ? `
                            <span class="badge badge-soft-danger fs-6 py-1 px-2">
                              <i class="bi bi-exclamation-triangle-fill"></i> Quá hạn từ ${formatDateVN(l.dueDate)}
                            </span>
                            <small class="d-block text-danger mt-1">Cần hoàn trả trước khi mượn tiếp</small>
                          ` : `
                            <span class="badge badge-soft-success fs-6 py-1 px-2">
                              <i class="bi bi-clock-history"></i> Hạn trả: ${formatDateVN(l.dueDate)}
                            </span>
                          `}
                        </div>
                        ${canRenew ? `
                          <button type="button" class="btn btn-sm btn-outline-primary" data-renew-loan="${l.id}" title="Gia hạn thêm 7 ngày">
                            <i class="bi bi-calendar-plus"></i> Gia hạn +7 ngày
                          </button>
                        ` : ''}
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
            ` : `
              <div class="p-4 text-center text-muted">
                <i class="bi bi-journal-check fs-2 d-block mb-1 text-success"></i>
                Bạn hiện chưa giữ tài liệu nào. Hãy duyệt danh mục dưới đây và bấm <b>"Mượn sách này"</b> nhé!
              </div>
            `}
          </div>
        </div>

        ${myReservations.length ? `
          <div class="card mb-4 shadow-sm border-0">
            <div class="card-header-clean bg-light">
              <div class="d-flex align-items-center gap-2">
                <i class="bi bi-bell-fill text-warning"></i>
                <span class="fw-bold">Sách bạn đang đặt trước (giữ chỗ)</span>
              </div>
              <span class="badge badge-soft-warning">${myReservations.length} cuốn</span>
            </div>
            <div class="card-body p-0">
              <div class="list-group list-group-flush">
                ${myReservations.map((r) => {
                  const book = bookMap.get(r.bookId);
                  if (!book) return '';
                  const catName = catMap.get(book.categoryId)?.name || '—';
                  return `
                    <div class="list-group-item d-flex justify-content-between align-items-center p-3 border-bottom gap-2 flex-wrap">
                      <div class="d-flex align-items-center gap-3">
                        ${bookThumbHtml(book, catName)}
                        <div>
                          <div class="fw-bold text-dark book-detail-link" data-book-detail="${book.id}">${esc(book.title)}</div>
                          <div class="small text-muted">Đặt ngày ${formatDateVN(r.createdAt)} · ${book.available > 0 ? '<span class="text-success fw-bold">Đã có sách! Có thể mượn ngay</span>' : 'Đang chờ bạn đọc trả sách'}</div>
                        </div>
                      </div>
                      <div class="d-flex gap-2">
                        ${book.available > 0 ? `
                          <button type="button" class="btn btn-sm btn-primary" data-student-borrow="${book.id}">
                            <i class="bi bi-journal-plus"></i> Mượn ngay
                          </button>
                        ` : ''}
                        <button type="button" class="btn btn-sm btn-outline-danger" data-cancel-reservation="${r.id}">
                          <i class="bi bi-x-circle"></i> Huỷ đặt
                        </button>
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
            </div>
          </div>
        ` : ''}

        <div class="card mb-4 shadow-sm border-0">
          <div class="card-header-clean bg-light">
            <div class="d-flex align-items-center gap-2">
              <i class="bi bi-collection text-indigo"></i>
              <span class="fw-bold">Kho tài liệu Thư viện (Mượn &amp; Đặt trước)</span>
            </div>
          </div>
          <div class="card-body p-3 border-bottom">
            <form class="row g-2 align-items-center" id="studentBookFilterForm">
              <div class="col-md-5">
                <div class="input-group">
                  <span class="input-group-text bg-white border-end-0 text-muted">
                    <i class="bi bi-search"></i>
                  </span>
                  <input class="form-control border-start-0 ps-0" name="q" value="${esc(q)}" placeholder="Tìm theo tên giáo trình, tác giả, mã tài liệu...">
                </div>
              </div>
              <div class="col-md-4">
                <select class="form-select" name="category">
                  <option value="">-- Tất cả Khoa / Ngành --</option>
                  ${state.categories.map((c) => `
                    <option value="${c.id}" ${catId === String(c.id) ? 'selected' : ''}>${esc(c.name)}</option>
                  `).join('')}
                </select>
              </div>
              <div class="col-auto d-flex gap-2">
                <button class="btn btn-primary" type="submit">
                  <i class="bi bi-search"></i> Tìm sách
                </button>
                ${(q || catId) ? `<a class="btn btn-outline-secondary" href="#student-books">Xoá lọc</a>` : ''}
              </div>
            </form>
          </div>

          <div class="table-responsive">
            <table class="table table-hover align-middle">
              <thead>
                <tr>
                  <th>Tài liệu &amp; Mã số</th>
                  <th>Tác giả</th>
                  <th>Khoa / Ngành</th>
                  <th class="text-center">Tình trạng</th>
                  <th class="text-end">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                ${books.length ? books.map((b) => {
                  const catName = catMap.get(b.categoryId)?.name || '—';
                  const disabledBorrow = overdueCount > 0 || myLoans.length >= limit || b.available <= 0;
                  const alreadyReserved = myReservations.some((r) => r.bookId === b.id);
                  return `
                    <tr>
                      <td>
                        <div class="d-flex align-items-center gap-3">
                          ${bookThumbHtml(b, catName)}
                          <div>
                            <div class="fw-bold text-dark book-detail-link" data-book-detail="${b.id}">${esc(b.title)}</div>
                            <div class="small text-muted font-monospace"><i class="bi bi-upc-scan"></i> ${esc(b.code)}</div>
                          </div>
                        </div>
                      </td>
                      <td><span class="text-muted small"><i class="bi bi-person"></i> ${esc(b.author)}</span></td>
                      <td><span class="badge badge-soft-info">${esc(catName)}</span></td>
                      <td class="text-center">
                        ${b.available > 0 ? `
                          <span class="badge badge-soft-success"><i class="bi bi-check2 me-1"></i> Còn ${b.available} cuốn</span>
                        ` : `
                          <span class="badge badge-soft-danger"><i class="bi bi-hourglass me-1"></i> Đã hết</span>
                        `}
                      </td>
                      <td class="text-end text-nowrap">
                        ${b.available > 0 ? `
                          <button type="button" class="btn btn-sm btn-primary py-1 px-3" data-student-borrow="${b.id}" ${disabledBorrow ? 'disabled' : ''}>
                            <i class="bi bi-journal-plus me-1"></i> Mượn sách này
                          </button>
                        ` : `
                          <button type="button" class="btn btn-sm btn-outline-warning py-1 px-3" data-reserve-book="${b.id}" ${alreadyReserved ? 'disabled' : ''}>
                            <i class="bi bi-bookmark-plus me-1"></i> ${alreadyReserved ? 'Đã đặt trước' : 'Đặt trước'}
                          </button>
                        `}
                      </td>
                    </tr>
                  `;
                }).join('') : `
                  <tr>
                    <td colspan="5" class="text-center py-5 text-muted">
                      <i class="bi bi-inbox fs-2 d-block mb-1 text-secondary"></i>
                      Không tìm thấy tài liệu nào phù hợp.
                    </td>
                  </tr>
                `}
              </tbody>
            </table>
          </div>
        </div>

        <div class="card shadow-sm border-0">
          <div class="card-header-clean bg-light">
            <div class="d-flex align-items-center gap-2">
              <i class="bi bi-clock-history text-secondary"></i>
              <span class="fw-bold">Lịch sử đã mượn &amp; đã trả</span>
            </div>
            <span class="badge badge-soft-info">${myHistory.length} lượt</span>
          </div>
          <div class="table-responsive">
            <table class="table table-hover align-middle">
              <thead>
                <tr>
                  <th>Mã phiếu</th>
                  <th>Tài liệu</th>
                  <th>Ngày mượn</th>
                  <th>Ngày trả</th>
                  <th class="text-end">Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                ${myHistory.length ? myHistory.map((l) => {
                  const book = bookMap.get(l.bookId);
                  return `
                    <tr>
                      <td><span class="font-monospace text-muted small">#${l.id}</span></td>
                      <td>
                        <div class="fw-semibold text-dark">${esc(book?.title || '—')}</div>
                        <div class="small text-muted font-monospace">${esc(book?.code || '')}</div>
                      </td>
                      <td><span class="small text-muted">${formatDateVN(l.borrowDate)}</span></td>
                      <td><span class="small text-success fw-semibold">${formatDateVN(l.returnDate)}</span></td>
                      <td class="text-end"><span class="badge badge-soft-success"><i class="bi bi-check-circle-fill me-1"></i> Đã trả</span></td>
                    </tr>
                  `;
                }).join('') : `
                  <tr>
                    <td colspan="5" class="text-center py-4 text-muted">Bạn chưa có lịch sử hoàn trả tài liệu nào.</td>
                  </tr>
                `}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  // ---------- 10. Overdue List ----------
  function renderOverdueList(state) {
    const today = global.MuceStore.todayISO();
    const bookMap = global.MuceStore.getBookMap(state);
    const memberMap = global.MuceStore.getMemberMap(state);

    const rows = state.loans
      .filter((l) => !l.returnDate && l.dueDate && l.dueDate < today)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
      .map((loan) => {
        const lateDays = daysBetween(loan.dueDate, today);
        return {
          loan,
          book: bookMap.get(loan.bookId),
          member: memberMap.get(loan.memberId),
          lateDays,
          urgent: lateDays >= 7,
        };
      });

    return `
      <div class="fade-in-view">
        <div class="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3 mb-4">
          <div>
            <div class="d-flex align-items-center gap-2">
              <h2 class="page-title text-danger">Tài liệu Quá hạn Chưa trả</h2>
              <span class="badge bg-danger fs-6">${rows.length} phiếu</span>
            </div>
            <p class="page-subtitle">Danh sách bạn đọc trễ hạn để cán bộ thư viện liên hệ đôn đốc, nhắc nhở trả sách</p>
          </div>
          <div>
            <button type="button" class="btn btn-outline-success" id="btnExportCsvOverdue">
              <i class="bi bi-file-earmark-spreadsheet"></i> Xuất danh sách Excel
            </button>
          </div>
        </div>

        <div class="card mb-4 border-danger-subtle" style="background: #fff5f5;">
          <div class="card-body p-3 d-flex align-items-center gap-3">
            <div class="stat-icon bg-danger text-white rounded-3">
              <i class="bi bi-bell-fill"></i>
            </div>
            <div>
              <div class="fw-bold text-danger">Quy trình xử lý quá hạn:</div>
              <div class="small text-muted">
                • Trễ từ <b>1 đến 6 ngày</b>: Nhắc nhở qua số điện thoại hoặc email sinh viên.<br>
                • Trễ từ <b>7 ngày trở lên</b>: Đánh dấu <span class="badge badge-soft-danger font-monospace">KHẨN</span>, tạm khoá quyền mượn sách mới trên toàn hệ thống.
              </div>
            </div>
          </div>
        </div>

        ${rows.length ? `
          <div class="card shadow-sm border-0">
            <div class="table-responsive">
              <table class="table table-hover align-middle">
                <thead>
                  <tr>
                    <th>Tài liệu vi phạm</th>
                    <th>Bạn đọc mượn</th>
                    <th>Lớp</th>
                    <th>Điện thoại liên hệ</th>
                    <th>Hạn trả ban đầu</th>
                    <th class="text-center">Số ngày trễ</th>
                    <th class="text-end">Xử lý tại chỗ</th>
                  </tr>
                </thead>
                <tbody>
                  ${rows.map((r) => `
                    <tr ${r.urgent ? 'style="background: #fff1f2;"' : ''}>
                      <td>
                        <div class="fw-bold text-dark">${esc(r.book?.title || '—')}</div>
                        <div class="small text-muted font-monospace"><i class="bi bi-upc-scan"></i> ${esc(r.book?.code || '')}</div>
                      </td>
                      <td>
                        <div class="fw-semibold text-dark">${esc(r.member?.name || '—')}</div>
                        <div class="small text-muted">${esc(r.member?.code || '')} · ${esc(r.member?.faculty || '')}</div>
                      </td>
                      <td><span class="fw-semibold text-secondary">${esc(r.member?.className || '—')}</span></td>
                      <td>
                        ${r.member?.phone ? `
                          <a href="tel:${esc(r.member.phone)}" class="btn btn-sm btn-outline-danger py-1 px-2">
                            <i class="bi bi-telephone-outbound-fill me-1"></i> ${esc(r.member.phone)}
                          </a>
                        ` : '<span class="text-muted small">Chưa có SĐT</span>'}
                      </td>
                      <td><span class="text-muted small">${formatDateVN(r.loan.dueDate)}</span></td>
                      <td class="text-center">
                        ${r.urgent ? `
                          <span class="badge badge-soft-danger fs-6 py-2 px-3">
                            <i class="bi bi-exclamation-triangle-fill text-danger me-1"></i> KHẨN: +${r.lateDays} ngày
                          </span>
                        ` : `
                          <span class="badge badge-soft-warning fs-6 py-2 px-3">
                            <i class="bi bi-clock-history me-1"></i> +${r.lateDays} ngày
                          </span>
                        `}
                      </td>
                      <td class="text-end">
                        <button type="button" class="btn btn-sm btn-success py-1 px-3"
                                data-return-loan="${r.loan.id}" data-from="overdue"
                                data-member-name="${esc(r.member?.name || '')}" data-book-title="${esc(r.book?.title || '')}">
                          <i class="bi bi-check2-circle"></i> Xác nhận đã trả
                        </button>
                      </td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>
        ` : `
          <div class="card p-5 text-center border-0 shadow-sm" style="background: linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%);">
            <div class="text-success mb-3"><i class="bi bi-emoji-smile fs-1"></i></div>
            <h4 class="fw-bold text-success">Tuyệt vời! Không có tài liệu nào bị quá hạn</h4>
            <p class="text-muted mb-0">Tất cả bạn đọc đều đang trả sách đúng thời hạn quy định.</p>
          </div>
        `}
      </div>
    `;
  }

  // ---------- 11. Loans List ----------
  function renderLoanList(state, params) {
    const today = global.MuceStore.todayISO();
    const status = params.status || '';
    const q = (params.q || '').trim();
    const page = Number(params.page) || 1;
    const catMap = global.MuceStore.getCategoryMap(state);
    const bookMap = global.MuceStore.getBookMap(state);
    const memberMap = global.MuceStore.getMemberMap(state);
    const maxRenewals = global.MuceStore.MAX_RENEWALS;

    let filtered = [...state.loans].sort((a, b) => b.borrowDate.localeCompare(a.borrowDate) || b.id - a.id);
    if (status) {
      filtered = filtered.filter((l) => l.status === status);
    }
    if (q) {
      const ql = q.toLowerCase();
      filtered = filtered.filter((l) => {
        const book = bookMap.get(l.bookId);
        const member = memberMap.get(l.memberId);
        return (
          `#${l.id}`.includes(ql) ||
          String(l.id) === ql ||
          (book && (book.title.toLowerCase().includes(ql) || book.code.toLowerCase().includes(ql))) ||
          (member && (member.name.toLowerCase().includes(ql) || member.code.toLowerCase().includes(ql)))
        );
      });
    }
    const pageInfo = paginate(filtered, page);

    const statuses = [
      ['BORROWING', 'Đang mượn', 'bi-hourglass-split text-primary'],
      ['OVERDUE', 'Quá hạn', 'bi-exclamation-octagon text-danger'],
      ['RETURNED', 'Đã trả', 'bi-check2-circle text-success'],
    ];

    return `
      <div class="fade-in-view">
        <div class="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3 mb-4">
          <div>
            <h2 class="page-title">Sổ theo dõi Mượn - Trả</h2>
            <p class="page-subtitle">Quản lý ${filtered.length} phiếu mượn tài liệu của sinh viên và cán bộ giảng viên</p>
          </div>
          <div class="d-flex gap-2 flex-wrap">
            <button type="button" class="btn btn-outline-danger" data-open-reset-modal="1">
              <i class="bi bi-arrow-counterclockwise"></i> Reset dữ liệu
            </button>
            <button type="button" class="btn btn-outline-success" id="btnExportCsvLoans">
              <i class="bi bi-file-earmark-spreadsheet"></i> Xuất Excel (CSV)
            </button>
            <a class="btn btn-primary" href="#loans/new">
              <i class="bi bi-plus-lg"></i> Tạo phiếu mượn mới
            </a>
          </div>
        </div>

        <div class="card mb-4">
          <div class="card-body p-3">
            <form class="row g-2 align-items-center" id="loanFilterForm">
              <input type="hidden" name="status" value="${esc(status)}">
              <div class="col-md-6">
                <div class="input-group">
                  <span class="input-group-text bg-white border-end-0 text-muted">
                    <i class="bi bi-search"></i>
                  </span>
                  <input class="form-control border-start-0 ps-0" name="q" value="${esc(q)}" placeholder="Tìm theo mã phiếu, tên/mã sách, tên/mã sinh viên...">
                </div>
              </div>
              <div class="col-auto d-flex gap-2">
                <button class="btn btn-primary" type="submit">
                  <i class="bi bi-search"></i> Tìm phiếu
                </button>
                ${(q || status) ? `
                  <a class="btn btn-outline-secondary" href="#loans">
                    <i class="bi bi-x-circle"></i> Xoá lọc
                  </a>
                ` : ''}
              </div>
            </form>
          </div>
        </div>

        <ul class="nav nav-pills mb-4 gap-2">
          <li class="nav-item">
            <a class="nav-link ${!status ? 'active' : ''}" href="#loans${q ? `?q=${encodeURIComponent(q)}` : ''}">
              <i class="bi bi-collection"></i> Tất cả phiếu
            </a>
          </li>
          ${statuses.map(([val, label, icon]) => `
            <li class="nav-item">
              <a class="nav-link ${status === val ? 'active' : ''}" href="#loans?status=${val}${q ? `&q=${encodeURIComponent(q)}` : ''}">
                <i class="bi ${icon}"></i> ${label}
              </a>
            </li>
          `).join('')}
        </ul>

        <div class="card">
          <div class="table-responsive">
            <table class="table table-hover align-middle">
              <thead>
                <tr>
                  <th>Mã phiếu</th>
                  <th>Tài liệu mượn</th>
                  <th>Người mượn</th>
                  <th>Ngày mượn</th>
                  <th>Hẹn trả</th>
                  <th>Ngày trả</th>
                  <th class="text-center">Trạng thái</th>
                  <th class="text-end">Hành động</th>
                </tr>
              </thead>
              <tbody>
                ${pageInfo.items.length ? pageInfo.items.map((l) => {
                  const book = bookMap.get(l.bookId);
                  const member = memberMap.get(l.memberId);
                  const catName = book ? (catMap.get(book.categoryId)?.name || '—') : '—';
                  const isLate = l.dueDate && today > l.dueDate && !l.returnDate;
                  const canRenew = !l.returnDate && l.status === 'BORROWING' && !isLate && (l.renewCount || 0) < maxRenewals;
                  return `
                    <tr ${l.status === 'OVERDUE' ? 'style="background-color: #fff1f2;"' : ''}>
                      <td><span class="font-monospace text-muted small">#${l.id}</span></td>
                      <td>
                        <div class="fw-bold text-dark ${book ? 'book-detail-link' : ''}" ${book ? `data-book-detail="${book.id}"` : ''}>${esc(book?.title || '—')}</div>
                        <div class="small text-muted"><i class="bi bi-upc-scan"></i> Mã: ${esc(book?.code || '')} · ${esc(catName)}</div>
                      </td>
                      <td>
                        <div class="fw-semibold text-dark">${esc(member?.name || '—')}</div>
                        <div class="small text-muted"><i class="bi bi-person-vcard"></i> ${esc(member?.code || '')} · ${esc(member?.className || member?.faculty || '—')}</div>
                      </td>
                      <td><span class="small text-muted">${formatDateVN(l.borrowDate)}</span></td>
                      <td>
                        <span class="small ${isLate ? 'text-danger fw-bold' : 'text-muted'}">${formatDateVN(l.dueDate)}</span>
                        ${l.renewCount ? `<div class="small text-primary" style="font-size: 0.72rem;">Gia hạn ×${l.renewCount}</div>` : ''}
                      </td>
                      <td>
                        ${l.returnDate ? `<span class="small text-success fw-semibold">${formatDateVN(l.returnDate)}</span>` : '<span class="text-muted small">—</span>'}
                      </td>
                      <td class="text-center">
                        ${l.status === 'BORROWING' ? '<span class="badge badge-soft-warning"><i class="bi bi-hourglass-split me-1"></i> Đang mượn</span>' :
                          l.status === 'OVERDUE' ? '<span class="badge badge-soft-danger"><i class="bi bi-exclamation-diamond-fill me-1"></i> Quá hạn</span>' :
                          '<span class="badge badge-soft-success"><i class="bi bi-check-circle-fill me-1"></i> Đã trả</span>'}
                      </td>
                      <td class="text-end text-nowrap">
                        ${canRenew ? `
                          <button type="button" class="btn btn-sm btn-outline-primary py-1 px-2" data-renew-loan="${l.id}" title="Gia hạn thêm 7 ngày">
                            <i class="bi bi-calendar-plus"></i> +7d
                          </button>
                        ` : ''}
                        ${!l.returnDate ? `
                          <button type="button" class="btn btn-sm btn-success py-1 px-2 ms-1"
                                  data-return-loan="${l.id}" data-from="loans"
                                  data-member-name="${esc(member?.name || '')}" data-book-title="${esc(book?.title || '')}">
                            <i class="bi bi-box-arrow-in-left"></i> Trả
                          </button>
                        ` : ''}
                        <button type="button" class="btn btn-sm btn-outline-secondary py-1 px-2 ms-1" data-print-loan="${l.id}" title="Xem & In phiếu mượn/trả">
                          <i class="bi bi-printer"></i>
                        </button>
                        <button type="button" class="btn btn-sm btn-outline-danger py-1 px-2 ms-1"
                                data-delete-loan="${l.id}" data-book-title="${esc(book?.title || '')}" title="Xoá phiếu này">
                          <i class="bi bi-trash3"></i>
                        </button>
                      </td>
                    </tr>
                  `;
                }).join('') : `
                  <tr>
                    <td colspan="8" class="text-center py-5">
                      <div class="text-muted">
                        <i class="bi bi-journal-check fs-1 d-block mb-2 text-secondary"></i>
                        Không có phiếu mượn nào trong danh sách.
                      </div>
                    </td>
                  </tr>
                `}
              </tbody>
            </table>
          </div>
        </div>

        ${paginationHtml(pageInfo, 'loans')}
      </div>
    `;
  }

  // ---------- 12. Loan Form ----------
  function renderLoanForm(state, values, errors) {
    const defaultDue = global.MuceData.addDays(global.MuceStore.todayISO(), 14);
    const v = values || { dueDate: defaultDue };
    const errs = errors || {};
    const books = [...state.books].sort((a, b) => a.title.localeCompare(b.title, 'vi'));
    const members = [...state.members].sort((a, b) => a.code.localeCompare(b.code));

    return `
      <div class="row justify-content-center fade-in-view">
        <div class="col-lg-7">
          <div class="card shadow-sm border-0">
            <div class="card-header-clean bg-light">
              <div class="d-flex align-items-center gap-2">
                <i class="bi bi-journal-arrow-up text-primary fs-4"></i>
                <div>
                  <h4 class="mb-0 fw-bold">Tạo phiếu mượn mới</h4>
                  <small class="text-muted">Chọn sách, bạn đọc và ngày hẹn trả</small>
                </div>
              </div>
              <a class="btn btn-sm btn-outline-secondary" href="#loans"><i class="bi bi-arrow-left"></i> Quay lại</a>
            </div>
            <div class="card-body p-4">
              <form id="loanForm">
                <div class="mb-3">
                  <label class="form-label">Sách <span class="text-danger">*</span></label>
                  <select class="form-select" name="bookId" required>
                    <option value="">-- Chọn tài liệu --</option>
                    ${books.map((b) => `
                      <option value="${b.id}" ${Number(v.bookId) === b.id ? 'selected' : ''} ${b.available <= 0 ? 'disabled' : ''}>
                        ${esc(b.code)} - ${esc(b.title)} (còn ${b.available}/${b.quantity})
                      </option>
                    `).join('')}
                  </select>
                  ${errs.bookId ? `<div class="text-danger small mt-1">${esc(errs.bookId)}</div>` : ''}
                </div>

                <div class="mb-3">
                  <label class="form-label">Bạn đọc <span class="text-danger">*</span></label>
                  <select class="form-select" name="memberId" required>
                    <option value="">-- Chọn bạn đọc --</option>
                    ${members.map((m) => `
                      <option value="${m.id}" ${Number(v.memberId) === m.id ? 'selected' : ''}>
                        ${esc(m.code)} - ${esc(m.name)} (${esc(m.className || m.faculty || '—')})
                      </option>
                    `).join('')}
                  </select>
                  ${errs.memberId ? `<div class="text-danger small mt-1">${esc(errs.memberId)}</div>` : ''}
                </div>

                <div class="mb-4">
                  <label class="form-label">Hẹn trả <span class="text-danger">*</span></label>
                  <input class="form-control" type="date" name="dueDate" value="${esc(v.dueDate || defaultDue)}" required>
                  ${errs.dueDate ? `<div class="text-danger small mt-1">${esc(errs.dueDate)}</div>` : ''}
                </div>

                <div class="d-flex justify-content-end gap-2 pt-3 border-top">
                  <a class="btn btn-outline-secondary" href="#loans"><i class="bi bi-x-lg"></i> Huỷ bỏ</a>
                  <button class="btn btn-primary" type="submit"><i class="bi bi-check-lg"></i> Xác nhận mượn</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // ---------- 13. Categories Management ----------
  function renderCategoryList(state, editCat, errorMsg) {
    const counts = new Map();
    for (const b of state.books) {
      counts.set(b.categoryId, (counts.get(b.categoryId) || 0) + 1);
    }
    const sorted = [...state.categories].sort((a, b) => a.name.localeCompare(b.name, 'vi'));

    return `
      <div class="fade-in-view">
        <div class="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3 mb-4">
          <div>
            <h2 class="page-title">Quản lý Khoa / Ngành</h2>
            <p class="page-subtitle">Danh mục phân loại tài liệu thư viện MUCE (${sorted.length} danh mục)</p>
          </div>
          <div>
            <a class="btn btn-outline-secondary" href="#books">
              <i class="bi bi-arrow-left"></i> Về kho sách
            </a>
          </div>
        </div>

        <div class="row g-4">
          <div class="col-lg-4">
            <div class="card shadow-sm border-0">
              <div class="card-header-clean bg-light">
                <span class="fw-bold">
                  <i class="bi bi-tag-fill text-primary me-1"></i>
                  ${editCat ? 'Cập nhật Khoa / Ngành' : 'Thêm Khoa / Ngành mới'}
                </span>
              </div>
              <div class="card-body p-4">
                ${errorMsg ? `<div class="alert alert-danger py-2 px-3 small mb-3">${esc(errorMsg)}</div>` : ''}
                <form id="categoryForm" data-edit-id="${editCat ? editCat.id : ''}">
                  <div class="mb-3">
                    <label class="form-label">Tên khoa / ngành <span class="text-danger">*</span></label>
                    <input class="form-control" name="name" value="${esc(editCat ? editCat.name : '')}" placeholder="VD: Kỹ thuật phần mềm" required>
                  </div>
                  <div class="d-flex gap-2">
                    <button type="submit" class="btn btn-primary flex-grow-1">
                      <i class="bi bi-check-lg"></i> ${editCat ? 'Lưu thay đổi' : 'Thêm danh mục'}
                    </button>
                    ${editCat ? `<a class="btn btn-outline-secondary" href="#categories">Huỷ</a>` : ''}
                  </div>
                </form>
              </div>
            </div>
          </div>

          <div class="col-lg-8">
            <div class="card shadow-sm border-0">
              <div class="table-responsive">
                <table class="table table-hover align-middle">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Tên Khoa / Ngành</th>
                      <th class="text-center">Số tài liệu</th>
                      <th class="text-end">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${sorted.map((c) => {
                      const bookCount = counts.get(c.id) || 0;
                      const style = global.MuceData.getCategoryStyle(c.name);
                      return `
                        <tr>
                          <td><span class="font-monospace text-muted small">#${c.id}</span></td>
                          <td>
                            <div class="d-flex align-items-center gap-2">
                              <span class="rounded d-inline-flex align-items-center justify-content-center text-white"
                                    style="width: 28px; height: 28px; background: ${style.gradient}; font-size: 0.85rem;">
                                <i class="bi ${style.icon}"></i>
                              </span>
                              <span class="fw-semibold text-dark">${esc(c.name)}</span>
                            </div>
                          </td>
                          <td class="text-center">
                            <a href="#books?category=${c.id}" class="badge badge-soft-primary text-decoration-none">
                              ${bookCount} đầu sách
                            </a>
                          </td>
                          <td class="text-end text-nowrap">
                            <a class="btn btn-sm btn-outline-primary py-1 px-2" href="#categories?edit=${c.id}">
                              <i class="bi bi-pencil-square"></i> Sửa
                            </a>
                            <button type="button" class="btn btn-sm btn-outline-danger py-1 px-2 ms-1"
                                    data-delete-category="${c.id}" data-name="${esc(c.name)}">
                              <i class="bi bi-trash3"></i> Xoá
                            </button>
                          </td>
                        </tr>
                      `;
                    }).join('')}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // ---------- Modals (Chi tiết sách, Thẻ QR, In phiếu) ----------
  function renderBookDetailModal(state, bookId) {
    const book = state.books.find((b) => b.id === Number(bookId));
    if (!book) return null;
    const catMap = global.MuceStore.getCategoryMap(state);
    const memberMap = global.MuceStore.getMemberMap(state);
    const catName = catMap.get(book.categoryId)?.name || '—';

    const activeBorrowers = state.loans
      .filter((l) => l.bookId === book.id && !l.returnDate)
      .map((l) => ({
        loan: l,
        member: memberMap.get(l.memberId),
      }));

    const waitingReservations = (state.reservations || [])
      .filter((r) => r.bookId === book.id && r.status === 'WAITING')
      .map((r) => ({
        reservation: r,
        member: memberMap.get(r.memberId),
      }));

    const bodyHtml = `
      <div class="d-flex flex-column flex-md-row gap-4">
        <div class="d-flex flex-column align-items-center gap-3">
          ${bookModalCoverHtml(book, catName)}
          ${renderQrSvg(`MUCE:BOOK:${book.code}`, book.code)}
        </div>
        <div class="flex-grow-1">
          <div class="d-flex flex-wrap gap-2 mb-2">
            <span class="badge badge-soft-primary font-monospace">${esc(book.code)}</span>
            <span class="badge badge-soft-info">${esc(catName)}</span>
            ${book.available > 0 ? `<span class="badge badge-soft-success">Còn ${book.available}/${book.quantity} bản</span>` : `<span class="badge badge-soft-danger">Đã hết bản mượn</span>`}
          </div>
          <h4 class="fw-bold text-dark mb-2">${esc(book.title)}</h4>
          <div class="row g-2 small text-muted mb-3">
            <div class="col-sm-6"><i class="bi bi-person text-primary me-1"></i> Tác giả: <b class="text-dark">${esc(book.author)}</b></div>
            <div class="col-sm-6"><i class="bi bi-building text-primary me-1"></i> NXB: <b class="text-dark">${esc(book.publisher || '—')}</b></div>
            <div class="col-sm-6"><i class="bi bi-calendar3 text-primary me-1"></i> Năm xuất bản: <b class="text-dark">${esc(book.year || '—')}</b></div>
            <div class="col-sm-6"><i class="bi bi-journal-plus text-primary me-1"></i> Ngày nhập: <b class="text-dark">${formatDateVN(book.createdAt)}</b></div>
          </div>
          <div class="p-3 rounded-3 bg-light small mb-3">
            <div class="fw-bold text-dark mb-1">Tóm tắt / Ghi chú:</div>
            <div class="text-muted">${esc(book.description || 'Giáo trình / tài liệu tham khảo phục vụ giảng dạy và học tập tại Trường ĐH Xây dựng Miền Trung (MUCE).')}</div>
          </div>

          <div class="small">
            <div class="fw-bold text-dark mb-1"><i class="bi bi-people text-primary me-1"></i> Đang mượn cuốn này (${activeBorrowers.length}):</div>
            ${activeBorrowers.length ? `
              <ul class="list-unstyled mb-2">
                ${activeBorrowers.map((x) => `
                  <li class="text-muted">• <b>${esc(x.member?.name || '—')}</b> (${esc(x.member?.code || '')}) — hẹn trả ${formatDateVN(x.loan.dueDate)}</li>
                `).join('')}
              </ul>
            ` : '<div class="text-muted mb-2">Hiện không có ai đang giữ cuốn này.</div>'}

            ${waitingReservations.length ? `
              <div class="fw-bold text-warning mt-2 mb-1"><i class="bi bi-bell-fill me-1"></i> Đang đặt trước (${waitingReservations.length}):</div>
              <ul class="list-unstyled mb-0">
                ${waitingReservations.map((x) => `
                  <li class="text-muted">• <b>${esc(x.member?.name || '—')}</b> (${esc(x.member?.code || '')}) — đặt ngày ${formatDateVN(x.reservation.createdAt)}</li>
                `).join('')}
              </ul>
            ` : ''}
          </div>
        </div>
      </div>
    `;

    return {
      title: `Chi tiết tài liệu · ${book.code}`,
      bodyHtml,
      footerHtml: `<button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Đóng</button>`,
    };
  }

  function renderMemberCardModal(state, memberId) {
    const member = state.members.find((m) => m.id === Number(memberId));
    if (!member) return null;
    const bodyHtml = `
      <div class="print-slip">
        <div class="d-flex justify-content-between align-items-center border-bottom pb-3 mb-3">
          <div>
            <div class="small text-uppercase fw-bold text-primary">Trường Đại học Xây dựng Miền Trung (MUCE)</div>
            <h4 class="fw-bold mb-0">THẺ BẠN ĐỌC THƯ VIỆN ĐIỆN TỬ</h4>
          </div>
          <span class="badge badge-soft-primary font-monospace fs-6">${esc(member.code)}</span>
        </div>
        <div class="d-flex flex-column flex-sm-row align-items-center justify-content-between gap-4">
          <div class="flex-grow-1">
            <div class="mb-2"><span class="text-muted small">Họ và tên:</span><div class="fs-5 fw-bold text-dark">${esc(member.name)}</div></div>
            <div class="row g-2 small">
              <div class="col-sm-6"><span class="text-muted">Khoa:</span> <div class="fw-semibold">${esc(member.faculty || '—')}</div></div>
              <div class="col-sm-6"><span class="text-muted">Lớp:</span> <div class="fw-semibold">${esc(member.className || '—')}</div></div>
              <div class="col-sm-6"><span class="text-muted">Điện thoại:</span> <div class="fw-semibold">${esc(member.phone || '—')}</div></div>
              <div class="col-sm-6"><span class="text-muted">Ngày cấp thẻ:</span> <div class="fw-semibold">${formatDateVN(member.joinedAt)}</div></div>
            </div>
          </div>
          <div class="flex-shrink-0">
            ${renderQrSvg(`MUCE:MEMBER:${member.code}`, member.code)}
          </div>
        </div>
      </div>
    `;
    return {
      title: `Thẻ thư viện · ${member.code}`,
      bodyHtml,
      footerHtml: `
        <button type="button" class="btn btn-outline-secondary no-print" data-bs-dismiss="modal">Đóng</button>
        <button type="button" class="btn btn-primary no-print" onclick="window.print()">
          <i class="bi bi-printer"></i> In thẻ bạn đọc
        </button>
      `,
    };
  }

  function renderLoanPrintModal(state, loanId) {
    const loan = state.loans.find((l) => l.id === Number(loanId));
    if (!loan) return null;
    const book = state.books.find((b) => b.id === loan.bookId);
    const member = state.members.find((m) => m.id === loan.memberId);
    const cat = book ? state.categories.find((c) => c.id === book.categoryId) : null;
    const statusLabel = loan.status === 'RETURNED' ? 'Đã hoàn trả' : (loan.status === 'OVERDUE' ? 'Quá hạn' : 'Đang mượn');

    const bodyHtml = `
      <div class="print-slip">
        <div class="d-flex justify-content-between align-items-start border-bottom pb-3 mb-3">
          <div>
            <div class="small text-uppercase fw-bold text-primary">Thư viện Trường ĐH Xây dựng Miền Trung (MUCE)</div>
            <div class="small text-muted">195 Hà Huy Tập, tỉnh Đắk Lắk</div>
            <h4 class="fw-bold mt-2 mb-0">${loan.returnDate ? 'BIÊN BẢN TRẢ TÀI LIỆU' : 'PHIẾU MƯỢN TÀI LIỆU'}</h4>
          </div>
          <div class="text-end">
            <div class="font-monospace fw-bold fs-5 text-dark">#${loan.id}</div>
            <span class="badge ${loan.status === 'RETURNED' ? 'badge-soft-success' : (loan.status === 'OVERDUE' ? 'badge-soft-danger' : 'badge-soft-warning')}">${statusLabel}</span>
          </div>
        </div>

        <div class="row g-3 align-items-center mb-4">
          <div class="col-md-8">
            <table class="table table-sm table-borderless mb-0">
              <tbody>
                <tr><td class="text-muted" style="width: 135px;">Bạn đọc:</td><td class="fw-bold">${esc(member?.name || '—')} (${esc(member?.code || '')})</td></tr>
                <tr><td class="text-muted">Khoa / Lớp:</td><td>${esc(member?.faculty || '—')} · ${esc(member?.className || '—')}</td></tr>
                <tr><td class="text-muted">Tài liệu:</td><td class="fw-bold">${esc(book?.title || '—')}</td></tr>
                <tr><td class="text-muted">Mã sách / Ngành:</td><td><span class="font-monospace">${esc(book?.code || '')}</span> · ${esc(cat?.name || '—')}</td></tr>
                <tr><td class="text-muted">Ngày mượn:</td><td>${formatDateVN(loan.borrowDate)}</td></tr>
                <tr><td class="text-muted">Hẹn trả:</td><td class="fw-bold">${formatDateVN(loan.dueDate)}</td></tr>
                <tr><td class="text-muted">Ngày trả thực tế:</td><td>${loan.returnDate ? `<b class="text-success">${formatDateVN(loan.returnDate)}</b>` : 'Chưa trả'}</td></tr>
              </tbody>
            </table>
          </div>
          <div class="col-md-4 text-center">
            ${renderQrSvg(`MUCE:LOAN:${loan.id}:${book?.code || ''}`, `PHIẾU #${loan.id}`)}
          </div>
        </div>

        <div class="row text-center pt-3 border-top small">
          <div class="col-6">
            <div class="fw-bold">Người mượn</div>
            <div class="text-muted">(Ký và ghi rõ họ tên)</div>
          </div>
          <div class="col-6">
            <div class="fw-bold">Cán bộ thư viện</div>
            <div class="text-muted">(Ký xác nhận)</div>
          </div>
        </div>
      </div>
    `;

    return {
      title: `Phiếu mượn - trả #${loan.id}`,
      bodyHtml,
      footerHtml: `
        <button type="button" class="btn btn-outline-secondary no-print" data-bs-dismiss="modal">Đóng</button>
        <button type="button" class="btn btn-primary no-print" onclick="window.print()">
          <i class="bi bi-printer"></i> In phiếu ngay
        </button>
      `,
    };
  }

  // ---------- 14. Accounts Management (Firebase Auth + Role Assignment by Admin) ----------
  function roleLabel(role) {
    if (role === 'admin') return { text: 'Quản trị viên (Admin)', cls: 'badge-soft-primary' };
    if (role === 'staff') return { text: 'Người quản lý', cls: 'badge-soft-info' };
    return { text: 'Học sinh / Sinh viên', cls: 'badge-soft-success' };
  }

  function renderAccountsPage(auth, usersResult) {
    const isFirebase = auth && auth.mode === 'firebase';
    const isAdmin = auth && auth.role === 'admin';
    const myRole = roleLabel(auth && auth.role);
    const users = (usersResult && usersResult.users) || [];
    const usersErr = usersResult && !usersResult.ok ? usersResult.error : '';
    const hasAnyAdmin = users.some((u) => u.role === 'admin');

    return `
      <div class="fade-in-view">
        <div class="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3 mb-4">
          <div>
            <h2 class="page-title">${isAdmin ? 'Quản lý Tài khoản &amp; Phân quyền' : 'Tài khoản cá nhân'}</h2>
            <p class="page-subtitle">${isAdmin ? 'Hồ sơ cá nhân, đổi mật khẩu và cấp chức vụ (Sinh viên / Cán bộ / Quản trị viên)' : 'Thông tin tài khoản MUCE và đổi mật khẩu'}</p>
          </div>
          ${isAdmin ? `
            <div class="d-flex gap-2 flex-wrap">
              <button type="button" class="btn btn-outline-danger" data-open-reset-modal="1">
                <i class="bi bi-arrow-counterclockwise"></i> Reset dữ liệu Mượn - Trả
              </button>
              <button type="button" class="btn btn-outline-primary" id="btnRefreshAccounts">
                <i class="bi bi-arrow-clockwise"></i> Làm mới danh sách
              </button>
            </div>
          ` : ''}
        </div>

        <div class="row g-4 mb-4">
          <div class="${isAdmin ? 'col-lg-5' : 'col-lg-6 mx-auto'}">
            <div class="card shadow-sm border-0 h-100">
              <div class="card-header-clean bg-light">
                <span><i class="bi bi-person-badge-fill text-primary me-1"></i> Tài khoản đang đăng nhập</span>
                <span class="badge ${myRole.cls}">${myRole.text}</span>
              </div>
              <div class="card-body p-4">
                <div class="mb-3">
                  <div class="small text-muted">Họ và tên:</div>
                  <div class="fw-bold fs-5 text-dark">${esc(auth.username || '—')}</div>
                </div>
                <div class="mb-3">
                  <div class="small text-muted">Email MUCE:</div>
                  <div class="font-monospace small">${esc(auth.email || '—')}</div>
                  ${auth.studentCode ? `<div class="small text-muted mt-1">Mã SV: <b class="text-dark font-monospace">${esc(auth.studentCode)}</b> · ${esc(auth.className || auth.faculty || '')}</div>` : ''}
                  ${auth.uid ? `<div class="text-muted font-monospace mt-1" style="font-size: 0.72rem;">UID: ${esc(auth.uid)}</div>` : ''}
                </div>

                ${isFirebase ? `
                  <hr>
                  <form id="updateDisplayNameForm" class="mb-3">
                    <label class="form-label">Đổi tên hiển thị</label>
                    <div class="input-group">
                      <input class="form-control" name="displayName" value="${esc(auth.username || '')}" required>
                      <button class="btn btn-outline-primary" type="submit">Lưu</button>
                    </div>
                  </form>

                  <form id="changePasswordForm">
                    <label class="form-label">Đổi mật khẩu mới (≥ 6 ký tự)</label>
                    <div class="input-group">
                      <input class="form-control" type="password" name="newPassword" minlength="6" placeholder="Nhập mật khẩu mới..." required>
                      <button class="btn btn-primary" type="submit">Đổi MK</button>
                    </div>
                  </form>

                  ${!isAdmin && usersResult && usersResult.ok && !hasAnyAdmin ? `
                    <div class="alert alert-warning small mt-4 mb-0">
                      <div class="fw-bold mb-1"><i class="bi bi-shield-exclamation me-1"></i> Thiết lập Quản trị viên ban đầu</div>
                      <div class="mb-2">Hệ thống chưa có Quản trị viên Firebase nào. Nếu bạn là chủ hệ thống, bấm nút dưới để kích hoạt quyền Quản trị viên gốc:</div>
                      <button type="button" class="btn btn-sm btn-warning fw-bold" id="btnClaimInitialAdmin">
                        <i class="bi bi-shield-check"></i> Kích hoạt quyền Quản trị viên gốc
                      </button>
                    </div>
                  ` : ''}
                ` : `
                  <div class="alert alert-info small mb-0">
                    <i class="bi bi-info-circle-fill"></i>
                    Bạn đang dùng tài khoản Demo offline. Hãy đăng nhập bằng email <code>@muce.edu.vn</code> để đồng bộ và quản lý tài khoản trên Firebase.
                  </div>
                `}
              </div>
            </div>
          </div>

          ${isAdmin ? `
            <div class="col-lg-7">
              <div class="card shadow-sm border-0 h-100">
                <div class="card-header-clean bg-light">
                  <span><i class="bi bi-people-fill text-indigo me-1"></i> Phân quyền tài khoản (Firestore)</span>
                  <span class="badge badge-soft-primary">${users.length} tài khoản</span>
                </div>
                <div class="card-body p-0">
                  ${usersErr ? `
                    <div class="p-4">
                      <div class="alert alert-warning mb-0 small">
                        <i class="bi bi-exclamation-triangle-fill"></i> ${esc(usersErr)}
                      </div>
                    </div>
                  ` : users.length ? `
                    <div class="table-responsive">
                      <table class="table table-hover align-middle">
                        <thead>
                          <tr>
                            <th>Người dùng / Email</th>
                            <th>Chức vụ hiện tại</th>
                            <th>Trạng thái</th>
                            <th class="text-end">Cấp chức vụ &amp; Khoá</th>
                          </tr>
                        </thead>
                        <tbody>
                          ${users.map((u) => {
                            const isSelf = auth.uid && u.uid === auth.uid;
                            const badge = roleLabel(u.role);
                            return `
                              <tr>
                                <td>
                                  <div class="fw-bold text-dark">${esc(u.displayName || '—')} ${isSelf ? '<span class="badge badge-soft-info ms-1">Bạn</span>' : ''}</div>
                                  <div class="small text-muted font-monospace">${esc(u.email)}</div>
                                  ${u.studentCode ? `<div class="small text-muted">Mã SV: ${esc(u.studentCode)}</div>` : ''}
                                </td>
                                <td><span class="badge ${badge.cls}">${badge.text}</span></td>
                                <td>
                                  ${u.disabled ? '<span class="badge badge-soft-danger">Đã khoá</span>' : '<span class="badge badge-soft-success">Hoạt động</span>'}
                                </td>
                                <td class="text-end text-nowrap">
                                  <div class="d-inline-flex align-items-center gap-1">
                                    <select class="form-select form-select-sm" style="width: auto;" data-set-user-role="${esc(u.uid)}" ${!isFirebase ? 'disabled' : ''}>
                                      <option value="student" ${u.role === 'student' || !u.role ? 'selected' : ''}>Học sinh / Sinh viên</option>
                                      <option value="staff" ${u.role === 'staff' ? 'selected' : ''}>Người quản lý</option>
                                      <option value="admin" ${u.role === 'admin' ? 'selected' : ''}>Quản trị viên (Admin)</option>
                                    </select>
                                    ${!isSelf ? `
                                      <button type="button" class="btn btn-sm ${u.disabled ? 'btn-outline-success' : 'btn-outline-danger'} py-1 px-2"
                                              data-toggle-user-lock="${esc(u.uid)}" data-next-lock="${u.disabled ? '0' : '1'}" ${!isFirebase ? 'disabled' : ''}>
                                        ${u.disabled ? 'Mở khoá' : 'Khoá'}
                                      </button>
                                    ` : ''}
                                  </div>
                                </td>
                              </tr>
                            `;
                          }).join('')}
                        </tbody>
                      </table>
                    </div>
                  ` : `
                    <div class="p-4 text-center text-muted">
                      <i class="bi bi-person-lines-fill fs-2 d-block mb-2"></i>
                      ${isFirebase ? 'Chưa có tài khoản Firebase nào khác trong Firestore.' : 'Hãy đăng nhập bằng tài khoản Quản trị viên Firebase (@muce.edu.vn) để quản lý danh sách người dùng trên Cloud.'}
                    </div>
                  `}
                </div>
              </div>
            </div>
          ` : ''}
        </div>
      </div>
    `;
  }

  function renderEmailJsConfigModal() {
    const cfg = global.MuceFirebase && global.MuceFirebase.getEmailJsConfig ? global.MuceFirebase.getEmailJsConfig() : { serviceId: '', templateId: '', publicKey: '' };
    return {
      title: 'Cấu hình gửi OTP qua EmailJS (Tuỳ chọn)',
      bodyHtml: `
        <div class="alert alert-info small">
          <i class="bi bi-info-circle-fill"></i>
          <div>
            Nếu muốn gửi <b>mã OTP 6 số thật</b> về hộp thư <code>@muce.edu.vn</code> khi đăng ký, bạn tạo tài khoản miễn phí tại <b>emailjs.com</b> và tạo Template có biến <code>{{to_email}}</code>, <code>{{to_name}}</code>, <code>{{otp_code}}</code>. Nếu để trống, hệ thống sẽ dùng chế độ OTP mô phỏng trên màn hình.
          </div>
        </div>
        <form id="emailJsConfigForm">
          <div class="mb-3">
            <label class="form-label">Service ID</label>
            <input class="form-control font-monospace" name="serviceId" value="${esc(cfg.serviceId)}" placeholder="service_xxxxxxx">
          </div>
          <div class="mb-3">
            <label class="form-label">Template ID</label>
            <input class="form-control font-monospace" name="templateId" value="${esc(cfg.templateId)}" placeholder="template_xxxxxxx">
          </div>
          <div class="mb-3">
            <label class="form-label">Public Key</label>
            <input class="form-control font-monospace" name="publicKey" value="${esc(cfg.publicKey)}" placeholder="xxxxxxxxxxxxxxxxx">
          </div>
          <div class="d-flex justify-content-end gap-2 pt-2">
            <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Huỷ</button>
            <button type="submit" class="btn btn-primary"><i class="bi bi-save"></i> Lưu cấu hình</button>
          </div>
        </form>
      `,
      footerHtml: `<span class="small text-muted">Cấu hình được lưu trong LocalStorage của trình duyệt này.</span>`,
    };
  }

  function renderResetDataModal(state) {
    const returnedCount = state.loans.filter((l) => Boolean(l.returnDate)).length;
    const unreturnedCount = state.loans.filter((l) => !l.returnDate).length;
    const reserveCount = (state.reservations || []).filter((r) => r.status === 'WAITING').length;

    return {
      title: 'Làm sạch / Reset dữ liệu Hệ thống',
      bodyHtml: `
        <div class="alert alert-warning small mb-3">
          <i class="bi bi-exclamation-triangle-fill"></i>
          <div>Chọn mức độ làm sạch dữ liệu phù hợp (mọi thay đổi sẽ tự đồng bộ lên Cloud Firestore nếu đang kết nối):</div>
        </div>

        <div class="list-group">
          <div class="list-group-item d-flex justify-content-between align-items-center gap-3 py-3">
            <div>
              <div class="fw-bold text-dark">1. Xoá toàn bộ phiếu Đã trả</div>
              <div class="small text-muted">Dọn sạch lịch sử đã hoàn trả (${returnedCount} phiếu). Giữ nguyên người đang mượn &amp; quá hạn.</div>
            </div>
            <button type="button" class="btn btn-sm btn-outline-primary flex-shrink-0" data-clear-loans="returned" ${returnedCount === 0 ? 'disabled' : ''}>
              Xoá ${returnedCount} phiếu
            </button>
          </div>

          <div class="list-group-item d-flex justify-content-between align-items-center gap-3 py-3">
            <div>
              <div class="fw-bold text-dark">2. Xoá toàn bộ phiếu Chưa trả (Đang mượn &amp; Quá hạn)</div>
              <div class="small text-muted">Xoá ${unreturnedCount} phiếu chưa trả và tự động cộng lại số lượng sách khả dụng về kho.</div>
            </div>
            <button type="button" class="btn btn-sm btn-outline-warning flex-shrink-0" data-clear-loans="unreturned" ${unreturnedCount === 0 ? 'disabled' : ''}>
              Xoá ${unreturnedCount} phiếu
            </button>
          </div>

          <div class="list-group-item d-flex justify-content-between align-items-center gap-3 py-3">
            <div>
              <div class="fw-bold text-danger">3. Reset hoàn toàn Mượn - Trả &amp; Đặt trước về 0</div>
              <div class="small text-muted">Xoá sạch cả người mượn, người trả, người chưa trả (${state.loans.length} phiếu) và ${reserveCount} đặt trước. Giữ nguyên Kho sách &amp; Bạn đọc.</div>
            </div>
            <button type="button" class="btn btn-sm btn-danger flex-shrink-0" data-clear-loans="all">
              Reset về 0
            </button>
          </div>

          <div class="list-group-item d-flex justify-content-between align-items-center gap-3 py-3">
            <div>
              <div class="fw-bold text-danger">4. Reset sạch cả Bạn đọc + Mượn - Trả về 0</div>
              <div class="small text-muted">Xoá toàn bộ ${state.members.length} bạn đọc và ${state.loans.length} phiếu mượn để nhập dữ liệu thật từ đầu (chỉ giữ Kho sách &amp; Khoa/Ngành).</div>
            </div>
            <button type="button" class="btn btn-sm btn-outline-danger flex-shrink-0" data-clear-loans="all_with_members">
              Reset sạch
            </button>
          </div>

          <div class="list-group-item d-flex justify-content-between align-items-center gap-3 py-3 bg-light">
            <div>
              <div class="fw-bold text-dark">5. Khôi phục dữ liệu mẫu ban đầu</div>
              <div class="small text-muted">Nạp lại 39 đầu sách, 12 bạn đọc và 60 phiếu mượn mẫu để demo.</div>
            </div>
            <button type="button" class="btn btn-sm btn-outline-secondary flex-shrink-0" id="btnResetDemoFromModal">
              Nạp mẫu
            </button>
          </div>
        </div>
      `,
      footerHtml: `<button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Đóng</button>`,
    };
  }

  global.MuceViews = {
    renderLogin,
    renderAccountsPage,
    renderEmailJsConfigModal,
    renderResetDataModal,
    renderDashboard,
    renderBookList,
    renderBookForm,
    renderMemberList,
    renderMemberForm,
    renderRecommend,
    renderStudentRegister,
    renderStudentBooks,
    renderOverdueList,
    renderLoanList,
    renderLoanForm,
    renderCategoryList,
    renderBookDetailModal,
    renderMemberCardModal,
    renderLoanPrintModal,
  };
})(window);
