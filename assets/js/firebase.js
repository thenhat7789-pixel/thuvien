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

  async function upsertUserProfile(user, extra) {
    if (!db || !user) return null;
    const ref = db.collection('users').doc(user.uid);
    const snap = await ref.get();
    const existing = snap.exists ? snap.data() : {};
    const e = extra || {};
    const profile = {
      uid: user.uid,
      email: user.email || existing.email || '',
      displayName: e.displayName || user.displayName || existing.displayName || (user.email ? user.email.split('@')[0] : 'Sinh viên'),
      role: e.role || existing.role || 'student',
      studentCode: e.studentCode !== undefined ? e.studentCode : (existing.studentCode || ''),
      faculty: e.faculty !== undefined ? e.faculty : (existing.faculty || ''),
      className: e.className !== undefined ? e.className : (existing.className || ''),
      phone: e.phone !== undefined ? e.phone : (existing.phone || ''),
      disabled: existing.disabled === true,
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
      const snap = await db.collection('users').doc(uid).get();
      if (!snap.exists) return null;
      const data = snap.data();
      if (auth && auth.currentUser && auth.currentUser.uid === uid) {
        setCachedProfile(data);
      }
      return data;
    } catch (e) {
      return null;
    }
  }

  const ALLOWED_DOMAIN = '@muce.edu.vn';
  const EMAILJS_STORAGE_KEY = 'muce_emailjs_config_v1';
  const OTP_STORAGE_KEY = 'muce_pending_otp_v1';
  const OTP_TTL_MS = 5 * 60 * 1000;
  const OTP_MAX_ATTEMPTS = 5;

  function isMuceEmail(email) {
    return /^[^\s@]+@muce\.edu\.vn$/i.test((email || '').trim());
  }

  function getEmailJsConfig() {
    try {
      const raw = global.localStorage.getItem(EMAILJS_STORAGE_KEY);
      if (!raw) return { serviceId: '', templateId: '', publicKey: '' };
      const parsed = JSON.parse(raw);
      return {
        serviceId: (parsed.serviceId || '').trim(),
        templateId: (parsed.templateId || '').trim(),
        publicKey: (parsed.publicKey || '').trim(),
      };
    } catch (e) {
      return { serviceId: '', templateId: '', publicKey: '' };
    }
  }

  function saveEmailJsConfig(cfg) {
    const clean = {
      serviceId: (cfg && cfg.serviceId ? cfg.serviceId : '').trim(),
      templateId: (cfg && cfg.templateId ? cfg.templateId : '').trim(),
      publicKey: (cfg && cfg.publicKey ? cfg.publicKey : '').trim(),
    };
    if (!clean.serviceId || !clean.templateId || !clean.publicKey) {
      global.localStorage.removeItem(EMAILJS_STORAGE_KEY);
      return { ok: true, cleared: true, message: 'Đã xoá cấu hình EmailJS (sẽ dùng chế độ OTP mô phỏng).' };
    }
    global.localStorage.setItem(EMAILJS_STORAGE_KEY, JSON.stringify(clean));
    return { ok: true, message: 'Đã lưu cấu hình EmailJS để gửi OTP qua email thật.' };
  }

  function hasEmailJsConfigured() {
    const c = getEmailJsConfig();
    return Boolean(c.serviceId && c.templateId && c.publicKey);
  }

  function getPendingOtp() {
    try {
      const storage = global.sessionStorage || global.localStorage;
      const raw = storage.getItem(OTP_STORAGE_KEY);
      if (!raw) return null;
      const data = JSON.parse(raw);
      if (!data || !data.email || !data.otp) return null;
      if (Date.now() > data.expiresAt) {
        storage.removeItem(OTP_STORAGE_KEY);
        return null;
      }
      return data;
    } catch (e) {
      return null;
    }
  }

  function setPendingOtp(data) {
    const storage = global.sessionStorage || global.localStorage;
    storage.setItem(OTP_STORAGE_KEY, JSON.stringify(data));
  }

  function clearPendingOtp() {
    const storage = global.sessionStorage || global.localStorage;
    storage.removeItem(OTP_STORAGE_KEY);
  }

  async function sendOtpViaEmailJs({ toEmail, toName, otp }) {
    const cfg = getEmailJsConfig();
    if (!cfg.serviceId || !cfg.templateId || !cfg.publicKey) {
      return { ok: false, notConfigured: true };
    }
    if (typeof global.fetch !== 'function') {
      return { ok: false, error: 'Trình duyệt không hỗ trợ fetch để gọi EmailJS.' };
    }
    try {
      const resp = await global.fetch('https://api.emailjs.com/api/v1.0/email/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          service_id: cfg.serviceId,
          template_id: cfg.templateId,
          user_id: cfg.publicKey,
          template_params: {
            to_email: toEmail,
            email: toEmail,
            to_name: toName || toEmail.split('@')[0],
            otp_code: otp,
            otp: otp,
            app_name: 'Thư viện số MUCE',
            expire_minutes: '5',
          },
        }),
      });
      if (!resp.ok) {
        const text = await resp.text();
        return { ok: false, error: `EmailJS trả về lỗi (${resp.status}): ${text || 'Kiểm tra lại Service/Template/Public Key'}` };
      }
      return { ok: true };
    } catch (err) {
      return { ok: false, error: 'Không thể kết nối EmailJS để gửi OTP qua email.' };
    }
  }

  async function requestRegistrationOtp({ name, email, password, studentCode, faculty, className, phone }) {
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

    // Kiểm tra nhanh nếu email đã tồn tại trong Firebase Auth
    try {
      if (typeof auth.fetchSignInMethodsForEmail === 'function') {
        const methods = await auth.fetchSignInMethodsForEmail(cleanEmail);
        if (methods && methods.length > 0) {
          return { ok: false, error: 'Email này đã được đăng ký trước đó. Hãy đăng nhập hoặc dùng Quên mật khẩu.' };
        }
      }
    } catch (e) {
      // Bỏ qua nếu Email Enumeration Protection được bật trên Firebase project
    }

    const otp = String(Math.floor(100000 + Math.random() * 900000));
    const pending = {
      name: cleanName,
      email: cleanEmail,
      password: pwd,
      studentCode: cleanCode,
      faculty: cleanFaculty,
      className: cleanClass,
      phone: cleanPhone,
      role: 'student', // Đăng ký công khai luôn mặc định là Sinh viên
      otp,
      attempts: 0,
      expiresAt: Date.now() + OTP_TTL_MS,
      sentMode: 'simulated',
    };

    if (hasEmailJsConfigured()) {
      const mailRes = await sendOtpViaEmailJs({ toEmail: cleanEmail, toName: cleanName, otp });
      if (!mailRes.ok) {
        return { ok: false, error: mailRes.error };
      }
      pending.sentMode = 'emailjs';
      setPendingOtp(pending);
      return {
        ok: true,
        sentMode: 'emailjs',
        message: `Đã gửi mã OTP 6 số tới hộp thư ${cleanEmail} (hiệu lực 5 phút).`,
      };
    }

    setPendingOtp(pending);
    return {
      ok: true,
      sentMode: 'simulated',
      simulatedOtp: otp,
      message: `Chưa cấu hình EmailJS SMTP nên hệ thống hiển thị mã OTP kiểm thử: ${otp} (hiệu lực 5 phút).`,
    };
  }

  async function verifyRegistrationOtpAndCreate(otpInput) {
    const pending = getPendingOtp();
    if (!pending) {
      return { ok: false, expired: true, error: 'Mã OTP đã hết hạn hoặc chưa được tạo. Vui lòng gửi lại mã OTP.' };
    }
    const cleanOtp = (otpInput || '').trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      return { ok: false, error: 'Vui lòng nhập đúng mã OTP gồm 6 chữ số.' };
    }
    if (cleanOtp !== pending.otp) {
      pending.attempts = (pending.attempts || 0) + 1;
      if (pending.attempts >= OTP_MAX_ATTEMPTS) {
        clearPendingOtp();
        return { ok: false, expired: true, error: 'Bạn nhập sai OTP quá 5 lần. Vui lòng yêu cầu mã OTP mới.' };
      }
      setPendingOtp(pending);
      return { ok: false, error: `Mã OTP không chính xác (còn ${OTP_MAX_ATTEMPTS - pending.attempts} lần thử).` };
    }

    const regRes = await registerWithEmail({
      name: pending.name,
      email: pending.email,
      password: pending.password,
      studentCode: pending.studentCode,
      faculty: pending.faculty,
      className: pending.className,
      phone: pending.phone,
      role: 'student',
    });
    if (!regRes.ok) {
      return regRes;
    }
    clearPendingOtp();

    // Gửi thêm email xác thực Firebase chính thức nếu khả dụng
    try {
      if (regRes.user && typeof regRes.user.sendEmailVerification === 'function') {
        await regRes.user.sendEmailVerification();
      }
    } catch (e) {
      // ignore
    }
    return regRes;
  }

  async function signInWithEmail(email, password) {
    if (!auth) return { ok: false, error: initError || 'Firebase chưa sẵn sàng.' };
    const cleanEmail = (email || '').trim().toLowerCase();
    if (!isMuceEmail(cleanEmail)) {
      return { ok: false, error: `Chỉ cho phép đăng nhập bằng email đuôi ${ALLOWED_DOMAIN}.` };
    }
    try {
      const cred = await auth.signInWithEmailAndPassword(cleanEmail, password);
      let profile = null;
      try {
        profile = await upsertUserProfile(cred.user);
      } catch (e) {
        // Không chặn đăng nhập nếu Firestore rules chưa mở
      }
      if (profile && profile.disabled) {
        await auth.signOut();
        return { ok: false, error: 'Tài khoản của bạn đã bị quản trị viên khoá quyền truy cập.' };
      }
      return { ok: true, user: cred.user, profile };
    } catch (err) {
      return { ok: false, error: translateError(err) };
    }
  }

  async function registerWithEmail({ name, email, password, studentCode, faculty, className, phone }) {
    if (!auth) return { ok: false, error: initError || 'Firebase chưa sẵn sàng.' };
    const cleanEmail = (email || '').trim().toLowerCase();
    if (!isMuceEmail(cleanEmail)) {
      return { ok: false, error: `Chỉ chấp nhận email có đuôi ${ALLOWED_DOMAIN} để đăng ký.` };
    }
    try {
      const cred = await auth.createUserWithEmailAndPassword(cleanEmail, password);
      const displayName = (name || '').trim();
      if (displayName && cred.user.updateProfile) {
        await cred.user.updateProfile({ displayName });
      }
      let profile = null;
      try {
        profile = await upsertUserProfile(cred.user, {
          displayName: displayName || cleanEmail.split('@')[0],
          studentCode: (studentCode || '').trim().toUpperCase(),
          faculty: (faculty || '').trim(),
          className: (className || '').trim(),
          phone: (phone || '').trim(),
          role: 'student',
        });
      } catch (e) {
        // Ignore Firestore rule error during registration
      }
      return { ok: true, user: cred.user, profile };
    } catch (err) {
      return { ok: false, error: translateError(err) };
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
      await db.collection('users').doc(uid).set({ role }, { merge: true });
      return { ok: true, message: 'Đã cập nhật vai trò tài khoản.' };
    } catch (err) {
      return { ok: false, error: translateError(err) };
    }
  }

  async function setUserDisabled(uid, disabled) {
    if (!db) return { ok: false, error: 'Firestore chưa sẵn sàng.' };
    try {
      await db.collection('users').doc(uid).set({ disabled: Boolean(disabled) }, { merge: true });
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
    isAvailable,
    isFileProtocol,
    getInitError: () => initError,
    getCurrentUser,
    getCloudStatus,
    onAuthChange,
    getEmailJsConfig,
    saveEmailJsConfig,
    hasEmailJsConfigured,
    getPendingOtp,
    clearPendingOtp,
    requestRegistrationOtp,
    verifyRegistrationOtpAndCreate,
    signInWithEmail,
    registerWithEmail,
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
