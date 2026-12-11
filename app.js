/* ==========================================================================
   ROMANTIC DUNGEON — Part A Welcome Screen, 3D Logo Tilt, 2-Step Auth & Guide
   ========================================================================== */

(function () {
  'use strict';

  /* ------------------------------------------------------------------------
     1. STORAGE & SEEDED DEMO ACCOUNT (Preserved)
     ------------------------------------------------------------------------ */
  const STORAGE_USERS_KEY = 'rd_users_v1';
  const STORAGE_SESSION_KEY = 'rd_session_v1';

  const DEFAULT_USERS = [
    {
      username: 'kienthichkhach',
      email: 'kien@romanticdungeon.gg',
      password: hashSimple('Dungeon@2026'),
      dob: '2003-05-15',
      starterClass: 'Valkyrie_1',
      level: 1,
      gold: 480,
      createdAt: '2026-12-01T00:00:00Z'
    }
  ];

  function hashSimple(str) {
    let h = 5381;
    for (let i = 0; i < str.length; i++) {
      h = ((h << 5) + h) ^ str.charCodeAt(i);
    }
    return 'rd_' + (h >>> 0).toString(16);
  }

  function loadUsers() {
    try {
      const raw = localStorage.getItem(STORAGE_USERS_KEY);
      if (!raw) {
        localStorage.setItem(STORAGE_USERS_KEY, JSON.stringify(DEFAULT_USERS));
        return [...DEFAULT_USERS];
      }
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) && parsed.length ? parsed : [...DEFAULT_USERS];
    } catch {
      return [...DEFAULT_USERS];
    }
  }

  function saveUsers(users) {
    try {
      localStorage.setItem(STORAGE_USERS_KEY, JSON.stringify(users));
    } catch {
      // Ignore storage errors
    }
  }

  function saveSession(user, remember) {
    const payload = JSON.stringify({
      username: user.username,
      email: user.email,
      starterClass: user.starterClass || 'Valkyrie_1',
      level: user.level || 1,
      gold: typeof user.gold === 'number' ? user.gold : 350
    });
    try {
      if (remember) {
        localStorage.setItem(STORAGE_SESSION_KEY, payload);
        sessionStorage.removeItem(STORAGE_SESSION_KEY);
      } else {
        sessionStorage.setItem(STORAGE_SESSION_KEY, payload);
        localStorage.removeItem(STORAGE_SESSION_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }

  /* ------------------------------------------------------------------------
     2. OPTIONAL WEB AUDIO SFX (Muted by default)
     ------------------------------------------------------------------------ */
  let sfxEnabled = false;
  let audioCtx = null;

  function playTone(freq, duration = 0.07, type = 'triangle', gainVal = 0.04) {
    if (!sfxEnabled) return;
    try {
      if (!audioCtx) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return;
        audioCtx = new Ctx();
      }
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      gain.gain.setValueAtTime(gainVal, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + duration);
    } catch {
      // Ignore audio errors
    }
  }

  const sfxToggle = document.getElementById('sfxToggle');
  const sfxIcon = document.getElementById('sfxIcon');
  if (sfxToggle && sfxIcon) {
    sfxToggle.addEventListener('click', () => {
      sfxEnabled = !sfxEnabled;
      sfxToggle.setAttribute('aria-pressed', String(sfxEnabled));
      sfxIcon.textContent = sfxEnabled ? '🔊' : '🔇';
      if (sfxEnabled) playTone(520, 0.09);
    });
  }

  /* ------------------------------------------------------------------------
     3. PART A WELCOME SCREEN: 3D LOGO TILT & POPUPS
     ------------------------------------------------------------------------ */
  const loginModal = document.getElementById('loginModal');
  const registerModal = document.getElementById('registerModal');
  const forgotModal = document.getElementById('forgotModal');

  if (loginModal && registerModal) {
    initWelcomeScreen();
  }

  function initWelcomeScreen() {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const logoPlaque = document.getElementById('logoPlaque');

    // 3D Logo Mouse Tilt (max ±8 deg)
    if (!prefersReduced && logoPlaque) {
      window.addEventListener('mousemove', (e) => {
        const nx = (e.clientX / window.innerWidth - 0.5) * 2;
        const ny = (e.clientY / window.innerHeight - 0.5) * 2;
        const rotateY = Math.max(-8, Math.min(8, nx * 8));
        const rotateX = Math.max(-8, Math.min(8, -ny * 8));
        logoPlaque.style.transform = `rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg)`;
      });
      window.addEventListener('mouseleave', () => {
        logoPlaque.style.transform = 'rotateX(0deg) rotateY(0deg)';
      });
    }

    // Modal Controls
    let activeModal = null;
    let lastFocus = null;

    function openModal(modalId) {
      const target = document.getElementById(modalId);
      if (!target) return;
      closeAllModals(false);
      lastFocus = document.activeElement;
      target.hidden = false;
      activeModal = target;
      if (modalId === 'registerModal') {
        setRegisterStep(1);
      }
      playTone(480, 0.06);
      const firstInput = target.querySelector('input:not([type="checkbox"]):not([hidden])');
      if (firstInput) setTimeout(() => firstInput.focus(), 40);
    }

    function closeAllModals(restoreFocus = true) {
      [loginModal, registerModal, forgotModal].forEach((m) => {
        if (m) m.hidden = true;
      });
      activeModal = null;
      if (restoreFocus && lastFocus && typeof lastFocus.focus === 'function') {
        lastFocus.focus();
      }
    }

    document.getElementById('openLoginBtn').addEventListener('click', () => openModal('loginModal'));
    document.getElementById('openRegisterBtn').addEventListener('click', () => openModal('registerModal'));

    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => closeAllModals());
    });

    document.querySelectorAll('[data-switch-modal]').forEach((btn) => {
      btn.addEventListener('click', () => openModal(btn.dataset.switchModal));
    });

    document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) closeAllModals();
      });
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && activeModal) {
        e.preventDefault();
        closeAllModals();
      }
    });

    // Show / Hide Password toggles
    document.querySelectorAll('[data-toggle-password]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const input = document.getElementById(btn.dataset.togglePassword);
        if (!input) return;
        const showing = input.type === 'text';
        input.type = showing ? 'password' : 'text';
        btn.textContent = showing ? 'Hiện' : 'Ẩn';
      });
    });

    // Purple Portal Flash -> Redirect to hub.html
    function enterMarketHub() {
      closeAllModals(false);
      document.body.classList.add('portal-entering');
      playTone(520, 0.14);
      setTimeout(() => playTone(660, 0.2), 110);
      setTimeout(() => {
        window.location.href = 'hub.html';
      }, prefersReduced ? 120 : 520);
    }

    /* ----------------------------------------------------------------------
       VALIDATION HELPERS (Errors only after blur or submit)
       ---------------------------------------------------------------------- */
    const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    const USERNAME_REGEX = /^[A-Za-z][A-Za-z0-9_]{3,19}$/;
    const RESERVED_USERNAMES = ['admin', 'administrator', 'moderator', 'system', 'gm', 'gamemaster', 'root'];

    function evaluatePassword(pw) {
      const rules = {
        length: pw.length >= 8 && pw.length <= 64,
        upper: /[A-Z]/.test(pw),
        lower: /[a-z]/.test(pw),
        numSpec: /[0-9]/.test(pw) && /[^A-Za-z0-9\s]/.test(pw),
        noSpaces: !/\s/.test(pw)
      };
      const score = [rules.length, rules.upper, rules.lower, rules.numSpec].filter(Boolean).length;
      return { rules, score, isValid: score === 4 && rules.noSpaces };
    }

    function setFieldState(inputEl, errorEl, message) {
      if (message) {
        inputEl?.classList.add('is-invalid');
        inputEl?.classList.remove('is-valid');
        if (errorEl) errorEl.textContent = message;
        return false;
      }
      inputEl?.classList.remove('is-invalid');
      if (inputEl && inputEl.value && inputEl.type !== 'checkbox') {
        inputEl.classList.add('is-valid');
      } else {
        inputEl?.classList.remove('is-valid');
      }
      if (errorEl) errorEl.textContent = '';
      return true;
    }

    function showAlert(el, type, message) {
      if (!el) return;
      if (!message) {
        el.hidden = true;
        el.textContent = '';
        el.className = 'form-alert';
        return;
      }
      el.hidden = false;
      el.textContent = message;
      el.className = `form-alert form-alert--${type}`;
    }

    /* ----------------------------------------------------------------------
       LOGIN FORM
       ---------------------------------------------------------------------- */
    const loginForm = document.getElementById('loginForm');
    const loginAlert = document.getElementById('loginAlert');
    const loginIdentifier = document.getElementById('loginIdentifier');
    const loginIdentifierError = document.getElementById('loginIdentifierError');
    const loginPassword = document.getElementById('loginPassword');
    const loginPasswordError = document.getElementById('loginPasswordError');

    function validateLoginIdentifier() {
      const val = loginIdentifier.value.trim();
      if (!val) return setFieldState(loginIdentifier, loginIdentifierError, 'Vui lòng nhập tài khoản hoặc email.');
      if (val.includes('@')) {
        if (!EMAIL_REGEX.test(val)) return setFieldState(loginIdentifier, loginIdentifierError, 'Email không đúng định dạng.');
      } else if (val.length < 4 || /\s/.test(val)) {
        return setFieldState(loginIdentifier, loginIdentifierError, 'Tài khoản tối thiểu 4 ký tự, không khoảng trắng.');
      }
      return setFieldState(loginIdentifier, loginIdentifierError, '');
    }

    function validateLoginPassword() {
      const val = loginPassword.value;
      if (!val) return setFieldState(loginPassword, loginPasswordError, 'Vui lòng nhập mật khẩu.');
      if (val.length < 6) return setFieldState(loginPassword, loginPasswordError, 'Mật khẩu phải có ít nhất 6 ký tự.');
      return setFieldState(loginPassword, loginPasswordError, '');
    }

    loginIdentifier.addEventListener('blur', validateLoginIdentifier);
    loginIdentifier.addEventListener('input', () => {
      if (loginIdentifier.classList.contains('is-invalid')) validateLoginIdentifier();
    });
    loginPassword.addEventListener('blur', validateLoginPassword);
    loginPassword.addEventListener('input', () => {
      if (loginPassword.classList.contains('is-invalid')) validateLoginPassword();
    });

    document.getElementById('fillDemoBtn').addEventListener('click', () => {
      loginIdentifier.value = 'kienthichkhach';
      loginPassword.value = 'Dungeon@2026';
      validateLoginIdentifier();
      validateLoginPassword();
      showAlert(loginAlert, 'success', 'Đã điền tài khoản mẫu. Bấm "Vào Phố Chợ" để đăng nhập.');
    });

    loginForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const okId = validateLoginIdentifier();
      const okPw = validateLoginPassword();
      if (!okId || !okPw) {
        showAlert(loginAlert, 'error', 'Vui lòng kiểm tra lại thông tin bên dưới.');
        return;
      }

      const id = loginIdentifier.value.trim().toLowerCase();
      const pwHash = hashSimple(loginPassword.value);
      const remember = document.getElementById('loginRemember').checked;
      const matched = loadUsers().find((u) => u.username.toLowerCase() === id || u.email.toLowerCase() === id);

      if (!matched || matched.password !== pwHash) {
        showAlert(loginAlert, 'error', 'Tài khoản hoặc mật khẩu không chính xác.');
        setFieldState(loginPassword, loginPasswordError, 'Sai thông tin đăng nhập.');
        return;
      }

      saveSession(matched, remember);
      showAlert(loginAlert, '', '');
      enterMarketHub();
    });

    /* ----------------------------------------------------------------------
       2-STEP REGISTER FORM (1/2 -> 2/2)
       ---------------------------------------------------------------------- */
    const registerForm = document.getElementById('registerForm');
    const registerAlert = document.getElementById('registerAlert');
    const regStep1 = document.getElementById('regStep1');
    const regStep2 = document.getElementById('regStep2');
    const regStepLabel = document.getElementById('regStepLabel');
    const regStepFill = document.getElementById('regStepFill');
    const regNextBtn = document.getElementById('regNextBtn');
    const regBackBtn = document.getElementById('regBackBtn');

    const regUsername = document.getElementById('regUsername');
    const regUsernameError = document.getElementById('regUsernameError');
    const regEmail = document.getElementById('regEmail');
    const regEmailError = document.getElementById('regEmailError');
    const regDob = document.getElementById('regDob');
    const regDobError = document.getElementById('regDobError');
    const regClass = document.getElementById('regClass');
    const regCharPreviewImg = document.getElementById('regCharPreviewImg');
    const regCharPreviewName = document.getElementById('regCharPreviewName');
    const regCharPreviewStats = document.getElementById('regCharPreviewStats');

    const HYKIN_PREVIEW = {
      Valkyrie_1: { name: 'Valkyrie 1 (Hộ Vệ Thép)', stats: 'HP 160 · DMG 28 · Cận chiến' },
      Valkyrie_2: { name: 'Valkyrie 2 (Hộ Vệ Thép)', stats: 'HP 160 · DMG 30 · Cận chiến' },
      Valkyrie_3: { name: 'Valkyrie 3 (Hộ Vệ Thép)', stats: 'HP 170 · DMG 32 · Cận chiến' },
      Forest_Ranger_1: { name: 'Forest Ranger 1 (Xạ Thủ)', stats: 'HP 115 · DMG 24 · Tầm xa (Cung)' },
      Forest_Ranger_2: { name: 'Forest Ranger 2 (Xạ Thủ)', stats: 'HP 115 · DMG 25 · Tầm xa (Cung)' },
      Forest_Ranger_3: { name: 'Forest Ranger 3 (Kiếm Sĩ)', stats: 'HP 135 · DMG 27 · Cận chiến' }
    };

    if (regClass && regCharPreviewImg) {
      regClass.addEventListener('change', () => {
        const key = regClass.value;
        const info = HYKIN_PREVIEW[key] || HYKIN_PREVIEW.Valkyrie_1;
        regCharPreviewImg.src = `assets/chars/${key}.png`;
        regCharPreviewName.textContent = info.name;
        regCharPreviewStats.textContent = info.stats;
      });
    }
    const regPassword = document.getElementById('regPassword');
    const regPasswordError = document.getElementById('regPasswordError');
    const regConfirmPassword = document.getElementById('regConfirmPassword');
    const regConfirmPasswordError = document.getElementById('regConfirmPasswordError');
    const regAgree = document.getElementById('regAgree');
    const regAgreeError = document.getElementById('regAgreeError');
    const strengthLabel = document.getElementById('strengthLabel');
    const strengthSegs = document.querySelectorAll('.strength-seg');

    function setRegisterStep(step) {
      const isStep1 = step === 1;
      regStep1.hidden = !isStep1;
      regStep2.hidden = isStep1;
      regStepLabel.textContent = isStep1 ? 'Bước 1/2 — Thông tin cơ bản' : 'Bước 2/2 — Bảo mật & Điều khoản';
      regStepFill.style.width = isStep1 ? '50%' : '100%';
      showAlert(registerAlert, '', '');
      if (!isStep1) {
        setTimeout(() => regPassword.focus(), 40);
      }
    }

    function updatePasswordStrength(pw) {
      const { score } = evaluatePassword(pw);
      strengthSegs.forEach((seg, idx) => {
        seg.className = 'strength-seg';
        if (pw.length > 0 && idx < score) seg.classList.add(`lvl-${score}`);
      });
      const labels = ['Chưa nhập', 'Yếu', 'Khá', 'Mạnh', 'Rất mạnh'];
      strengthLabel.textContent = pw.length === 0 ? labels[0] : labels[score];
    }

    function validateRegUsername() {
      const val = regUsername.value.trim();
      if (!val) return setFieldState(regUsername, regUsernameError, 'Vui lòng nhập tên nhân vật.');
      if (!USERNAME_REGEX.test(val)) {
        return setFieldState(regUsername, regUsernameError, '4–20 ký tự, bắt đầu bằng chữ, gồm chữ/số/_');
      }
      if (RESERVED_USERNAMES.includes(val.toLowerCase())) {
        return setFieldState(regUsername, regUsernameError, 'Tên này thuộc hệ thống, hãy chọn tên khác.');
      }
      if (loadUsers().some((u) => u.username.toLowerCase() === val.toLowerCase())) {
        return setFieldState(regUsername, regUsernameError, 'Tên nhân vật đã được sử dụng.');
      }
      return setFieldState(regUsername, regUsernameError, '');
    }

    function validateRegEmail() {
      const val = regEmail.value.trim();
      if (!val) return setFieldState(regEmail, regEmailError, 'Vui lòng nhập email.');
      if (!EMAIL_REGEX.test(val)) return setFieldState(regEmail, regEmailError, 'Email không đúng định dạng.');
      if (loadUsers().some((u) => u.email.toLowerCase() === val.toLowerCase())) {
        return setFieldState(regEmail, regEmailError, 'Email này đã được đăng ký.');
      }
      return setFieldState(regEmail, regEmailError, '');
    }

    function validateRegDob() {
      const val = regDob.value;
      if (!val) return setFieldState(regDob, regDobError, 'Vui lòng chọn ngày sinh.');
      const dob = new Date(val + 'T00:00:00');
      const today = new Date();
      if (Number.isNaN(dob.getTime()) || dob > today) return setFieldState(regDob, regDobError, 'Ngày sinh không hợp lệ.');
      let age = today.getFullYear() - dob.getFullYear();
      const m = today.getMonth() - dob.getMonth();
      if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) age--;
      if (age < 13) return setFieldState(regDob, regDobError, 'Cần đủ 13 tuổi trở lên.');
      if (age > 120) return setFieldState(regDob, regDobError, 'Vui lòng kiểm tra năm sinh.');
      return setFieldState(regDob, regDobError, '');
    }

    function validateRegPassword() {
      const val = regPassword.value;
      updatePasswordStrength(val);
      if (!val) return setFieldState(regPassword, regPasswordError, 'Vui lòng tạo mật khẩu.');
      const { rules, isValid } = evaluatePassword(val);
      if (!rules.noSpaces) return setFieldState(regPassword, regPasswordError, 'Mật khẩu không chứa khoảng trắng.');
      if (!isValid) return setFieldState(regPassword, regPasswordError, 'Cần ≥8 ký tự, hoa, thường, số và ký tự đặc biệt.');
      return setFieldState(regPassword, regPasswordError, '');
    }

    function validateRegConfirmPassword() {
      const val = regConfirmPassword.value;
      if (!val) return setFieldState(regConfirmPassword, regConfirmPasswordError, 'Vui lòng nhập lại mật khẩu.');
      if (val !== regPassword.value) return setFieldState(regConfirmPassword, regConfirmPasswordError, 'Mật khẩu nhập lại không khớp.');
      return setFieldState(regConfirmPassword, regConfirmPasswordError, '');
    }

    function validateRegAgree() {
      if (!regAgree.checked) {
        regAgreeError.textContent = 'Bạn cần đồng ý Chính sách & Quyền riêng tư.';
        return false;
      }
      regAgreeError.textContent = '';
      return true;
    }

    // Blur-first validation (clears live only if already invalid)
    regUsername.addEventListener('blur', validateRegUsername);
    regUsername.addEventListener('input', () => {
      if (regUsername.classList.contains('is-invalid')) validateRegUsername();
    });
    regEmail.addEventListener('blur', validateRegEmail);
    regEmail.addEventListener('input', () => {
      if (regEmail.classList.contains('is-invalid')) validateRegEmail();
    });
    regDob.addEventListener('blur', validateRegDob);
    regDob.addEventListener('change', validateRegDob);
    regPassword.addEventListener('input', () => {
      updatePasswordStrength(regPassword.value);
      if (regPassword.classList.contains('is-invalid')) validateRegPassword();
    });
    regPassword.addEventListener('blur', validateRegPassword);
    regConfirmPassword.addEventListener('blur', validateRegConfirmPassword);
    regConfirmPassword.addEventListener('input', () => {
      if (regConfirmPassword.classList.contains('is-invalid')) validateRegConfirmPassword();
    });
    regAgree.addEventListener('change', validateRegAgree);

    regNextBtn.addEventListener('click', () => {
      const ok1 = validateRegUsername();
      const ok2 = validateRegEmail();
      const ok3 = validateRegDob();
      if (!ok1 || !ok2 || !ok3) {
        showAlert(registerAlert, 'error', 'Vui lòng hoàn thiện bước 1 trước khi tiếp tục.');
        return;
      }
      setRegisterStep(2);
    });

    regBackBtn.addEventListener('click', () => setRegisterStep(1));

    registerForm.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!regStep1.hidden) {
        regNextBtn.click();
        return;
      }
      const okPw = validateRegPassword();
      const okCf = validateRegConfirmPassword();
      const okAg = validateRegAgree();
      if (!okPw || !okCf || !okAg) {
        showAlert(registerAlert, 'error', 'Vui lòng sửa các mục báo đỏ bên dưới.');
        return;
      }

      const newUser = {
        username: regUsername.value.trim(),
        email: regEmail.value.trim().toLowerCase(),
        password: hashSimple(regPassword.value),
        dob: regDob.value,
        starterClass: regClass.value || 'Valkyrie_1',
        level: 1,
        gold: 350,
        createdAt: new Date().toISOString()
      };

      const users = loadUsers();
      users.push(newUser);
      saveUsers(users);
      saveSession(newUser, true);
      enterMarketHub();
    });

    /* ----------------------------------------------------------------------
       FORGOT PASSWORD 2-STEP FLOW
       ---------------------------------------------------------------------- */
    const forgotStep1 = document.getElementById('forgotStep1');
    const forgotStep2 = document.getElementById('forgotStep2');
    const forgotAlert = document.getElementById('forgotAlert');
    const forgotEmail = document.getElementById('forgotEmail');
    const forgotEmailError = document.getElementById('forgotEmailError');
    const forgotCode = document.getElementById('forgotCode');
    const forgotCodeError = document.getElementById('forgotCodeError');
    const forgotNewPassword = document.getElementById('forgotNewPassword');
    const forgotNewPasswordError = document.getElementById('forgotNewPasswordError');
    const forgotCodeHint = document.getElementById('forgotCodeHint');

    let pendingResetEmail = '';
    let pendingResetCode = '';

    forgotStep1.addEventListener('submit', (e) => {
      e.preventDefault();
      const emailVal = forgotEmail.value.trim().toLowerCase();
      if (!emailVal || !EMAIL_REGEX.test(emailVal)) {
        setFieldState(forgotEmail, forgotEmailError, 'Vui lòng nhập email hợp lệ.');
        return;
      }
      const target = loadUsers().find((u) => u.email.toLowerCase() === emailVal);
      if (!target) {
        setFieldState(forgotEmail, forgotEmailError, 'Không tìm thấy tài khoản với email này.');
        return;
      }
      setFieldState(forgotEmail, forgotEmailError, '');
      pendingResetEmail = emailVal;
      pendingResetCode = String(Math.floor(100000 + Math.random() * 900000));
      forgotStep1.hidden = true;
      forgotStep2.hidden = false;
      forgotCodeHint.textContent = `Mã khôi phục mô phỏng cho ${emailVal}: ${pendingResetCode}`;
      showAlert(forgotAlert, 'success', 'Đã tạo mã khôi phục 6 chữ số.');
    });

    forgotStep2.addEventListener('submit', (e) => {
      e.preventDefault();
      let ok = true;
      if (forgotCode.value.trim() !== pendingResetCode) {
        setFieldState(forgotCode, forgotCodeError, 'Mã 6 chữ số không đúng.');
        ok = false;
      } else {
        setFieldState(forgotCode, forgotCodeError, '');
      }
      if (!evaluatePassword(forgotNewPassword.value).isValid) {
        setFieldState(forgotNewPassword, forgotNewPasswordError, 'Mật khẩu mới cần ≥8 ký tự, hoa, thường, số & ký tự đặc biệt.');
        ok = false;
      } else {
        setFieldState(forgotNewPassword, forgotNewPasswordError, '');
      }
      if (!ok) return;

      const users = loadUsers();
      const idx = users.findIndex((u) => u.email.toLowerCase() === pendingResetEmail);
      if (idx !== -1) {
        users[idx].password = hashSimple(forgotNewPassword.value);
        saveUsers(users);
      }

      forgotStep1.reset();
      forgotStep2.reset();
      forgotStep2.hidden = true;
      forgotStep1.hidden = false;
      showAlert(forgotAlert, '', '');
      openModal('loginModal');
      loginIdentifier.value = pendingResetEmail;
      showAlert(loginAlert, 'success', 'Đặt lại mật khẩu thành công! Hãy đăng nhập lại.');
    });
  }

  /* ------------------------------------------------------------------------
     4. GUIDE PAGE CODEX (guide.html)
     ------------------------------------------------------------------------ */
  const classSelector = document.getElementById('classSelector');
  const classDetail = document.getElementById('classDetail');
  const tierSelector = document.getElementById('tierSelector');
  const tierDetail = document.getElementById('tierDetail');

  if (classSelector && classDetail && tierSelector && tierDetail) {
    const CLASSES = [
      {
        id: 'vanguard',
        name: 'Hộ Vệ Thép',
        role: 'Tank · Tuyến đầu',
        weapon: 'Khiên lớn & Chùy gai / Kiếm ngắn',
        passive: 'Giáp Phản Chấn: Giảm 15% sát thương góc 180° phía trước; chặn đòn tích 5 Nộ tăng 20% giáp cho đồng minh 4m.',
        skills: [
          { key: 'Q', name: 'Khiên Xung Kích', desc: 'Lao 5m theo con trỏ, ủi bay quái và làm choáng kẻ đầu tiên 1.2s.' },
          { key: 'E', name: 'Tường Thành Bất Hoại', desc: 'Dựng khiên 4s chặn hoàn toàn đạn tầm xa từ phía trước.' },
          { key: 'R', name: 'Gầm Thét Khiêu Khích', desc: 'Ép kẻ địch 6m tấn công mình 3s, nhận lá chắn 18% máu tối đa.' },
          { key: 'ULT', name: 'Pháo Đài Bất Diệt', desc: 'Thánh địa 5m trong 6s: miễn khống chế cứng, giảm 35% sát thương.' }
        ]
      },
      {
        id: 'ranger',
        name: 'Xạ Thủ Bóng Đêm',
        role: 'Ranged DPS · Trinh sát',
        weapon: 'Cung dài chuẩn xác / Nỏ đôi liên thanh',
        passive: 'Mắt Ưng: Mở rộng 20% tầm nhìn qua Fog of War; phát hiện Bức tường ảo, bẫy sàn và Mimic trong 6m.',
        skills: [
          { key: 'Q', name: 'Mũi Tên Xuyên Phá', desc: 'Xuyên mọi kẻ địch trên đường thẳng (giảm 10%/mục tiêu, tối đa 40%).' },
          { key: 'E', name: 'Nhảy Lùi Bắn Bẫy', desc: 'Lộn ngược 4m và thả bẫy chông làm chậm 60% trong 3s.' },
          { key: 'R', name: 'Pháo Sáng Trinh Sát', desc: 'Lộ tầm nhìn xuyên tường 8s và giảm 15% giáp kẻ địch.' },
          { key: 'ULT', name: 'Mưa Tên Bão Táp', desc: 'Mưa tên bán kính 5.5m trong 3s, gây sát thương liên tục & làm chậm 30%.' }
        ]
      },
      {
        id: 'weaver',
        name: 'Pháp Sư Nguyên Tố',
        role: 'AoE Mage · Địa hình',
        weapon: 'Trượng phép nguyên tố / Sách ma pháp',
        passive: 'Cộng Hưởng Nguyên Tố: Đủ 3 Ấn Ký tự động kích nổ sát thương phép lan xung quanh.',
        skills: [
          { key: 'Q', name: 'Cầu Lửa Bùng Nổ', desc: 'Nổ bán kính 2.5m, phá ngay tường nứt không cần bom phá đá.' },
          { key: 'E', name: 'Tường Băng Ngăn Cách', desc: 'Dựng tường băng dài 6m trong 4s chắn quái và đạn đạo.' },
          { key: 'R', name: 'Dịch Chuyển Tức Thời', desc: 'Tốc biến 3.5m xuyên chướng ngại mỏng và giải làm chậm.' },
          { key: 'ULT', name: 'Bão Tuyết Vĩnh Cửu', desc: 'Cuồng phong băng 4s; kẻ địch ở trong quá 2s bị Đóng băng 1.5s.' }
        ]
      },
      {
        id: 'assassin',
        name: 'Thích Khách Hư Không',
        role: 'Burst DPS · Cơ động',
        weapon: 'Song đao tẩm độc',
        passive: 'Bàn Tay Khéo Léo: Giảm 40% thời gian giải bẫy, mở rương, niệm Cổng; Backstab +25% sát thương thực.',
        skills: [
          { key: 'Q', name: 'Bước Nhảy Bóng Tối', desc: 'Xuất hiện sau lưng mục tiêu 5m, chém chí mạng gây Chảy máu 3s.' },
          { key: 'E', name: 'Bom Khói Ẩn Thân', desc: 'Vô hình 3.5s, đồng đội đứng trong khói ẩn thân 1.5s đầu.' },
          { key: 'R', name: 'Phi Tiêu Độc', desc: 'Phóng 3 phi tiêu gây độc và giảm 50% hồi máu trong 5s.' },
          { key: 'ULT', name: 'Vũ Điệu Tử Thần', desc: 'Lướt chém 5 nhát liên hoàn; miễn nhiễm sát thương & khống chế.' }
        ]
      },
      {
        id: 'cleric',
        name: 'Tu Sĩ Ánh Sáng',
        role: 'Healer · Thanh tẩy',
        weapon: 'Quyền trượng thánh & Kinh thư cổ',
        passive: 'Hào Quang Ban Phước: Giảm 25% thời gian cứu đồng đội; người được cứu nhận ngay 20% máu tối đa.',
        skills: [
          { key: 'Q', name: 'Suối Nguồn Hồi Phục', desc: 'Luồng sáng hồi máu liên tục mỗi 0.5s trong 3s.' },
          { key: 'E', name: 'Xung Chấn Thánh Quang', desc: 'Hất văng quái 2m và thanh tẩy 1 hiệu ứng xấu cho đồng đội.' },
          { key: 'R', name: 'Liên Kết Sinh Mệnh', desc: 'Tăng 20% tốc chạy đồng đội 5s và gánh hộ 25% sát thương.' },
          { key: 'ULT', name: 'Thánh Địa Hồi Sinh', desc: 'Pháp trận 5s hồi máu lớn và tự động hồi sinh 1 đồng đội vừa gục.' }
        ]
      }
    ];

    const TIERS = [
      {
        id: 'tier1',
        floor: 'Tầng 1 – 3',
        name: 'Bậc Sơ Cấp',
        unlock: 'Cấp độ 1 · Miễn phí vé vào',
        env: 'Hầm ngục gạch đá ẩm ướt, ánh sáng đuốc rõ, bàn chông lộ thiên.',
        hazard: 'Không thu hẹp bản đồ. Cổng mở cố định ở rìa sau phút thứ 5.',
        castTime: '5 giây niệm cổng',
        loot: [
          { label: 'Uncommon (Lục)', pct: 70.0, color: 'var(--loot-uncommon)' },
          { label: 'Rare (Lam)', pct: 25.0, color: 'var(--loot-rare)' },
          { label: 'Epic (Tím)', pct: 4.9, color: 'var(--loot-epic)' },
          { label: 'Legendary (Cam)', pct: 0.1, color: 'var(--loot-legendary)' },
          { label: 'Mythic (Đỏ)', pct: 0.0, color: 'var(--loot-mythic)' }
        ]
      },
      {
        id: 'tier2',
        floor: 'Tầng 4 – 7',
        name: 'Bậc Trung Cấp',
        unlock: 'Cấp độ 15 + Chìa khóa Bạc (Boss Tầng 3)',
        env: 'Phế tích ngập nước & hầm mộ cổ, bẫy phi tiêu ngụy trang.',
        hazard: 'Vòng bo Khí Độc (Miasma) khép từ phút thứ 8.',
        castTime: '6 giây niệm cổng',
        loot: [
          { label: 'Uncommon (Lục)', pct: 35.0, color: 'var(--loot-uncommon)' },
          { label: 'Rare (Lam)', pct: 45.0, color: 'var(--loot-rare)' },
          { label: 'Epic (Tím)', pct: 17.0, color: 'var(--loot-epic)' },
          { label: 'Legendary (Cam)', pct: 2.9, color: 'var(--loot-legendary)' },
          { label: 'Mythic (Đỏ)', pct: 0.1, color: 'var(--loot-mythic)' }
        ]
      },
      {
        id: 'tier3',
        floor: 'Tầng 8 – 10',
        name: 'Bậc Cao Cấp',
        unlock: 'Cấp độ 30 + Chìa khóa Hắc Ngân (Boss Tầng 7)',
        env: 'Lò luyện địa ngục & vực thẳm dung nham trào dâng.',
        hazard: 'Vòng dung nham co mỗi 90s; số cổng ít hơn số người chơi.',
        castTime: '8 giây không gián đoạn',
        loot: [
          { label: 'Uncommon (Lục)', pct: 10.0, color: 'var(--loot-uncommon)' },
          { label: 'Rare (Lam)', pct: 30.0, color: 'var(--loot-rare)' },
          { label: 'Epic (Tím)', pct: 40.0, color: 'var(--loot-epic)' },
          { label: 'Legendary (Cam)', pct: 17.5, color: 'var(--loot-legendary)' },
          { label: 'Mythic (Đỏ)', pct: 2.5, color: 'var(--loot-mythic)' }
        ]
      }
    ];

    function renderClass(id) {
      const cls = CLASSES.find((c) => c.id === id) || CLASSES[0];
      classSelector.querySelectorAll('.class-btn').forEach((b) => b.classList.toggle('is-active', b.dataset.classId === cls.id));
      classDetail.innerHTML = `
        <div class="class-detail__head">
          <h3 class="class-detail__title">${cls.name}</h3>
          <span class="class-detail__role">${cls.role}</span>
        </div>
        <p class="class-detail__meta"><strong>Vũ khí:</strong> ${cls.weapon}<br/><strong>Nội tại:</strong> ${cls.passive}</p>
        <div class="skill-grid">
          ${cls.skills.map((s) => `<div class="skill-chip"><span class="skill-chip__key">${s.key}</span><span class="skill-chip__name">${s.name}</span><span class="skill-chip__desc">${s.desc}</span></div>`).join('')}
        </div>`;
    }

    function renderTier(id) {
      const tier = TIERS.find((t) => t.id === id) || TIERS[0];
      tierSelector.querySelectorAll('.tier-btn').forEach((b) => b.classList.toggle('is-active', b.dataset.tierId === tier.id));
      tierDetail.innerHTML = `
        <div class="tier-info-grid">
          <div class="tier-info-item"><strong>Điều kiện</strong><span>${tier.unlock}</span></div>
          <div class="tier-info-item"><strong>Cổng Dịch Chuyển</strong><span>${tier.castTime}</span></div>
          <div class="tier-info-item"><strong>Môi trường</strong><span>${tier.env}</span></div>
          <div class="tier-info-item"><strong>Rủi ro</strong><span>${tier.hazard}</span></div>
        </div>
        <div class="loot-bars">
          ${tier.loot.map((l) => `<div class="loot-row"><span class="loot-row__name" style="color:${l.color}">${l.label}</span><div class="loot-track"><div class="loot-fill" style="width:${Math.max(l.pct, l.pct > 0 ? 3 : 0)}%;background:${l.color}"></div></div><span class="loot-row__pct">${l.pct.toFixed(1)}%</span></div>`).join('')}
        </div>`;
    }

    classSelector.innerHTML = CLASSES.map((c, i) => `<button type="button" class="class-btn ${i === 0 ? 'is-active' : ''}" data-class-id="${c.id}">${c.name}</button>`).join('');
    tierSelector.innerHTML = TIERS.map((t, i) => `<button type="button" class="tier-btn ${i === 0 ? 'is-active' : ''}" data-tier-id="${t.id}"><span class="tier-btn__floor">${t.floor}</span><span class="tier-btn__name">${t.name}</span></button>`).join('');

    classSelector.addEventListener('click', (e) => {
      const b = e.target.closest('.class-btn');
      if (b) renderClass(b.dataset.classId);
    });
    tierSelector.addEventListener('click', (e) => {
      const b = e.target.closest('.tier-btn');
      if (b) renderTier(b.dataset.tierId);
    });
    renderClass(CLASSES[0].id);
    renderTier(TIERS[0].id);
  }
})();
