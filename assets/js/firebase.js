/**
 * Tích hợp Firebase Authentication & Cloud Firestore cho Thư viện MUCE.
 * Sử dụng Firebase Compat SDK qua CDN để tương thích script thuần.
 */
(function (global) {
  'use strict';

  const FIREBASE_CONFIG = {
    apiKey: 'AIzaSyCyyqahjy8RG69Ldjm_aBYmFeEEwuXWkWk',
    authDomain: 'thuvien-a49d1.firebaseapp.com',
    projectId: 'thuvien-a49d1',
    storageBucket: 'thuvien-a49d1.firebasestorage.app',
    messagingSenderId: '279368814766',
    appId: '1:279368814766:web:f5ea91b72eff9e8521dd3f',
    measurementId: 'G-ZTL7N13TXF',
  };

  let app = null;
  let auth = null;
  let db = null;
  let initError = null;
  let cloudStatus = { state: 'idle', text: 'Chưa đồng bộ', updatedAt: null };

  function init() {
    if (typeof global.firebase === 'undefined') {
      initError = 'Không tải được Firebase SDK (đang offline hoặc bị chặn CDN).';
      return false;
    }
    try {
      if (!global.firebase.apps.length) {
        app = global.firebase.initializeApp(FIREBASE_CONFIG);
      } else {
        app = global.firebase.app();
      }
      auth = global.firebase.auth();
      db = global.firebase.firestore();
      return true;
    } catch (err) {
      initError = err && err.message ? err.message : 'Lỗi khởi tạo Firebase.';
      return false;
    }
  }

  function isFileProtocol() {
    return global.location && global.location.protocol === 'file:';
  }

  function isAvailable() {
    return Boolean(auth && db);
  }

  function translateError(err) {
    const code = (err && err.code) || '';
    const msg = (err && err.message) || '';
    const map = {
      'auth/invalid-email': 'Địa chỉ email không hợp lệ.',
      'auth/user-disabled': 'Tài khoản này đã bị vô hiệu hoá.',
      'auth/user-not-found': 'Không tìm thấy tài khoản với email này.',
      'auth/wrong-password': 'Mật khẩu không chính xác.',
      'auth/invalid-credential': 'Email hoặc mật khẩu không chính xác.',
      'auth/email-already-in-use': 'Email này đã được đăng ký trước đó.',
      'auth/weak-password': 'Mật khẩu quá yếu (cần ít nhất 6 ký tự).',
      'auth/operation-not-allowed': 'Phương thức đăng nhập này chưa được bật trong Firebase Console (Authentication → Sign-in method).',
      'auth/popup-closed-by-user': 'Bạn đã đóng cửa sổ đăng nhập Google.',
      'auth/popup-blocked': 'Trình duyệt đã chặn popup đăng nhập Google. Vui lòng cho phép popup.',
      'auth/unauthorized-domain': 'Tên miền hiện tại chưa được cấp phép trong Firebase Auth (hãy mở qua http://localhost hoặc thêm domain vào Authorized domains).',
      'auth/network-request-failed': 'Lỗi kết nối mạng tới máy chủ Firebase.',
      'auth/requires-recent-login': 'Vì lý do bảo mật, hãy đăng xuất và đăng nhập lại trước khi đổi mật khẩu.',
      'auth/too-many-requests': 'Bạn thử quá nhiều lần. Vui lòng đợi ít phút rồi thử lại.',
      'permission-denied': 'Firestore từ chối quyền truy cập. Hãy kiểm tra Firestore Rules (Test mode hoặc cho phép tài khoản đã đăng nhập).',
    };
    if (map[code]) return map[code];
    if (isFileProtocol() && code.includes('auth')) {
      return 'Firebase Auth cần chạy qua http://localhost (ví dụ Live Server trong VS Code), không hỗ trợ trực tiếp file://.';
    }
    return msg || 'Có lỗi xảy ra khi kết nối Firebase.';
  }

  function getCurrentUser() {
    return auth ? auth.currentUser : null;
  }

  function getCloudStatus() {
    return { ...cloudStatus };
  }

  function setCloudStatus(state, text) {
    cloudStatus = {
      state,
      text,
      updatedAt: new Date().toLocaleTimeString('vi-VN'),
    };
  }

  function onAuthChange(callback) {
    if (!auth) {
      callback(null);
      return () => {};
    }
    return auth.onAuthStateChanged(callback);
  }

  const PROFILE_CACHE_KEY = 'muce_current_profile_v1';

  function getCachedProfile() {
    try {
      const raw = global.localStorage.getItem(PROFILE_CACHE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function setCachedProfile(profile) {
    try {
      if (profile) {
        global.localStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(profile));
      } else {
        global.localStorage.removeItem(PROFILE_CACHE_KEY);
      }
    } catch (e) {
      // ignore
    }
  }

  const ROOT_ADMIN_EMAILS = ['nguyenthenhat.d23ctc1@muce.edu.vn'];

  function isRootAdminEmail(email) {
    const normalized = String(email || '').trim().toLowerCase();
    return Boolean(normalized && ROOT_ADMIN_EMAILS.includes(normalized));
  }

  async function upsertUserProfile(user, extra) {
    if (!db || !user) return null;
    const ref = db.collection('users').doc(user.uid);
    const snap = await ref.get();
    const existing = snap.exists ? snap.data() : {};
    const e = extra || {};
    const emailVal = user.email || existing.email || '';
    const rootAdmin = isRootAdminEmail(emailVal);
    const profile = {
      uid: user.uid,
      email: emailVal,
      displayName: e.displayName || user.displayName || existing.displayName || (user.email ? user.email.split('@')[0] : 'Sinh viên'),
      role: rootAdmin ? 'admin' : (e.role || existing.role || 'student'),
      studentCode: e.studentCode !== undefined ? e.studentCode : (existing.studentCode || ''),
      faculty: e.faculty !== undefined ? e.faculty : (existing.faculty || ''),
      className: e.className !== undefined ? e.className : (existing.className || ''),
      phone: e.phone !== undefined ? e.phone : (existing.phone || ''),
      disabled: rootAdmin ? false : existing.disabled === true,
      adminApproved: e.adminApproved !== undefined ? Boolean(e.adminApproved) : existing.adminApproved === true,
      provider: (user.providerData && user.providerData[0] && user.providerData[0].providerId) || 'password',
      lastLoginAt: new Date().toISOString(),
      createdAt: existing.createdAt || new Date().toISOString(),
    };
    await ref.set(profile, { merge: true });
    setCachedProfile(profile);
    return profile;
  }

  async function getUserProfile(uid) {
    if (!db || !uid) return null;
    try {
      const ref = db.collection('users').doc(uid);
      const snap = await ref.get();
      if (!snap.exists) return null;
      const data = snap.data();
      if (isRootAdminEmail(data.email) && (data.role !== 'admin' || data.disabled === true)) {
        data.role = 'admin';
        data.disabled = false;
        try {
          await ref.set({ role: 'admin', disabled: false }, { merge: true });
        } catch (syncErr) {
          // Bỏ qua nếu không đủ quyền ghi, vẫn áp dụng quyền admin cục bộ
        }
      }
      if (auth && auth.currentUser && auth.currentUser.uid === uid) {
        setCachedProfile(data);
      }
      return data;
    } catch (e) {
      return null;
    }
  }

  const ALLOWED_DOMAIN = '@muce.edu.vn';

  function isMuceEmail(email) {
    return /^[^\s@]+@muce\.edu\.vn$/i.test((email || '').trim());
  }

  function isUserEmailVerified(user) {
    if (!user) return false;
    if (user.emailVerified) return true;
    const providerId = user.providerData && user.providerData[0] && user.providerData[0].providerId;
    if (providerId === 'google.com') return true;
    const cached = getCachedProfile();
    return Boolean(cached && cached.uid === user.uid && cached.adminApproved === true);
  }

  async function signInWithEmail(email, password) {
    if (!auth) return { ok: false, error: initError || 'Firebase chưa sẵn sàng.' };
    const cleanEmail = (email || '').trim().toLowerCase();
    if (!isMuceEmail(cleanEmail)) {
      return { ok: false, error: `Chỉ cho phép đăng nhập bằng email đuôi ${ALLOWED_DOMAIN}.` };
    }
    try {
      const cred = await auth.signInWithEmailAndPassword(cleanEmail, password);
      if (cred.user && typeof cred.user.reload === 'function') {
        try { await cred.user.reload(); } catch (e) { /* ignore */ }
      }
      const activeUser = auth.currentUser || cred.user;
      let existingProfile = null;
      try {
        existingProfile = await getUserProfile(activeUser.uid);
      } catch (e) {
        // Bỏ qua nếu Firestore chưa đọc được
      }
      const isApprovedByAdmin = Boolean(existingProfile && existingProfile.adminApproved === true);
      if (!isUserEmailVerified(activeUser) && !isApprovedByAdmin) {
        await signOut();
        return {
          ok: false,
          needsVerification: true,
          email: cleanEmail,
          error: `Email ${cleanEmail} chưa được xác thực. Hãy mở hộp thư (hoặc Spam) bấm vào liên kết xác nhận của Firebase, hoặc bấm "Gửi lại email xác thực".`,
        };
      }
      let profile = existingProfile;
      try {
        profile = await upsertUserProfile(activeUser, isApprovedByAdmin ? { adminApproved: true } : undefined);
      } catch (e) {
        // Không chặn đăng nhập nếu Firestore rules chưa mở
      }
      if (profile && profile.disabled) {
        await signOut();
        return { ok: false, error: 'Tài khoản của bạn đã bị quản trị viên khoá quyền truy cập.' };
      }
      return { ok: true, user: activeUser, profile };
    } catch (err) {
      return { ok: false, error: translateError(err) };
    }
  }

  async function resendVerificationEmail(email, password) {
    if (!auth) return { ok: false, error: initError || 'Firebase chưa sẵn sàng.' };
    const cleanEmail = (email || '').trim().toLowerCase();
    if (!isMuceEmail(cleanEmail)) {
      return { ok: false, error: `Chỉ hỗ trợ email đuôi ${ALLOWED_DOMAIN}.` };
    }
    if (!password) {
      return { ok: false, error: 'Vui lòng nhập mật khẩu của tài khoản để gửi lại email xác thực.' };
    }
    try {
      const cred = await auth.signInWithEmailAndPassword(cleanEmail, password);
      if (cred.user && typeof cred.user.reload === 'function') {
        try { await cred.user.reload(); } catch (e) { /* ignore */ }
      }
      const activeUser = auth.currentUser || cred.user;
      if (isUserEmailVerified(activeUser)) {
        return { ok: true, alreadyVerified: true, message: `Email ${cleanEmail} đã được xác thực rồi, bạn có thể đăng nhập ngay!` };
      }
      if (activeUser && typeof activeUser.sendEmailVerification === 'function') {
        await activeUser.sendEmailVerification();
      }
      await signOut();
      return {
        ok: true,
        message: `Đã gửi lại email xác thực tới ${cleanEmail}. Vui lòng mở hộp thư (kiểm tra cả Spam) để bấm xác nhận.`,
      };
    } catch (err) {
      return { ok: false, error: translateError(err) };
    }
  }

  async function registerWithEmail({ name, email, password, studentCode, faculty, className, phone }) {
    const cleanName = (name || '').trim();
    const cleanEmail = (email || '').trim().toLowerCase();
    const cleanCode = (studentCode || '').trim().toUpperCase();
    const cleanFaculty = (faculty || '').trim();
    const cleanClass = (className || '').trim();
    const cleanPhone = (phone || '').trim();
    const pwd = password || '';

    if (!cleanName) return { ok: false, error: 'Vui lòng nhập họ và tên.' };
    if (!cleanCode) return { ok: false, error: 'Vui lòng nhập mã sinh viên.' };
    if (!cleanFaculty) return { ok: false, error: 'Vui lòng chọn khoa.' };
    if (!cleanClass) return { ok: false, error: 'Vui lòng nhập lớp.' };
    if (cleanPhone && !/^\d+$/.test(cleanPhone)) {
      return { ok: false, error: 'Số điện thoại chỉ gồm chữ số.' };
    }
    if (!isMuceEmail(cleanEmail)) {
      return { ok: false, error: `Chỉ chấp nhận email có đuôi ${ALLOWED_DOMAIN} để đăng ký.` };
    }
    if (pwd.length < 6) {
      return { ok: false, error: 'Mật khẩu phải có ít nhất 6 ký tự.' };
    }
    if (!auth) return { ok: false, error: initError || 'Firebase chưa sẵn sàng.' };

    try {
      const cred = await auth.createUserWithEmailAndPassword(cleanEmail, pwd);
      if (cleanName && cred.user.updateProfile) {
        await cred.user.updateProfile({ displayName: cleanName });
      }
      try {
        await upsertUserProfile(cred.user, {
          displayName: cleanName,
          studentCode: cleanCode,
          faculty: cleanFaculty,
          className: cleanClass,
          phone: cleanPhone,
          role: 'student',
        });
      } catch (e) {
        // Ignore Firestore rule error during registration
      }
      if (cred.user && typeof cred.user.sendEmailVerification === 'function') {
        await cred.user.sendEmailVerification();
      }
      await signOut();
      return {
        ok: true,
        email: cleanEmail,
        message: `Đã tạo tài khoản và gửi email xác thực trực tiếp tới ${cleanEmail}. Vui lòng mở hộp thư (kiểm tra cả Spam), bấm vào liên kết xác thực rồi đăng nhập!`,
      };
    } catch (err) {
      return { ok: false, error: translateError(err) };
    }
  }

  async function adminCreateUser({ name, email, password, role, studentCode, faculty, className, phone }) {
    if (!auth || !db) return { ok: false, error: initError || 'Firebase chưa sẵn sàng.' };
    const cleanName = (name || '').trim();
    const cleanEmail = (email || '').trim().toLowerCase();
    const cleanCode = (studentCode || '').trim().toUpperCase();
    const cleanFaculty = (faculty || '').trim();
    const cleanClass = (className || '').trim();
    const cleanPhone = (phone || '').trim();
    const pwd = password || '';
    const allowedRoles = ['student', 'staff', 'admin'];
    const requestedRole = allowedRoles.includes(role) ? role : 'student';
    const finalRole = isRootAdminEmail(cleanEmail) ? 'admin' : requestedRole;

    if (!cleanName) return { ok: false, error: 'Vui lòng nhập họ và tên người dùng.' };
    if (!isMuceEmail(cleanEmail)) {
      return { ok: false, error: `Chỉ chấp nhận email có đuôi ${ALLOWED_DOMAIN}.` };
    }
    if (pwd.length < 6) {
      return { ok: false, error: 'Mật khẩu phải có ít nhất 6 ký tự.' };
    }
    if (cleanPhone && !/^[0-9]{8,15}$/.test(cleanPhone)) {
      return { ok: false, error: 'Số điện thoại chỉ gồm 8–15 chữ số.' };
    }

    const SECONDARY_APP_NAME = 'muceAdminCreator';
    let secondaryApp = null;
    let secondaryAuth = null;
    try {
      const existingApps = global.firebase && Array.isArray(global.firebase.apps) ? global.firebase.apps : [];
      secondaryApp = existingApps.find((a) => a.name === SECONDARY_APP_NAME)
        || global.firebase.initializeApp(FIREBASE_CONFIG, SECONDARY_APP_NAME);
      secondaryAuth = secondaryApp.auth();

      const cred = await secondaryAuth.createUserWithEmailAndPassword(cleanEmail, pwd);
      if (cleanName && cred.user && typeof cred.user.updateProfile === 'function') {
        await cred.user.updateProfile({ displayName: cleanName });
      }
      const nowIso = new Date().toISOString();
      const profile = {
        uid: cred.user.uid,
        email: cleanEmail,
        displayName: cleanName,
        role: finalRole,
        studentCode: cleanCode,
        faculty: cleanFaculty,
        className: cleanClass,
        phone: cleanPhone,
        disabled: false,
        adminApproved: true,
        provider: 'password',
        lastLoginAt: nowIso,
        createdAt: nowIso,
      };
      await db.collection('users').doc(cred.user.uid).set(profile, { merge: true });
      const roleText = finalRole === 'admin' ? 'Quản trị viên' : (finalRole === 'staff' ? 'Người quản lý' : 'Học sinh / Sinh viên');
      return {
        ok: true,
        profile,
        message: `Đã tạo tài khoản ${cleanEmail} (${roleText}) và kích hoạt ngay không cần xác nhận email.`,
      };
    } catch (err) {
      return { ok: false, error: translateError(err) };
    } finally {
      if (secondaryAuth && typeof secondaryAuth.signOut === 'function') {
        try { await secondaryAuth.signOut(); } catch (e) { /* ignore */ }
      }
    }
  }

  async function signInWithGoogle() {
    if (!auth) return { ok: false, error: initError || 'Firebase chưa sẵn sàng.' };
    if (isFileProtocol()) {
      return {
        ok: false,
        error: 'Đăng nhập Google không chạy trên file://. Hãy mở web bằng Live Server (http://127.0.0.1:5500) trong VS Code.',
      };
    }
    try {
      const provider = new global.firebase.auth.GoogleAuthProvider();
      provider.setCustomParameters({ hd: 'muce.edu.vn' });
      const cred = await auth.signInWithPopup(provider);
      const googleEmail = (cred.user && cred.user.email) || '';
      if (!isMuceEmail(googleEmail)) {
        await auth.signOut();
        return {
          ok: false,
          error: `Tài khoản Google (${googleEmail}) không thuộc tên miền ${ALLOWED_DOMAIN}. Chỉ chấp nhận email @muce.edu.vn.`,
        };
      }
      let profile = null;
      try {
        profile = await upsertUserProfile(cred.user);
      } catch (e) {
        // Ignore Firestore rule error
      }
      if (profile && profile.disabled) {
        await auth.signOut();
        return { ok: false, error: 'Tài khoản Google này đã bị khoá quyền truy cập.' };
      }
      return { ok: true, user: cred.user, profile };
    } catch (err) {
      return { ok: false, error: translateError(err) };
    }
  }

  async function sendPasswordReset(email) {
    if (!auth) return { ok: false, error: initError || 'Firebase chưa sẵn sàng.' };
    const cleanEmail = (email || '').trim().toLowerCase();
    if (!isMuceEmail(cleanEmail)) {
      return { ok: false, error: `Chỉ hỗ trợ khôi phục mật khẩu cho email có đuôi ${ALLOWED_DOMAIN}.` };
    }
    try {
      await auth.sendPasswordResetEmail(cleanEmail);
      return {
        ok: true,
        message: `Đã gửi email khôi phục mật khẩu trực tiếp tới ${cleanEmail}. Hãy mở hộp thư (hoặc Spam) để đặt lại mật khẩu.`,
      };
    } catch (err) {
      return { ok: false, error: translateError(err) };
    }
  }

  async function changePassword(newPassword) {
    const user = getCurrentUser();
    if (!user) return { ok: false, error: 'Bạn chưa đăng nhập tài khoản Firebase.' };
    try {
      await user.updatePassword(newPassword);
      return { ok: true, message: 'Đã đổi mật khẩu Firebase thành công.' };
    } catch (err) {
      return { ok: false, error: translateError(err) };
    }
  }

  async function updateDisplayName(newName) {
    const user = getCurrentUser();
    if (!user) return { ok: false, error: 'Bạn chưa đăng nhập tài khoản Firebase.' };
    const clean = (newName || '').trim();
    if (!clean) return { ok: false, error: 'Vui lòng nhập họ tên hiển thị.' };
    try {
      await user.updateProfile({ displayName: clean });
      try {
        await upsertUserProfile(user, { displayName: clean });
      } catch (e) {
        // ignore
      }
      return { ok: true, message: 'Đã cập nhật tên hiển thị thành công.' };
    } catch (err) {
      return { ok: false, error: translateError(err) };
    }
  }

  async function signOut() {
    setCachedProfile(null);
    if (!auth) return;
    try {
      await auth.signOut();
    } catch (e) {
      // ignore
    }
  }

  async function claimInitialAdminIfNone() {
    const user = getCurrentUser();
    if (!db || !user) return { ok: false, error: 'Bạn cần đăng nhập bằng tài khoản Firebase trước.' };
    try {
      const snap = await db.collection('users').where('role', '==', 'admin').limit(1).get();
      if (!snap.empty) {
        return { ok: false, error: 'Hệ thống đã có Quản trị viên. Hãy nhờ Quản trị viên cấp quyền cho bạn.' };
      }
      await db.collection('users').doc(user.uid).set({ role: 'admin' }, { merge: true });
      const updated = await getUserProfile(user.uid);
      if (updated) setCachedProfile(updated);
      return { ok: true, message: 'Đã kích hoạt quyền Quản trị viên gốc cho tài khoản của bạn!' };
    } catch (err) {
      return { ok: false, error: translateError(err) };
    }
  }

  // ---------- Quản lý danh sách tài khoản trong Firestore ----------
  async function listUsers() {
    if (!db) return { ok: false, error: initError || 'Firestore chưa sẵn sàng.', users: [] };
    try {
      const snap = await db.collection('users').orderBy('createdAt', 'desc').get();
      const users = [];
      snap.forEach((doc) => users.push({ id: doc.id, ...doc.data() }));
      return { ok: true, users };
    } catch (err) {
      return { ok: false, error: translateError(err), users: [] };
    }
  }

  async function updateUserRole(uid, role) {
    if (!db) return { ok: false, error: 'Firestore chưa sẵn sàng.' };
    try {
      const ref = db.collection('users').doc(uid);
      const snap = await ref.get();
      const targetEmail = snap.exists ? snap.data().email : '';
      if (isRootAdminEmail(targetEmail) && role !== 'admin') {
        return { ok: false, error: 'Không thể hạ quyền Quản trị viên gốc.' };
      }
      await ref.set({ role }, { merge: true });
      return { ok: true, message: 'Đã cập nhật vai trò tài khoản.' };
    } catch (err) {
      return { ok: false, error: translateError(err) };
    }
  }

  async function setUserDisabled(uid, disabled) {
    if (!db) return { ok: false, error: 'Firestore chưa sẵn sàng.' };
    try {
      const ref = db.collection('users').doc(uid);
      const snap = await ref.get();
      const targetEmail = snap.exists ? snap.data().email : '';
      if (isRootAdminEmail(targetEmail) && Boolean(disabled)) {
        return { ok: false, error: 'Không thể khoá Quản trị viên gốc.' };
      }
      await ref.set({ disabled: Boolean(disabled) }, { merge: true });
      return { ok: true, message: disabled ? 'Đã khoá tài khoản.' : 'Đã mở khoá tài khoản.' };
    } catch (err) {
      return { ok: false, error: translateError(err) };
    }
  }

  // ---------- Đồng bộ dữ liệu Thư viện lên Cloud Firestore ----------
  async function loadLibraryStateFromCloud() {
    if (!db) return { ok: false, error: 'Firestore chưa sẵn sàng.' };
    try {
      setCloudStatus('syncing', 'Đang tải dữ liệu Cloud...');
      const doc = await db.collection('library').doc('muce_state').get();
      if (!doc.exists) {
        setCloudStatus('empty', 'Cloud chưa có dữ liệu');
        return { ok: true, exists: false, data: null };
      }
      const payload = doc.data();
      setCloudStatus('synced', 'Đã đồng bộ Cloud');
      return { ok: true, exists: true, data: payload && payload.state ? payload.state : payload };
    } catch (err) {
      const msg = translateError(err);
      setCloudStatus('error', 'Lỗi quyền/mạng Cloud');
      return { ok: false, error: msg };
    }
  }

  async function pushLibraryStateToCloud(state) {
    if (!db || !state) return { ok: false, error: 'Firestore chưa sẵn sàng.' };
    try {
      setCloudStatus('syncing', 'Đang đồng bộ...');
      await db.collection('library').doc('muce_state').set({
        state,
        updatedAt: new Date().toISOString(),
        updatedBy: (auth && auth.currentUser && auth.currentUser.email) || 'local',
      });
      setCloudStatus('synced', 'Đã đồng bộ Cloud');
      return { ok: true };
    } catch (err) {
      const msg = translateError(err);
      setCloudStatus('error', 'Chưa đồng bộ Cloud');
      return { ok: false, error: msg };
    }
  }

  init();

  global.MuceFirebase = {
    ALLOWED_DOMAIN,
    isMuceEmail,
    isRootAdminEmail,
    isUserEmailVerified,
    isAvailable,
    isFileProtocol,
    getInitError: () => initError,
    getCurrentUser,
    getCloudStatus,
    onAuthChange,
    signInWithEmail,
    resendVerificationEmail,
    registerWithEmail,
    adminCreateUser,
    signInWithGoogle,
    sendPasswordReset,
    changePassword,
    updateDisplayName,
    signOut,
    getUserProfile,
    getCachedProfile,
    setCachedProfile,
    claimInitialAdminIfNone,
    listUsers,
    updateUserRole,
    setUserDisabled,
    loadLibraryStateFromCloud,
    pushLibraryStateToCloud,
  };
})(window);
