/* ==========================================================================
   ROMANTIC DUNGEON — Unified Outer-Game Script (site.js)
   Shared Header/Footer, Landing Page, Dedicated Login, 3-Step Register, Forgot
   Preserves rd_users_v1 & rd_session_v1 validation & storage logic
   ========================================================================== */

(function () {
  'use strict';

  const DATA = window.RD_DATA || {};

  function escapeHtml(str) {
    return String(str ?? '').replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[ch]);
  }
  const STORAGE_USERS_KEY = 'rd_users_v1';
  const STORAGE_SESSION_KEY = 'rd_session_v1';

  const ICON_GRID = {
    shield_tower: [0, 0], mace_spiked: [1, 0], sword_short: [2, 0], bow_long: [3, 0],
    crossbow_dual: [4, 0], staff_elemental: [5, 0], book_magic: [6, 0], daggers_poison: [7, 0],
    scepter_holy: [0, 1], tome_holy: [1, 1], potion_hp: [2, 1], potion_antidote: [3, 1],
    torch: [4, 1], scroll_dispel: [5, 1], bomb_rock: [6, 1], ingot_steel: [7, 1],
    dust_magic: [0, 2], gem_ruby: [1, 2], key_silver: [2, 2], key_darksilver: [3, 2],
    coin_single: [4, 2], coin_stack: [5, 2], coin_bag: [6, 2]
  };

  function hashSimple(str) {
    let h = 5381;
    for (let i = 0; i < str.length; i++) h = ((h << 5) + h) ^ str.charCodeAt(i);
    return 'rd_' + (h >>> 0).toString(16);
  }

  const DEFAULT_USERS = [
    {
      username: 'kienthichkhach',
      email: 'kien@romanticdungeon.gg',
      password: hashSimple('Dungeon@2026'),
      dob: '2003-05-15',
      starterClass: 'Valkyrie_1',
      gameMode: 'standard',
      level: 1,
      gold: 480,
      createdAt: '2026-12-01T00:00:00Z'
    }
  ];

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
    try { localStorage.setItem(STORAGE_USERS_KEY, JSON.stringify(users)); } catch {}
  }

  function loadSession() {
    try {
      const raw = sessionStorage.getItem(STORAGE_SESSION_KEY) || localStorage.getItem(STORAGE_SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function saveSession(user, remember) {
    const payload = JSON.stringify({
      username: user.username,
      email: user.email,
      starterClass: user.starterClass || 'Valkyrie_1',
      gameMode: user.gameMode || 'standard',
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
    } catch {}
  }

  function clearSession() {
    try {
      sessionStorage.removeItem(STORAGE_SESSION_KEY);
      localStorage.removeItem(STORAGE_SESSION_KEY);
    } catch {}
  }

  /* ------------------------------------------------------------------------
     1. SHARED HEADER & FOOTER (index, guide, policy, privacy)
     ------------------------------------------------------------------------ */
  const page = document.body.dataset.page || '';
  const session = loadSession();

  function renderSharedHeader() {
    const header = document.getElementById('siteHeader');
    const drawer = document.getElementById('mobileDrawer');
    if (!header) return;

    const isLanding = page === 'landing';
    const prefix = isLanding ? '' : 'index.html';
    const spriteSrc = session && session.starterClass
      ? `assets/chars/${session.starterClass}.png`
      : 'assets/chars/Valkyrie_1.png';

    const safeUser = session ? escapeHtml(session.username) : '';
    const authRightHTML = session
      ? `
        <div class="user-pill-wrap">
          <a href="hub.html" class="btn-primary btn-sm-nav">Vào game</a>
          <button type="button" id="headerUserBtn" class="user-chip-btn" aria-expanded="false">
            <img src="${spriteSrc}" alt="" />
            <span>${safeUser}</span>
          </button>
          <div id="headerUserMenu" class="user-dropdown" hidden>
            <a href="hub.html">Vào Thị Trấn</a>
            <button type="button" id="headerLogoutBtn" class="is-danger">Đăng xuất</button>
          </div>
        </div>`
      : `
        <a href="login.html" class="btn-outline btn-sm-nav">Đăng nhập</a>
        <a href="register.html" class="btn-primary btn-sm-nav">Đăng ký</a>`;

    header.innerHTML = `
      <div class="site-header__inner">
        <a href="index.html" class="site-brand" aria-label="Romantic Dungeon Trang chủ">
          <span class="site-brand__text">ROMANTIC DUNGEON</span>
        </a>

        <nav class="site-nav" aria-label="Menu chính">
          <a href="${prefix}#hero" class="${isLanding ? 'is-active' : ''}">Trang chủ</a>
          <a href="${prefix}#classes">Lớp nhân vật</a>
          <a href="${prefix}#how-to-play">Cách chơi</a>
          <a href="${prefix}#news">Tin tức</a>
          <a href="guide.html" class="${page === 'guide' ? 'is-active' : ''}">Cẩm nang</a>
        </nav>

        <div class="site-header__actions">${authRightHTML}</div>

        <button type="button" id="mobileMenuBtn" class="mobile-menu-btn" aria-expanded="false" aria-label="Mở menu">☰</button>
      </div>`;

    if (drawer) {
      drawer.innerHTML = `
        <a href="${prefix}#hero">Trang chủ</a>
        <a href="${prefix}#classes">Lớp nhân vật</a>
        <a href="${prefix}#how-to-play">Cách chơi</a>
        <a href="${prefix}#news">Tin tức</a>
        <a href="guide.html">Cẩm nang</a>
        <div class="mobile-drawer__actions">
          ${session
            ? `<a href="hub.html" class="btn-primary btn-full">Vào game (${safeUser})</a>
               <button type="button" id="mobileLogoutBtn" class="btn-outline">Đăng xuất</button>`
            : `<a href="login.html" class="btn-outline btn-full">Đăng nhập</a>
               <a href="register.html" class="btn-primary btn-full">Đăng ký</a>`}
        </div>`;

      const menuBtn = document.getElementById('mobileMenuBtn');
      menuBtn?.addEventListener('click', () => {
        const open = !drawer.hidden;
        drawer.hidden = open;
        menuBtn.setAttribute('aria-expanded', String(!open));
      });
      drawer.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => { drawer.hidden = true; }));
    }

    // Header user dropdown & logout
    const userBtn = document.getElementById('headerUserBtn');
    const userMenu = document.getElementById('headerUserMenu');
    if (userBtn && userMenu) {
      userBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const open = !userMenu.hidden;
        userMenu.hidden = open;
        userBtn.setAttribute('aria-expanded', String(!open));
      });
      document.addEventListener('click', () => {
        userMenu.hidden = true;
        userBtn.setAttribute('aria-expanded', 'false');
      });
    }

    const doLogout = () => {
      clearSession();
      window.location.reload();
    };
    document.getElementById('headerLogoutBtn')?.addEventListener('click', doLogout);
    document.getElementById('mobileLogoutBtn')?.addEventListener('click', doLogout);

    // Shrink + dark glass on scroll
    const onScroll = () => {
      header.classList.toggle('is-scrolled', window.scrollY > 36 || !isLanding);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  function renderSharedFooter() {
    const footer = document.getElementById('siteFooter');
    if (!footer) return;
    footer.innerHTML = `
      <div class="site-footer__inner">
        <a href="index.html" class="site-brand">
          <span class="site-brand__text">ROMANTIC DUNGEON</span>
        </a>
        <div class="footer-links">
          <a href="guide.html">Cẩm nang</a>
          <a href="policy.html">Chính sách</a>
          <a href="privacy.html">Quyền riêng tư</a>
          <a href="mailto:support@romanticdungeon.gg">Liên hệ</a>
        </div>
        <div class="footer-right">
          <div class="social-links" aria-label="Mạng xã hội">
            <a href="https://github.com/fisher9126/HyKin" target="_blank" rel="noopener" class="social-pill" title="GitHub">GH</a>
            <a href="guide.html" class="social-pill" title="Wiki">WK</a>
          </div>
          <span>© 2026 Romantic Dungeon</span>
        </div>
      </div>`;
  }

  renderSharedHeader();
  renderSharedFooter();

  // P3: Dynamic Guide Tables from data.js (Single Source of Truth)
  if (page === 'guide' && DATA) {
    const dropBody = document.getElementById('guideDropRatesBody');
    if (dropBody && DATA.GDD_DROP_RATES) {
      dropBody.innerHTML = DATA.GDD_DROP_RATES.map((r) => `
        <tr>
          <td><span class="rarity-dot rarity-${r.rarity}" style="display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:7px;background:var(--loot-${r.rarity});"></span><strong>${r.label}</strong></td>
          <td class="num-tabular">${r.t1}</td>
          <td class="num-tabular">${r.t2}</td>
          <td class="num-tabular">${r.t3}</td>
        </tr>`).join('');
    }
    const partyBody = document.getElementById('guidePartyBalanceBody');
    if (partyBody && DATA.GDD_PARTY_BALANCE) {
      partyBody.innerHTML = DATA.GDD_PARTY_BALANCE.map((row) => `
        <tr>
          <td>${row.metric}</td>
          <td class="num-tabular">${row.solo}</td>
          <td class="num-tabular">${row.duo}</td>
          <td class="num-tabular">${row.squad}</td>
        </tr>`).join('');
    }
  }

  // P3: Smooth 200ms Page Fade Transition on Internal HTML Links
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    document.body.classList.add('page-fade-in');
    document.addEventListener('click', (e) => {
      const a = e.target.closest('a[href]');
      if (!a) return;
      const href = a.getAttribute('href');
      if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('http') || a.target === '_blank') return;
      if (href.endsWith('.html')) {
        e.preventDefault();
        document.body.classList.add('page-fade-out');
        setTimeout(() => { window.location.href = href; }, 190);
      }
    });
  }

  /* ------------------------------------------------------------------------
     2. SHARED VALIDATION HELPERS (Preserved from app.js)
     ------------------------------------------------------------------------ */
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

  function setFieldState(inputEl, errorEl, msg) {
    if (msg) {
      inputEl?.classList.add('is-invalid');
      inputEl?.classList.remove('is-valid');
      if (errorEl) errorEl.textContent = msg;
      return false;
    }
    inputEl?.classList.remove('is-invalid');
    if (inputEl && inputEl.value && inputEl.type !== 'checkbox') inputEl.classList.add('is-valid');
    else inputEl?.classList.remove('is-valid');
    if (errorEl) errorEl.textContent = '';
    return true;
  }

  function showAlert(el, type, msg) {
    if (!el) return;
    if (!msg) { el.hidden = true; el.textContent = ''; el.className = 'form-alert'; return; }
    el.hidden = false;
    el.textContent = msg;
    el.className = `form-alert form-alert--${type}`;
  }

  // Show/hide password toggles across auth pages
  document.querySelectorAll('[data-toggle-password]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const inp = document.getElementById(btn.dataset.togglePassword);
      if (!inp) return;
      const show = inp.type === 'text';
      inp.type = show ? 'password' : 'text';
      btn.textContent = show ? 'Hiện' : 'Ẩn';
    });
  });

  function portalRedirectToHub() {
    document.body.classList.add('portal-entering');
    setTimeout(() => { window.location.href = 'hub.html'; }, 480);
  }

  /* ------------------------------------------------------------------------
     3. LANDING PAGE (index.html)
     ------------------------------------------------------------------------ */
  if (page === 'landing') {
    const heroPlayBtn = document.getElementById('heroPlayBtn');
    const bottomPlayBtn = document.getElementById('bottomPlayBtn');
    const heroSublink = document.getElementById('heroSublink');
    const targetHref = session ? 'hub.html' : 'register.html';
    if (heroPlayBtn) heroPlayBtn.href = targetHref;
    if (bottomPlayBtn) bottomPlayBtn.href = targetHref;
    if (heroSublink && session) {
      heroSublink.innerHTML = `Đang đăng nhập: <strong>${escapeHtml(session.username)}</strong> · <a href="hub.html">Vào Thị Trấn</a>`;
    }

    // Subtle 3D Logo Tilt + Hero Parallax
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const logoPlaque = document.getElementById('logoPlaque');
    const heroBg = document.getElementById('heroBg');
    if (!prefersReduced) {
      window.addEventListener('mousemove', (e) => {
        const nx = (e.clientX / window.innerWidth - 0.5) * 2;
        const ny = (e.clientY / window.innerHeight - 0.5) * 2;
        if (logoPlaque) {
          logoPlaque.style.transform = `rotateX(${(-ny * 8).toFixed(2)}deg) rotateY(${(nx * 8).toFixed(2)}deg)`;
        }
        if (heroBg) {
          heroBg.style.transform = `translate3d(${(-nx * 10).toFixed(1)}px, ${(-ny * 6).toFixed(1)}px, 0) scale(1.03)`;
        }
      });
    }

    function siteCartoonIcon(key, sz = 36) {
      const svgs = {
        sword_short: `<svg viewBox="0 0 32 32" width="${sz}" height="${sz}"><path d="M11 21L24 5l3 3-13 16z" fill="#e2e8f0" stroke="#14121d" stroke-width="2.2" stroke-linejoin="round"/><path d="M8 17l7 7" stroke="#fbbf24" stroke-width="3.2" stroke-linecap="round"/><path d="M5 27l5-5" stroke="#855533" stroke-width="3.4" stroke-linecap="round"/><circle cx="5" cy="27" r="2.2" fill="#fbbf24" stroke="#14121d" stroke-width="1.5"/></svg>`,
        shield_tower: `<svg viewBox="0 0 32 32" width="${sz}" height="${sz}"><path d="M7 5h18v11c0 6-4 10-9 12-5-2-9-6-9-12z" fill="#64748b" stroke="#14121d" stroke-width="2.4" stroke-linejoin="round"/><path d="M7 5h18v3H7z" fill="#fbbf24"/><path d="M16 9v14M11 14h10" stroke="#fef08a" stroke-width="3" stroke-linecap="round"/></svg>`,
        mace_spiked: `<svg viewBox="0 0 32 32" width="${sz}" height="${sz}"><path d="M6 26L19 13" stroke="#855533" stroke-width="3.5" stroke-linecap="round"/><circle cx="21" cy="11" r="6.5" fill="#94a3b8" stroke="#14121d" stroke-width="2.2"/><path d="M21 2v3M21 17v3M12 11h3M27 11h3M26 6l2-2" stroke="#e2e8f0" stroke-width="2.4" stroke-linecap="round"/></svg>`,
        bow_long: `<svg viewBox="0 0 32 32" width="${sz}" height="${sz}"><path d="M16 4c8 4 8 20 0 24" fill="none" stroke="#92400e" stroke-width="3.4" stroke-linecap="round"/><line x1="16" y1="5" x2="16" y2="27" stroke="#e2e8f0" stroke-width="1.4"/><line x1="6" y1="16" x2="26" y2="16" stroke="#fbbf24" stroke-width="2.6"/><polygon points="28,16 23,13 23,19" fill="#e2e8f0" stroke="#14121d" stroke-width="1.2"/></svg>`,
        crossbow_dual: `<svg viewBox="0 0 32 32" width="${sz}" height="${sz}"><path d="M7 25L24 8" stroke="#92400e" stroke-width="3.5" stroke-linecap="round"/><path d="M9 9c6 2 12 8 14 14" fill="none" stroke="#94a3b8" stroke-width="3" stroke-linecap="round"/><polygon points="27,5 21,7 25,11" fill="#fbbf24" stroke="#14121d" stroke-width="1.4"/></svg>`,
        staff_elemental: `<svg viewBox="0 0 32 32" width="${sz}" height="${sz}"><path d="M7 27L20 12" stroke="#855533" stroke-width="3.4" stroke-linecap="round"/><circle cx="22" cy="9" r="6" fill="#a855f7" stroke="#14121d" stroke-width="2.2"/><circle cx="20.5" cy="7.5" r="2.2" fill="#f3e8ff"/></svg>`,
        book_magic: `<svg viewBox="0 0 32 32" width="${sz}" height="${sz}"><rect x="6" y="5" width="20" height="22" rx="3" fill="#6d28d9" stroke="#14121d" stroke-width="2.3"/><rect x="6" y="5" width="5" height="22" rx="1.5" fill="#d97706" stroke="#14121d" stroke-width="1.8"/><polygon points="18,11 21,16 18,21 15,16" fill="#fef08a" stroke="#14121d" stroke-width="1.2"/></svg>`,
        tome_holy: `<svg viewBox="0 0 32 32" width="${sz}" height="${sz}"><rect x="6" y="5" width="20" height="22" rx="3" fill="#b45309" stroke="#14121d" stroke-width="2.3"/><path d="M16 10v12M12 16h8" stroke="#fef08a" stroke-width="3" stroke-linecap="round"/></svg>`,
        daggers_poison: `<svg viewBox="0 0 32 32" width="${sz}" height="${sz}"><path d="M6 23L18 6l2 2-10 17z" fill="#cbd5e1" stroke="#14121d" stroke-width="2"/><path d="M13 26L25 9l2 2-10 17z" fill="#22c55e" stroke="#14121d" stroke-width="2"/></svg>`,
        scepter_holy: `<svg viewBox="0 0 32 32" width="${sz}" height="${sz}"><path d="M7 26L19 14" stroke="#b45309" stroke-width="3.4" stroke-linecap="round"/><path d="M21 5v12M15 11h12" stroke="#fbbf24" stroke-width="4" stroke-linecap="round"/><circle cx="21" cy="11" r="2.2" fill="#ffffff"/></svg>`,
        potion_hp: `<svg viewBox="0 0 32 32" width="${sz}" height="${sz}"><rect x="13" y="4" width="6" height="5" rx="1" fill="#a16207" stroke="#14121d" stroke-width="1.8"/><circle cx="16" cy="19" r="9" fill="#ef4444" stroke="#14121d" stroke-width="2.3"/><circle cx="13" cy="16" r="2.5" fill="#fecaca"/></svg>`,
        potion_antidote: `<svg viewBox="0 0 32 32" width="${sz}" height="${sz}"><rect x="13" y="4" width="6" height="5" rx="1" fill="#a16207" stroke="#14121d" stroke-width="1.8"/><circle cx="16" cy="19" r="9" fill="#22c55e" stroke="#14121d" stroke-width="2.3"/><circle cx="13" cy="16" r="2.5" fill="#bbf7d0"/></svg>`,
        torch: `<svg viewBox="0 0 32 32" width="${sz}" height="${sz}"><path d="M10 27l8-13" stroke="#855533" stroke-width="3.8" stroke-linecap="round"/><path d="M20 4c4 4 4 9 0 11-4-2-4-7 0-11z" fill="#f97316" stroke="#14121d" stroke-width="2"/><circle cx="20" cy="11" r="2.5" fill="#fef08a"/></svg>`,
        scroll_dispel: `<svg viewBox="0 0 32 32" width="${sz}" height="${sz}"><rect x="7" y="8" width="18" height="16" rx="2" fill="#f3e3c3" stroke="#14121d" stroke-width="2.2"/><rect x="4" y="6" width="4" height="20" rx="1.5" fill="#92400e" stroke="#14121d" stroke-width="1.8"/><rect x="24" y="6" width="4" height="20" rx="1.5" fill="#92400e" stroke="#14121d" stroke-width="1.8"/><circle cx="16" cy="16" r="3" fill="#3b82f6"/></svg>`,
        bomb_rock: `<svg viewBox="0 0 32 32" width="${sz}" height="${sz}"><circle cx="15" cy="19" r="9" fill="#334155" stroke="#14121d" stroke-width="2.3"/><path d="M17 10c2-3 4-4 7-4" fill="none" stroke="#d97706" stroke-width="2.2"/><circle cx="25" cy="6" r="3" fill="#f97316"/></svg>`,
        key_silver: `<svg viewBox="0 0 32 32" width="${sz}" height="${sz}"><circle cx="11" cy="11" r="5.5" fill="#cbd5e1" stroke="#14121d" stroke-width="2.2"/><path d="M15 15l11 11M22 22l-3 3M25 25l-2 2" stroke="#e2e8f0" stroke-width="3" stroke-linecap="round"/></svg>`,
        key_darksilver: `<svg viewBox="0 0 32 32" width="${sz}" height="${sz}"><circle cx="11" cy="11" r="5.5" fill="#a855f7" stroke="#14121d" stroke-width="2.2"/><path d="M15 15l11 11M22 22l-3 3M25 25l-2 2" stroke="#c4b5fd" stroke-width="3" stroke-linecap="round"/></svg>`,
        coin_stack: `<svg viewBox="0 0 32 32" width="${sz}" height="${sz}"><ellipse cx="16" cy="23" rx="10" ry="4.5" fill="#d97706" stroke="#14121d" stroke-width="2"/><ellipse cx="16" cy="17" rx="10" ry="4.5" fill="#f59e0b" stroke="#14121d" stroke-width="2"/><ellipse cx="16" cy="11" rx="10" ry="4.5" fill="#fbbf24" stroke="#14121d" stroke-width="2"/></svg>`,
        coin_bag: `<svg viewBox="0 0 32 32" width="${sz}" height="${sz}"><path d="M11 8h10l-2 4c5 3 6 10 3 14-2 2-10 2-12 0-3-4-2-11 3-14z" fill="#b45309" stroke="#14121d" stroke-width="2.3"/><line x1="11" y1="12" x2="21" y2="12" stroke="#fbbf24" stroke-width="2.8"/><circle cx="16" cy="20" r="3" fill="#fef08a"/></svg>`
      };
      return svgs[key] || svgs.sword_short;
    }

    document.querySelectorAll('[data-cartoon-icon]').forEach((el) => {
      el.innerHTML = siteCartoonIcon(el.dataset.cartoonIcon, 36);
    });

    // 5-Class Carousel
    const classes = DATA.SITE_CLASSES || [];
    const tabsEl = document.getElementById('classCarouselTabs');
    const stageEl = document.getElementById('classCarouselStage');

    function renderClassSlide(id) {
      const cls = classes.find((c) => c.id === id) || classes[0];
      if (!cls || !stageEl) return;
      tabsEl.querySelectorAll('.carousel-tab').forEach((t) => {
        const active = t.dataset.classId === cls.id;
        t.classList.toggle('is-active', active);
        t.setAttribute('aria-selected', String(active));
      });
      stageEl.innerHTML = `
        <div class="class-sprite-box">
          <img class="class-sprite-img" src="${cls.sprite}" alt="${cls.name}" />
        </div>
        <div>
          <span class="class-info-role">${cls.role}</span>
          <h3 class="class-info-name">${cls.name}</h3>
          <p class="class-info-weapon"><strong>Vũ khí đặc trưng:</strong> ${cls.weapon}</p>
          <div class="skill-icons-row">
            ${cls.skills.map((sk) => `
                <div class="skill-slot" tabindex="0">
                  <span class="skill-svg-wrap" aria-hidden="true">${siteCartoonIcon(sk.icon, 32)}</span>
                  <kbd>${sk.key}</kbd>
                  <span class="skill-slot__name">${sk.name}</span>
                  <div class="skill-tooltip">${sk.desc}</div>
                </div>`).join('')}
          </div>
        </div>`;
    }

    if (tabsEl && classes.length) {
      tabsEl.innerHTML = classes.map((c, i) => `
        <button type="button" class="carousel-tab ${i === 0 ? 'is-active' : ''}" role="tab" aria-selected="${i === 0}" data-class-id="${c.id}">
          ${c.name}
        </button>`).join('');
      tabsEl.addEventListener('click', (e) => {
        const btn = e.target.closest('.carousel-tab');
        if (btn) renderClassSlide(btn.dataset.classId);
      });
      renderClassSlide(classes[0].id);
    }

    // 3 News Cards
    const newsGrid = document.getElementById('newsGrid');
    if (newsGrid && DATA.SITE_NEWS) {
      newsGrid.innerHTML = DATA.SITE_NEWS.map((n) => `
        <article class="news-card">
          <img class="news-card__img" src="${n.image}" alt="${n.title}" loading="lazy" />
          <div class="news-card__body">
            <div class="news-card__meta">
              <span class="news-card__tag">${n.tag}</span>
              <time>${n.date}</time>
            </div>
            <h3 class="news-card__title">${n.title}</h3>
            <p class="news-card__summary">${n.summary}</p>
          </div>
        </article>`).join('');
    }

    // Scroll Fade-Up Reveal
    const reveals = document.querySelectorAll('.reveal');
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            io.unobserve(entry.target);
          }
        });
      }, { threshold: 0.12 });
      reveals.forEach((el) => io.observe(el));
    } else {
      reveals.forEach((el) => el.classList.add('is-visible'));
    }
  }

  /* ------------------------------------------------------------------------
     4. DEDICATED LOGIN PAGE (login.html)
     ------------------------------------------------------------------------ */
  if (page === 'login') {
    const form = document.getElementById('loginForm');
    const alertEl = document.getElementById('loginAlert');
    const idEl = document.getElementById('loginIdentifier');
    const idErr = document.getElementById('loginIdentifierError');
    const pwEl = document.getElementById('loginPassword');
    const pwErr = document.getElementById('loginPasswordError');
    const submitBtn = document.getElementById('loginSubmitBtn');

    function validateId() {
      const val = idEl.value.trim();
      if (!val) return setFieldState(idEl, idErr, 'Vui lòng nhập tài khoản hoặc email.');
      if (val.includes('@') && !EMAIL_REGEX.test(val)) return setFieldState(idEl, idErr, 'Email không đúng định dạng.');
      if (!val.includes('@') && (val.length < 4 || /\s/.test(val))) return setFieldState(idEl, idErr, 'Tài khoản tối thiểu 4 ký tự, không khoảng trắng.');
      return setFieldState(idEl, idErr, '');
    }

    function validatePw() {
      const val = pwEl.value;
      if (!val) return setFieldState(pwEl, pwErr, 'Vui lòng nhập mật khẩu.');
      if (val.length < 6) return setFieldState(pwEl, pwErr, 'Mật khẩu phải có ít nhất 6 ký tự.');
      return setFieldState(pwEl, pwErr, '');
    }

    idEl.addEventListener('blur', validateId);
    idEl.addEventListener('input', () => { if (idEl.classList.contains('is-invalid')) validateId(); });
    pwEl.addEventListener('blur', validatePw);
    pwEl.addEventListener('input', () => { if (pwEl.classList.contains('is-invalid')) validatePw(); });

    document.getElementById('fillDemoBtn')?.addEventListener('click', () => {
      idEl.value = 'kienthichkhach';
      pwEl.value = 'Dungeon@2026';
      validateId();
      validatePw();
      showAlert(alertEl, 'success', 'Đã điền tài khoản mẫu. Bấm "ĐĂNG NHẬP" để vào Thị Trấn.');
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!validateId() || !validatePw()) {
        showAlert(alertEl, 'error', 'Vui lòng kiểm tra lại các trường báo đỏ.');
        return;
      }

      submitBtn.disabled = true;
      submitBtn.innerHTML = '<span class="spinner" aria-hidden="true"></span><span>Đang mở cổng...</span>';

      setTimeout(() => {
        const id = idEl.value.trim().toLowerCase();
        const pwHash = hashSimple(pwEl.value);
        const matched = loadUsers().find((u) => u.username.toLowerCase() === id || u.email.toLowerCase() === id);

        if (!matched || matched.password !== pwHash) {
          submitBtn.disabled = false;
          submitBtn.innerHTML = '<span>ĐĂNG NHẬP</span>';
          showAlert(alertEl, 'error', 'Tài khoản hoặc mật khẩu không chính xác.');
          setFieldState(pwEl, pwErr, 'Sai thông tin đăng nhập.');
          return;
        }

        saveSession(matched, document.getElementById('loginRemember').checked);
        portalRedirectToHub();
      }, 360);
    });
  }

  /* ------------------------------------------------------------------------
     5. DEDICATED 3-STEP REGISTER PAGE (register.html)
     ------------------------------------------------------------------------ */
  if (page === 'register') {
    const classes = DATA.SITE_CLASSES || [];
    let currentStep = 1;
    let selectedClass = classes[0] || { id: 'vanguard', hykinChar: 'Valkyrie_1', name: 'Hộ Vệ Thép', role: 'Tank', sprite: 'assets/chars/Valkyrie_1.png', quote: '' };
    let selectedMode = 'standard';

    const form = document.getElementById('registerForm');
    const alertEl = document.getElementById('registerAlert');
    const step1 = document.getElementById('regStep1');
    const step2 = document.getElementById('regStep2');
    const step3 = document.getElementById('regStep3');
    const pills = document.querySelectorAll('[data-step-pill]');

    const emailEl = document.getElementById('regEmail');
    const emailErr = document.getElementById('regEmailError');
    const pwEl = document.getElementById('regPassword');
    const pwErr = document.getElementById('regPasswordError');
    const cfEl = document.getElementById('regConfirmPassword');
    const cfErr = document.getElementById('regConfirmPasswordError');
    const userEl = document.getElementById('regUsername');
    const userErr = document.getElementById('regUsernameError');
    const dobEl = document.getElementById('regDob');
    const dobErr = document.getElementById('regDobError');
    const agreeEl = document.getElementById('regAgree');
    const agreeErr = document.getElementById('regAgreeError');
    const strengthLabel = document.getElementById('strengthLabel');
    const strengthSegs = document.querySelectorAll('.strength-seg');
    const summaryBox = document.getElementById('regSummaryBox');
    const submitBtn = document.getElementById('regSubmitBtn');

    // Left Art Panel Dynamic Class Sync
    const artSprite = document.getElementById('regArtSprite');
    const artQuote = document.getElementById('regArtQuote');
    const artCaption = document.getElementById('regArtCaption');
    const classGrid = document.getElementById('regClassGrid');

    function updateLeftClassArt(cls) {
      selectedClass = cls;
      if (artSprite) artSprite.src = cls.sprite;
      if (artQuote) artQuote.textContent = cls.quote;
      if (artCaption) artCaption.textContent = `${cls.name} · ${cls.role}`;
      classGrid.querySelectorAll('.class-pick-card').forEach((btn) => {
        btn.classList.toggle('is-selected', btn.dataset.classId === cls.id);
      });
    }

    if (classGrid && classes.length) {
      classGrid.innerHTML = classes.map((c, i) => `
        <button type="button" class="class-pick-card ${i === 0 ? 'is-selected' : ''}" data-class-id="${c.id}">
          <img src="${c.sprite}" alt="${c.name}" />
          <span>${c.name.split(' ')[0]} ${c.name.split(' ')[1] || ''}</span>
        </button>`).join('');
      classGrid.addEventListener('click', (e) => {
        const btn = e.target.closest('.class-pick-card');
        if (!btn) return;
        const found = classes.find((c) => c.id === btn.dataset.classId);
        if (found) updateLeftClassArt(found);
      });
    }

    // Standard / Hardcore Mode selector
    const hardcoreWarn = document.getElementById('hardcoreWarn');
    document.querySelectorAll('[data-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedMode = btn.dataset.mode;
        document.querySelectorAll('[data-mode]').forEach((b) => b.classList.toggle('is-selected', b === btn));
        if (hardcoreWarn) hardcoreWarn.hidden = selectedMode !== 'hardcore';
      });
    });

    function goToStep(step) {
      currentStep = step;
      step1.hidden = step !== 1;
      step2.hidden = step !== 2;
      step3.hidden = step !== 3;
      showAlert(alertEl, '', '');
      pills.forEach((p) => {
        const n = Number(p.dataset.stepPill);
        p.classList.toggle('is-active', n === step);
        p.classList.toggle('is-done', n < step);
      });
      if (step === 3 && summaryBox) {
        summaryBox.innerHTML = `
          <div>Email: <strong>${emailEl.value.trim()}</strong></div>
          <div>Nhân vật: <strong>${userEl.value.trim()}</strong> · Lớp: <strong>${selectedClass.name}</strong></div>
          <div>Chế độ: <strong>${selectedMode === 'hardcore' ? 'Nghiệt ngã (Hardcore)' : 'Tiêu chuẩn (Standard)'}</strong></div>`;
      }
    }

    function updateStrength(pw) {
      const { score } = evaluatePassword(pw);
      strengthSegs.forEach((s, idx) => {
        s.className = 'strength-seg';
        if (pw.length > 0 && idx < score) s.classList.add(`lvl-${score}`);
      });
      strengthLabel.textContent = pw.length === 0 ? 'Chưa nhập' : ['Yếu', 'Khá', 'Mạnh', 'Rất mạnh'][score - 1] || 'Yếu';
    }

    function valEmail() {
      const v = emailEl.value.trim();
      if (!v) return setFieldState(emailEl, emailErr, 'Vui lòng nhập email.');
      if (!EMAIL_REGEX.test(v)) return setFieldState(emailEl, emailErr, 'Email không đúng định dạng.');
      if (loadUsers().some((u) => u.email.toLowerCase() === v.toLowerCase())) return setFieldState(emailEl, emailErr, 'Email này đã được đăng ký.');
      return setFieldState(emailEl, emailErr, '');
    }

    function valPw() {
      const v = pwEl.value;
      updateStrength(v);
      if (!v) return setFieldState(pwEl, pwErr, 'Vui lòng tạo mật khẩu.');
      const { rules, isValid } = evaluatePassword(v);
      if (!rules.noSpaces) return setFieldState(pwEl, pwErr, 'Mật khẩu không chứa khoảng trắng.');
      if (!isValid) return setFieldState(pwEl, pwErr, 'Cần ≥8 ký tự, hoa, thường, số & ký tự đặc biệt.');
      return setFieldState(pwEl, pwErr, '');
    }

    function valCf() {
      const v = cfEl.value;
      if (!v) return setFieldState(cfEl, cfErr, 'Vui lòng nhập lại mật khẩu.');
      if (v !== pwEl.value) return setFieldState(cfEl, cfErr, 'Mật khẩu nhập lại không khớp.');
      return setFieldState(cfEl, cfErr, '');
    }

    function valUser() {
      const v = userEl.value.trim();
      if (!v) return setFieldState(userEl, userErr, 'Vui lòng nhập tên nhân vật.');
      if (!USERNAME_REGEX.test(v)) return setFieldState(userEl, userErr, '4–20 ký tự, bắt đầu bằng chữ, gồm chữ/số/_');
      if (RESERVED_USERNAMES.includes(v.toLowerCase())) return setFieldState(userEl, userErr, 'Tên thuộc hệ thống, hãy chọn tên khác.');
      if (loadUsers().some((u) => u.username.toLowerCase() === v.toLowerCase())) return setFieldState(userEl, userErr, 'Tên nhân vật đã được sử dụng.');
      return setFieldState(userEl, userErr, '');
    }

    function valDob() {
      const v = dobEl.value;
      if (!v) return setFieldState(dobEl, dobErr, 'Vui lòng chọn ngày sinh.');
      const dob = new Date(v + 'T00:00:00');
      const today = new Date();
      if (Number.isNaN(dob.getTime()) || dob > today) return setFieldState(dobEl, dobErr, 'Ngày sinh không hợp lệ.');
      let age = today.getFullYear() - dob.getFullYear();
      const m = today.getMonth() - dob.getMonth();
      if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) age--;
      if (age < 13) return setFieldState(dobEl, dobErr, 'Người chơi phải đủ 13 tuổi trở lên.');
      if (age > 120) return setFieldState(dobEl, dobErr, 'Vui lòng kiểm tra năm sinh.');
      return setFieldState(dobEl, dobErr, '');
    }

    function valAgree() {
      if (!agreeEl.checked) { agreeErr.textContent = 'Bạn cần đồng ý Chính sách & Quyền riêng tư.'; return false; }
      agreeErr.textContent = '';
      return true;
    }

    emailEl.addEventListener('blur', valEmail);
    emailEl.addEventListener('input', () => { if (emailEl.classList.contains('is-invalid')) valEmail(); });
    pwEl.addEventListener('input', () => { updateStrength(pwEl.value); if (pwEl.classList.contains('is-invalid')) valPw(); });
    pwEl.addEventListener('blur', valPw);
    cfEl.addEventListener('blur', valCf);
    cfEl.addEventListener('input', () => { if (cfEl.classList.contains('is-invalid')) valCf(); });
    userEl.addEventListener('blur', valUser);
    userEl.addEventListener('input', () => { if (userEl.classList.contains('is-invalid')) valUser(); });
    dobEl.addEventListener('blur', valDob);
    dobEl.addEventListener('change', valDob);
    agreeEl.addEventListener('change', valAgree);

    document.getElementById('toStep2Btn').addEventListener('click', () => {
      if (!valEmail() || !valPw() || !valCf()) {
        showAlert(alertEl, 'error', 'Vui lòng hoàn thiện Bước 1 trước khi tiếp tục.');
        return;
      }
      goToStep(2);
    });
    document.getElementById('backToStep1Btn').addEventListener('click', () => goToStep(1));
    document.getElementById('toStep3Btn').addEventListener('click', () => {
      if (!valUser()) {
        showAlert(alertEl, 'error', 'Vui lòng nhập tên nhân vật hợp lệ.');
        return;
      }
      goToStep(3);
    });
    document.getElementById('backToStep2Btn').addEventListener('click', () => goToStep(2));

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (currentStep === 1) { document.getElementById('toStep2Btn').click(); return; }
      if (currentStep === 2) { document.getElementById('toStep3Btn').click(); return; }
      if (!valDob() || !valAgree()) {
        showAlert(alertEl, 'error', 'Vui lòng hoàn thiện xác nhận độ tuổi và điều khoản.');
        return;
      }

      submitBtn.disabled = true;
      submitBtn.innerHTML = '<span class="spinner" aria-hidden="true"></span><span>Đang tạo nhân vật...</span>';

      setTimeout(() => {
        const newUser = {
          username: userEl.value.trim(),
          email: emailEl.value.trim().toLowerCase(),
          password: hashSimple(pwEl.value),
          dob: dobEl.value,
          starterClass: selectedClass.hykinChar || 'Valkyrie_1',
          gddClass: selectedClass.id,
          gameMode: selectedMode,
          level: 1,
          gold: 350,
          createdAt: new Date().toISOString()
        };
        const users = loadUsers();
        users.push(newUser);
        saveUsers(users);
        saveSession(newUser, true);
        portalRedirectToHub();
      }, 360);
    });
  }

  /* ------------------------------------------------------------------------
     6. DEDICATED FORGOT PASSWORD PAGE (forgot.html)
     ------------------------------------------------------------------------ */
  if (page === 'forgot') {
    const step1 = document.getElementById('forgotStep1');
    const step2 = document.getElementById('forgotStep2');
    const alertEl = document.getElementById('forgotAlert');
    const emailEl = document.getElementById('forgotEmail');
    const emailErr = document.getElementById('forgotEmailError');
    const codeEl = document.getElementById('forgotCode');
    const codeErr = document.getElementById('forgotCodeError');
    const newPwEl = document.getElementById('forgotNewPassword');
    const newPwErr = document.getElementById('forgotNewPasswordError');
    const hintEl = document.getElementById('forgotCodeHint');

    let resetEmail = '';
    let resetCode = '';

    step1.addEventListener('submit', (e) => {
      e.preventDefault();
      const v = emailEl.value.trim().toLowerCase();
      if (!v || !EMAIL_REGEX.test(v)) { setFieldState(emailEl, emailErr, 'Vui lòng nhập email hợp lệ.'); return; }
      const target = loadUsers().find((u) => u.email.toLowerCase() === v);
      if (!target) { setFieldState(emailEl, emailErr, 'Không tìm thấy tài khoản với email này.'); return; }
      setFieldState(emailEl, emailErr, '');
      resetEmail = v;
      resetCode = String(Math.floor(100000 + Math.random() * 900000));
      step1.hidden = true;
      step2.hidden = false;
      hintEl.textContent = `Mã khôi phục mô phỏng gửi tới ${v}: ${resetCode}`;
      showAlert(alertEl, 'success', 'Đã tạo mã khôi phục 6 chữ số.');
    });

    step2.addEventListener('submit', (e) => {
      e.preventDefault();
      let ok = true;
      if (codeEl.value.trim() !== resetCode) { setFieldState(codeEl, codeErr, 'Mã 6 chữ số không chính xác.'); ok = false; }
      else setFieldState(codeEl, codeErr, '');
      if (!evaluatePassword(newPwEl.value).isValid) { setFieldState(newPwEl, newPwErr, 'Cần ≥8 ký tự, hoa, thường, số & ký tự đặc biệt.'); ok = false; }
      else setFieldState(newPwEl, newPwErr, '');
      if (!ok) return;

      const users = loadUsers();
      const idx = users.findIndex((u) => u.email.toLowerCase() === resetEmail);
      if (idx !== -1) { users[idx].password = hashSimple(newPwEl.value); saveUsers(users); }
      showAlert(alertEl, 'success', 'Đặt lại mật khẩu thành công! Đang chuyển về trang Đăng nhập...');
      setTimeout(() => { window.location.href = 'login.html'; }, 900);
    });
  }
})();
