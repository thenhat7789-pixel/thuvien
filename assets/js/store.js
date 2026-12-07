/**
 * Quản lý trạng thái và lưu trữ LocalStorage cho Thư viện MUCE.
 */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'muce_library_state_v1';
  const AUTH_KEY = 'muce_library_auth_v1';
  const STUDENT_KEY = 'muce_library_student_v1';
  const MAX_ACTIVE_LOANS = 3;
  const MAX_RENEWALS = 2;
  const RENEW_DAYS = 7;

  function todayISO() {
    return global.MuceData.toISODate(new Date());
  }

  function ensureStateShape(state) {
    if (!Array.isArray(state.reservations)) state.reservations = [];
    if (!state.nextIds) state.nextIds = {};
    const maxId = (arr) => arr.reduce((m, item) => Math.max(m, Number(item.id) || 0), 0);
    if (!state.nextIds.category) state.nextIds.category = maxId(state.categories) + 1;
    if (!state.nextIds.book) state.nextIds.book = maxId(state.books) + 1;
    if (!state.nextIds.member) state.nextIds.member = maxId(state.members) + 1;
    if (!state.nextIds.loan) state.nextIds.loan = maxId(state.loans) + 1;
    if (!state.nextIds.reservation) state.nextIds.reservation = maxId(state.reservations) + 1;
    return state;
  }

  function loadState() {
    let state = null;
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        state = JSON.parse(raw);
      }
    } catch (e) {
      state = null;
    }
    if (!state || !Array.isArray(state.books) || !Array.isArray(state.categories)) {
      state = global.MuceData.buildSeedData();
      saveState(state);
    }
    ensureStateShape(state);
    syncOverdue(state);
    return state;
  }

  let cloudPushTimer = null;
  let onCloudStatusHook = null;

  function setCloudStatusHook(fn) {
    onCloudStatusHook = typeof fn === 'function' ? fn : null;
  }

  function notifyCloudHook() {
    if (onCloudStatusHook && global.MuceFirebase) {
      onCloudStatusHook(global.MuceFirebase.getCloudStatus());
    }
  }

  function saveState(state, skipCloudPush) {
    global.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    if (!skipCloudPush && global.MuceFirebase && global.MuceFirebase.isAvailable()) {
      if (cloudPushTimer) clearTimeout(cloudPushTimer);
      cloudPushTimer = setTimeout(async () => {
        await global.MuceFirebase.pushLibraryStateToCloud(state);
        notifyCloudHook();
      }, 600);
    }
  }

  async function syncWithCloud() {
    if (!global.MuceFirebase || !global.MuceFirebase.isAvailable()) {
      return { ok: false, message: 'Firebase Firestore chưa khả dụng.' };
    }
    const res = await global.MuceFirebase.loadLibraryStateFromCloud();
    notifyCloudHook();
    if (!res.ok) {
      return { ok: false, message: res.error };
    }
    if (res.exists && res.data && Array.isArray(res.data.books)) {
      ensureStateShape(res.data);
      syncOverdue(res.data);
      saveState(res.data, true);
      return { ok: true, source: 'cloud', message: 'Đã đồng bộ dữ liệu từ Firebase Firestore về máy.' };
    }
    const local = loadState();
    const pushRes = await global.MuceFirebase.pushLibraryStateToCloud(local);
    notifyCloudHook();
    if (pushRes.ok) {
      return { ok: true, source: 'pushed', message: 'Đã khởi tạo dữ liệu mẫu lên Firebase Firestore.' };
    }
    return { ok: false, message: pushRes.error };
  }

  async function pushToCloudNow() {
    if (!global.MuceFirebase || !global.MuceFirebase.isAvailable()) {
      return { ok: false, message: 'Firebase Firestore chưa khả dụng.' };
    }
    const state = loadState();
    const res = await global.MuceFirebase.pushLibraryStateToCloud(state);
    notifyCloudHook();
    if (res.ok) {
      return { ok: true, message: 'Đã đẩy toàn bộ dữ liệu hiện tại lên Firebase Firestore.' };
    }
    return { ok: false, message: res.error };
  }

  function syncOverdue(state) {
    const today = todayISO();
    let changed = false;
    for (const loan of state.loans) {
      if (loan.status === 'BORROWING' && !loan.returnDate && loan.dueDate && today > loan.dueDate) {
        loan.status = 'OVERDUE';
        changed = true;
      }
    }
    if (changed) {
      saveState(state);
    }
  }

  function resetDemo() {
    const state = global.MuceData.buildSeedData();
    saveState(state);
    return state;
  }

  // ---------- Auth (Firebase Auth + Fallback Demo) ----------
  function getAuth() {
    if (global.MuceFirebase && global.MuceFirebase.isAvailable()) {
      const fbUser = global.MuceFirebase.getCurrentUser();
      const verified = fbUser && (!global.MuceFirebase.isUserEmailVerified || global.MuceFirebase.isUserEmailVerified(fbUser));
      if (verified) {
        const cached = global.MuceFirebase.getCachedProfile ? global.MuceFirebase.getCachedProfile() : null;
        const prof = cached && cached.uid === fbUser.uid ? cached : null;
        return {
          loggedIn: true,
          mode: 'firebase',
          uid: fbUser.uid,
          email: fbUser.email || '',
          username: (prof && prof.displayName) || fbUser.displayName || (fbUser.email ? fbUser.email.split('@')[0] : 'Sinh viên'),
          role: (prof && prof.role) || 'student',
          studentCode: (prof && prof.studentCode) || '',
          faculty: (prof && prof.faculty) || '',
          className: (prof && prof.className) || '',
          phone: (prof && prof.phone) || '',
        };
      }
    }
    try {
      const raw = global.localStorage.getItem(AUTH_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.loggedIn) {
          return {
            ...parsed,
            mode: 'demo',
            role: parsed.role || 'admin',
            email: 'admin@muce.edu.vn',
            uid: null,
          };
        }
      }
    } catch (e) {
      // ignore
    }
    return { loggedIn: false, mode: null, role: null, username: null, email: null, uid: null };
  }

  function login(username, password) {
    const u = (username || '').trim();
    const p = password || '';
    if (u === 'admin' && p === 'admin123') {
      const auth = { loggedIn: true, username: 'admin', mode: 'demo', role: 'admin' };
      global.localStorage.setItem(AUTH_KEY, JSON.stringify(auth));
      return { ok: true, auth };
    }
    return { ok: false, error: 'Tên đăng nhập hoặc mật khẩu không chính xác.' };
  }

  function logout() {
    global.localStorage.removeItem(AUTH_KEY);
    setStudentId(null);
    if (global.MuceFirebase && global.MuceFirebase.isAvailable()) {
      global.MuceFirebase.signOut();
    }
  }

  function syncLoggedInStudentMember(authInfo) {
    if (!authInfo || !authInfo.loggedIn) return null;
    const state = loadState();
    const email = (authInfo.email || '').trim().toLowerCase();
    const code = (authInfo.studentCode || '').trim().toUpperCase();
    let member = null;
    if (code) {
      member = state.members.find((m) => m.code.toLowerCase() === code.toLowerCase());
    }
    if (!member && email) {
      member = state.members.find((m) => (m.email || '').toLowerCase() === email);
    }
    if (member) {
      let changed = false;
      if (authInfo.username && member.name !== authInfo.username) { member.name = authInfo.username; changed = true; }
      if (authInfo.faculty && member.faculty !== authInfo.faculty) { member.faculty = authInfo.faculty; changed = true; }
      if (authInfo.className && member.className !== authInfo.className) { member.className = authInfo.className; changed = true; }
      if (authInfo.phone && member.phone !== authInfo.phone) { member.phone = authInfo.phone; changed = true; }
      if (email && member.email !== email) { member.email = email; changed = true; }
      if (changed) saveState(state);
      setStudentId(member.id);
      return member;
    }
    if (code) {
      member = {
        id: state.nextIds.member++,
        code,
        name: authInfo.username || code,
        faculty: authInfo.faculty || '',
        className: authInfo.className || '',
        phone: authInfo.phone || '',
        email,
        address: '',
        joinedAt: todayISO(),
      };
      state.members.push(member);
      saveState(state);
      setStudentId(member.id);
      return member;
    }
    return null;
  }

  // ---------- Student Session ----------
  function getStudentId() {
    const raw = global.localStorage.getItem(STUDENT_KEY);
    return raw ? Number(raw) : null;
  }

  function setStudentId(id) {
    if (id) {
      global.localStorage.setItem(STUDENT_KEY, String(id));
    } else {
      global.localStorage.removeItem(STUDENT_KEY);
    }
  }

  // ---------- Helpers ----------
  function getCategoryMap(state) {
    return new Map(state.categories.map((c) => [c.id, c]));
  }

  function getBookMap(state) {
    return new Map(state.books.map((b) => [b.id, b]));
  }

  function getMemberMap(state) {
    return new Map(state.members.map((m) => [m.id, m]));
  }

  // ---------- Books CRUD ----------
  function saveBook(payload, editId) {
    const state = loadState();
    const code = (payload.code || '').trim();
    const title = (payload.title || '').trim();
    const author = (payload.author || '').trim();
    const categoryId = Number(payload.categoryId);
    const publisher = (payload.publisher || '').trim();
    const year = payload.year ? Number(payload.year) : null;
    const quantity = Number(payload.quantity);
    const available = Number(payload.available);
    const description = (payload.description || '').trim();
    const coverUrl = (payload.coverUrl || '').trim();

    const errors = {};
    if (!code) errors.code = 'Vui lòng nhập mã tài liệu.';
    if (!title) errors.title = 'Vui lòng nhập tên sách.';
    if (!author) errors.author = 'Vui lòng nhập tác giả.';
    if (!categoryId) errors.categoryId = 'Vui lòng chọn khoa / ngành.';
    if (Number.isNaN(quantity) || quantity < 0) errors.quantity = 'Số lượng phải là số nguyên không âm.';
    if (Number.isNaN(available) || available < 0) errors.available = 'Số lượng khả dụng phải là số nguyên không âm.';
    if (!errors.quantity && !errors.available && available > quantity) {
      errors.available = 'Số lượng có thể mượn không được lớn hơn tổng số lượng sách.';
    }

    const duplicate = state.books.find(
      (b) => b.code.toLowerCase() === code.toLowerCase() && b.id !== editId
    );
    if (duplicate) {
      errors.code = `Mã tài liệu "${code}" đã tồn tại.`;
    }

    if (Object.keys(errors).length > 0) {
      return { ok: false, errors };
    }

    if (editId) {
      const book = state.books.find((b) => b.id === editId);
      if (!book) return { ok: false, errors: { _form: 'Không tìm thấy tài liệu cần sửa.' } };
      Object.assign(book, {
        code, title, author, categoryId, publisher, year, quantity, available, description, coverUrl,
      });
    } else {
      const id = state.nextIds.book++;
      state.books.push({
        id,
        code,
        title,
        author,
        categoryId,
        publisher,
        year,
        quantity,
        available,
        description,
        coverUrl,
        createdAt: todayISO(),
      });
    }
    saveState(state);
    return { ok: true };
  }

  function deleteBook(bookId) {
    const state = loadState();
    const book = state.books.find((b) => b.id === bookId);
    if (!book) return { ok: false, message: 'Không tìm thấy tài liệu.' };
    const hasLoan = state.loans.some((l) => l.bookId === bookId);
    if (hasLoan) {
      return {
        ok: false,
        message: `Không thể xoá sách "${book.title}" vì đang có phiếu mượn liên quan trong hệ thống.`,
      };
    }
    state.books = state.books.filter((b) => b.id !== bookId);
    saveState(state);
    return { ok: true, message: `Đã xoá sách "${book.title}".` };
  }

  // ---------- Members CRUD ----------
  function saveMember(payload, editId) {
    const state = loadState();
    const code = (payload.code || '').trim();
    const name = (payload.name || '').trim();
    const faculty = (payload.faculty || '').trim();
    const className = (payload.className || '').trim();
    const phone = (payload.phone || '').trim();
    const email = (payload.email || '').trim();
    const address = (payload.address || '').trim();

    const errors = {};
    if (!code) errors.code = 'Vui lòng nhập mã bạn đọc.';
    if (!name) errors.name = 'Vui lòng nhập họ tên.';
    if (phone && !/^\d+$/.test(phone)) errors.phone = 'Số điện thoại chỉ gồm chữ số.';

    const duplicate = state.members.find(
      (m) => m.code.toLowerCase() === code.toLowerCase() && m.id !== editId
    );
    if (duplicate) {
      errors.code = `Mã bạn đọc "${code}" đã tồn tại.`;
    }

    if (Object.keys(errors).length > 0) {
      return { ok: false, errors };
    }

    if (editId) {
      const member = state.members.find((m) => m.id === editId);
      if (!member) return { ok: false, errors: { _form: 'Không tìm thấy bạn đọc.' } };
      Object.assign(member, { code, name, faculty, className, phone, email, address });
    } else {
      const id = state.nextIds.member++;
      state.members.push({
        id,
        code,
        name,
        faculty,
        className,
        phone,
        email,
        address,
        joinedAt: todayISO(),
      });
    }
    saveState(state);
    return { ok: true };
  }

  function deleteMember(memberId) {
    const state = loadState();
    const member = state.members.find((m) => m.id === memberId);
    if (!member) return { ok: false, message: 'Không tìm thấy bạn đọc.' };
    const hasLoan = state.loans.some((l) => l.memberId === memberId);
    if (hasLoan) {
      return {
        ok: false,
        message: `Không thể xoá bạn đọc "${member.name}" vì đang có lịch sử phiếu mượn.`,
      };
    }
    state.members = state.members.filter((m) => m.id !== memberId);
    if (getStudentId() === memberId) setStudentId(null);
    saveState(state);
    return { ok: true, message: `Đã xoá bạn đọc "${member.name}".` };
  }

  // ---------- Categories CRUD ----------
  function saveCategory(nameVal, editId) {
    const state = loadState();
    const name = (nameVal || '').trim();
    if (!name) {
      return { ok: false, error: 'Vui lòng nhập tên khoa / ngành.' };
    }
    const dup = state.categories.find(
      (c) => c.name.toLowerCase() === name.toLowerCase() && c.id !== editId
    );
    if (dup) {
      return { ok: false, error: `Danh mục "${name}" đã tồn tại.` };
    }
    if (editId) {
      const cat = state.categories.find((c) => c.id === editId);
      if (!cat) return { ok: false, error: 'Không tìm thấy danh mục.' };
      cat.name = name;
    } else {
      state.categories.push({ id: state.nextIds.category++, name });
    }
    saveState(state);
    return { ok: true, message: editId ? `Đã cập nhật danh mục "${name}".` : `Đã thêm danh mục "${name}".` };
  }

  function deleteCategory(categoryId) {
    const state = loadState();
    const cat = state.categories.find((c) => c.id === categoryId);
    if (!cat) return { ok: false, message: 'Không tìm thấy khoa / ngành.' };
    const count = state.books.filter((b) => b.categoryId === categoryId).length;
    if (count > 0) {
      return {
        ok: false,
        message: `Không thể xoá "${cat.name}" vì đang có ${count} tài liệu thuộc danh mục này.`,
      };
    }
    state.categories = state.categories.filter((c) => c.id !== categoryId);
    saveState(state);
    return { ok: true, message: `Đã xoá danh mục "${cat.name}".` };
  }

  // ---------- Loans ----------
  function fulfillReservationIfAny(state, bookId, memberId) {
    for (const r of state.reservations) {
      if (r.bookId === bookId && r.memberId === memberId && r.status === 'WAITING') {
        r.status = 'FULFILLED';
      }
    }
  }

  function createLoan(payload) {
    const state = loadState();
    const bookId = Number(payload.bookId);
    const memberId = Number(payload.memberId);
    const dueDate = (payload.dueDate || '').trim();
    const errors = {};

    const book = state.books.find((b) => b.id === bookId);
    const member = state.members.find((m) => m.id === memberId);
    if (!book) errors.bookId = 'Vui lòng chọn sách hợp lệ.';
    else if (book.available <= 0) errors.bookId = 'Sách này hiện không còn bản nào để mượn.';
    if (!member) errors.memberId = 'Vui lòng chọn bạn đọc hợp lệ.';
    if (!dueDate) errors.dueDate = 'Vui lòng chọn ngày hẹn trả.';

    if (Object.keys(errors).length > 0) {
      return { ok: false, errors };
    }

    const today = todayISO();
    const status = today > dueDate ? 'OVERDUE' : 'BORROWING';
    state.loans.push({
      id: state.nextIds.loan++,
      bookId,
      memberId,
      borrowDate: today,
      dueDate,
      returnDate: null,
      status,
      renewCount: 0,
    });
    book.available -= 1;
    fulfillReservationIfAny(state, bookId, memberId);
    saveState(state);
    return { ok: true, message: `Đã tạo phiếu mượn tài liệu "${book.title}" cho ${member.name}.` };
  }

  function renewLoan(loanId, days = RENEW_DAYS) {
    const state = loadState();
    const loan = state.loans.find((l) => l.id === loanId);
    if (!loan || loan.returnDate) {
      return { ok: false, type: 'danger', message: 'Phiếu mượn không tồn tại hoặc đã hoàn trả.' };
    }
    const today = todayISO();
    if (loan.status === 'OVERDUE' || (loan.dueDate && today > loan.dueDate)) {
      return { ok: false, type: 'danger', message: 'Không thể gia hạn phiếu đã quá hạn. Vui lòng trả sách.' };
    }
    const count = loan.renewCount || 0;
    if (count >= MAX_RENEWALS) {
      return { ok: false, type: 'warning', message: `Phiếu này đã gia hạn tối đa ${MAX_RENEWALS} lần.` };
    }
    loan.dueDate = global.MuceData.addDays(loan.dueDate, days);
    loan.renewCount = count + 1;
    saveState(state);
    const [y, m, d] = loan.dueDate.split('-');
    const book = state.books.find((b) => b.id === loan.bookId);
    return {
      ok: true,
      type: 'success',
      message: `Đã gia hạn thêm ${days} ngày cho "${book ? book.title : ''}" (hẹn trả mới: ${d}/${m}/${y}).`,
    };
  }

  function returnLoan(loanId) {
    const state = loadState();
    const loan = state.loans.find((l) => l.id === loanId);
    if (!loan || loan.returnDate) {
      return { ok: false, message: 'Phiếu mượn không tồn tại hoặc đã trả.' };
    }
    const book = state.books.find((b) => b.id === loan.bookId);
    loan.returnDate = todayISO();
    loan.status = 'RETURNED';
    if (book && book.available < book.quantity) {
      book.available += 1;
    }
    const waitingList = state.reservations.filter((r) => r.bookId === loan.bookId && r.status === 'WAITING');
    let reserveNote = '';
    if (waitingList.length > 0) {
      const firstMember = state.members.find((m) => m.id === waitingList[0].memberId);
      reserveNote = ` Lưu ý: Có ${waitingList.length} bạn đọc đang đặt trước cuốn này (${firstMember ? firstMember.name : ''}).`;
    }
    saveState(state);
    return {
      ok: true,
      message: `Đã ghi nhận trả tài liệu "${book ? book.title : ''}".${reserveNote}`,
    };
  }

  function recalculateBookAvailability(state) {
    const activeByBook = new Map();
    for (const l of state.loans) {
      if (!l.returnDate) {
        activeByBook.set(l.bookId, (activeByBook.get(l.bookId) || 0) + 1);
      }
    }
    for (const book of state.books) {
      const borrowed = activeByBook.get(book.id) || 0;
      book.available = Math.max(0, book.quantity - borrowed);
    }
  }

  function deleteLoan(loanId) {
    const state = loadState();
    const idx = state.loans.findIndex((l) => l.id === Number(loanId));
    if (idx === -1) {
      return { ok: false, message: 'Không tìm thấy phiếu mượn cần xoá.' };
    }
    const [removed] = state.loans.splice(idx, 1);
    recalculateBookAvailability(state);
    saveState(state);
    return {
      ok: true,
      message: `Đã xoá phiếu mượn #${removed.id}.`,
    };
  }

  function clearLoansByScope(scope) {
    const state = loadState();
    let message = '';
    if (scope === 'returned') {
      const before = state.loans.length;
      state.loans = state.loans.filter((l) => !l.returnDate);
      const removed = before - state.loans.length;
      message = `Đã xoá ${removed} phiếu Đã trả (giữ nguyên các phiếu đang mượn / quá hạn).`;
    } else if (scope === 'unreturned') {
      const before = state.loans.length;
      state.loans = state.loans.filter((l) => Boolean(l.returnDate));
      const removed = before - state.loans.length;
      recalculateBookAvailability(state);
      message = `Đã xoá ${removed} phiếu Chưa trả (đang mượn & quá hạn) và hoàn lại số lượng sách về kho.`;
    } else if (scope === 'all') {
      state.loans = [];
      state.reservations = [];
      state.nextIds.loan = 1;
      state.nextIds.reservation = 1;
      recalculateBookAvailability(state);
      message = 'Đã reset hoàn toàn toàn bộ dữ liệu Mượn - Trả & Đặt trước về 0 (giữ nguyên Kho sách & Bạn đọc).';
    } else if (scope === 'all_with_members') {
      state.loans = [];
      state.reservations = [];
      state.members = [];
      state.nextIds.loan = 1;
      state.nextIds.reservation = 1;
      state.nextIds.member = 1;
      setStudentId(null);
      recalculateBookAvailability(state);
      message = 'Đã reset sạch toàn bộ Bạn đọc, Mượn - Trả & Đặt trước về 0 (giữ nguyên Kho sách & Khoa/Ngành).';
    } else {
      return { ok: false, message: 'Tuỳ chọn làm sạch không hợp lệ.' };
    }
    saveState(state);
    return { ok: true, message };
  }

  // ---------- Student Portal ----------
  function registerStudent(payload) {
    const state = loadState();
    const code = (payload.code || '').trim();
    const name = (payload.name || '').trim();
    const faculty = (payload.faculty || '').trim();
    const className = (payload.className || '').trim();
    const phone = (payload.phone || '').trim();

    const errors = {};
    if (!code) errors.code = 'Vui lòng nhập mã sinh viên.';
    if (!name) errors.name = 'Vui lòng nhập họ và tên.';
    if (!faculty) errors.faculty = 'Vui lòng chọn khoa.';
    if (!className) errors.className = 'Vui lòng nhập lớp.';
    if (phone && !/^\d+$/.test(phone)) errors.phone = 'Số điện thoại chỉ gồm chữ số.';

    if (Object.keys(errors).length > 0) {
      return { ok: false, errors };
    }

    let member = state.members.find((m) => m.code.toLowerCase() === code.toLowerCase());
    let message = '';
    let type = 'success';
    if (member) {
      member.name = name;
      member.faculty = faculty;
      member.className = className;
      member.phone = phone;
      type = 'info';
      message = `Nhận diện thẻ sẵn có của ${member.name} và cập nhật thông tin.`;
    } else {
      member = {
        id: state.nextIds.member++,
        code,
        name,
        faculty,
        className,
        phone,
        email: '',
        address: '',
        joinedAt: todayISO(),
      };
      state.members.push(member);
      message = `Đã cấp thẻ thư viện cho ${member.name} (${member.code}).`;
    }
    saveState(state);
    setStudentId(member.id);
    return { ok: true, member, type, message };
  }

  function studentBorrowBook(bookId) {
    const state = loadState();
    const memberId = getStudentId();
    const member = state.members.find((m) => m.id === memberId);
    if (!member) {
      setStudentId(null);
      return { ok: false, redirectRegister: true, type: 'warning', message: 'Bạn cần khai báo thông tin trước khi mượn sách.' };
    }

    const today = todayISO();
    const activeLoans = state.loans.filter((l) => l.memberId === memberId && !l.returnDate);
    const hasOverdue = activeLoans.some((l) => l.dueDate && today > l.dueDate);
    const book = state.books.find((b) => b.id === Number(bookId));
    if (!book) {
      return { ok: false, type: 'danger', message: 'Không tìm thấy tài liệu.' };
    }

    if (hasOverdue) {
      return { ok: false, type: 'danger', message: 'Bạn có sách quá hạn chưa trả. Hãy trả sách trước khi mượn tiếp.' };
    }
    if (activeLoans.length >= MAX_ACTIVE_LOANS) {
      return { ok: false, type: 'danger', message: `Tối đa ${MAX_ACTIVE_LOANS} tài liệu đang mượn. Trả ít nhất 1 cuốn để mượn tiếp.` };
    }
    if (activeLoans.some((l) => l.bookId === book.id)) {
      return { ok: false, type: 'warning', message: `Bạn đang mượn cuốn "${book.title}" này rồi.` };
    }
    if (book.available <= 0) {
      return { ok: false, type: 'danger', message: 'Tài liệu này vừa hết bản để mượn.' };
    }

    const dueDate = global.MuceData.addDays(today, 14);
    state.loans.push({
      id: state.nextIds.loan++,
      bookId: book.id,
      memberId: member.id,
      borrowDate: today,
      dueDate,
      returnDate: null,
      status: 'BORROWING',
      renewCount: 0,
    });
    book.available -= 1;
    fulfillReservationIfAny(state, book.id, member.id);
    saveState(state);

    const [y, m, d] = dueDate.split('-');
    return {
      ok: true,
      type: 'success',
      message: `Mượn "${book.title}" thành công, hẹn trả ngày ${d}/${m}/${y}.`,
    };
  }

  // ---------- Reservations (Đặt trước sách khi đã hết) ----------
  function createReservation(bookId) {
    const state = loadState();
    const memberId = getStudentId();
    const member = state.members.find((m) => m.id === memberId);
    if (!member) {
      setStudentId(null);
      return { ok: false, redirectRegister: true, type: 'warning', message: 'Bạn cần khai báo thông tin trước khi đặt trước sách.' };
    }
    const book = state.books.find((b) => b.id === Number(bookId));
    if (!book) {
      return { ok: false, type: 'danger', message: 'Không tìm thấy tài liệu.' };
    }
    if (book.available > 0) {
      return { ok: false, type: 'info', message: `Tài liệu "${book.title}" hiện vẫn còn ${book.available} cuốn, bạn có thể mượn trực tiếp.` };
    }
    const alreadyBorrowing = state.loans.some((l) => l.memberId === memberId && l.bookId === book.id && !l.returnDate);
    if (alreadyBorrowing) {
      return { ok: false, type: 'warning', message: `Bạn đang mượn cuốn "${book.title}" rồi.` };
    }
    const alreadyWaiting = state.reservations.some((r) => r.memberId === memberId && r.bookId === book.id && r.status === 'WAITING');
    if (alreadyWaiting) {
      return { ok: false, type: 'warning', message: `Bạn đã đặt trước cuốn "${book.title}" trước đó rồi.` };
    }

    state.reservations.push({
      id: state.nextIds.reservation++,
      bookId: book.id,
      memberId: member.id,
      createdAt: todayISO(),
      status: 'WAITING',
    });
    saveState(state);
    return {
      ok: true,
      type: 'success',
      message: `Đã đặt trước thành công "${book.title}". Thư viện sẽ giữ chỗ khi có bạn đọc trả sách.`,
    };
  }

  function cancelReservation(reservationId) {
    const state = loadState();
    const idx = state.reservations.findIndex((r) => r.id === Number(reservationId));
    if (idx === -1) return { ok: false, type: 'danger', message: 'Không tìm thấy lượt đặt trước.' };
    const res = state.reservations[idx];
    const book = state.books.find((b) => b.id === res.bookId);
    state.reservations.splice(idx, 1);
    saveState(state);
    return {
      ok: true,
      type: 'info',
      message: `Đã huỷ đặt trước tài liệu "${book ? book.title : ''}".`,
    };
  }

  // ---------- Export CSV ----------
  function csvCell(val) {
    const str = String(val === null || val === undefined ? '' : val);
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  function exportLoansCsv() {
    const state = loadState();
    const catMap = getCategoryMap(state);
    const bookMap = getBookMap(state);
    const memberMap = getMemberMap(state);
    const statusNames = {
      BORROWING: 'Đang mượn',
      OVERDUE: 'Quá hạn',
      RETURNED: 'Đã trả',
    };

    const rows = [
      ['Mã phiếu', 'Mã tài liệu', 'Tên tài liệu', 'Khoa / Ngành', 'Mã SV', 'Tên bạn đọc', 'Lớp', 'Khoa', 'Ngày mượn', 'Hẹn trả', 'Ngày trả', 'Trạng thái'],
    ];

    const sortedLoans = [...state.loans].sort((a, b) => b.borrowDate.localeCompare(a.borrowDate) || b.id - a.id);
    for (const loan of sortedLoans) {
      const book = bookMap.get(loan.bookId);
      const member = memberMap.get(loan.memberId);
      const cat = book ? catMap.get(book.categoryId) : null;
      rows.push([
        loan.id,
        book ? book.code : '',
        book ? book.title : '',
        cat ? cat.name : '',
        member ? member.code : '',
        member ? member.name : '',
        member ? member.className : '',
        member ? member.faculty : '',
        loan.borrowDate,
        loan.dueDate,
        loan.returnDate || '',
        statusNames[loan.status] || loan.status,
      ]);
    }

    const csvText = '\uFEFF' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n');
    const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'phieu_muon.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  // ---------- Backup / Restore JSON ----------
  function exportStateJson() {
    const state = loadState();
    const payload = {
      app: 'muce-library-html',
      exportedAt: new Date().toISOString(),
      data: state,
    };
    const jsonText = JSON.stringify(payload, null, 2);
    const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `thuvien_muce_backup_${todayISO()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function importStateJson(jsonString) {
    let parsed;
    try {
      parsed = JSON.parse(jsonString);
    } catch (e) {
      return { ok: false, message: 'File JSON không hợp lệ (lỗi cú pháp).' };
    }
    const candidate = parsed && parsed.data ? parsed.data : parsed;
    if (
      !candidate ||
      !Array.isArray(candidate.categories) ||
      !Array.isArray(candidate.books) ||
      !Array.isArray(candidate.members) ||
      !Array.isArray(candidate.loans)
    ) {
      return { ok: false, message: 'Cấu trúc file sao lưu không đúng định dạng Thư viện MUCE.' };
    }
    ensureStateShape(candidate);
    syncOverdue(candidate);
    saveState(candidate);
    return {
      ok: true,
      message: `Đã khôi phục dữ liệu từ bản sao lưu (${candidate.books.length} sách, ${candidate.members.length} bạn đọc, ${candidate.loans.length} phiếu mượn).`,
    };
  }

  global.MuceStore = {
    MAX_ACTIVE_LOANS,
    MAX_RENEWALS,
    RENEW_DAYS,
    todayISO,
    loadState,
    resetDemo,
    getAuth,
    login,
    logout,
    syncLoggedInStudentMember,
    getStudentId,
    setStudentId,
    getCategoryMap,
    getBookMap,
    getMemberMap,
    saveCategory,
    deleteCategory,
    saveBook,
    deleteBook,
    saveMember,
    deleteMember,
    createLoan,
    renewLoan,
    returnLoan,
    deleteLoan,
    clearLoansByScope,
    registerStudent,
    studentBorrowBook,
    createReservation,
    cancelReservation,
    exportLoansCsv,
    exportStateJson,
    importStateJson,
    syncWithCloud,
    pushToCloudNow,
    setCloudStatusHook,
  };
})(window);
