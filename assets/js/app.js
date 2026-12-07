/**
 * Bộ điều phối SPA (Hash Router + Event Handlers + Chart.js) cho Thư viện MUCE.
 */
(function (global) {
  'use strict';

  let monthlyChartInstance = null;
  let categoryChartInstance = null;
  let pendingFlash = null;

  const STAFF_ROUTES = new Set([
    'dashboard',
    'books',
    'books/new',
    'books/edit',
    'categories',
    'members',
    'members/new',
    'members/edit',
    'overdue',
    'loans',
    'loans/new',
  ]);

  function isStaffOrAdmin(auth) {
    return Boolean(auth && auth.loggedIn && (auth.role === 'admin' || auth.role === 'staff'));
  }

  function defaultHomeHash(auth) {
    if (!auth || !auth.loggedIn) return '#login';
    if (auth.role === 'admin' || auth.role === 'staff') return '#dashboard';
    const member = global.MuceStore.syncLoggedInStudentMember(auth);
    return member ? '#student-books' : '#student-register';
  }

  function updateCloudBadge(status) {
    const badge = document.getElementById('cloudSyncBadge');
    if (!badge || !status) return;
    const clsMap = {
      synced: 'badge-soft-success',
      syncing: 'badge-soft-warning',
      error: 'badge-soft-danger',
      empty: 'badge-soft-info',
      idle: 'badge-soft-info',
    };
    badge.className = `badge ${clsMap[status.state] || 'badge-soft-info'}`;
    const timeSuffix = status.updatedAt ? ` (${status.updatedAt})` : '';
    badge.innerHTML = `<i class="bi bi-cloud-check"></i> ${status.text}${timeSuffix}`;
  }

  function setFlash(type, message) {
    pendingFlash = { type, message };
  }

  function renderFlash() {
    const container = document.getElementById('flashContainer');
    if (!container) return;
    if (!pendingFlash) {
      container.innerHTML = '';
      return;
    }
    const { type, message } = pendingFlash;
    pendingFlash = null;

    const bsType = type === 'error' ? 'danger' : (type || 'info');
    const iconMap = {
      success: 'bi-check-circle-fill text-success',
      danger: 'bi-x-circle-fill text-danger',
      warning: 'bi-exclamation-triangle-fill text-warning',
      info: 'bi-info-circle-fill text-primary',
    };
    const iconClass = iconMap[bsType] || iconMap.info;

    const wrapper = document.createElement('div');
    wrapper.className = 'mb-4';
    wrapper.innerHTML = `
      <div class="alert alert-${bsType} alert-dismissible fade show" role="alert">
        <i class="bi ${iconClass} fs-5"></i>
        <div class="flex-grow-1" id="flashMsgText"></div>
        <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
      </div>
    `;
    wrapper.querySelector('#flashMsgText').textContent = message;
    container.innerHTML = '';
    container.appendChild(wrapper);
  }

  function parseHash() {
    const raw = (global.location.hash || '#dashboard').replace(/^#/, '');
    const [pathPart, queryPart] = raw.split('?');
    const path = (pathPart || 'dashboard').replace(/^\/+|\/+$/g, '') || 'dashboard';
    const params = {};
    if (queryPart) {
      const sp = new URLSearchParams(queryPart);
      for (const [k, v] of sp.entries()) {
        params[k] = v;
      }
    }
    return { path, params };
  }

  function navigate(hash) {
    if (global.location.hash === hash) {
      renderCurrentRoute();
    } else {
      global.location.hash = hash;
    }
  }

  function buildHash(path, params) {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(params || {})) {
      if (v !== '' && v !== null && v !== undefined) {
        sp.set(k, String(v));
      }
    }
    const qs = sp.toString();
    return `#${path}${qs ? `?${qs}` : ''}`;
  }

  function updateNavbar(path, state) {
    const auth = global.MuceStore.getAuth();
    const today = global.MuceStore.todayISO();
    const overdueCount = state.loans.filter((l) => !l.returnDate && l.dueDate && l.dueDate < today).length;

    const badge = document.getElementById('navOverdueBadge');
    if (badge) {
      badge.textContent = overdueCount > 0 ? `${overdueCount} Khẩn` : '0';
      badge.style.opacity = overdueCount > 0 ? '1' : '0.7';
    }

    const isStaff = isStaffOrAdmin(auth);
    const isStudent = auth.loggedIn && auth.role === 'student';

    const brandLink = document.querySelector('.navbar-brand');
    if (brandLink) {
      brandLink.setAttribute('href', isStudent ? '#student-books' : (isStaff ? '#dashboard' : '#login'));
    }

    const footerTools = document.getElementById('footerAdminTools');
    if (footerTools) {
      footerTools.style.display = isStaff ? '' : 'none';
    }

    const navLinks = document.querySelectorAll('#mainNavLinks .nav-link');
    navLinks.forEach((link) => {
      const route = link.getAttribute('data-route');
      const li = link.closest('.nav-item');
      if (li) {
        if (isStudent) {
          li.style.display = (route === 'student' || route === 'recommend') ? '' : 'none';
        } else {
          li.style.display = '';
        }
      }
      if (route === 'student') {
        link.setAttribute('href', (isStudent && global.MuceStore.getStudentId()) ? '#student-books' : '#student-register');
      }
      let isActive = false;
      if (route === 'dashboard' && path === 'dashboard') isActive = true;
      else if (route === 'books' && (path.startsWith('books') || path === 'categories')) isActive = true;
      else if (route === 'members' && path.startsWith('members')) isActive = true;
      else if (route === 'recommend' && path === 'recommend') isActive = true;
      else if (route === 'student' && path.startsWith('student')) isActive = true;
      else if (route === 'overdue' && path === 'overdue') isActive = true;
      else if (route === 'loans' && path.startsWith('loans')) isActive = true;
      link.classList.toggle('active', isActive);
    });

    const authArea = document.getElementById('navAuthArea');
    if (authArea) {
      if (auth.loggedIn) {
        const roleText = auth.role === 'admin'
          ? (auth.mode === 'demo' ? 'Admin Demo' : 'Quản trị viên (Admin)')
          : (auth.role === 'staff' ? 'Người quản lý' : 'Học sinh / Sinh viên');
        authArea.innerHTML = `
          <div class="d-none d-xl-flex flex-column text-end me-2 text-white-50" style="line-height: 1.2;">
            <span class="text-white fw-bold" style="font-size: 0.85rem;">${auth.username}</span>
            <span style="font-size: 0.7rem;">${roleText}</span>
          </div>
          <a class="btn btn-sm btn-outline-light" href="#accounts" title="${isStaff && auth.role === 'admin' ? 'Quản lý tài khoản & phân quyền' : 'Tài khoản cá nhân'}">
            <i class="bi bi-person-gear"></i> Tài khoản
          </a>
          <button class="btn btn-sm btn-light" type="button" id="btnStaffLogout">
            <i class="bi bi-box-arrow-right"></i> Đăng xuất
          </button>
        `;
      } else {
        authArea.innerHTML = `
          <a class="btn btn-sm btn-light" href="#login">
            <i class="bi bi-box-arrow-in-right"></i> Đăng nhập
          </a>
        `;
      }
    }
  }

  function destroyCharts() {
    if (monthlyChartInstance) {
      monthlyChartInstance.destroy();
      monthlyChartInstance = null;
    }
    if (categoryChartInstance) {
      categoryChartInstance.destroy();
      categoryChartInstance = null;
    }
  }

  function renderDashboardCharts(chartMonthly, chartCat) {
    destroyCharts();
    if (typeof global.Chart === 'undefined') return;

    const monthlyCanvas = document.getElementById('chartMonthly');
    if (monthlyCanvas) {
      const ctxMonthly = monthlyCanvas.getContext('2d');
      const gradientMonthly = ctxMonthly.createLinearGradient(0, 0, 0, 300);
      gradientMonthly.addColorStop(0, '#4f46e5');
      gradientMonthly.addColorStop(1, '#93c5fd');

      monthlyChartInstance = new global.Chart(ctxMonthly, {
        type: 'bar',
        data: {
          labels: chartMonthly.labels,
          datasets: [{
            label: 'Lượt mượn',
            data: chartMonthly.data,
            backgroundColor: gradientMonthly,
            borderRadius: 8,
            borderSkipped: false,
            maxBarThickness: 36,
          }],
        },
        options: {
          responsive: true,
          plugins: {
            legend: { display: false },
            tooltip: {
              backgroundColor: '#0f172a',
              titleFont: { family: 'Plus Jakarta Sans', size: 13 },
              bodyFont: { family: 'Plus Jakarta Sans', size: 12 },
              padding: 10,
              cornerRadius: 8,
            },
          },
          scales: {
            y: {
              beginAtZero: true,
              ticks: { precision: 0, font: { family: 'Plus Jakarta Sans' } },
              grid: { color: '#f1f5f9' },
            },
            x: {
              ticks: { font: { family: 'Plus Jakarta Sans' } },
              grid: { display: false },
            },
          },
        },
      });
    }

    const catCanvas = document.getElementById('chartByCat');
    if (catCanvas) {
      const ctxCat = catCanvas.getContext('2d');
      const gradientCat = ctxCat.createLinearGradient(0, 0, 400, 0);
      gradientCat.addColorStop(0, '#10b981');
      gradientCat.addColorStop(1, '#34d399');

      categoryChartInstance = new global.Chart(ctxCat, {
        type: 'bar',
        data: {
          labels: chartCat.labels,
          datasets: [{
            label: 'Lượt mượn',
            data: chartCat.data,
            backgroundColor: gradientCat,
            borderRadius: 6,
            borderSkipped: false,
            maxBarThickness: 20,
          }],
        },
        options: {
          indexAxis: 'y',
          responsive: true,
          plugins: {
            legend: { display: false },
            tooltip: {
              backgroundColor: '#0f172a',
              titleFont: { family: 'Plus Jakarta Sans', size: 13 },
              bodyFont: { family: 'Plus Jakarta Sans', size: 12 },
              padding: 10,
              cornerRadius: 8,
            },
          },
          scales: {
            x: {
              beginAtZero: true,
              ticks: { precision: 0, font: { family: 'Plus Jakarta Sans' } },
              grid: { color: '#f1f5f9' },
            },
            y: {
              ticks: { font: { family: 'Plus Jakarta Sans', size: 11 } },
              grid: { display: false },
            },
          },
        },
      });
    }
  }

  function isStaffProtected(path) {
    if (STAFF_ROUTES.has(path)) return true;
    if (path.startsWith('books/edit/') || path.startsWith('members/edit/')) return true;
    return false;
  }

  function renderCurrentRoute() {
    const state = global.MuceStore.loadState();
    const auth = global.MuceStore.getAuth();
    const { path, params } = parseHash();

    if (path === 'accounts' && !auth.loggedIn) {
      setFlash('warning', 'Vui lòng đăng nhập để xem thông tin tài khoản.');
      navigate('#login');
      return;
    }

    if (path === 'recommend' && !auth.loggedIn) {
      setFlash('warning', 'Vui lòng đăng nhập để sử dụng Gợi ý sách AI.');
      navigate('#login');
      return;
    }

    if (isStaffProtected(path) && !isStaffOrAdmin(auth)) {
      if (auth.loggedIn && auth.role === 'student') {
        setFlash('warning', 'Tài khoản Sinh viên chỉ truy cập Cổng Sinh viên và Gợi ý AI.');
        navigate(defaultHomeHash(auth));
        return;
      }
      updateNavbar('login', state);
      renderFlash();
      destroyCharts();
      document.title = 'Đăng nhập | Thư viện MUCE';
      document.getElementById('appView').innerHTML = global.MuceViews.renderLogin();
      return;
    }

    updateNavbar(path, state);
    renderFlash();
    destroyCharts();

    const appView = document.getElementById('appView');

    if (path === 'login') {
      if (auth.loggedIn) {
        navigate(defaultHomeHash(auth));
        return;
      }
      document.title = 'Đăng nhập | Thư viện MUCE';
      appView.innerHTML = global.MuceViews.renderLogin();
    } else if (path === 'dashboard') {
      document.title = 'Bảng điều khiển Thống kê | Thư viện MUCE';
      const { html, chartMonthly, chartCat } = global.MuceViews.renderDashboard(state);
      appView.innerHTML = html;
      renderDashboardCharts(chartMonthly, chartCat);
    } else if (path === 'books') {
      document.title = 'Quản lý Tài liệu - Sách | Thư viện MUCE';
      appView.innerHTML = global.MuceViews.renderBookList(state, params);
    } else if (path === 'categories') {
      const editId = params.edit ? Number(params.edit) : null;
      const editCat = editId ? state.categories.find((c) => c.id === editId) : null;
      document.title = 'Quản lý Khoa / Ngành | Thư viện MUCE';
      appView.innerHTML = global.MuceViews.renderCategoryList(state, editCat);
    } else if (path === 'books/new') {
      document.title = 'Thêm sách | Thư viện MUCE';
      appView.innerHTML = global.MuceViews.renderBookForm(state, null);
    } else if (path.startsWith('books/edit/')) {
      const id = Number(path.split('/')[2]);
      const book = state.books.find((b) => b.id === id);
      if (!book) {
        setFlash('danger', 'Không tìm thấy tài liệu cần chỉnh sửa.');
        navigate('#books');
        return;
      }
      document.title = 'Sửa sách | Thư viện MUCE';
      appView.innerHTML = global.MuceViews.renderBookForm(state, book);
    } else if (path === 'members') {
      document.title = 'Quản lý Bạn đọc | Thư viện MUCE';
      appView.innerHTML = global.MuceViews.renderMemberList(state, params);
    } else if (path === 'members/new') {
      document.title = 'Thêm bạn đọc | Thư viện MUCE';
      appView.innerHTML = global.MuceViews.renderMemberForm(null);
    } else if (path.startsWith('members/edit/')) {
      const id = Number(path.split('/')[2]);
      const member = state.members.find((m) => m.id === id);
      if (!member) {
        setFlash('danger', 'Không tìm thấy bạn đọc cần chỉnh sửa.');
        navigate('#members');
        return;
      }
      document.title = 'Sửa bạn đọc | Thư viện MUCE';
      appView.innerHTML = global.MuceViews.renderMemberForm(member);
    } else if (path === 'recommend') {
      const effectiveParams = { ...params };
      if (!effectiveParams.member && auth.loggedIn && auth.role === 'student') {
        const sid = global.MuceStore.getStudentId();
        if (sid) effectiveParams.member = String(sid);
      }
      document.title = 'Hệ thống Gợi ý Sách Thông minh (AI) | Thư viện MUCE';
      appView.innerHTML = global.MuceViews.renderRecommend(state, effectiveParams, auth);
    } else if (path === 'student-register') {
      if (auth.loggedIn && auth.role === 'student') {
        const linked = global.MuceStore.syncLoggedInStudentMember(auth);
        if (linked) {
          navigate('#student-books');
          return;
        }
      }
      document.title = 'Cổng Sinh viên Tự mượn sách | Thư viện MUCE';
      appView.innerHTML = global.MuceViews.renderStudentRegister(
        auth.loggedIn ? { name: auth.username, faculty: auth.faculty, className: auth.className, phone: auth.phone } : {}
      );
    } else if (path === 'student-books') {
      const studentId = global.MuceStore.getStudentId();
      const member = state.members.find((m) => m.id === studentId);
      if (!member) {
        global.MuceStore.setStudentId(null);
        setFlash('warning', 'Bạn cần khai báo thông tin trước khi mượn sách.');
        navigate('#student-register');
        return;
      }
      document.title = 'Duyệt & Mượn Sách Sinh Viên | Thư viện MUCE';
      appView.innerHTML = global.MuceViews.renderStudentBooks(state, member, params);
    } else if (path === 'overdue') {
      document.title = 'Cảnh báo Tài liệu Quá hạn | Thư viện MUCE';
      appView.innerHTML = global.MuceViews.renderOverdueList(state);
    } else if (path === 'loans') {
      document.title = 'Quản lý Mượn - Trả Sách | Thư viện MUCE';
      appView.innerHTML = global.MuceViews.renderLoanList(state, params);
    } else if (path === 'loans/new') {
      document.title = 'Tạo phiếu mượn | Thư viện MUCE';
      appView.innerHTML = global.MuceViews.renderLoanForm(state);
    } else if (path === 'accounts') {
      document.title = 'Quản lý Tài khoản | Thư viện MUCE';
      appView.innerHTML = global.MuceViews.renderAccountsPage(auth, { ok: true, users: [] });
      if (global.MuceFirebase && global.MuceFirebase.isAvailable() && auth.mode === 'firebase') {
        global.MuceFirebase.listUsers().then((res) => {
          if (parseHash().path === 'accounts') {
            appView.innerHTML = global.MuceViews.renderAccountsPage(global.MuceStore.getAuth(), res);
          }
        });
      }
    } else {
      navigate(defaultHomeHash(auth));
    }

    global.scrollTo(0, 0);
  }

  function showModal(modalData) {
    if (!modalData) return;
    const modalEl = document.getElementById('appModal');
    if (!modalEl) return;
    document.getElementById('appModalTitle').textContent = modalData.title || '';
    document.getElementById('appModalBody').innerHTML = modalData.bodyHtml || '';
    document.getElementById('appModalFooter').innerHTML = modalData.footerHtml || '<button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Đóng</button>';
    if (global.bootstrap && global.bootstrap.Modal) {
      global.bootstrap.Modal.getOrCreateInstance(modalEl).show();
    }
  }

  function formToObject(form) {
    const data = {};
    const fd = new FormData(form);
    for (const [k, v] of fd.entries()) {
      data[k] = v;
    }
    return data;
  }

  function bindGlobalEvents() {
    document.addEventListener('submit', async (e) => {
      const form = e.target;
      if (!(form instanceof HTMLFormElement)) return;

      if (form.id === 'loginForm') {
        e.preventDefault();
        const vals = formToObject(form);
        const username = (vals.username || '').trim();
        const password = vals.password || '';
        if (!global.MuceFirebase || !global.MuceFirebase.isMuceEmail(username)) {
          document.getElementById('appView').innerHTML = global.MuceViews.renderLogin({
            tab: 'login',
            values: { username },
            error: 'Chỉ cho phép đăng nhập bằng email có đuôi @muce.edu.vn.',
          });
          return;
        }
        if (global.MuceFirebase.isAvailable()) {
          const btn = form.querySelector('button[type="submit"]');
          if (btn) btn.disabled = true;
          const res = await global.MuceFirebase.signInWithEmail(username, password);
          if (res.ok) {
            await global.MuceStore.syncWithCloud();
            const authNow = global.MuceStore.getAuth();
            setFlash('success', `Đăng nhập thành công (${res.user.email}).`);
            navigate(defaultHomeHash(authNow));
          } else {
            document.getElementById('appView').innerHTML = global.MuceViews.renderLogin({
              tab: 'login',
              values: { username },
              error: res.error,
            });
          }
        } else {
          document.getElementById('appView').innerHTML = global.MuceViews.renderLogin({
            tab: 'login',
            values: { username },
            error: 'Firebase chưa khả dụng. Hãy kiểm tra mạng hoặc dùng nút Đăng nhập Demo cục bộ bên dưới.',
          });
        }
      } else if (form.id === 'firebaseRegisterForm') {
        e.preventDefault();
        const vals = formToObject(form);
        if (!global.MuceFirebase || !global.MuceFirebase.isAvailable()) {
          document.getElementById('appView').innerHTML = global.MuceViews.renderLogin({
            tab: 'register',
            values: vals,
            error: 'Firebase chưa khả dụng (kiểm tra mạng hoặc mở qua http://127.0.0.1:5500).',
          });
          return;
        }
        const btn = form.querySelector('button[type="submit"]');
        if (btn) btn.disabled = true;
        const res = await global.MuceFirebase.requestRegistrationOtp(vals);
        if (res.ok) {
          document.getElementById('appView').innerHTML = global.MuceViews.renderLogin({
            tab: 'register',
            success: res.message,
          });
        } else {
          document.getElementById('appView').innerHTML = global.MuceViews.renderLogin({
            tab: 'register',
            values: vals,
            error: res.error,
          });
        }
      } else if (form.id === 'firebaseVerifyOtpForm') {
        e.preventDefault();
        const vals = formToObject(form);
        const btn = form.querySelector('button[type="submit"]');
        if (btn) btn.disabled = true;
        const res = await global.MuceFirebase.verifyRegistrationOtpAndCreate(vals.otp);
        if (res.ok) {
          await global.MuceStore.syncWithCloud();
          const authNow = global.MuceStore.getAuth();
          global.MuceStore.syncLoggedInStudentMember(authNow);
          setFlash('success', `Xác nhận OTP & tạo tài khoản Sinh viên (${res.user.email}) thành công!`);
          navigate(defaultHomeHash(authNow));
        } else {
          document.getElementById('appView').innerHTML = global.MuceViews.renderLogin({
            tab: 'register',
            error: res.error,
          });
        }
      } else if (form.id === 'emailJsConfigForm') {
        e.preventDefault();
        const vals = formToObject(form);
        const res = global.MuceFirebase.saveEmailJsConfig(vals);
        const modalEl = document.getElementById('appModal');
        if (modalEl && global.bootstrap && global.bootstrap.Modal) {
          const inst = global.bootstrap.Modal.getInstance(modalEl);
          if (inst) inst.hide();
        }
        document.getElementById('appView').innerHTML = global.MuceViews.renderLogin({
          tab: 'register',
          success: res.message,
        });
      } else if (form.id === 'firebaseResetForm') {
        e.preventDefault();
        const vals = formToObject(form);
        if (!global.MuceFirebase || !global.MuceFirebase.isAvailable()) {
          document.getElementById('appView').innerHTML = global.MuceViews.renderLogin({
            tab: 'reset',
            error: 'Firebase chưa khả dụng.',
          });
          return;
        }
        const res = await global.MuceFirebase.sendPasswordReset(vals.email);
        document.getElementById('appView').innerHTML = global.MuceViews.renderLogin({
          tab: 'reset',
          error: res.ok ? '' : res.error,
          success: res.ok ? res.message : '',
        });
      } else if (form.id === 'updateDisplayNameForm') {
        e.preventDefault();
        const vals = formToObject(form);
        const res = await global.MuceFirebase.updateDisplayName(vals.displayName);
        setFlash(res.ok ? 'success' : 'danger', res.ok ? res.message : res.error);
        renderCurrentRoute();
      } else if (form.id === 'changePasswordForm') {
        e.preventDefault();
        const vals = formToObject(form);
        const res = await global.MuceFirebase.changePassword(vals.newPassword);
        setFlash(res.ok ? 'success' : 'danger', res.ok ? res.message : res.error);
        renderCurrentRoute();
      } else if (form.id === 'bookFilterForm') {
        e.preventDefault();
        const vals = formToObject(form);
        navigate(buildHash('books', { q: vals.q.trim(), category: vals.category, page: '' }));
      } else if (form.id === 'categoryForm') {
        e.preventDefault();
        const vals = formToObject(form);
        const editId = form.getAttribute('data-edit-id') ? Number(form.getAttribute('data-edit-id')) : null;
        const res = global.MuceStore.saveCategory(vals.name, editId);
        if (res.ok) {
          setFlash('success', res.message);
          navigate('#categories');
        } else {
          const state = global.MuceStore.loadState();
          const editCat = editId ? state.categories.find((c) => c.id === editId) : null;
          document.getElementById('appView').innerHTML = global.MuceViews.renderCategoryList(state, editCat, res.error);
        }
      } else if (form.id === 'loanFilterForm') {
        e.preventDefault();
        const vals = formToObject(form);
        navigate(buildHash('loans', { status: vals.status, q: vals.q.trim(), page: '' }));
      } else if (form.id === 'bookForm') {
        e.preventDefault();
        const vals = formToObject(form);
        const editId = form.getAttribute('data-edit-id') ? Number(form.getAttribute('data-edit-id')) : null;
        const res = global.MuceStore.saveBook(vals, editId);
        if (res.ok) {
          setFlash('success', editId ? 'Đã cập nhật thông tin sách.' : 'Đã thêm tài liệu mới vào kho.');
          navigate('#books');
        } else {
          const state = global.MuceStore.loadState();
          const book = editId ? state.books.find((b) => b.id === editId) : null;
          document.getElementById('appView').innerHTML = global.MuceViews.renderBookForm(state, book, vals, res.errors);
        }
      } else if (form.id === 'memberFilterForm') {
        e.preventDefault();
        const vals = formToObject(form);
        navigate(buildHash('members', { q: vals.q.trim(), page: '' }));
      } else if (form.id === 'memberForm') {
        e.preventDefault();
        const vals = formToObject(form);
        const editId = form.getAttribute('data-edit-id') ? Number(form.getAttribute('data-edit-id')) : null;
        const res = global.MuceStore.saveMember(vals, editId);
        if (res.ok) {
          setFlash('success', editId ? 'Đã cập nhật thông tin bạn đọc.' : 'Đã cấp thẻ bạn đọc mới.');
          navigate('#members');
        } else {
          const state = global.MuceStore.loadState();
          const member = editId ? state.members.find((m) => m.id === editId) : null;
          document.getElementById('appView').innerHTML = global.MuceViews.renderMemberForm(member, vals, res.errors);
        }
      } else if (form.id === 'recommendForm') {
        e.preventDefault();
        const vals = formToObject(form);
        navigate(buildHash('recommend', { member: vals.member }));
      } else if (form.id === 'studentRegisterForm') {
        e.preventDefault();
        const vals = formToObject(form);
        const res = global.MuceStore.registerStudent(vals);
        if (res.ok) {
          setFlash(res.type, res.message);
          navigate('#student-books');
        } else {
          document.getElementById('appView').innerHTML = global.MuceViews.renderStudentRegister(vals, res.errors);
        }
      } else if (form.id === 'studentBookFilterForm') {
        e.preventDefault();
        const vals = formToObject(form);
        navigate(buildHash('student-books', { q: vals.q.trim(), category: vals.category }));
      } else if (form.id === 'loanForm') {
        e.preventDefault();
        const vals = formToObject(form);
        const res = global.MuceStore.createLoan(vals);
        if (res.ok) {
          setFlash('success', res.message);
          navigate('#loans');
        } else {
          const state = global.MuceStore.loadState();
          document.getElementById('appView').innerHTML = global.MuceViews.renderLoanForm(state, vals, res.errors);
        }
      }
    });

    document.addEventListener('change', async (e) => {
      if (e.target && e.target.id === 'recommendMemberSelect') {
        navigate(buildHash('recommend', { member: e.target.value }));
      } else if (e.target && e.target.hasAttribute('data-set-user-role')) {
        const authNow = global.MuceStore.getAuth();
        if (authNow.role !== 'admin') {
          setFlash('danger', 'Chỉ Quản trị viên mới có quyền phân quyền chức vụ.');
          renderCurrentRoute();
          return;
        }
        const uid = e.target.getAttribute('data-set-user-role');
        const newRole = e.target.value;
        const res = await global.MuceFirebase.updateUserRole(uid, newRole);
        if (res.ok && authNow.uid === uid) {
          await global.MuceFirebase.getUserProfile(uid);
        }
        setFlash(res.ok ? 'success' : 'danger', res.ok ? res.message : res.error);
        renderCurrentRoute();
      } else if (e.target && e.target.id === 'inputImportJson') {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          const res = global.MuceStore.importStateJson(String(reader.result || ''));
          setFlash(res.ok ? 'success' : 'danger', res.message);
          renderCurrentRoute();
        };
        reader.readAsText(file, 'utf-8');
        e.target.value = '';
      }
    });

    document.addEventListener('click', async (e) => {
      const detailEl = e.target.closest('[data-book-detail]');
      if (detailEl) {
        const bookId = detailEl.getAttribute('data-book-detail');
        const state = global.MuceStore.loadState();
        showModal(global.MuceViews.renderBookDetailModal(state, bookId));
        return;
      }

      const target = e.target.closest('button, a');
      if (!target) return;

      const authTab = target.getAttribute('data-auth-tab');
      if (authTab) {
        document.getElementById('appView').innerHTML = global.MuceViews.renderLogin({ tab: authTab });
        return;
      }

      if (target.id === 'btnGoogleLogin') {
        if (!global.MuceFirebase || !global.MuceFirebase.isAvailable()) return;
        const res = await global.MuceFirebase.signInWithGoogle();
        if (res.ok) {
          await global.MuceStore.syncWithCloud();
          const authNow = global.MuceStore.getAuth();
          setFlash('success', `Đăng nhập Google thành công (${res.user.email}).`);
          navigate(defaultHomeHash(authNow));
        } else {
          document.getElementById('appView').innerHTML = global.MuceViews.renderLogin({ tab: 'login', error: res.error });
        }
        return;
      }

      if (target.id === 'btnClaimInitialAdmin') {
        const res = await global.MuceFirebase.claimInitialAdminIfNone();
        setFlash(res.ok ? 'success' : 'danger', res.ok ? res.message : res.error);
        renderCurrentRoute();
        return;
      }

      if (target.id === 'btnOpenEmailJsConfig') {
        showModal(global.MuceViews.renderEmailJsConfigModal());
        return;
      }

      if (target.id === 'btnCancelOtp') {
        const pending = global.MuceFirebase.getPendingOtp();
        global.MuceFirebase.clearPendingOtp();
        document.getElementById('appView').innerHTML = global.MuceViews.renderLogin({
          tab: 'register',
          values: pending ? {
            name: pending.name,
            email: pending.email,
            studentCode: pending.studentCode,
            faculty: pending.faculty,
            className: pending.className,
            phone: pending.phone,
          } : {},
        });
        return;
      }

      if (target.id === 'btnResendOtp') {
        const pending = global.MuceFirebase.getPendingOtp();
        if (!pending) {
          document.getElementById('appView').innerHTML = global.MuceViews.renderLogin({
            tab: 'register',
            error: 'Phiên OTP đã hết hạn. Vui lòng nhập lại thông tin đăng ký.',
          });
          return;
        }
        const res = await global.MuceFirebase.requestRegistrationOtp(pending);
        document.getElementById('appView').innerHTML = global.MuceViews.renderLogin({
          tab: 'register',
          error: res.ok ? '' : res.error,
          success: res.ok ? res.message : '',
        });
        return;
      }

      if (target.id === 'btnRefreshAccounts') {
        renderCurrentRoute();
        return;
      }

      if (target.id === 'btnSyncCloudGlobal') {
        const res = await global.MuceStore.pushToCloudNow();
        setFlash(res.ok ? 'success' : 'warning', res.message);
        renderCurrentRoute();
        return;
      }

      const lockUid = target.getAttribute('data-toggle-user-lock');
      if (lockUid) {
        if (global.MuceStore.getAuth().role !== 'admin') {
          setFlash('danger', 'Chỉ Quản trị viên mới có quyền khoá/mở khoá tài khoản.');
          renderCurrentRoute();
          return;
        }
        const nextLock = target.getAttribute('data-next-lock') === '1';
        const res = await global.MuceFirebase.setUserDisabled(lockUid, nextLock);
        setFlash(res.ok ? 'success' : 'danger', res.ok ? res.message : res.error);
        renderCurrentRoute();
        return;
      }

      if (target.id === 'btnQuickDemoLogin') {
        const res = global.MuceStore.login('admin', 'admin123');
        if (res.ok) {
          setFlash('success', 'Đã đăng nhập với tài khoản Demo Quản trị viên.');
          navigate('#dashboard');
        }
        return;
      }

      if (target.id === 'btnStaffLogout') {
        global.MuceStore.logout();
        setFlash('info', 'Đã đăng xuất khỏi hệ thống.');
        navigate('#login');
        return;
      }

      if (target.id === 'btnStudentLogout') {
        const authNow = global.MuceStore.getAuth();
        if (authNow.loggedIn && authNow.role === 'student') {
          global.MuceStore.logout();
          setFlash('info', 'Đã đăng xuất khỏi tài khoản sinh viên.');
          navigate('#login');
        } else {
          global.MuceStore.setStudentId(null);
          setFlash('info', 'Đã kết thúc phiên mượn sách.');
          navigate('#student-register');
        }
        return;
      }

      if (target.id === 'btnResetDemoGlobal' || target.getAttribute('data-open-reset-modal')) {
        const state = global.MuceStore.loadState();
        showModal(global.MuceViews.renderResetDataModal(state));
        return;
      }

      if (target.id === 'btnResetDemoFromModal') {
        if (global.confirm('Khôi phục toàn bộ dữ liệu mẫu (39 đầu sách, 12 bạn đọc, 60 phiếu mượn)? Các thay đổi hiện tại sẽ được đặt lại.')) {
          global.MuceStore.resetDemo();
          const modalEl = document.getElementById('appModal');
          if (modalEl && global.bootstrap && global.bootstrap.Modal) {
            const inst = global.bootstrap.Modal.getInstance(modalEl);
            if (inst) inst.hide();
          }
          setFlash('success', 'Đã khôi phục dữ liệu mẫu Thư viện MUCE thành công.');
          renderCurrentRoute();
        }
        return;
      }

      const clearScope = target.getAttribute('data-clear-loans');
      if (clearScope) {
        const confirmMsgs = {
          returned: 'Xoá toàn bộ phiếu Đã trả khỏi hệ thống?',
          unreturned: 'Xoá toàn bộ phiếu Chưa trả (đang mượn & quá hạn) và hoàn lại số lượng sách về kho?',
          all: 'Reset hoàn toàn toàn bộ dữ liệu Mượn - Trả & Đặt trước về 0?',
          all_with_members: 'Reset sạch toàn bộ Bạn đọc, Mượn - Trả & Đặt trước về 0? (Chỉ giữ Kho sách & Khoa/Ngành)',
        };
        if (global.confirm(confirmMsgs[clearScope] || 'Xác nhận thao tác làm sạch dữ liệu?')) {
          const res = global.MuceStore.clearLoansByScope(clearScope);
          const modalEl = document.getElementById('appModal');
          if (modalEl && global.bootstrap && global.bootstrap.Modal) {
            const inst = global.bootstrap.Modal.getInstance(modalEl);
            if (inst) inst.hide();
          }
          setFlash(res.ok ? 'success' : 'danger', res.message);
          renderCurrentRoute();
        }
        return;
      }

      const deleteLoanId = target.getAttribute('data-delete-loan');
      if (deleteLoanId) {
        const title = target.getAttribute('data-book-title') || '';
        if (global.confirm(`Bạn có chắc chắn muốn xoá phiếu mượn #${deleteLoanId} ("${title}")?`)) {
          const res = global.MuceStore.deleteLoan(Number(deleteLoanId));
          setFlash(res.ok ? 'success' : 'danger', res.message);
          renderCurrentRoute();
        }
        return;
      }

      if (target.id === 'btnExportJsonGlobal') {
        global.MuceStore.exportStateJson();
        return;
      }

      if (target.id === 'btnImportJsonTrigger') {
        const inp = document.getElementById('inputImportJson');
        if (inp) inp.click();
        return;
      }

      if (target.id === 'btnExportCsvOverdue' || target.id === 'btnExportCsvLoans') {
        global.MuceStore.exportLoansCsv();
        return;
      }

      const memberCardId = target.getAttribute('data-member-card');
      if (memberCardId) {
        const state = global.MuceStore.loadState();
        showModal(global.MuceViews.renderMemberCardModal(state, memberCardId));
        return;
      }

      const printLoanId = target.getAttribute('data-print-loan');
      if (printLoanId) {
        const state = global.MuceStore.loadState();
        showModal(global.MuceViews.renderLoanPrintModal(state, printLoanId));
        return;
      }

      const renewLoanId = target.getAttribute('data-renew-loan');
      if (renewLoanId) {
        const res = global.MuceStore.renewLoan(Number(renewLoanId));
        setFlash(res.type, res.message);
        renderCurrentRoute();
        return;
      }

      const deleteCategoryId = target.getAttribute('data-delete-category');
      if (deleteCategoryId) {
        const name = target.getAttribute('data-name') || '';
        if (global.confirm(`Bạn có chắc chắn muốn xoá danh mục "${name}"?`)) {
          const res = global.MuceStore.deleteCategory(Number(deleteCategoryId));
          setFlash(res.ok ? 'success' : 'danger', res.message);
          renderCurrentRoute();
        }
        return;
      }

      const reserveBookId = target.getAttribute('data-reserve-book');
      if (reserveBookId) {
        const res = global.MuceStore.createReservation(Number(reserveBookId));
        setFlash(res.type, res.message);
        if (res.redirectRegister) navigate('#student-register');
        else renderCurrentRoute();
        return;
      }

      const cancelResId = target.getAttribute('data-cancel-reservation');
      if (cancelResId) {
        const res = global.MuceStore.cancelReservation(Number(cancelResId));
        setFlash(res.type, res.message);
        renderCurrentRoute();
        return;
      }

      const pageTarget = target.getAttribute('data-page-target');
      if (pageTarget) {
        const page = Number(target.getAttribute('data-page'));
        const { params } = parseHash();
        navigate(buildHash(pageTarget, { ...params, page }));
        return;
      }

      const deleteBookId = target.getAttribute('data-delete-book');
      if (deleteBookId) {
        const title = target.getAttribute('data-title') || '';
        if (global.confirm(`Bạn có chắc chắn muốn xoá tài liệu "${title}"?`)) {
          const res = global.MuceStore.deleteBook(Number(deleteBookId));
          setFlash(res.ok ? 'success' : 'danger', res.message);
          renderCurrentRoute();
        }
        return;
      }

      const deleteMemberId = target.getAttribute('data-delete-member');
      if (deleteMemberId) {
        const name = target.getAttribute('data-name') || '';
        if (global.confirm(`Bạn có chắc muốn xoá bạn đọc "${name}"?`)) {
          const res = global.MuceStore.deleteMember(Number(deleteMemberId));
          setFlash(res.ok ? 'success' : 'danger', res.message);
          renderCurrentRoute();
        }
        return;
      }

      const returnLoanId = target.getAttribute('data-return-loan');
      if (returnLoanId) {
        const memberName = target.getAttribute('data-member-name') || '';
        const bookTitle = target.getAttribute('data-book-title') || '';
        if (global.confirm(`Xác nhận bạn đọc "${memberName}" đã trả cuốn "${bookTitle}"?`)) {
          const res = global.MuceStore.returnLoan(Number(returnLoanId));
          setFlash(res.ok ? 'success' : 'danger', res.message);
          renderCurrentRoute();
        }
        return;
      }

      const studentBorrowId = target.getAttribute('data-student-borrow');
      if (studentBorrowId) {
        const res = global.MuceStore.studentBorrowBook(Number(studentBorrowId));
        setFlash(res.type, res.message);
        if (res.redirectRegister) {
          navigate('#student-register');
        } else {
          renderCurrentRoute();
        }
      }
    });

    global.addEventListener('hashchange', renderCurrentRoute);
  }

  function renderInitialRoute() {
    const auth = global.MuceStore.getAuth();
    if (!global.location.hash) {
      global.location.hash = defaultHomeHash(auth);
    } else {
      renderCurrentRoute();
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    bindGlobalEvents();
    global.MuceStore.setCloudStatusHook(updateCloudBadge);

    // Render ngay lập tức để F5 không bao giờ bị màn hình trắng
    renderInitialRoute();

    if (global.MuceFirebase && global.MuceFirebase.isAvailable()) {
      let cloudSyncedOnce = false;
      let prevFbUid = null;
      global.MuceFirebase.onAuthChange(async (fbUser) => {
        const currentUid = fbUser ? fbUser.uid : null;
        if (fbUser) {
          await global.MuceFirebase.getUserProfile(fbUser.uid);
        }
        const authNow = global.MuceStore.getAuth();
        if (fbUser && authNow.role === 'student') {
          global.MuceStore.syncLoggedInStudentMember(authNow);
        }
        if (fbUser && !cloudSyncedOnce) {
          cloudSyncedOnce = true;
          if (!global.location.hash || global.location.hash === '#login') {
            global.location.hash = defaultHomeHash(authNow);
          } else {
            renderCurrentRoute();
          }
          const syncRes = await global.MuceStore.syncWithCloud();
          if (syncRes && syncRes.ok && syncRes.source === 'cloud') {
            if (authNow.role === 'student') {
              global.MuceStore.syncLoggedInStudentMember(authNow);
            }
            renderCurrentRoute();
          }
        } else if (prevFbUid !== currentUid) {
          renderCurrentRoute();
        }
        prevFbUid = currentUid;
      });
    }
  });
})(window);
