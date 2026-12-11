/* ==========================================================================
   ROMANTIC DUNGEON — Top-Down 2D Town Hub Engine (Matched to HyKin Screenshot)
   60fps Single rAF · Offscreen Atlas · Live Minimap · 4-Dir WASD + Shift + J + F
   ========================================================================== */

(function () {
  'use strict';

  const DATA = window.RD_DATA;
  if (!DATA) return;

  /* ------------------------------------------------------------------------
     1. SESSION & PERSISTENT HUB STATE
     ------------------------------------------------------------------------ */
  const SESSION_KEY = 'rd_session_v1';
  const HUB_STATE_KEY = 'rd_hub_state_v2';

  function loadSession() {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY) || localStorage.getItem(SESSION_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // Ignore
    }
    return null;
  }

  const session = loadSession();
  if (!session || !session.username) {
    window.location.replace('login.html');
    return;
  }

  function loadHubState(session) {
    try {
      const raw = localStorage.getItem(HUB_STATE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.username === session.username) return parsed;
      }
    } catch {
      // Ignore
    }
    return {
      username: session.username,
      gold: typeof session.gold === 'number' ? session.gold : 480,
      stash: JSON.parse(JSON.stringify(DATA.INITIAL_STASH)),
      equipped: JSON.parse(JSON.stringify(DATA.INITIAL_EQUIPPED)),
      auction: JSON.parse(JSON.stringify(DATA.AUCTION_LISTINGS)),
      activeFood: null,
      activeDrink: null,
      sfxVolume: 0.7,
      ambVolume: 0.5,
      skyMode: 'night'
    };
  }

  if (!DATA.CLASS_VISUALS[session.starterClass]) {
    session.starterClass = 'Valkyrie_1';
  }
  const state = loadHubState(session);
  if (!state.equipped) state.equipped = JSON.parse(JSON.stringify(DATA.INITIAL_EQUIPPED));
  if (typeof state.sfxVolume !== 'number') state.sfxVolume = 0.7;
  if (typeof state.ambVolume !== 'number') state.ambVolume = 0.5;
  let activeCharKey = session.starterClass;
  let classVis = DATA.CLASS_VISUALS[activeCharKey] || DATA.CLASS_VISUALS.Valkyrie_1;

  function saveHubState() {
    try {
      localStorage.setItem(HUB_STATE_KEY, JSON.stringify(state));
    } catch {
      // Ignore
    }
  }

  // Preload 6 real HyKin character sprites + 8 bespoke HyKin-style chibi NPC sprites + top-down town map
  const charSprites = {};
  Object.keys(DATA.CLASS_VISUALS).forEach((key) => {
    const img = new Image();
    img.src = DATA.CLASS_VISUALS[key].sprite;
    charSprites[key] = img;
  });
  const npcSprites = {};
  ['blacksmith', 'jeweler', 'sage', 'warlord', 'merchant', 'innkeeper', 'guard', 'apothecary'].forEach((role) => {
    const img = new Image();
    img.src = `assets/npcs/npc_${role}.png`;
    npcSprites[role] = img;
  });
  const townMapImg = new Image();
  townMapImg.src = 'assets/bg-town-topdown.jpg';

  /* ------------------------------------------------------------------------
     2. SMOOTH 2D CARTOON VECTOR RPG ICONS (Matching HyKin Chibi-Cartoon Style)
     ------------------------------------------------------------------------ */
  function pixelIcon(key, small = false) {
    const sz = small ? 20 : 30;
    const svgs = {
      sword_short: `<svg viewBox="0 0 32 32" width="${sz}" height="${sz}"><path d="M11 21L24 5l3 3-13 16z" fill="#e2e8f0" stroke="#14121d" stroke-width="2.2" stroke-linejoin="round"/><path d="M8 17l7 7" stroke="#fbbf24" stroke-width="3.2" stroke-linecap="round"/><path d="M5 27l5-5" stroke="#855533" stroke-width="3.4" stroke-linecap="round"/><circle cx="5" cy="27" r="2.2" fill="#fbbf24" stroke="#14121d" stroke-width="1.5"/></svg>`,
      shield_tower: `<svg viewBox="0 0 32 32" width="${sz}" height="${sz}"><path d="M7 5h18v11c0 6-4 10-9 12-5-2-9-6-9-12z" fill="#64748b" stroke="#14121d" stroke-width="2.4" stroke-linejoin="round"/><path d="M7 5h18v3H7z" fill="#fbbf24"/><path d="M16 9v14M11 14h10" stroke="#fef08a" stroke-width="3" stroke-linecap="round"/></svg>`,
      mace_spiked: `<svg viewBox="0 0 32 32" width="${sz}" height="${sz}"><path d="M6 26L19 13" stroke="#855533" stroke-width="3.5" stroke-linecap="round"/><circle cx="21" cy="11" r="6.5" fill="#94a3b8" stroke="#14121d" stroke-width="2.2"/><path d="M21 2v3M21 17v3M12 11h3M27 11h3M26 6l2-2" stroke="#e2e8f0" stroke-width="2.4" stroke-linecap="round"/></svg>`,
      bow_long: `<svg viewBox="0 0 32 32" width="${sz}" height="${sz}"><path d="M16 4c8 4 8 20 0 24" fill="none" stroke="#92400e" stroke-width="3.4" stroke-linecap="round"/><line x1="16" y1="5" x2="16" y2="27" stroke="#e2e8f0" stroke-width="1.4"/><line x1="6" y1="16" x2="26" y2="16" stroke="#fbbf24" stroke-width="2.6"/><polygon points="28,16 23,13 23,19" fill="#e2e8f0" stroke="#14121d" stroke-width="1.2"/></svg>`,
      crossbow_dual: `<svg viewBox="0 0 32 32" width="${sz}" height="${sz}"><path d="M7 25L24 8" stroke="#92400e" stroke-width="3.5" stroke-linecap="round"/><path d="M9 9c6 2 12 8 14 14" fill="none" stroke="#94a3b8" stroke-width="3" stroke-linecap="round"/><polygon points="27,5 21,7 25,11" fill="#fbbf24" stroke="#14121d" stroke-width="1.4"/></svg>`,
      staff_elemental: `<svg viewBox="0 0 32 32" width="${sz}" height="${sz}"><path d="M7 27L20 12" stroke="#855533" stroke-width="3.4" stroke-linecap="round"/><circle cx="22" cy="9" r="6" fill="#a855f7" stroke="#14121d" stroke-width="2.2"/><circle cx="20.5" cy="7.5" r="2.2" fill="#f3e8ff"/></svg>`,
      book_magic: `<svg viewBox="0 0 32 32" width="${sz}" height="${sz}"><rect x="6" y="5" width="20" height="22" rx="3" fill="#6d28d9" stroke="#14121d" stroke-width="2.3"/><rect x="6" y="5" width="5" height="22" rx="1.5" fill="#d97706" stroke="#14121d" stroke-width="1.8"/><polygon points="18,11 21,16 18,21 15,16" fill="#fef08a" stroke="#14121d" stroke-width="1.2"/></svg>`,
      daggers_poison: `<svg viewBox="0 0 32 32" width="${sz}" height="${sz}"><path d="M6 23L18 6l2 2-10 17z" fill="#cbd5e1" stroke="#14121d" stroke-width="2"/><path d="M13 26L25 9l2 2-10 17z" fill="#22c55e" stroke="#14121d" stroke-width="2"/></svg>`,
      scepter_holy: `<svg viewBox="0 0 32 32" width="${sz}" height="${sz}"><path d="M7 26L19 14" stroke="#b45309" stroke-width="3.4" stroke-linecap="round"/><path d="M21 5v12M15 11h12" stroke="#fbbf24" stroke-width="4" stroke-linecap="round"/><circle cx="21" cy="11" r="2.2" fill="#ffffff"/></svg>`,
      potion_hp: `<svg viewBox="0 0 32 32" width="${sz}" height="${sz}"><rect x="13" y="4" width="6" height="5" rx="1" fill="#a16207" stroke="#14121d" stroke-width="1.8"/><circle cx="16" cy="19" r="9" fill="#ef4444" stroke="#14121d" stroke-width="2.3"/><circle cx="13" cy="16" r="2.5" fill="#fecaca"/></svg>`,
      potion_antidote: `<svg viewBox="0 0 32 32" width="${sz}" height="${sz}"><rect x="13" y="4" width="6" height="5" rx="1" fill="#a16207" stroke="#14121d" stroke-width="1.8"/><circle cx="16" cy="19" r="9" fill="#22c55e" stroke="#14121d" stroke-width="2.3"/><circle cx="13" cy="16" r="2.5" fill="#bbf7d0"/></svg>`,
      torch: `<svg viewBox="0 0 32 32" width="${sz}" height="${sz}"><path d="M10 27l8-13" stroke="#855533" stroke-width="3.8" stroke-linecap="round"/><path d="M20 4c4 4 4 9 0 11-4-2-4-7 0-11z" fill="#f97316" stroke="#14121d" stroke-width="2"/><circle cx="20" cy="11" r="2.5" fill="#fef08a"/></svg>`,
      scroll_dispel: `<svg viewBox="0 0 32 32" width="${sz}" height="${sz}"><rect x="7" y="8" width="18" height="16" rx="2" fill="#f3e3c3" stroke="#14121d" stroke-width="2.2"/><rect x="4" y="6" width="4" height="20" rx="1.5" fill="#92400e" stroke="#14121d" stroke-width="1.8"/><rect x="24" y="6" width="4" height="20" rx="1.5" fill="#92400e" stroke="#14121d" stroke-width="1.8"/><circle cx="16" cy="16" r="3" fill="#3b82f6"/></svg>`,
      bomb_rock: `<svg viewBox="0 0 32 32" width="${sz}" height="${sz}"><circle cx="15" cy="19" r="9" fill="#334155" stroke="#14121d" stroke-width="2.3"/><path d="M17 10c2-3 4-4 7-4" fill="none" stroke="#d97706" stroke-width="2.2"/><circle cx="25" cy="6" r="3" fill="#f97316"/></svg>`,
      ingot_steel: `<svg viewBox="0 0 32 32" width="${sz}" height="${sz}"><path d="M4 22l5-11h14l5 11z" fill="#94a3b8" stroke="#14121d" stroke-width="2.4" stroke-linejoin="round"/><path d="M9 11h14l-2 5H11z" fill="#e2e8f0"/></svg>`,
      dust_magic: `<svg viewBox="0 0 32 32" width="${sz}" height="${sz}"><polygon points="16,3 25,13 16,29 7,13" fill="#a855f7" stroke="#14121d" stroke-width="2.3"/><polygon points="16,3 20,13 16,24 12,13" fill="#e9d5ff" opacity="0.65"/></svg>`,
      gem_ruby: `<svg viewBox="0 0 32 32" width="${sz}" height="${sz}"><polygon points="16,4 26,13 22,27 10,27 6,13" fill="#38bdf8" stroke="#14121d" stroke-width="2.3" stroke-linejoin="round"/><polygon points="16,4 21,13 16,22 11,13" fill="#bae6fd" opacity="0.75"/></svg>`,
      key_silver: `<svg viewBox="0 0 32 32" width="${sz}" height="${sz}"><circle cx="11" cy="11" r="5.5" fill="#cbd5e1" stroke="#14121d" stroke-width="2.2"/><path d="M15 15l11 11M22 22l-3 3M25 25l-2 2" stroke="#e2e8f0" stroke-width="3" stroke-linecap="round"/></svg>`,
      key_darksilver: `<svg viewBox="0 0 32 32" width="${sz}" height="${sz}"><circle cx="11" cy="11" r="5.5" fill="#a855f7" stroke="#14121d" stroke-width="2.2"/><path d="M15 15l11 11M22 22l-3 3M25 25l-2 2" stroke="#c4b5fd" stroke-width="3" stroke-linecap="round"/></svg>`,
      coin_single: `<svg viewBox="0 0 32 32" width="${sz}" height="${sz}"><circle cx="16" cy="16" r="12" fill="#f59e0b" stroke="#14121d" stroke-width="2.4"/><circle cx="16" cy="16" r="8" fill="#fbbf24"/><circle cx="13" cy="13" r="2.2" fill="#fef08a"/></svg>`,
      coin_stack: `<svg viewBox="0 0 32 32" width="${sz}" height="${sz}"><ellipse cx="16" cy="23" rx="10" ry="4.5" fill="#d97706" stroke="#14121d" stroke-width="2"/><ellipse cx="16" cy="17" rx="10" ry="4.5" fill="#f59e0b" stroke="#14121d" stroke-width="2"/><ellipse cx="16" cy="11" rx="10" ry="4.5" fill="#fbbf24" stroke="#14121d" stroke-width="2"/></svg>`,
      coin_bag: `<svg viewBox="0 0 32 32" width="${sz}" height="${sz}"><path d="M11 8h10l-2 4c5 3 6 10 3 14-2 2-10 2-12 0-3-4-2-11 3-14z" fill="#b45309" stroke="#14121d" stroke-width="2.3"/><line x1="11" y1="12" x2="21" y2="12" stroke="#fbbf24" stroke-width="2.8"/><circle cx="16" cy="20" r="3" fill="#fef08a"/></svg>`
    };
    return `<span class="cartoon-icon-wrap" aria-hidden="true">${svgs[key] || svgs.sword_short}</span>`;
  }

  function weaponSVG(key) {
    return pixelIcon(key, false);
  }

  function coinBadge(amount) {
    const tier = amount >= 500 ? 'coin_bag' : (amount >= 150 ? 'coin_stack' : 'coin_single');
    return `<span class="price-badge">${pixelIcon(tier, true)}<span>${amount}</span></span>`;
  }

  /* ------------------------------------------------------------------------
     3. HUD, CHARACTER SWITCHER & AUDIO
     ------------------------------------------------------------------------ */
  const IS_DEBUG = new URLSearchParams(window.location.search).get('debug') === '1';
  const hudPlayerName = document.getElementById('hudPlayerName');
  const hudPlayerLevel = document.getElementById('hudPlayerLevel');
  const hudModeBadge = document.getElementById('hudModeBadge');
  const hudGoldValue = document.getElementById('hudGoldValue');
  const hudSteelValue = document.getElementById('hudSteelValue');
  const hudDustValue = document.getElementById('hudDustValue');
  const goldStatPill = document.getElementById('goldStatPill');
  const hudAvatarImg = document.getElementById('hudAvatarImg');
  const hudPortalTimer = document.getElementById('hudPortalTimer');
  const minimapPortalTimer = document.getElementById('minimapPortalTimer');
  const debugHud = document.getElementById('debugHud');
  const debugFpsEl = document.getElementById('debugFps');
  const arenaDpsBadge = document.getElementById('arenaDpsBadge');
  const arenaDpsVal = document.getElementById('arenaDpsVal');
  const arenaDmgTotal = document.getElementById('arenaDmgTotal');

  // 4 Portal Party Ready Pads in front of North Void Portal
  const PORTAL_PADS = [
    { x: 1055, y: 315, ready: false },
    { x: 1120, y: 332, ready: false },
    { x: 1185, y: 332, ready: false },
    { x: 1250, y: 315, ready: false }
  ];

  // Return-from-Dungeon Scene (?return=extract or ?return=wipe) + Loot Flying Orbs
  const returnParam = new URLSearchParams(window.location.search).get('return');
  const returnOverlay = document.getElementById('returnOverlay');
  const returnCard = document.getElementById('returnCard');
  const returnBadge = document.getElementById('returnBadge');
  const returnTitle = document.getElementById('returnTitle');
  const returnDesc = document.getElementById('returnDesc');
  const lootFlyOrbs = [];

  if (returnParam === 'extract' || returnParam === 'wipe') {
    try { localStorage.setItem('rd_last_run_result', returnParam); } catch {}
    if (returnOverlay) {
      returnOverlay.hidden = false;
      const returnGoldLabel = document.getElementById('returnGoldLabel');
      const returnGoldTotal = document.getElementById('returnGoldTotal');
      const returnLootList = document.getElementById('returnLootList');
      const sampleLoot = [
        { name: 'Trượng Nguyên Tố Tím', rarity: 'epic', val: 288 },
        { name: 'Cung Dài Săn Rừng', rarity: 'rare', val: 132 },
        { name: 'Bình Máu & Phôi Thép', rarity: 'uncommon', val: 65 }
      ];
      const totalVal = sampleLoot.reduce((s, it) => s + it.val, 0);

      if (returnParam === 'extract') {
        returnCard.classList.remove('is-wipe');
        returnBadge.textContent = 'RÚT LUI THÀNH CÔNG';
        returnTitle.textContent = 'Chiến lợi phẩm đã vào Kho đồ!';
        returnDesc.textContent = 'Các vật phẩm Sử thi & Truyền thuyết đang được niêm phong an toàn tại Kho Chứa Đồ.';
        if (returnGoldLabel) returnGoldLabel.textContent = 'Tổng giá trị mang về:';
        const colors = ['#22c55e', '#3b82f6', '#a855f7', '#f59e0b', '#ef4444'];
        for (let i = 0; i < 10; i++) {
          lootFlyOrbs.push({
            x: 1152 + (Math.random() - 0.5) * 60,
            y: 260 + (Math.random() - 0.5) * 40,
            tx: 610, ty: 410,
            t: -i * 0.12,
            color: colors[i % colors.length]
          });
        }
      } else {
        const isHc = session.gameMode === 'hardcore';
        returnCard.classList.add('is-wipe');
        returnBadge.textContent = isHc ? 'TỬ TRẬN · HARDCORE' : 'TỬ TRẬN · STANDARD';
        returnTitle.textContent = 'Bạn đã gục ngã trong Hầm Ngục';
        returnDesc.textContent = isHc
          ? 'Luật Nghiệt ngã (Hardcore): Bạn đã mất toàn bộ chiến lợi phẩm lẫn trang bị mang theo từ Kho đồ.'
          : 'Luật Tiêu chuẩn (Standard): Bạn mất toàn bộ chiến lợi phẩm nhặt được trong chuyến đi, trang bị gốc vẫn được giữ lại.';
        if (returnGoldLabel) returnGoldLabel.textContent = isHc ? 'Tổng giá trị tổn thất (Hardcore):' : 'Chiến lợi phẩm đánh rơi:';
      }

      if (returnLootList) {
        returnLootList.innerHTML = sampleLoot.map((it) => {
          const rc = (DATA.ECONOMY && DATA.ECONOMY.rarityConfig[it.rarity]) || { color: '#e6edf3', label: it.rarity };
          return `<div class="return-loot-row"><span style="color:${rc.color};font-weight:700;">${it.name}</span><span class="num-tabular">${it.val} Vàng</span></div>`;
        }).join('');
      }

      // Count-up gold animation from 0
      if (returnGoldTotal) {
        const sign = returnParam === 'extract' ? '+' : '-';
        const startTs = performance.now();
        const dur = 750;
        function tickCount(now) {
          const p = Math.min(1, (now - startTs) / dur);
          const eased = 1 - Math.pow(1 - p, 3);
          returnGoldTotal.textContent = `${sign}${Math.round(totalVal * eased)} Vàng`;
          if (p < 1) requestAnimationFrame(tickCount);
        }
        requestAnimationFrame(tickCount);
      }

      document.getElementById('closeReturnBtn')?.addEventListener('click', () => {
        returnOverlay.hidden = true;
      });
    }
  }

  // Rolling 10-second Arena DPS tracker
  const arenaHits = [];
  function recordArenaDamage(dmg) {
    const now = performance.now();
    arenaHits.push({ time: now, dmg });
    updateArenaDps(now);
  }
  function updateArenaDps(now) {
    const cutoff = now - 10000;
    while (arenaHits.length && arenaHits[0].time < cutoff) arenaHits.shift();
    if (!arenaDpsBadge) return;
    if (arenaHits.length === 0) {
      arenaDpsBadge.hidden = true;
      return;
    }
    const total = arenaHits.reduce((acc, h) => acc + h.dmg, 0);
    const spanSec = Math.max(1, (now - arenaHits[0].time) / 1000);
    arenaDpsBadge.hidden = false;
    if (arenaDpsVal) arenaDpsVal.textContent = String(Math.round(total / Math.min(10, spanSec)));
    if (arenaDmgTotal) arenaDmgTotal.textContent = `Tổng 10s: ${total} DMG`;
  }

  if (IS_DEBUG && debugHud) {
    debugHud.hidden = false;
    document.getElementById('debugFastForwardBtn')?.addEventListener('click', () => {
      fastForwardPortalToWarning();
      updatePortalTimerText();
    });
  }

  let displayedGold = state.gold;
  const goldFlyLayer = document.getElementById('goldFlyLayer');

  function spawnFlyingCoins(count = 6) {
    if (!goldFlyLayer || !goldStatPill || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const dst = goldStatPill.getBoundingClientRect();
    const sx = window.innerWidth * 0.5;
    const sy = window.innerHeight * 0.52;
    for (let i = 0; i < count; i++) {
      const dot = document.createElement('span');
      dot.className = 'gold-fly-dot';
      const ox = sx + (Math.random() - 0.5) * 70;
      const oy = sy + (Math.random() - 0.5) * 50;
      dot.style.left = `${ox}px`;
      dot.style.top = `${oy}px`;
      goldFlyLayer.appendChild(dot);
      setTimeout(() => {
        dot.style.transform = `translate(${dst.left + 16 - ox}px, ${dst.top + 8 - oy}px) scale(0.5)`;
        dot.style.opacity = '0.15';
      }, 20 + i * 35);
      setTimeout(() => dot.remove(), 640 + i * 35);
    }
  }

  function updateCurrencyHUD(animate = false) {
    if (hudSteelValue) hudSteelValue.textContent = String(state.stash.steelIngots);
    if (hudDustValue) hudDustValue.textContent = String(state.stash.magicDust);
    if (!animate) {
      displayedGold = state.gold;
      hudGoldValue.textContent = String(state.gold);
      return;
    }
    const from = displayedGold;
    const to = state.gold;
    const startTs = performance.now();
    spawnFlyingCoins(6);
    playSfx('coin');
    function stepGold(now) {
      const p = Math.min(1, (now - startTs) / 360);
      displayedGold = Math.round(from + (to - from) * (1 - Math.pow(1 - p, 3)));
      hudGoldValue.textContent = String(displayedGold);
      if (p < 1) requestAnimationFrame(stepGold);
    }
    requestAnimationFrame(stepGold);
    if (goldStatPill) {
      goldStatPill.classList.remove('is-pop');
      void goldStatPill.offsetWidth;
      goldStatPill.classList.add('is-pop');
    }
  }
  updateCurrencyHUD(false);

  function applyActiveCharacter(charKey) {
    activeCharKey = DATA.CLASS_VISUALS[charKey] ? charKey : 'Valkyrie_1';
    classVis = DATA.CLASS_VISUALS[activeCharKey];
    session.starterClass = activeCharKey;
    if (hudAvatarImg) hudAvatarImg.src = classVis.sprite;
    hudPlayerName.textContent = session.username;
    hudPlayerLevel.textContent = `Lv. ${session.level || 1} · ${classVis.gddClass || classVis.name}`;
    if (hudModeBadge) {
      const isHc = session.gameMode === 'hardcore';
      hudModeBadge.textContent = isHc ? 'Hardcore' : 'Standard';
      hudModeBadge.classList.toggle('mode-pill--hardcore', isHc);
    }
    try {
      const serialized = JSON.stringify(session);
      if (localStorage.getItem(SESSION_KEY)) localStorage.setItem(SESSION_KEY, serialized);
      else sessionStorage.setItem(SESSION_KEY, serialized);
    } catch {}
  }

  applyActiveCharacter(activeCharKey);

  // First-time Controls Popover (collapses to "?" button after first dismiss)
  const CONTROLS_SEEN_KEY = 'rd_controls_seen_v1';
  const controlsHud = document.getElementById('controls-hud');
  const helpToggleBtn = document.getElementById('helpToggleBtn');
  const dismissControlsBtn = document.getElementById('dismissControlsBtn');

  if (controlsHud && helpToggleBtn) {
    const seen = localStorage.getItem(CONTROLS_SEEN_KEY) === '1';
    controlsHud.hidden = seen;
    helpToggleBtn.setAttribute('aria-expanded', String(!seen));

    dismissControlsBtn?.addEventListener('click', () => {
      controlsHud.hidden = true;
      helpToggleBtn.setAttribute('aria-expanded', 'false');
      try { localStorage.setItem(CONTROLS_SEEN_KEY, '1'); } catch {}
    });

    helpToggleBtn.addEventListener('click', () => {
      const open = !controlsHud.hidden;
      controlsHud.hidden = open;
      helpToggleBtn.setAttribute('aria-expanded', String(!open));
      if (open) {
        try { localStorage.setItem(CONTROLS_SEEN_KEY, '1'); } catch {}
      }
    });
  }

  // Audio (muted by default; procedural WebAudio SFX with independent SFX & Ambient volume)
  let sfxEnabled = false;
  let audioCtx = null;
  function playTone(freq, dur = 0.08, type = 'triangle', gainVal = 0.04, channel = 'sfx') {
    if (!sfxEnabled) return;
    const vol = channel === 'ambient' ? (state.ambVolume ?? 0.5) : (state.sfxVolume ?? 0.7);
    if (vol <= 0.01) return;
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
      gain.gain.setValueAtTime(gainVal * vol, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + dur);
    } catch {
      // Ignore
    }
  }

  function playSfx(kind) {
    if (kind === 'panel') { playTone(460, 0.06, 'triangle', 0.045); setTimeout(() => playTone(620, 0.07, 'triangle', 0.035), 40); }
    else if (kind === 'coin') { playTone(880, 0.06, 'sine', 0.05); setTimeout(() => playTone(1320, 0.09, 'sine', 0.045), 55); }
    else if (kind === 'hammer') { playTone(190, 0.1, 'square', 0.055); setTimeout(() => playTone(520, 0.08, 'triangle', 0.04), 35); }
    else if (kind === 'step') { playTone(120 + Math.random() * 25, 0.035, 'triangle', 0.02); }
    else if (kind === 'thunder') { playTone(75, 0.45, 'sawtooth', 0.05, 'ambient'); }
  }

  const hubSfxToggle = document.getElementById('hubSfxToggle');
  const hubSfxIcon = document.getElementById('hubSfxIcon');
  hubSfxToggle.addEventListener('click', () => {
    sfxEnabled = !sfxEnabled;
    hubSfxToggle.setAttribute('aria-pressed', String(sfxEnabled));
    hubSfxIcon.textContent = sfxEnabled ? 'ON' : 'OFF';
    if (sfxEnabled) playTone(520, 0.09);
  });

  // Top-Right Menu & Settings
  const hubMenuBtn = document.getElementById('hubMenuBtn');
  const hubMenuDropdown = document.getElementById('hubMenuDropdown');
  const settingsModal = document.getElementById('settingsModal');
  const seasonModeSelect = document.getElementById('seasonModeSelect');
  const optWeatherToggle = document.getElementById('optWeatherToggle');
  const optLightningToggle = document.getElementById('optLightningToggle');
  const optAmbientAudioToggle = document.getElementById('optAmbientAudioToggle');

  state.seasonMode = state.seasonMode || 'dayCycle';
  if (typeof state.weatherEnabled !== 'boolean') state.weatherEnabled = true;
  if (typeof state.lightningEnabled !== 'boolean') state.lightningEnabled = true;
  if (typeof state.ambientAudio !== 'boolean') state.ambientAudio = false;

  if (seasonModeSelect) seasonModeSelect.value = state.seasonMode;
  if (optWeatherToggle) optWeatherToggle.checked = state.weatherEnabled;
  if (optLightningToggle) optLightningToggle.checked = state.lightningEnabled;
  if (optAmbientAudioToggle) optAmbientAudioToggle.checked = state.ambientAudio;

  hubMenuBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const open = !hubMenuDropdown.hidden;
    hubMenuDropdown.hidden = open;
    hubMenuBtn.setAttribute('aria-expanded', String(!open));
  });
  document.addEventListener('click', () => {
    hubMenuDropdown.hidden = true;
    hubMenuBtn.setAttribute('aria-expanded', 'false');
  });
  document.getElementById('openSettingsBtn').addEventListener('click', () => { settingsModal.hidden = false; });
  document.getElementById('closeSettingsModal').addEventListener('click', () => { settingsModal.hidden = true; });
  settingsModal.addEventListener('click', (e) => { if (e.target === settingsModal) settingsModal.hidden = true; });
  seasonModeSelect?.addEventListener('change', () => { state.seasonMode = seasonModeSelect.value; saveHubState(); });
  optWeatherToggle?.addEventListener('change', () => { state.weatherEnabled = optWeatherToggle.checked; saveHubState(); });
  optLightningToggle?.addEventListener('change', () => { state.lightningEnabled = optLightningToggle.checked; saveHubState(); });
  optAmbientAudioToggle?.addEventListener('change', () => { state.ambientAudio = optAmbientAudioToggle.checked; saveHubState(); });

  const optSfxVolume = document.getElementById('optSfxVolume');
  const optSfxVolVal = document.getElementById('optSfxVolVal');
  const optAmbVolume = document.getElementById('optAmbVolume');
  const optAmbVolVal = document.getElementById('optAmbVolVal');
  if (optSfxVolume) {
    optSfxVolume.value = String(Math.round(state.sfxVolume * 100));
    if (optSfxVolVal) optSfxVolVal.textContent = `${optSfxVolume.value}%`;
    optSfxVolume.addEventListener('input', () => {
      state.sfxVolume = parseInt(optSfxVolume.value, 10) / 100;
      if (optSfxVolVal) optSfxVolVal.textContent = `${optSfxVolume.value}%`;
      saveHubState();
    });
  }
  if (optAmbVolume) {
    optAmbVolume.value = String(Math.round(state.ambVolume * 100));
    if (optAmbVolVal) optAmbVolVal.textContent = `${optAmbVolume.value}%`;
    optAmbVolume.addEventListener('input', () => {
      state.ambVolume = parseInt(optAmbVolume.value, 10) / 100;
      if (optAmbVolVal) optAmbVolVal.textContent = `${optAmbVolume.value}%`;
      saveHubState();
    });
  }

  /* ------------------------------------------------------------------------
     3B. DAY-NIGHT CYCLE, 4 SEASONS, WEATHER & LOW-RES LIGHTING CANVAS
     ------------------------------------------------------------------------ */
  const hudGameClock = document.getElementById('hudGameClock');
  const hudTimeOrb = document.getElementById('hudTimeOrb');
  const hudSeasonWeather = document.getElementById('hudSeasonWeather');

  const SEASON_KEYS = ['spring', 'summer', 'autumn', 'winter'];
  function getDefaultSeason() {
    if (state.seasonMode === 'realMonth') {
      const m = new Date().getMonth(); // 0..11
      if (m >= 2 && m <= 4) return 'spring';
      if (m >= 5 && m <= 7) return 'summer';
      if (m >= 8 && m <= 10) return 'autumn';
      return 'winter';
    }
    const dayIndex = Math.floor(Date.now() / 86400000) % 4;
    return SEASON_KEYS[dayIndex];
  }

  let debugHourOverride = null;
  let debugSeasonOverride = null;
  let debugWeatherOverride = null;
  let timeSpeedMult = 1;
  let simGameHour = ((Date.now() / 1000) % DATA.TIME_CONFIG.realSecondsPerGameDay) / DATA.TIME_CONFIG.realSecondsPerGameDay * 24;
  let activeWeather = 'clear';
  let weatherIntensity = 0;
  let weatherTimer = 45;
  let lightningAlpha = 0;
  let lightningTimer = 18 + Math.random() * 20;

  // Pre-baked offscreen radial stamps (zero per-frame createRadialGradient allocations -> higher FPS!)
  const warmGlowStamp = document.createElement('canvas');
  warmGlowStamp.width = 128; warmGlowStamp.height = 128;
  const wgCtx = warmGlowStamp.getContext('2d');
  const wgg = wgCtx.createRadialGradient(64, 64, 6, 64, 64, 64);
  wgg.addColorStop(0, 'rgba(251, 146, 60, 0.44)');
  wgg.addColorStop(1, 'rgba(251, 146, 60, 0)');
  wgCtx.fillStyle = wgg;
  wgCtx.fillRect(0, 0, 128, 128);

  const lightPunchStamp = document.createElement('canvas');
  lightPunchStamp.width = 128; lightPunchStamp.height = 128;
  const lpCtx = lightPunchStamp.getContext('2d');
  const lpg = lpCtx.createRadialGradient(64, 64, 6, 64, 64, 64);
  lpg.addColorStop(0, 'rgba(0,0,0,1)');
  lpg.addColorStop(1, 'rgba(0,0,0,0)');
  lpCtx.fillStyle = lpg;
  lpCtx.fillRect(0, 0, 128, 128);

  // Offscreen low-res lighting canvas (1/4 resolution for high FPS)
  const lightCanvas = document.createElement('canvas');
  const lightCtx = lightCanvas.getContext('2d');

  // Fixed Particle Pool (<= 360 particles, reduced 70% if reduced motion)
  const prefersReducedInit = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const POOL_MAX = prefersReducedInit ? 100 : 360;
  const weatherPool = Array.from({ length: POOL_MAX }, () => ({
    x: Math.random() * DATA.WORLD.width,
    y: Math.random() * DATA.WORLD.height,
    vx: 0, vy: 0, size: 2, phase: Math.random() * Math.PI * 2, life: Math.random()
  }));
  const rainRipples = [];
  const snowFootprints = [];

  if (IS_DEBUG) {
    const hourSlider = document.getElementById('debugHourSlider');
    const hourVal = document.getElementById('debugHourVal');
    const seasonSel = document.getElementById('debugSeasonSelect');
    const weatherSel = document.getElementById('debugWeatherSelect');
    const speedBtn = document.getElementById('debugSpeedBtn');

    if (hourSlider) {
      hourSlider.value = simGameHour.toFixed(2);
      hourVal.textContent = formatGameHour(simGameHour);
      hourSlider.addEventListener('input', () => {
        debugHourOverride = parseFloat(hourSlider.value);
        simGameHour = debugHourOverride;
        hourVal.textContent = formatGameHour(simGameHour);
      });
    }
    if (seasonSel) {
      seasonSel.value = getDefaultSeason();
      seasonSel.addEventListener('change', () => {
        debugSeasonOverride = seasonSel.value;
      });
    }
    if (weatherSel) {
      weatherSel.addEventListener('change', () => {
        debugWeatherOverride = weatherSel.value;
        activeWeather = weatherSel.value;
        weatherIntensity = activeWeather === 'clear' ? 0 : 1;
      });
    }
    speedBtn?.addEventListener('click', () => {
      timeSpeedMult = timeSpeedMult === 1 ? 10 : 1;
      debugHourOverride = null;
      speedBtn.setAttribute('aria-pressed', String(timeSpeedMult === 10));
      speedBtn.textContent = timeSpeedMult === 10 ? 'Tua ×10 (ON)' : 'Tua ×10';
    });
  }

  function formatGameHour(h) {
    const hh = Math.floor(((h % 24) + 24) % 24);
    const mm = Math.floor((h - Math.floor(h)) * 60);
    return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  }

  function getCurrentSeason() {
    return DATA.SEASONS[debugSeasonOverride || getDefaultSeason()] || DATA.SEASONS.spring;
  }

  function isNightHour(h) {
    return h >= 19.5 || h < 5;
  }

  function getStationNpcPos(st, hour) {
    if (!st.npc) return null;
    if (st.npc.nightOnly && !isNightHour(hour)) return null; // Black Market Merchant only at night!
    if (st.npc.nightPos && isNightHour(hour)) return { x: st.npc.nightPos.x, y: st.npc.nightPos.y, atTavern: true };
    return { x: st.x + (st.npc.xOffset || 0), y: st.y + (st.npc.yOffset || 72), atTavern: false };
  }

  /* ------------------------------------------------------------------------
     3C. BOTTOM NPC DIALOGUE BOX (Typewriter + 3 Choices + Camera Zoom)
     ------------------------------------------------------------------------ */
  const dialogueBox = document.getElementById('dialogueBox');
  const dialoguePortrait = document.getElementById('dialoguePortrait');
  const dialogueNpcName = document.getElementById('dialogueNpcName');
  const dialogueText = document.getElementById('dialogueText');
  const dialogueChoices = document.getElementById('dialogueChoices');
  const dialogueCloseBtn = document.getElementById('dialogueCloseBtn');

  let activeDialogueStation = null;
  let typewriterTimer = null;
  let camZoom = 1;
  let targetZoom = 1;
  const lastQuoteIdx = {};

  function openNpcDialogue(st) {
    if (!st || !st.npc || !dialogueBox) {
      if (st) openStationModal(st);
      return;
    }
    activeDialogueStation = st;
    targetZoom = 1.12;
    keys.up = keys.down = keys.left = keys.right = false;

    const roleMap = { blacksmith: 'npc-blacksmith', jeweler: 'npc-jeweler', sage: 'npc-sage', warlord: 'npc-warlord', merchant: 'npc-merchant', innkeeper: 'npc-innkeeper' };
    dialoguePortrait.className = `npc-portrait-frame ${roleMap[st.npc.role] || 'npc-blacksmith'}`;
    dialogueNpcName.textContent = st.npc.name;
    dialogueBox.hidden = false;

    showNextQuote(st);

    dialogueChoices.innerHTML = `
      <button type="button" class="btn-sm" id="dlgActionBtn">${st.npc.actionLabel || 'Mở dịch vụ'}</button>
      <button type="button" class="btn-sm btn-sm--ghost" id="dlgChatBtn">Hỏi chuyện</button>
      <button type="button" class="btn-sm btn-sm--ghost" id="dlgByeBtn">Tạm biệt</button>`;

    document.getElementById('dlgActionBtn').addEventListener('click', () => {
      const target = activeDialogueStation;
      closeNpcDialogue();
      if (target) openStationModal(target);
    });
    document.getElementById('dlgChatBtn').addEventListener('click', () => showNextQuote(st));
    document.getElementById('dlgByeBtn').addEventListener('click', closeNpcDialogue);
    playTone(500, 0.06);
  }

  function showNextQuote(st) {
    let lastRun = null;
    try { lastRun = localStorage.getItem('rd_last_run_result'); } catch {}
    const returnPool = (lastRun && DATA.RETURN_QUOTES && DATA.RETURN_QUOTES[lastRun]) ? DATA.RETURN_QUOTES[lastRun] : [];
    const baseQuotes = st.npc.quotes || ['Chào mạo hiểm giả!'];
    const quotes = returnPool.length > 0 ? [...returnPool, ...baseQuotes] : baseQuotes;
    let idx = Math.floor(Math.random() * quotes.length);
    if (quotes.length > 1 && idx === lastQuoteIdx[st.id]) idx = (idx + 1) % quotes.length;
    lastQuoteIdx[st.id] = idx;
    const full = quotes[idx];
    if (typewriterTimer) clearInterval(typewriterTimer);
    dialogueText.textContent = '';
    let i = 0;
    typewriterTimer = setInterval(() => {
      i += 2;
      dialogueText.textContent = full.slice(0, i);
      if (i >= full.length) {
        clearInterval(typewriterTimer);
        typewriterTimer = null;
      }
    }, 18);
  }

  function closeNpcDialogue() {
    if (typewriterTimer) { clearInterval(typewriterTimer); typewriterTimer = null; }
    activeDialogueStation = null;
    targetZoom = 1;
    if (dialogueBox) dialogueBox.hidden = true;
  }

  dialogueCloseBtn?.addEventListener('click', closeNpcDialogue);
  document.getElementById('hubLogoutBtn').addEventListener('click', () => {
    try { sessionStorage.removeItem(SESSION_KEY); localStorage.removeItem(SESSION_KEY); } catch {}
    window.location.href = 'index.html';
  });

  /* ------------------------------------------------------------------------
     4. OFFSCREEN TOP-DOWN SPRITE ATLAS (Stone Floor, Grass, Trees, Bushes)
     ------------------------------------------------------------------------ */
  const ATLAS = {};
  const atlasCanvas = document.createElement('canvas');
  atlasCanvas.width = 512;
  atlasCanvas.height = 256;
  const actx = atlasCanvas.getContext('2d');

  function buildTopDownAtlas() {
    function reg(name, x, y, w, h, fn) {
      ATLAS[name] = { x, y, w, h };
      actx.save();
      actx.translate(x, y);
      fn(actx, w, h);
      actx.restore();
    }

    // 1. HyKin-style Dark Slate Cobblestone Tile (64x64)
    reg('floor_stone', 0, 0, 64, 64, (c) => {
      c.fillStyle = '#3b4252';
      c.fillRect(0, 0, 64, 64);
      const bricks = [
        [2, 2, 28, 18], [33, 2, 29, 18],
        [2, 23, 18, 18], [23, 23, 24, 18], [50, 23, 12, 18],
        [2, 44, 30, 18], [35, 44, 27, 18]
      ];
      bricks.forEach(([bx, by, bw, bh], i) => {
        c.fillStyle = i % 2 === 0 ? '#4b5563' : '#525d6e';
        c.fillRect(bx, by, bw, bh);
        c.fillStyle = 'rgba(255,255,255,0.06)';
        c.fillRect(bx, by, bw, 3);
        c.strokeStyle = '#1f2430';
        c.lineWidth = 2;
        c.strokeRect(bx, by, bw, bh);
      });
    });

    // 2. Top-Down Meadow Grass Tile (64x64)
    reg('floor_grass', 64, 0, 64, 64, (c) => {
      c.fillStyle = '#243b2c';
      c.fillRect(0, 0, 64, 64);
      c.fillStyle = '#2d4a36';
      [[8, 10], [36, 18], [18, 42], [48, 48], [28, 30]].forEach(([gx, gy]) => {
        c.fillRect(gx, gy, 6, 4);
      });
    });

    // 3. Top-Down Tree (96x96)
    reg('prop_tree', 128, 0, 96, 96, (c) => {
      // Drop shadow
      c.fillStyle = 'rgba(0,0,0,0.4)';
      c.beginPath();
      c.ellipse(50, 74, 34, 18, 0, 0, Math.PI * 2);
      c.fill();
      // Trunk
      c.fillStyle = '#5c3a21';
      c.fillRect(42, 54, 12, 22);
      // Layered pixel-cartoon canopy
      const puffs = [[48, 44, 30, '#1e4d2b'], [34, 48, 20, '#276336'], [62, 48, 20, '#276336'], [48, 34, 22, '#357a44'], [44, 28, 10, '#4ca35d']];
      puffs.forEach(([px, py, r, col]) => {
        c.fillStyle = col;
        c.beginPath();
        c.arc(px, py, r, 0, Math.PI * 2);
        c.fill();
      });
    });

    // 4. Top-Down Bush (48x48)
    reg('prop_bush', 224, 0, 48, 48, (c) => {
      c.fillStyle = 'rgba(0,0,0,0.35)';
      c.beginPath();
      c.ellipse(24, 36, 18, 8, 0, 0, Math.PI * 2);
      c.fill();
      [[24, 24, 15, '#255c33'], [15, 27, 10, '#2f7340'], [33, 27, 10, '#2f7340'], [24, 19, 9, '#449956']].forEach(([bx, by, r, col]) => {
        c.fillStyle = col;
        c.beginPath();
        c.arc(bx, by, r, 0, Math.PI * 2);
        c.fill();
      });
    });
  }
  buildTopDownAtlas();

  function drawAtlas(c, key, dx, dy) {
    const r = ATLAS[key];
    if (!r) return;
    c.drawImage(atlasCanvas, r.x, r.y, r.w, r.h, Math.round(dx), Math.round(dy), r.w, r.h);
  }

  /* ------------------------------------------------------------------------
     5. PORTAL SCHEDULE (Every 5 min, open 60s, 10s warning)
     ------------------------------------------------------------------------ */
  let portalTimeOffsetSec = 0;
  let queuedForPortal = false;
  let selectedTier = 'tier1';
  let selectedParty = 'Solo';
  let enteringDungeon = false;
  let lastWarningSec = -1;

  function getPortalStatus() {
    const cycle = DATA.PORTAL_SCHEDULE.cycleSeconds;
    const openDur = DATA.PORTAL_SCHEDULE.openDurationSeconds;
    const warnSec = DATA.PORTAL_SCHEDULE.warningSeconds;
    const nowSec = Math.floor(Date.now() / 1000) + portalTimeOffsetSec;
    const pos = ((nowSec % cycle) + cycle) % cycle;
    const closedDur = cycle - openDur;
    if (pos >= closedDur) {
      return { isOpen: true, isWarning: false, remaining: cycle - pos };
    }
    const rem = closedDur - pos;
    return { isOpen: false, isWarning: rem <= warnSec, remaining: rem };
  }

  function formatMMSS(sec) {
    return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
  }

  function fastForwardPortalToWarning() {
    const cycle = DATA.PORTAL_SCHEDULE.cycleSeconds;
    const closedDur = cycle - DATA.PORTAL_SCHEDULE.openDurationSeconds;
    const nowSec = Math.floor(Date.now() / 1000) + portalTimeOffsetSec;
    const pos = ((nowSec % cycle) + cycle) % cycle;
    portalTimeOffsetSec += (closedDur - 12 - pos + cycle) % cycle;
  }

  let openStationId = null;

  function updatePortalTimerText() {
    const pStatus = getPortalStatus();
    if (hudPortalTimer) {
      hudPortalTimer.textContent = pStatus.isOpen
        ? `ĐANG MỞ ${formatMMSS(pStatus.remaining)}`
        : `Mở sau ${formatMMSS(pStatus.remaining)}`;
    }
    if (minimapPortalTimer) {
      minimapPortalTimer.textContent = pStatus.isOpen
        ? `MỞ ${formatMMSS(pStatus.remaining)}`
        : formatMMSS(pStatus.remaining);
    }
    if (openStationId === 'portal') {
      const tm = document.getElementById('portalModalTimer');
      if (tm) {
        tm.textContent = pStatus.isOpen
          ? `ĐANG MỞ ${formatMMSS(pStatus.remaining)}`
          : `Mở sau ${formatMMSS(pStatus.remaining)}`;
      }
    }
    return pStatus;
  }

  // Immediately populate portal countdown on script load (never "--:--")
  updatePortalTimerText();

  /* ------------------------------------------------------------------------
     6. TOP-DOWN PLAYER, DUMMIES, TOWNSFOLK & INPUT
     ------------------------------------------------------------------------ */
  const canvas = document.getElementById('marketCanvas');
  const ctx = canvas.getContext('2d');
  const minimapCanvas = document.getElementById('minimap-canvas');
  const mCtx = minimapCanvas ? minimapCanvas.getContext('2d') : null;

  let viewW = window.innerWidth;
  let viewH = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  function resizeCanvas() {
    viewW = window.innerWidth;
    viewH = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(viewW * dpr);
    canvas.height = Math.floor(viewH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // Low-res lighting canvas (1/4 size for 60fps performance)
    lightCanvas.width = Math.max(1, Math.ceil(viewW / 4));
    lightCanvas.height = Math.max(1, Math.ceil(viewH / 4));
  }
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);

  // Courtyard inner playable bounds matching bg-town-topdown.jpg walls
  const COURT = { minX: 210, maxX: 2090, minY: 195, maxY: 1120 };

  const player = {
    x: 1152,
    y: 745,
    vx: 0,
    vy: 0,
    facing: 1,
    walkPhase: 0,
    stepTimer: 0,
    attackTimer: 0
  };

  let camX = player.x - viewW / 2;
  let camY = player.y - viewH / 2;
  let nearestStation = null;
  let activeSpeech = null;
  // Solid 2D AABB vs Circle (Player Foot Hitbox) Sliding Collision — includes NPC foot hitboxes!
  const PLAYER_RADIUS = 18;
  const PLAYER_FOOT_Y = 16;

  function circleIntersectsRect(cx, cy, radius, rx, ry, rw, rh) {
    const closestX = Math.max(rx, Math.min(cx, rx + rw));
    const closestY = Math.max(ry, Math.min(cy, ry + rh));
    const dx = cx - closestX;
    const dy = cy - closestY;
    return dx * dx + dy * dy < radius * radius;
  }

  function collidesAt(px, py, ignoreNpcs = false) {
    const fx = px;
    const fy = py + PLAYER_FOOT_Y;
    if (fx - PLAYER_RADIUS < COURT.minX || fx + PLAYER_RADIUS > COURT.maxX) return true;
    if (fy - PLAYER_RADIUS < COURT.minY || fy + PLAYER_RADIUS > COURT.maxY) return true;

    const colliders = DATA.COLLIDERS || [];
    for (let i = 0; i < colliders.length; i++) {
      const r = colliders[i];
      if (circleIntersectsRect(fx, fy, PLAYER_RADIUS, r.x, r.y, r.w, r.h)) return true;
    }

    // Station NPC solid foot hitboxes (dynamic: respects night schedules & night-only Black Market)
    if (!ignoreNpcs) {
      for (let i = 0; i < DATA.STATIONS.length; i++) {
        const st = DATA.STATIONS[i];
        if (!st.npc) continue;
        const npcPos = getStationNpcPos(st, simGameHour);
        if (!npcPos) continue;
        if (circleIntersectsRect(fx, fy, PLAYER_RADIUS, npcPos.x - 14, npcPos.y + 4, 28, 18)) return true;
      }
    }
    return false;
  }

  function movePlayerSliding(dx, dy) {
    // Sub-step large moves (like Shift dash) so player can never tunnel through thin fences
    const dist = Math.hypot(dx, dy);
    const steps = Math.max(1, Math.ceil(dist / 10));
    const sx = dx / steps;
    const sy = dy / steps;

    for (let s = 0; s < steps; s++) {
      if (sx !== 0 && !collidesAt(player.x + sx, player.y)) {
        player.x += sx;
      }
      if (sy !== 0 && !collidesAt(player.x, player.y + sy)) {
        player.y += sy;
      }
    }
  }

  const floatingTexts = [];
  const sparks = [];
  const footDust = [];
  const fireflies = Array.from({ length: 22 }, () => ({
    x: COURT.minX + Math.random() * (COURT.maxX - COURT.minX),
    y: COURT.minY + Math.random() * (COURT.maxY - COURT.minY),
    phase: Math.random() * Math.PI * 2,
    vx: (Math.random() - 0.5) * 16,
    vy: (Math.random() - 0.5) * 12
  }));

  const dummies = DATA.TRAINING_DUMMIES.map((d) => ({ ...d }));
  const townsfolk = DATA.TOWNSFOLK.map((f) => ({ ...f }));

  const keys = { up: false, down: false, left: false, right: false };

  function performAttack() {
    if (player.attackTimer > 0) return;
    player.attackTimer = 0.24;
    playTone(360, 0.06, 'sawtooth', 0.03);

    // Hit training dummies if in range
    const range = classVis.type === 'ranged' ? 240 : 120;
    for (const d of dummies) {
      const dist = Math.hypot(d.x - player.x, d.y - player.y);
      if (dist <= range) {
        const isCrit = Math.random() < 0.25;
        const dmg = Math.round(classVis.dmg * (isCrit ? 1.6 : 1));
        d.shake = 0.25;
        floatingTexts.push({
          x: d.x + (Math.random() - 0.5) * 20,
          y: d.y - 36,
          text: isCrit ? `${dmg}! CRIT` : `-${dmg}`,
          color: isCrit ? '#fbbf24' : '#f87171',
          life: 0.9
        });
        recordArenaDamage(dmg);
        playTone(isCrit ? 680 : 480, 0.08);
      }
    }
  }

  window.addEventListener('keydown', (e) => {
    if (activeDialogueStation) {
      if (e.key === 'Escape' || e.key === '3') closeNpcDialogue();
      else if (e.key === '1' || e.key === 'Enter') document.getElementById('dlgActionBtn')?.click();
      else if (e.key === '2') document.getElementById('dlgChatBtn')?.click();
      return;
    }
    if (!stationModal.hidden || !settingsModal.hidden || enteringDungeon) {
      if (e.key === 'Escape') {
        closeStationModal();
        settingsModal.hidden = true;
      }
      return;
    }
    const k = e.key.toLowerCase();
    if (k === 'w' || e.key === 'ArrowUp') keys.up = true;
    if (k === 's' || e.key === 'ArrowDown') keys.down = true;
    if (k === 'a' || e.key === 'ArrowLeft') keys.left = true;
    if (k === 'd' || e.key === 'ArrowRight') keys.right = true;
    if (k === 'j') performAttack();
    if (k === 'e') {
      // Toggle ready if standing on one of the 4 North Portal pads
      for (let i = 0; i < PORTAL_PADS.length; i++) {
        if (Math.hypot(player.x - PORTAL_PADS[i].x, player.y - PORTAL_PADS[i].y) < 36) {
          PORTAL_PADS[i].ready = !PORTAL_PADS[i].ready;
          playTone(PORTAL_PADS[i].ready ? 640 : 380, 0.08);
          return;
        }
      }
      if (nearestStation) {
        if (nearestStation.npc) openNpcDialogue(nearestStation);
        else openStationModal(nearestStation);
      }
    }
  });

  window.addEventListener('keyup', (e) => {
    const k = e.key.toLowerCase();
    if (k === 'w' || e.key === 'ArrowUp') keys.up = false;
    if (k === 's' || e.key === 'ArrowDown') keys.down = false;
    if (k === 'a' || e.key === 'ArrowLeft') keys.left = false;
    if (k === 'd' || e.key === 'ArrowRight') keys.right = false;
  });

  // Mobile 4-way D-Pad
  const touchInteract = document.getElementById('touchInteract');
  function bindTouch(id, key) {
    const el = document.getElementById(id);
    if (!el) return;
    const on = (e) => { e.preventDefault(); keys[key] = true; };
    const off = (e) => { e.preventDefault(); keys[key] = false; };
    el.addEventListener('pointerdown', on);
    el.addEventListener('pointerup', off);
    el.addEventListener('pointerleave', off);
    el.addEventListener('pointercancel', off);
  }
  bindTouch('touchUp', 'up');
  bindTouch('touchDown', 'down');
  bindTouch('touchLeft', 'left');
  bindTouch('touchRight', 'right');
  touchInteract.addEventListener('click', () => {
    if (!nearestStation) return;
    if (nearestStation.npc) openNpcDialogue(nearestStation);
    else openStationModal(nearestStation);
  });

  // Canvas Click: click portal pad to ready, click NPC/station to open dialogue, click dummy to attack
  canvas.addEventListener('click', (e) => {
    if (activeDialogueStation || !stationModal.hidden || !settingsModal.hidden || enteringDungeon) return;
    const rect = canvas.getBoundingClientRect();
    const wx = e.clientX - rect.left + camX;
    const wy = e.clientY - rect.top + camY;

    // Check 4 Portal Ready Pads
    for (let i = 0; i < PORTAL_PADS.length; i++) {
      if (Math.hypot(wx - PORTAL_PADS[i].x, wy - PORTAL_PADS[i].y) < 28) {
        PORTAL_PADS[i].ready = !PORTAL_PADS[i].ready;
        playTone(PORTAL_PADS[i].ready ? 640 : 380, 0.08);
        return;
      }
    }
    // Check training dummies
    for (const d of dummies) {
      if (Math.hypot(wx - d.x, wy - d.y) < 42) {
        performAttack();
        return;
      }
    }
    // Check visible NPCs first (handles night schedules like Bram at Tavern & Vex at night)
    for (const st of DATA.STATIONS) {
      if (!st.npc) continue;
      const npcPos = getStationNpcPos(st, simGameHour);
      if (!npcPos) continue;
      if (Math.hypot(wx - npcPos.x, wy - (npcPos.y - 14)) < 44) {
        openNpcDialogue(st);
        return;
      }
    }
    // Check stations (buildings & portal)
    for (const st of DATA.STATIONS) {
      if (Math.abs(wx - st.x) < st.w * 0.5 && Math.abs(wy - st.y) < st.h * 0.5) {
        if (st.npc && !getStationNpcPos(st, simGameHour)) {
          activeSpeech = { x: st.x, y: st.y - 36, text: 'Chợ Đen chỉ mở cửa vào ban đêm (19:30–05:00)!', timer: 3.2 };
          return;
        }
        if (st.npc) openNpcDialogue(st);
        else openStationModal(st);
        return;
      }
    }
    performAttack();
  });

  /* ------------------------------------------------------------------------
     7. STATION MODALS (Stash, Blacksmith, Sage Skill Book, Arena, Market, Portal)
     ------------------------------------------------------------------------ */
  const stationModal = document.getElementById('stationModal');
  const stationModalTitle = document.getElementById('stationModalTitle');
  const stationModalSub = document.getElementById('stationModalSub');
  const stationModalBody = document.getElementById('stationModalBody');
  let currentSubTab = 'general';
  let auctionFilter = 'all';

  const stationNpcPortrait = document.getElementById('stationNpcPortrait');
  const itemTooltip = document.getElementById('itemTooltip');
  let stashFilter = 'all';

  function hideItemTooltip() {
    if (itemTooltip) itemTooltip.hidden = true;
  }

  function showItemTooltip(item, ev) {
    if (!itemTooltip || !item) return;
    const rc = (DATA.ECONOMY && DATA.ECONOMY.rarityConfig[item.rarity]) || { label: item.rarity, color: '#e6edf3' };
    const ip = item.itemPower || DATA.calcItemPower(item.tier || 1, item.rarity, item.level || 1);
    const val = item.value || item.buyout || DATA.calcItemPrice(item.tier || 1, item.rarity, item.level || 1);
    const eq = state.equipped && state.equipped.weapon;

    let cmpHtml = '';
    if (eq && item.slot === 'weapon' && eq.id !== item.id) {
      const eqIp = eq.itemPower || DATA.calcItemPower(eq.tier || 1, eq.rarity, eq.level || 1);
      const dIp = ip - eqIp;
      const dAtk = (item.atk || 0) - (eq.atk || 0);
      const fmtDelta = (d, unit) => d > 0 ? `<span class="cmp-up">▲ +${d} ${unit}</span>`
        : (d < 0 ? `<span class="cmp-down">▼ ${d} ${unit}</span>` : `<span class="cmp-eq">= 0 ${unit}</span>`);
      cmpHtml = `<div class="item-tooltip__cmp">So với đang mang: ${fmtDelta(dIp, 'IP')} ${fmtDelta(dAtk, 'ATK')}</div>`;
    }

    const affixes = (item.affixes && item.affixes.length) ? item.affixes : (item.affix ? [item.affix] : (item.stats ? [item.stats] : []));
    itemTooltip.style.borderColor = rc.color;
    itemTooltip.innerHTML = `
      <div class="item-tooltip__head">
        <div>
          <span class="item-tooltip__name" style="color:${rc.color};">${item.name}${item.level ? ` (+${item.level})` : ''}</span>
          <span class="item-tooltip__type">${rc.label} · ${item.type || 'Trang bị'}</span>
        </div>
        <span class="item-tooltip__ip">IP ${ip}</span>
      </div>
      ${cmpHtml}
      <ul class="item-tooltip__affixes">
        ${item.atk ? `<li><strong>Sát thương: ${item.atk} ATK</strong></li>` : ''}
        ${affixes.map((a) => `<li class="${/Nội tại|Kích hoạt/i.test(a) ? 'is-special' : ''}">• ${a}</li>`).join('')}
      </ul>
      <div class="item-tooltip__foot">
        <span>Giá trị chuẩn</span>
        <strong style="color:#fbbf24;">${val} Vàng</strong>
      </div>`;
    itemTooltip.hidden = false;
    moveItemTooltip(ev);
  }

  function moveItemTooltip(ev) {
    if (!itemTooltip || itemTooltip.hidden || !ev) return;
    const x = Math.min(window.innerWidth - 296, ev.clientX + 16);
    const y = Math.min(window.innerHeight - itemTooltip.offsetHeight - 14, ev.clientY + 14);
    itemTooltip.style.left = `${Math.max(10, x)}px`;
    itemTooltip.style.top = `${Math.max(10, y)}px`;
  }

  function bindTooltipTargets(itemsById) {
    stationModalBody.querySelectorAll('[data-tip-id]').forEach((el) => {
      const itm = itemsById[el.dataset.tipId];
      if (!itm) return;
      el.addEventListener('mouseenter', (e) => showItemTooltip(itm, e));
      el.addEventListener('mousemove', moveItemTooltip);
      el.addEventListener('mouseleave', hideItemTooltip);
    });
  }

  function openStationModal(st) {
    openStationId = st.id;
    if (st.id === 'blacksmith') currentSubTab = 'salvage';
    else if (st.id === 'tavern') currentSubTab = 'buffs';
    else currentSubTab = 'general';

    stationModalTitle.textContent = st.name;
    stationModalSub.textContent = st.subtitle;

    // Show bespoke RPG NPC portrait in modal header (exact match per NPC role!)
    if (stationNpcPortrait) {
      const roleMap = { blacksmith: 'npc-blacksmith', jeweler: 'npc-jeweler', sage: 'npc-sage', warlord: 'npc-warlord', merchant: 'npc-merchant', innkeeper: 'npc-innkeeper' };
      const cls = st.npc && roleMap[st.npc.role];
      if (cls) {
        stationNpcPortrait.className = `npc-portrait-frame ${cls}`;
        stationNpcPortrait.hidden = false;
      } else {
        stationNpcPortrait.hidden = true;
      }
    }

    stationModal.hidden = false;
    keys.up = keys.down = keys.left = keys.right = false;
    playSfx('panel');
    renderStationContent();
  }

  function closeStationModal() {
    hideItemTooltip();
    stationModal.hidden = true;
    openStationId = null;
  }

  document.getElementById('closeStationModal').addEventListener('click', closeStationModal);
  stationModal.addEventListener('click', (e) => { if (e.target === stationModal) closeStationModal(); });

  function renderStationContent(msg = '') {
    if (!openStationId) return;
    if (openStationId === 'stash') renderStashUI(msg);
    else if (openStationId === 'blacksmith') renderBlacksmithUI(msg);
    else if (openStationId === 'sage') renderSageBookUI();
    else if (openStationId === 'arena') renderArenaUI(msg);
    else if (openStationId === 'market') renderAuctionOnlyUI(msg);
    else if (openStationId === 'tavern') renderTavernAndSwitchUI(msg);
    else if (openStationId === 'portal') renderPortalUI(msg);
  }

  // (1) STASH & JEWELER (Tarkov Drag-and-Drop + Filter + Sort + 7-Step Upgrade Curve + Equip Compare)
  function renderStashUI(msg) {
    hideItemTooltip();
    const s = state.stash;
    const used = s.general.length;
    const curve = DATA.ECONOMY.stashUpgradeCurve;
    const nextUp = curve.find((c) => c.toCap > s.capacity) || null;
    const canUpgrade = nextUp && state.gold >= nextUp.cost;
    const eq = state.equipped && state.equipped.weapon;

    let html = `
      <div class="hub-bar-row">
        <span>Kho Trạm Gác: <strong class="num-tabular">${used} / ${s.capacity} ô</strong> (Tối đa ${s.maxCapacity} ô)</span>
        <button type="button" class="btn-sm" id="upgradeStashBtn" ${canUpgrade ? '' : 'disabled'}>
          ${!nextUp ? 'Đã tối đa 200 ô' : `Mở lên ${nextUp.toCap} ô (${nextUp.cost} Vàng)`}
        </button>
      </div>
      ${eq ? `<div class="hub-bar-row" style="font-size:12px;background:rgba(251,191,36,0.06);">
        <span>Đang trang bị: <strong style="color:${DATA.ECONOMY.rarityConfig[eq.rarity]?.color || '#fbbf24'}">${eq.name}</strong> (IP ${eq.itemPower || 100} · ${eq.atk} ATK)</span>
        <span style="color:#9ca3af;">Hover ô để so sánh ▲/▼ · Kéo thả để xếp ô</span>
      </div>` : ''}
      <div class="hub-tabs">
        <button type="button" class="hub-tab ${currentSubTab === 'general' ? 'is-active' : ''}" data-subtab="general">Vũ khí &amp; Đồ (${used})</button>
        <button type="button" class="hub-tab ${currentSubTab === 'potions' ? 'is-active' : ''}" data-subtab="potions">Bình dược liệu (${s.potions.length})</button>
        <button type="button" class="hub-tab ${currentSubTab === 'gems' ? 'is-active' : ''}" data-subtab="gems">Đá quý (${s.gems.length})</button>
      </div>`;

    const tipMap = {};
    if (currentSubTab === 'general') {
      html += `
        <div class="hub-bar-row" style="gap:6px;flex-wrap:wrap;">
          <div style="display:flex;gap:4px;flex-wrap:wrap;">
            ${[['all', 'Tất cả'], ['uncommon', 'Lục'], ['rare', 'Lam'], ['epic', 'Tím'], ['legendary', 'Cam'], ['mythic', 'Đỏ']].map(([k, l]) =>
              `<button type="button" class="btn-sm ${stashFilter === k ? '' : 'btn-sm--ghost'}" data-sfilter="${k}">${l}</button>`
            ).join('')}
          </div>
          <button type="button" class="btn-sm btn-sm--ghost" id="sortStashBtn">Sắp xếp (IP ↓)</button>
        </div>`;

      const filtered = s.general.filter((it) => stashFilter === 'all' || it.rarity === stashFilter);
      const slots = [];
      for (let i = 0; i < Math.min(15, s.capacity); i++) {
        const itm = filtered[i];
        if (itm) {
          tipMap[itm.id] = itm;
          const ip = itm.itemPower || DATA.calcItemPower(itm.tier || 1, itm.rarity, itm.level || 1);
          slots.push(`
            <div class="stash-slot stash-slot--filled rarity-frame-${itm.rarity}" draggable="true" data-slot-idx="${i}" data-item-id="${itm.id}" data-tip-id="${itm.id}">
              ${weaponSVG(itm.icon)}
              <span>${itm.name}</span>
              <small class="num-tabular">IP ${ip} · ${itm.atk} ATK</small>
              <button type="button" class="stash-slot-equip" data-equip-id="${itm.id}">Trang bị</button>
            </div>`);
        } else {
          slots.push(`<div class="stash-slot" data-slot-idx="${i}">Trống</div>`);
        }
      }
      html += `<div class="stash-grid">${slots.join('')}</div>`;
    } else if (currentSubTab === 'potions') {
      html += `<div class="hub-list">${s.potions.map((p) => `<div class="hub-item-card"><div class="hub-item-left"><div class="weapon-icon-32 rarity-frame-uncommon">${pixelIcon(p.icon || 'potion_hp')}</div><div><span class="hub-item-name">${p.name}</span><span class="hub-item-meta">${p.desc}</span></div></div><strong class="num-tabular">×${p.qty}</strong></div>`).join('')}</div>`;
    } else {
      html += `<div class="hub-list">${s.gems.map((g) => `<div class="hub-item-card"><div class="hub-item-left"><div class="weapon-icon-32 rarity-frame-rare">${pixelIcon(g.icon || 'gem_ruby')}</div><div><span class="hub-item-name">${g.name}</span><span class="hub-item-meta">${g.desc}</span></div></div><strong class="num-tabular">×${g.qty}</strong></div>`).join('')}</div>`;
    }
    html += `<p class="hub-feedback">${msg}</p>`;
    stationModalBody.innerHTML = html;

    bindTooltipTargets(tipMap);

    stationModalBody.querySelectorAll('[data-subtab]').forEach((b) => {
      b.addEventListener('click', () => { currentSubTab = b.dataset.subtab; renderStashUI(''); });
    });
    stationModalBody.querySelectorAll('[data-sfilter]').forEach((b) => {
      b.addEventListener('click', () => { stashFilter = b.dataset.sfilter; renderStashUI(''); });
    });
    document.getElementById('sortStashBtn')?.addEventListener('click', () => {
      s.general.sort((a, b) => (b.itemPower || b.atk || 0) - (a.itemPower || a.atk || 0));
      saveHubState();
      playSfx('panel');
      renderStashUI('Đã sắp xếp Kho theo Item Power giảm dần.');
    });

    // Equip weapon swap (for live ▲/▼ tooltip comparison)
    stationModalBody.querySelectorAll('[data-equip-id]').forEach((b) => {
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        const idx = s.general.findIndex((x) => x.id === b.dataset.equipId);
        if (idx === -1) return;
        const picked = s.general[idx];
        const prev = state.equipped.weapon;
        state.equipped.weapon = picked;
        if (prev) s.general[idx] = prev;
        else s.general.splice(idx, 1);
        saveHubState();
        playSfx('panel');
        renderStashUI(`Đã trang bị "${picked.name}"!`);
      });
    });

    // Tarkov-style Drag & Drop reordering inside Stash Grid
    let draggedId = null;
    stationModalBody.querySelectorAll('.stash-slot').forEach((slotEl) => {
      slotEl.addEventListener('dragstart', (e) => {
        draggedId = slotEl.dataset.itemId;
        slotEl.classList.add('is-dragging');
        hideItemTooltip();
        e.dataTransfer.effectAllowed = 'move';
      });
      slotEl.addEventListener('dragend', () => {
        slotEl.classList.remove('is-dragging');
        stationModalBody.querySelectorAll('.is-drop-target').forEach((el) => el.classList.remove('is-drop-target'));
      });
      slotEl.addEventListener('dragover', (e) => {
        if (!draggedId || stashFilter !== 'all') return;
        e.preventDefault();
        slotEl.classList.add('is-drop-target');
      });
      slotEl.addEventListener('dragleave', () => slotEl.classList.remove('is-drop-target'));
      slotEl.addEventListener('drop', (e) => {
        e.preventDefault();
        slotEl.classList.remove('is-drop-target');
        if (!draggedId || stashFilter !== 'all') return;
        const fromIdx = s.general.findIndex((x) => x.id === draggedId);
        const toIdx = Math.min(s.general.length - 1, parseInt(slotEl.dataset.slotIdx, 10));
        if (fromIdx !== -1 && toIdx >= 0 && fromIdx !== toIdx) {
          const [moved] = s.general.splice(fromIdx, 1);
          s.general.splice(toIdx, 0, moved);
          saveHubState();
          playSfx('panel');
          renderStashUI(`Đã di chuyển "${moved.name}" sang ô #${toIdx + 1}.`);
        }
      });
    });

    const up = document.getElementById('upgradeStashBtn');
    if (up && nextUp) {
      up.addEventListener('click', () => {
        if (state.gold < nextUp.cost) return;
        state.gold -= nextUp.cost;
        s.capacity = nextUp.toCap;
        updateCurrencyHUD(true);
        saveHubState();
        renderStashUI(`Đã mở rộng Kho lên ${s.capacity}/${s.maxCapacity} ô!`);
      });
    }
  }

  // (2) BLACKSMITH
  function renderBlacksmithUI(msg) {
    const s = state.stash;
    let html = `
      <div class="hub-bar-row">
        <span class="price-badge">Nguyên liệu: ${pixelIcon('ingot_steel', true)} <strong>${s.steelIngots} Phôi Thép</strong> · ${pixelIcon('dust_magic', true)} <strong>${s.magicDust} Bột Ma Thuật</strong></span>
      </div>
      <div class="hub-tabs">
        <button type="button" class="hub-tab ${currentSubTab === 'salvage' ? 'is-active' : ''}" data-subtab="salvage">Tháo dỡ trang bị</button>
        <button type="button" class="hub-tab ${currentSubTab === 'enhance' ? 'is-active' : ''}" data-subtab="enhance">Cường hóa / Đúc lại</button>
      </div>`;

    if (s.general.length === 0) {
      html += `<p class="modal-desc">Kho đang trống. Hãy mua thêm ở Nhà Đấu Giá hoặc đi Hầm ngục!</p>`;
    } else if (currentSubTab === 'salvage') {
      html += `<div class="hub-list">${s.general.map((i) => {
        const rc = DATA.ECONOMY.rarityConfig[i.rarity] || DATA.ECONOMY.rarityConfig.uncommon;
        return `
        <div class="hub-item-card" data-tip-id="${i.id}">
          <div class="hub-item-left"><div class="weapon-icon-32 rarity-frame-${i.rarity}">${weaponSVG(i.icon)}</div>
          <div><span class="hub-item-name">${i.name} <span class="rarity-badge rarity-${i.rarity}">${rc.label}</span></span>
          <span class="hub-item-meta">${i.atk} ATK · ${i.affix}</span></div></div>
          <button type="button" class="btn-sm" data-salvage="${i.id}">Tháo dỡ (+${rc.salvageSteel} Thép, +${rc.salvageDust} Bột)</button>
        </div>`;
      }).join('')}</div>`;
    } else {
      html += `<div class="hub-list">${s.general.map((i) => `
        <div class="hub-item-card" data-tip-id="${i.id}">
          <div class="hub-item-left"><div class="weapon-icon-32 rarity-frame-${i.rarity}">${weaponSVG(i.icon)}</div>
          <div><span class="hub-item-name">${i.name} (+${i.level})</span>
          <span class="hub-item-meta">${i.atk} ATK · ${i.affix}</span></div></div>
          <div class="hub-item-actions">
            <button type="button" class="btn-sm" data-enhance="${i.id}" ${s.steelIngots >= 3 ? '' : 'disabled'}>Cường hóa (3 Thép)</button>
            <button type="button" class="btn-sm btn-sm--purple" data-reforge="${i.id}" ${s.magicDust >= 2 ? '' : 'disabled'}>Đúc lại (2 Bột)</button>
          </div>
        </div>`).join('')}</div>`;
    }
    html += `<p class="hub-feedback">${msg}</p>`;
    stationModalBody.innerHTML = html;

    const tipMap = {};
    s.general.forEach((i) => { tipMap[i.id] = i; });
    bindTooltipTargets(tipMap);

    stationModalBody.querySelectorAll('[data-subtab]').forEach((b) => b.addEventListener('click', () => { currentSubTab = b.dataset.subtab; renderBlacksmithUI(''); }));
    stationModalBody.querySelectorAll('[data-salvage]').forEach((b) => b.addEventListener('click', () => {
      const idx = s.general.findIndex((x) => x.id === b.dataset.salvage);
      if (idx === -1) return;
      const [rem] = s.general.splice(idx, 1);
      const rc = DATA.ECONOMY.rarityConfig[rem.rarity] || DATA.ECONOMY.rarityConfig.uncommon;
      s.steelIngots += rc.salvageSteel; s.magicDust += rc.salvageDust;
      playSfx('hammer');
      updateCurrencyHUD(false); saveHubState();
      renderBlacksmithUI(`Đã tháo dỡ "${rem.name}" nhận +${rc.salvageSteel} Phôi Thép & +${rc.salvageDust} Bột Ma Thuật.`);
    }));
    stationModalBody.querySelectorAll('[data-enhance]').forEach((b) => b.addEventListener('click', () => {
      const itm = s.general.find((x) => x.id === b.dataset.enhance);
      if (!itm || s.steelIngots < 3) return;
      s.steelIngots -= 3; itm.level += 1; itm.atk += 5;
      itm.itemPower = DATA.calcItemPower(itm.tier || 1, itm.rarity, itm.level);
      playSfx('hammer');
      updateCurrencyHUD(false); saveHubState();
      renderBlacksmithUI(`Cường hóa "${itm.name}" lên +${itm.level} (IP ${itm.itemPower} · ${itm.atk} ATK)!`);
    }));
    const AFFIX = ['+8% Tốc độ đánh', '+10% Chí mạng', '+12% Kháng độc Miasma', '-8% Thể lực lăn né'];
    stationModalBody.querySelectorAll('[data-reforge]').forEach((b) => b.addEventListener('click', () => {
      const itm = s.general.find((x) => x.id === b.dataset.reforge);
      if (!itm || s.magicDust < 2) return;
      s.magicDust -= 2; itm.affix = AFFIX[Math.floor(Math.random() * AFFIX.length)];
      saveHubState();
      renderBlacksmithUI(`Đúc lại thuộc tính "${itm.name}" → ${itm.affix}.`);
    }));
  }

  // (3) SAGE — ANIMATED MAGIC SKILL BOOK
  function renderSageBookUI() {
    stationModalBody.innerHTML = `
      <div class="hub-bar-row">
        <span>Sách Ma Pháp của <strong>${classVis.name}</strong> · Sát thương cơ bản: <strong>${classVis.dmg} DMG</strong></span>
      </div>
      <div class="magic-book">
        ${classVis.skills.map((sk) => `
          <div class="book-skill-card">
            <div class="book-skill-head">
              <span class="book-skill-name"><kbd>${sk.key}</kbd> ${sk.name}</span>
              <span class="book-skill-cd">CD ${sk.cd}</span>
            </div>
            <p class="book-skill-desc">${sk.desc}</p>
          </div>`).join('')}
      </div>
      <p class="hub-feedback">Mẹo: Ghé Quán Rượu Mạo Hiểm để đổi nhân vật và xem Sách Kỹ Năng của từng lớp.</p>`;
  }

  // (4) WARLORD — TRAINING ARENA
  function renderArenaUI(msg) {
    stationModalBody.innerHTML = `
      <div class="hub-bar-row">
        <span>Chiến Tướng: <strong>"Thử đòn trực tiếp lên bù nhìn rơm bằng phím J hoặc Click chuột!"</strong></span>
      </div>
      <div class="hub-list">
        <div class="hub-item-card">
          <div><span class="hub-item-name">Nhân vật đang luyện: ${classVis.gddClass || classVis.name}</span>
          <span class="hub-item-meta">HP: ${classVis.maxHp} · DMG: ${classVis.dmg} · Tầm đánh: ${classVis.type === 'ranged' ? 'Tầm xa' : 'Áp sát'}</span></div>
          <button type="button" class="btn-sm" id="goPortalQuickBtn">Tới Cổng Hư Không</button>
        </div>
      </div>
      <p class="hub-feedback">${msg}</p>`;
    document.getElementById('goPortalQuickBtn').addEventListener('click', () => {
      openStationModal(DATA.STATIONS[0]);
    });
  }

  // (5) AUCTION HOUSE (8% FEE)
  function renderAuctionOnlyUI(msg) {
    const list = state.auction.filter((a) => auctionFilter === 'all' || a.rarity === auctionFilter);
    const html = `
      <div class="hub-bar-row">
        <span class="price-badge">${pixelIcon('coin_single', true)} <strong>Vàng Hầm Ngục</strong> · <strong>Phí sàn 8%</strong></span>
        <div style="display:flex;gap:4px;">
          ${[['all', 'Tất cả'], ['epic', 'Sử thi'], ['legendary', 'Truyền thuyết'], ['mythic', 'Thần thoại'], ['material', 'Nguyên liệu']].map(([k, l]) =>
            `<button type="button" class="btn-sm ${auctionFilter === k ? '' : 'btn-sm--ghost'}" data-filter="${k}">${l}</button>`
          ).join('')}
        </div>
      </div>
      <div class="hub-list">${list.map((a) => `
        <div class="hub-item-card" data-tip-id="${a.id}">
          <div class="hub-item-left"><div class="weapon-icon-32 rarity-frame-${a.rarity}">${weaponSVG(a.icon)}</div>
          <div><span class="hub-item-name">${a.name} <span class="rarity-badge rarity-${a.rarity}">${a.rarityLabel}</span></span>
          <span class="hub-item-meta">${a.stats} · ${a.seller} · ${a.duration}</span></div></div>
          <div class="hub-item-actions">
            <button type="button" class="btn-sm btn-sm--ghost" data-bid="${a.id}" ${state.gold >= a.currentBid + 20 ? '' : 'disabled'}>${coinBadge(a.currentBid + 20)}</button>
            <button type="button" class="btn-sm" data-buyout="${a.id}" ${state.gold >= a.buyout ? '' : 'disabled'}>Mua ${coinBadge(a.buyout)}</button>
          </div>
        </div>`).join('') || '<p class="modal-desc">Không còn vật phẩm ở mục này.</p>'}</div>
      <p class="hub-feedback">${msg}</p>`;
    stationModalBody.innerHTML = html;

    const tipMap = {};
    list.forEach((a) => { tipMap[a.id] = a; });
    bindTooltipTargets(tipMap);

    stationModalBody.querySelectorAll('[data-filter]').forEach((b) => b.addEventListener('click', () => { auctionFilter = b.dataset.filter; renderAuctionOnlyUI(''); }));
    stationModalBody.querySelectorAll('[data-bid]').forEach((b) => b.addEventListener('click', () => {
      const itm = state.auction.find((x) => x.id === b.dataset.bid);
      if (!itm || state.gold < itm.currentBid + 20) return;
      itm.currentBid += 20; saveHubState();
      renderAuctionOnlyUI(`Đã đặt giá ${itm.currentBid} Vàng cho "${itm.name}".`);
    }));
    stationModalBody.querySelectorAll('[data-buyout]').forEach((b) => b.addEventListener('click', () => {
      const idx = state.auction.findIndex((x) => x.id === b.dataset.buyout);
      if (idx === -1) return;
      const itm = state.auction[idx];
      if (state.gold < itm.buyout) return;
      state.gold -= itm.buyout;
      state.auction.splice(idx, 1);
      state.stash.general.push({ id: 'b_' + Date.now(), name: itm.name, icon: itm.icon, rarity: itm.rarity === 'material' ? 'rare' : itm.rarity, atk: 38, affix: itm.stats, level: 1 });
      updateCurrencyHUD(true); saveHubState();
      renderAuctionOnlyUI(`Đã mua đứt "${itm.name}" (đã gồm phí sàn 8%) và chuyển vào Kho!`);
    }));
  }

  // (6) TAVERN (Buffs + [Đổi nhân vật] via CLASS_MAP)
  function renderTavernAndSwitchUI(msg) {
    let html = `
      <div class="hub-tabs">
        <button type="button" class="hub-tab ${currentSubTab === 'buffs' ? 'is-active' : ''}" data-subtab="buffs">Thực đơn Buff</button>
        <button type="button" class="hub-tab ${currentSubTab === 'switch' ? 'is-active' : ''}" data-subtab="switch">Đổi nhân vật</button>
      </div>`;

    if (currentSubTab === 'buffs') {
      html += `
        <div class="hub-bar-row"><span>Chọn tối đa <strong>1 món ăn</strong> và <strong>1 đồ uống</strong> cho chuyến đi kế tiếp.</span></div>
        <div class="hub-list" style="margin-bottom:10px;">
          ${DATA.TAVERN_MENU.food.map((f) => {
            const on = state.activeFood === f.id;
            return `<div class="hub-item-card ${on ? 'is-selected' : ''}"><div class="hub-item-left"><div class="weapon-icon-32 rarity-frame-uncommon">${pixelIcon('potion_hp')}</div><div><span class="hub-item-name">${f.name}</span><span class="hub-item-meta">${f.effect}</span></div></div>
            <button type="button" class="btn-sm ${on ? 'btn-sm--purple' : ''}" data-food="${f.id}" ${!on && state.gold < f.price ? 'disabled' : ''}>${on ? 'Đang chọn' : coinBadge(f.price)}</button></div>`;
          }).join('')}
        </div>
        <div class="hub-list">
          ${DATA.TAVERN_MENU.drink.map((d) => {
            const on = state.activeDrink === d.id;
            return `<div class="hub-item-card ${on ? 'is-selected' : ''}"><div class="hub-item-left"><div class="weapon-icon-32 rarity-frame-rare">${pixelIcon('potion_antidote')}</div><div><span class="hub-item-name">${d.name}</span><span class="hub-item-meta">${d.effect}</span></div></div>
            <button type="button" class="btn-sm ${on ? 'btn-sm--purple' : ''}" data-drink="${d.id}" ${!on && state.gold < d.price ? 'disabled' : ''}>${on ? 'Đang chọn' : coinBadge(d.price)}</button></div>`;
          }).join('')}
        </div>`;
    } else {
      const entries = Object.entries(DATA.CLASS_VISUALS);
      html += `
        <div class="hub-bar-row"><span>Chọn nhân vật ra trận (ánh xạ tạm thời theo <strong>CLASS_MAP</strong> — 5 lớp GDD).</span></div>
        <div class="hub-list">
          ${entries.map(([key, info]) => {
            const active = key === activeCharKey;
            return `<div class="hub-item-card ${active ? 'is-selected' : ''}">
              <div class="hub-item-left">
                <img src="${info.sprite}" alt="${info.gddClass}" style="width:40px;height:40px;object-fit:contain;background:#0d1117;border-radius:6px;border:1px solid #374151;" />
                <div>
                  <span class="hub-item-name">${info.gddClass}</span>
                  <span class="hub-item-meta">Sprite: ${key} · Sát thương cơ bản ${info.dmg}</span>
                </div>
              </div>
              <button type="button" class="btn-sm ${active ? 'btn-sm--purple' : ''}" data-pick-char="${key}" ${active ? 'disabled' : ''}>${active ? 'Đang dùng' : 'Chọn'}</button>
            </div>`;
          }).join('')}
        </div>`;
    }

    html += `<p class="hub-feedback">${msg}</p>`;
    stationModalBody.innerHTML = html;

    stationModalBody.querySelectorAll('[data-subtab]').forEach((b) => b.addEventListener('click', () => { currentSubTab = b.dataset.subtab; renderTavernAndSwitchUI(''); }));
    stationModalBody.querySelectorAll('[data-food]').forEach((b) => b.addEventListener('click', () => {
      const f = DATA.TAVERN_MENU.food.find((x) => x.id === b.dataset.food);
      if (!f || state.activeFood === f.id || state.gold < f.price) return;
      state.gold -= f.price; state.activeFood = f.id; updateCurrencyHUD(true); saveHubState();
      renderTavernAndSwitchUI(`Đã chọn món ăn: ${f.name}.`);
    }));
    stationModalBody.querySelectorAll('[data-drink]').forEach((b) => b.addEventListener('click', () => {
      const d = DATA.TAVERN_MENU.drink.find((x) => x.id === b.dataset.drink);
      if (!d || state.activeDrink === d.id || state.gold < d.price) return;
      state.gold -= d.price; state.activeDrink = d.id; updateCurrencyHUD(true); saveHubState();
      renderTavernAndSwitchUI(`Đã chọn đồ uống: ${d.name}.`);
    }));
    stationModalBody.querySelectorAll('[data-pick-char]').forEach((b) => b.addEventListener('click', () => {
      applyActiveCharacter(b.dataset.pickChar);
      playTone(540, 0.08);
      renderTavernAndSwitchUI(`Đã đổi sang ${classVis.gddClass} (${activeCharKey})!`);
    }));
  }

  // (7) VOID PORTAL (NORTH GATE)
  function renderPortalUI(msg) {
    const pStatus = getPortalStatus();
    const lv = session.level || 1;
    const label = pStatus.isOpen ? `ĐANG MỞ ${formatMMSS(pStatus.remaining)}` : `Mở sau ${formatMMSS(pStatus.remaining)}`;
    stationModalBody.innerHTML = `
      <div class="portal-status-card">
        <div>
          <strong class="portal-countdown-big" id="portalModalTimer">${label}</strong>
          <div style="font-size:12px;color:var(--text-muted);">Mở mỗi 5 phút trong 60 giây · Vị trí Phía Bắc</div>
        </div>
        ${IS_DEBUG ? '<button type="button" class="btn-sm btn-sm--ghost" id="fastForwardPortalBtn">Tua tới -12s</button>' : ''}
      </div>
      <div class="hub-list">
        ${DATA.PORTAL_TIERS.map((t) => {
          const locked = lv < t.reqLevel;
          return `<button type="button" class="tier-option ${selectedTier === t.id ? 'is-selected' : ''}" data-tier="${t.id}" ${locked ? 'disabled' : ''}>
            <strong style="display:block;">${t.name} ${locked ? `[Khóa · Lv.${t.reqLevel} + ${t.reqKey}]` : '[Đã mở]'}</strong>
            <span style="font-size:12px;color:var(--text-muted);">${t.desc}</span></button>`;
        }).join('')}
      </div>
      <div class="party-row">
        ${['Solo', 'Duo', 'Squad'].map((p) => `<button type="button" class="party-btn ${selectedParty === p ? 'is-selected' : ''}" data-party="${p}">${p}</button>`).join('')}
      </div>
      <button type="button" id="queuePortalBtn" class="btn-bronze btn-full">
        ${pStatus.isOpen ? 'Bước vào Cổng Hư Không ngay' : (queuedForPortal ? 'Đang xếp hàng chờ cổng mở...' : 'Xếp hàng chờ cổng')}
      </button>
      <p class="hub-feedback">${msg}</p>`;

    stationModalBody.querySelectorAll('[data-tier]').forEach((b) => b.addEventListener('click', () => { selectedTier = b.dataset.tier; renderPortalUI(''); }));
    stationModalBody.querySelectorAll('[data-party]').forEach((b) => b.addEventListener('click', () => { selectedParty = b.dataset.party; renderPortalUI(''); }));
    document.getElementById('fastForwardPortalBtn')?.addEventListener('click', () => {
      fastForwardPortalToWarning();
      updatePortalTimerText();
      renderPortalUI('Đã tua đồng hồ về 12s trước đợt mở cổng!');
    });
    document.getElementById('queuePortalBtn').addEventListener('click', () => {
      if (getPortalStatus().isOpen) triggerEnterDungeon();
      else { queuedForPortal = true; renderPortalUI(`Đã xếp hàng (${selectedParty})! Khi cổng mở sẽ tự động vào.`); }
    });
  }

  function triggerEnterDungeon() {
    if (enteringDungeon) return;
    enteringDungeon = true;
    closeStationModal();
    try {
      sessionStorage.setItem('rd_next_run', JSON.stringify({
        username: session.username, starterClass: activeCharKey, tier: selectedTier, party: selectedParty
      }));
    } catch {}
    const overlay = document.getElementById('portalTransition');
    overlay.classList.add('is-active');
    setTimeout(() => overlay.classList.add('is-white'), 620);
    setTimeout(() => { window.location.href = 'loading.html'; }, 1200);
  }

  /* ------------------------------------------------------------------------
     8. SINGLE 60 FPS TOP-DOWN LOOP, RENDERER & LIVE MINIMAP
     ------------------------------------------------------------------------ */
  let rafId = null;
  let lastTs = 0;
  let elapsed = 0;
  const MIN_FRAME_MS = 1000 / 60;
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function update(dt) {
    elapsed += dt;

    // 0. Advance In-Game Clock (24 real minutes = 1 game day) & Weather Transitions
    if (debugHourOverride === null) {
      const hoursPerSec = (24 / DATA.TIME_CONFIG.realSecondsPerGameDay) * timeSpeedMult;
      simGameHour = (simGameHour + hoursPerSec * dt) % 24;
    }
    const seasonObj = getCurrentSeason();
    const weatherObj = DATA.WEATHER_TYPES[activeWeather] || DATA.WEATHER_TYPES.clear;
    const isNight = isNightHour(simGameHour);

    if (hudGameClock) hudGameClock.textContent = formatGameHour(simGameHour);
    if (hudTimeOrb) hudTimeOrb.classList.toggle('is-night', isNight);
    if (hudSeasonWeather) hudSeasonWeather.textContent = `${seasonObj.name} · ${weatherObj.name}`;

    // Smooth weather transition (25s ramp)
    const targetIntensity = (state.weatherEnabled && activeWeather !== 'clear') ? 1 : 0;
    weatherIntensity += (targetIntensity - weatherIntensity) * Math.min(1, dt * 0.4);
    if (!debugWeatherOverride && state.weatherEnabled) {
      weatherTimer -= dt * timeSpeedMult;
      if (weatherTimer <= 0) {
        const pool = seasonObj.weatherPool;
        activeWeather = pool[Math.floor(Math.random() * pool.length)];
        weatherTimer = 60 + Math.random() * 60;
      }
    }

    // Safe rate-limited lightning in storms (15-40s interval, max opacity 0.28)
    if (weatherObj.lightning && state.weatherEnabled && state.lightningEnabled && !prefersReduced) {
      lightningTimer -= dt;
      if (lightningTimer <= 0) {
        lightningAlpha = 0.28;
        lightningTimer = 15 + Math.random() * 25;
        setTimeout(() => playTone(95, 0.35, 'sawtooth', 0.03), 1200);
      }
    }
    if (lightningAlpha > 0) lightningAlpha = Math.max(0, lightningAlpha - dt * 1.4);

    // Update 10s DPS badge & flying extract loot orbs
    updateArenaDps(performance.now());
    for (let i = lootFlyOrbs.length - 1; i >= 0; i--) {
      const o = lootFlyOrbs[i];
      o.t += dt * 0.7;
      if (o.t >= 1) lootFlyOrbs.splice(i, 1);
    }

    // Smooth camera zoom toward NPC during dialogue
    camZoom += (targetZoom - camZoom) * Math.min(1, dt * 7);

    // Winter snow footprints behind player
    if (seasonObj.id === 'winter' && (keys.up || keys.down || keys.left || keys.right) && Math.random() < dt * 8) {
      snowFootprints.push({ x: player.x, y: player.y + 16, alpha: 0.5 });
    }
    for (let i = snowFootprints.length - 1; i >= 0; i--) {
      snowFootprints[i].alpha -= dt * 0.14;
      if (snowFootprints[i].alpha <= 0) snowFootprints.splice(i, 1);
    }

    // Weather Particle Pool update (viewport-culled)
    if (state.weatherEnabled) {
      const wind = weatherObj.wind || 1;
      for (let i = 0; i < weatherPool.length; i++) {
        const p = weatherPool[i];
        p.phase += dt * 2.5;
        if (weatherObj.rainRate > 0) {
          p.x -= 95 * wind * dt;
          p.y += 420 * dt;
          if (p.y > camY + viewH + 20) {
            p.y = camY - 20;
            p.x = camX + Math.random() * (viewW + 260);
            if (Math.random() < 0.15 && rainRipples.length < 40) {
              rainRipples.push({ x: camX + Math.random() * viewW, y: camY + Math.random() * viewH, r: 2, alpha: 0.55 });
            }
          }
        } else if (weatherObj.snowRate > 0 || seasonObj.id === 'winter') {
          p.x -= 28 * wind * dt + Math.sin(p.phase) * 18 * dt;
          p.y += (58 + wind * 14) * dt;
          if (p.y > camY + viewH + 20) { p.y = camY - 20; p.x = camX + Math.random() * (viewW + 160); }
        } else if (seasonObj.id === 'spring' || seasonObj.id === 'autumn') {
          p.x -= 24 * dt + Math.sin(p.phase) * 16 * dt;
          p.y += 32 * dt;
          if (p.y > camY + viewH + 20) { p.y = camY - 20; p.x = camX + Math.random() * (viewW + 100); }
        }
      }
    }
    for (let i = rainRipples.length - 1; i >= 0; i--) {
      rainRipples[i].r += 24 * dt;
      rainRipples[i].alpha -= dt * 0.9;
      if (rainRipples[i].alpha <= 0) rainRipples.splice(i, 1);
    }

    // 1. Safe-Zone Walking Movement with Smooth Acceleration & Deceleration (NO Shift dash in town)
    if (enteringDungeon) {
      const pSt = DATA.STATIONS[0];
      const ang = Math.atan2(pSt.y - player.y, pSt.x - player.x);
      player.x += Math.cos(ang) * 200 * dt;
      player.y += Math.sin(ang) * 200 * dt;
      player.walkPhase += dt * 12;
    } else {
      let ix = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
      let iy = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
      if (ix !== 0 || iy !== 0) {
        const len = Math.hypot(ix, iy);
        ix /= len; iy /= len;
        if (ix !== 0) player.facing = ix > 0 ? 1 : -1;
      }
      const targetVx = ix * DATA.WORLD.playerSpeed;
      const targetVy = iy * DATA.WORLD.playerSpeed;
      const accel = (ix !== 0 || iy !== 0) ? 14 : 12;
      player.vx += (targetVx - player.vx) * Math.min(1, dt * accel);
      player.vy += (targetVy - player.vy) * Math.min(1, dt * accel);

      const speed = Math.hypot(player.vx, player.vy);
      if (speed > 6) {
        movePlayerSliding(player.vx * dt, player.vy * dt);
        player.walkPhase += dt * (speed / 26);
        player.stepTimer -= dt;
        if (player.stepTimer <= 0) {
          player.stepTimer = 0.34;
          playSfx('step');
        }
        if (!prefersReduced && Math.random() < dt * 12) {
          footDust.push({ x: player.x + (Math.random() - 0.5) * 14, y: player.y + 18, r: 3.5, alpha: 0.45 });
        }
      } else {
        player.vx = 0; player.vy = 0;
        player.walkPhase = 0;
      }
    }

    if (player.attackTimer > 0) player.attackTimer -= dt;

    // Smooth 2D top-down camera follow with subtle deadzone (26px x 18px) & lerp
    const desiredCamX = Math.max(0, Math.min(DATA.WORLD.width - viewW, player.x - viewW / 2));
    const desiredCamY = Math.max(0, Math.min(DATA.WORLD.height - viewH, player.y - viewH / 2));
    const diffX = desiredCamX - camX;
    const diffY = desiredCamY - camY;
    if (Math.abs(diffX) > 26) camX += (diffX - Math.sign(diffX) * 26) * Math.min(1, dt * 7);
    if (Math.abs(diffY) > 18) camY += (diffY - Math.sign(diffY) * 18) * Math.min(1, dt * 7);

    // Nearest station check (respects NPC night schedule & Black Market night-only)
    nearestStation = null;
    let bestD = 128; // 2 tiles
    for (const st of DATA.STATIONS) {
      let tx = st.x, ty = st.y;
      if (st.npc) {
        const pos = getStationNpcPos(st, simGameHour);
        if (!pos) continue; // Hidden (e.g. Black Market during daytime)
        tx = pos.x; ty = pos.y;
      }
      const d = Math.hypot(player.x - tx, player.y - ty);
      const radius = st.isPortal ? 140 : 128;
      if (d < radius && d < bestD + (st.isPortal ? 20 : 0)) {
        bestD = d;
        nearestStation = st;
      }
    }
    touchInteract.hidden = !nearestStation;

    // Portal schedule update (always synced to Date.now())
    const pStatus = updatePortalTimerText();
    if (pStatus.isWarning && pStatus.remaining !== lastWarningSec) {
      lastWarningSec = pStatus.remaining;
      playTone(240 + (10 - pStatus.remaining) * 22, 0.14, 'sine', 0.04);
    }
    if (pStatus.isOpen && queuedForPortal && !enteringDungeon) {
      queuedForPortal = false;
      triggerEnterDungeon();
    }

    // Townsfolk patrol with 4-direction animation, obstacle avoidance, chatting & rain/night shelter
    const needShelter = isNight || (state.weatherEnabled && (weatherObj.rainRate > 0 || weatherObj.snowRate > 0));
    const SHELTER_SPOTS = [[1655, 825], [1705, 845], [1680, 795]];
    for (let fi = 0; fi < townsfolk.length; fi++) {
      const f = townsfolk[fi];
      if (f.pause > 0 && !needShelter) {
        f.pause -= dt;
        continue;
      }
      const [tx, ty] = needShelter ? SHELTER_SPOTS[fi % SHELTER_SPOTS.length] : f.waypoints[f.wpIdx];
      const dx = tx - f.x;
      const dy = ty - f.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 10) {
        if (!needShelter) f.wpIdx = (f.wpIdx + 1) % f.waypoints.length;
        f.pause = 2.4;
      } else {
        const vx = (dx / dist) * f.speed * dt;
        const vy = (dy / dist) * f.speed * dt;
        const nextX = f.x + vx;
        const nextY = f.y + vy;
        const hitPlayer = Math.hypot(nextX - player.x, nextY - player.y) < 42;
        if (!hitPlayer && !collidesAt(nextX, nextY, true)) {
          f.x = nextX;
          f.y = nextY;
        } else if (!hitPlayer && !collidesAt(nextX, f.y, true)) {
          f.x = nextX;
        } else if (!hitPlayer && !collidesAt(f.x, nextY, true)) {
          f.y = nextY;
        } else {
          f.pause = 0.8;
        }
        if (Math.abs(dx) >= Math.abs(dy)) {
          f.dir = dx >= 0 ? 'right' : 'left';
          f.facing = dx >= 0 ? 1 : -1;
        } else {
          f.dir = dy >= 0 ? 'down' : 'up';
        }
      }
      if (!needShelter) {
        for (const other of townsfolk) {
          if (other !== f && f.pause <= 0 && Math.hypot(other.x - f.x, other.y - f.y) < 70 && Math.random() < dt * 0.4) {
            f.pause = 2.5;
            other.pause = 2.5;
          }
        }
      }
    }

    // Dummies shake & floating texts
    for (const d of dummies) if (d.shake > 0) d.shake = Math.max(0, d.shake - dt);
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      floatingTexts[i].y -= 34 * dt;
      floatingTexts[i].life -= dt;
      if (floatingTexts[i].life <= 0) floatingTexts.splice(i, 1);
    }
    if (activeSpeech) { activeSpeech.timer -= dt; if (activeSpeech.timer <= 0) activeSpeech = null; }

    // Forge & Brazier rising embers
    if (!prefersReduced && Math.random() < dt * 14) {
      const src = DATA.BRAZIERS[Math.floor(Math.random() * DATA.BRAZIERS.length)];
      sparks.push({ x: src.x + (Math.random() - 0.5) * 18, y: src.y - 6, vx: (Math.random() - 0.5) * 26, vy: -32 - Math.random() * 35, life: 0.85 });
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      sparks[i].x += sparks[i].vx * dt;
      sparks[i].y += sparks[i].vy * dt;
      sparks[i].life -= dt;
      if (sparks[i].life <= 0) sparks.splice(i, 1);
    }

    // Footstep dust & twilight fireflies
    for (let i = footDust.length - 1; i >= 0; i--) {
      footDust[i].r += 8 * dt;
      footDust[i].alpha -= 0.9 * dt;
      if (footDust[i].alpha <= 0) footDust.splice(i, 1);
    }
    if (!prefersReduced) {
      for (const ff of fireflies) {
        ff.phase += dt * 2.5;
        ff.x += ff.vx * dt;
        ff.y += ff.vy * dt;
        if (ff.x < COURT.minX) ff.x = COURT.maxX;
        if (ff.x > COURT.maxX) ff.x = COURT.minX;
        if (ff.y < COURT.minY) ff.y = COURT.maxY;
        if (ff.y > COURT.maxY) ff.y = COURT.minY;
      }
    }
  }

  function render() {
    const pStatus = getPortalStatus();
    let shakeX = 0, shakeY = 0;
    if (pStatus.isWarning && !prefersReduced) {
      const amp = (11 - pStatus.remaining) * 0.4;
      shakeX = (Math.random() - 0.5) * amp;
      shakeY = (Math.random() - 0.5) * amp;
    }

    ctx.fillStyle = '#0b0d12';
    ctx.fillRect(0, 0, viewW, viewH);

    ctx.save();
    if (camZoom !== 1) {
      ctx.translate(viewW / 2, viewH / 2);
      ctx.scale(camZoom, camZoom);
      ctx.translate(-viewW / 2, -viewH / 2);
    }
    ctx.translate(-Math.round(camX) + shakeX, -Math.round(camY) + shakeY);

    // 1. Viewport-Clipped Top-Down Map Draw (Cuts fill rate by 60%+ for high FPS!)
    if (townMapImg.complete && townMapImg.naturalWidth > 0) {
      const scaleX = townMapImg.naturalWidth / DATA.WORLD.width;
      const scaleY = townMapImg.naturalHeight / DATA.WORLD.height;
      const sx = Math.max(0, Math.floor(camX * scaleX));
      const sy = Math.max(0, Math.floor(camY * scaleY));
      const sw = Math.min(townMapImg.naturalWidth - sx, Math.ceil((viewW + 4) * scaleX));
      const sh = Math.min(townMapImg.naturalHeight - sy, Math.ceil((viewH + 4) * scaleY));
      ctx.drawImage(townMapImg, sx, sy, sw, sh, Math.floor(camX), Math.floor(camY), Math.ceil(sw / scaleX), Math.ceil(sh / scaleY));
    }

    // Winter snow footprints & rain ground ripples
    for (const fp of snowFootprints) {
      ctx.fillStyle = `rgba(148, 163, 184, ${fp.alpha.toFixed(2)})`;
      ctx.beginPath(); ctx.ellipse(fp.x, fp.y, 7, 3.5, 0, 0, Math.PI * 2); ctx.fill();
    }
    for (const rp of rainRipples) {
      ctx.strokeStyle = `rgba(186, 230, 253, ${rp.alpha.toFixed(2)})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.ellipse(rp.x, rp.y, rp.r, rp.r * 0.5, 0, 0, Math.PI * 2); ctx.stroke();
    }

    // 2. Live Interactive Overlays over the 6 Landmarks (Vortex, Magic Book, NPCs, Labels)
    for (const st of DATA.STATIONS) {
      if (st.x + st.w < camX - 180 || st.x - st.w > camX + viewW + 180) continue;

      if (st.isPortal) {
        const spin = pStatus.isOpen ? 4.2 : (pStatus.isWarning ? 2.4 : 0.85);
        const alpha = pStatus.isOpen ? 0.92 : (pStatus.isWarning ? 0.72 : 0.38);
        ctx.save();
        ctx.translate(st.x, st.y - 12);
        ctx.rotate(elapsed * spin);
        const vg = ctx.createRadialGradient(0, 0, 10, 0, 0, pStatus.isOpen ? 76 : 58);
        vg.addColorStop(0, `rgba(243, 232, 255, ${alpha})`);
        vg.addColorStop(0.55, `rgba(123, 77, 255, ${alpha})`);
        vg.addColorStop(1, 'rgba(123, 77, 255, 0)');
        ctx.fillStyle = vg;
        ctx.beginPath(); ctx.arc(0, 0, pStatus.isOpen ? 76 : 58, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = `rgba(216, 180, 254, ${alpha})`;
        ctx.lineWidth = 3; ctx.setLineDash([12, 10]);
        ctx.beginPath(); ctx.arc(0, 0, 42, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();

        // Live countdown sign above North Portal
        const txt = pStatus.isOpen ? `CỔNG ĐANG MỞ: ${formatMMSS(pStatus.remaining)}` : `Đợt tiếp theo: ${formatMMSS(pStatus.remaining)}`;
        ctx.fillStyle = pStatus.isOpen ? '#7b4dff' : 'rgba(15, 20, 28, 0.9)';
        ctx.fillRect(st.x - 98, st.y - 118, 196, 26);
        ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 1.5;
        ctx.strokeRect(st.x - 98, st.y - 118, 196, 26);
        ctx.fillStyle = '#f8fafc'; ctx.font = '700 12px -apple-system, sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(txt, st.x, st.y - 101);
      }

      // Floating animated Magic Skill Book over Sage Pedestal
      if (st.hasMagicBook) {
        const fy = Math.sin(elapsed * 4) * 6;
        ctx.save();
        ctx.translate(st.x, st.y - 42 + fy);
        const bg = ctx.createRadialGradient(0, 0, 4, 0, 0, 34);
        bg.addColorStop(0, 'rgba(192, 132, 252, 0.55)');
        bg.addColorStop(1, 'rgba(192, 132, 252, 0)');
        ctx.fillStyle = bg;
        ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#7b4dff';
        ctx.fillRect(-15, -9, 30, 18);
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(-12, -6, 10, 12);
        ctx.fillRect(2, -6, 10, 12);
        ctx.restore();
      }

      // Portal vortex, Magic Book & Station labels (NPCs are drawn in Y-sorted pass below!)
      if (st.isPortal) {
        const isNearPortal = nearestStation && nearestStation.id === st.id;
        ctx.font = isNearPortal ? '700 14px -apple-system, sans-serif' : '600 12px -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = isNearPortal ? '#fbbf24' : '#e6edf3';
        ctx.strokeStyle = 'rgba(11,13,18,0.92)';
        ctx.lineWidth = 4;
        const labelTxt = isNearPortal ? st.shortLabel : st.name;
        ctx.strokeText(labelTxt, st.x, st.y + 82);
        ctx.fillText(labelTxt, st.x, st.y + 82);
      }
    }

    // 3. Flickering Warm Firelight Halos over Braziers & Forge Hearth (Pre-baked stamp -> 0 per-frame GC!)
    for (const b of DATA.BRAZIERS) {
      if (b.x < camX - 120 || b.x > camX + viewW + 120 || b.y < camY - 120 || b.y > camY + viewH + 120) continue;
      const rad = 92 * (0.88 + Math.sin(elapsed * 9 + b.x) * 0.12);
      ctx.drawImage(warmGlowStamp, b.x - rad, b.y - rad, rad * 2, rad * 2);
    }

    // Footstep dust
    for (const d of footDust) {
      ctx.fillStyle = `rgba(203, 213, 225, ${Math.max(0, d.alpha)})`;
      ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2); ctx.fill();
    }
    const pImg = charSprites[activeCharKey];

    // 4. Y-SORTED ENTITIES PASS (Smooth HyKin-Style Chibi-Cartoon NPCs + Townsfolk + Player)
    const renderList = [];
    const overheadDraws = [];

    // Real Generated HyKin-Style Chibi-Cartoon NPC Renderer (exact same 92x92 framing & outline style as Valkyrie_1.png!)
    function drawCartoonChibiNpc(cx, cy, facing, role, animPhase, isWorking, isTalking, isWalking = false) {
      ctx.save();
      ctx.translate(Math.round(cx), Math.round(cy));

      // Ground elliptical drop shadow (identical to player)
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.ellipse(0, 18, 22, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      const img = npcSprites[role] || npcSprites.guard;
      if (img && img.complete && img.naturalWidth > 0) {
        let bob = 0;
        let tilt = 0;
        let sx = facing;
        let sy = 1;

        if (isWalking) {
          bob = Math.abs(Math.sin(animPhase * 4.5)) * 4.5;
          tilt = Math.sin(animPhase * 4.5) * 0.055;
        } else if (isTalking) {
          bob = Math.abs(Math.sin(animPhase * 5)) * 2.8;
          sy = 1 + Math.sin(animPhase * 5) * 0.03;
        } else if (isWorking && role === 'blacksmith') {
          const strike = Math.pow(Math.max(0, Math.sin(animPhase * 3.8)), 4);
          bob = -strike * 2.5;
          tilt = strike * 0.09 * facing;
          sy = 1 - strike * 0.04;
        } else if (isWorking && role === 'sage') {
          bob = 2.5 + Math.sin(animPhase * 2.8) * 3.2;
        } else {
          // Gentle alive idle breathing squash & stretch
          const breath = Math.sin(animPhase * 2.4);
          sy = 1 + breath * 0.025;
          sx = facing * (1 - breath * 0.015);
        }

        // Subtle magical aura behind Sage & Black Market Merchant
        if (role === 'sage' || role === 'merchant') {
          const ag = ctx.createRadialGradient(0, -14 - bob, 4, 0, -14 - bob, 36);
          ag.addColorStop(0, role === 'sage' ? 'rgba(192, 132, 252, 0.34)' : 'rgba(168, 85, 247, 0.28)');
          ag.addColorStop(1, 'rgba(123, 77, 255, 0)');
          ctx.fillStyle = ag;
          ctx.beginPath(); ctx.arc(0, -14 - bob, 36, 0, Math.PI * 2); ctx.fill();
        }

        ctx.translate(0, 18);
        ctx.rotate(tilt);
        ctx.scale(sx, sy);
        // Feet in 512x512 sprite sit at y=445/512 -> draw at 92x92 aligned to ground shadow
        ctx.drawImage(img, -46, -80 - bob, 92, 92);
      }
      ctx.restore();
    }

    // 4 Party Ready Pads in front of North Void Portal
    let readyCount = 0;
    for (let i = 0; i < PORTAL_PADS.length; i++) {
      const pad = PORTAL_PADS[i];
      if (pad.ready) readyCount++;
      ctx.save();
      ctx.fillStyle = pad.ready ? 'rgba(52, 211, 153, 0.25)' : 'rgba(123, 77, 255, 0.16)';
      ctx.strokeStyle = pad.ready ? '#34d399' : '#a855f7';
      ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.ellipse(pad.x, pad.y, 24, 12, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = pad.ready ? '#6ee7b7' : '#d8b4fe';
      ctx.font = '700 10.5px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(pad.ready ? '✔ Sẵn sàng' : `Ô ${i + 1} [E]`, pad.x, pad.y + 4);
      ctx.restore();
    }
    if (readyCount > 0) {
      ctx.font = '700 12px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#34d399';
      ctx.strokeStyle = '#0b0d12'; ctx.lineWidth = 3;
      ctx.strokeText(`Tổ đội sẵn sàng: ${readyCount}/4`, 1152, 292);
      ctx.fillText(`Tổ đội sẵn sàng: ${readyCount}/4`, 1152, 292);
    }

    // Smooth Animated FX Overlays on bg-town-topdown.jpg Landmarks (NO blocky pixel boxes!)
    // (a) Forge Fire (off at night!) & Quench Steam
    if (!isNightHour(simGameHour)) {
      const fPulse = 0.9 + Math.sin(elapsed * 11) * 0.14;
      const fg = ctx.createRadialGradient(545, 985, 4, 545, 985, 36 * fPulse);
      fg.addColorStop(0, 'rgba(254, 240, 138, 0.92)');
      fg.addColorStop(0.5, 'rgba(249, 115, 22, 0.65)');
      fg.addColorStop(1, 'rgba(249, 115, 22, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath(); ctx.arc(545, 985, 36 * fPulse, 0, Math.PI * 2); ctx.fill();
    }
    // (b) Golden gleam over Kho Chứa Đồ chests when player approaches
    if (Math.hypot(player.x - 535, player.y - 430) < 170) {
      const cg = ctx.createRadialGradient(535, 425, 4, 535, 425, 52);
      cg.addColorStop(0, 'rgba(254, 240, 138, 0.65)');
      cg.addColorStop(1, 'rgba(251, 191, 36, 0)');
      ctx.fillStyle = cg;
      ctx.beginPath(); ctx.arc(535, 425, 52, 0, Math.PI * 2); ctx.fill();
    }
    // (c) Flying Extract Loot Orbs (?return=extract)
    for (const o of lootFlyOrbs) {
      if (o.t < 0) continue;
      const ease = 1 - Math.pow(1 - o.t, 3);
      const ox = o.x + (o.tx - o.x) * ease;
      const oy = o.y + (o.ty - o.y) * ease - Math.sin(ease * Math.PI) * 90;
      const og = ctx.createRadialGradient(ox, oy, 2, ox, oy, 16);
      og.addColorStop(0, '#ffffff');
      og.addColorStop(0.45, o.color);
      og.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = og;
      ctx.beginPath(); ctx.arc(ox, oy, 16, 0, Math.PI * 2); ctx.fill();
    }

    // Station NPCs (Smooth HyKin-Style Chibi-Cartoon Sprites!)
    for (const st of DATA.STATIONS) {
      if (!st.npc) continue;
      const npcPos = getStationNpcPos(st, simGameHour);
      if (!npcPos) continue;
      const nx = npcPos.x;
      const ny = npcPos.y;
      renderList.push({
        y: ny + 16,
        draw: () => {
          const distToPlayer = Math.hypot(player.x - nx, player.y - ny);
          const playerNear = distToPlayer < 128;
          const isTalking = openStationId === st.id || (activeDialogueStation && activeDialogueStation.id === st.id);
          const facing = playerNear ? (player.x >= nx ? 1 : -1) : -1;

          drawCartoonChibiNpc(nx, ny, facing, st.npc.role, elapsed, !npcPos.atTavern && !playerNear, isTalking);

          if (st.npc.statusIcon && !playerNear) {
            const iy = ny - 62 + Math.sin(elapsed * 4 + nx) * 2.5;
            ctx.fillStyle = st.npc.statusIcon === '!' ? '#f59e0b' : '#64748b';
            ctx.beginPath(); ctx.arc(nx, iy, 9, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = '#14121d'; ctx.lineWidth = 2; ctx.stroke();
            ctx.fillStyle = '#0b0d12';
            ctx.font = '800 11px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText(st.npc.statusIcon, nx, iy + 0.5);
          }

          if (playerNear) {
            ctx.font = '700 12.5px -apple-system, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'alphabetic';
            ctx.strokeStyle = 'rgba(11,13,18,0.94)';
            ctx.lineWidth = 3.5;
            ctx.fillStyle = '#fbbf24';
            ctx.strokeText(`${st.npc.name} · [E] Nói chuyện`, nx, ny - 58);
            ctx.fillText(`${st.npc.name} · [E] Nói chuyện`, nx, ny - 58);
          }
        }
      });
    }

    // 3 Wandering Townsfolk (Generated HyKin-Style Chibi-Cartoon PNG Sprites!)
    for (const f of townsfolk) {
      renderList.push({
        y: f.y + 16,
        draw: () => {
          const role = f.id === 'f1' ? 'guard' : (f.id === 'f2' ? 'apothecary' : 'innkeeper');
          drawCartoonChibiNpc(f.x, f.y, f.facing || 1, role, elapsed, false, f.pause > 0, f.pause <= 0);
          if (f.pause > 0) {
            ctx.font = '600 11px sans-serif';
            const tw = Math.min(200, ctx.measureText(f.chat).width + 16);
            ctx.fillStyle = 'rgba(15,20,28,0.9)';
            ctx.fillRect(f.x - tw / 2, f.y - 78, tw, 22);
            ctx.strokeStyle = 'rgba(251,191,36,0.45)';
            ctx.lineWidth = 1;
            ctx.strokeRect(f.x - tw / 2, f.y - 78, tw, 22);
            ctx.fillStyle = '#e6edf3';
            ctx.textAlign = 'center';
            ctx.fillText(f.chat, f.x, f.y - 63);
          }
        }
      });
    }

    // Player Character (Real HyKin Sprite)
    renderList.push({
      y: player.y + 16,
      draw: () => {
        ctx.save();
        ctx.translate(Math.round(player.x), Math.round(player.y));
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.beginPath(); ctx.ellipse(0, 18, 22, 8, 0, 0, Math.PI * 2); ctx.fill();

        if (player.attackTimer > 0) {
          ctx.strokeStyle = '#fbbf24';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(player.facing * 20, 0, 38, -0.7, 0.7);
          ctx.stroke();
        }

        const bob = Math.abs(Math.sin(player.walkPhase)) * 4;
        if (pImg && pImg.complete && pImg.naturalWidth > 0) {
          ctx.save();
          ctx.scale(player.facing, 1);
          ctx.drawImage(pImg, -46, -58 - bob, 92, 92);
          ctx.restore();
        }
        ctx.restore();
      }
    });

    // Sort by foot Y ascending so lower characters draw on top!
    renderList.sort((a, b) => a.y - b.y);
    for (let i = 0; i < renderList.length; i++) {
      renderList[i].draw();
    }

    // Overhead canopy/roof pass (drawn ABOVE player, fades to 40% when player walks behind!)
    for (let i = 0; i < overheadDraws.length; i++) {
      overheadDraws[i]();
    }

    // 8. Top-Down Trees & Bushes (Outer Ring — fades to 40% when player walks behind canopy)
    for (const n of DATA.NATURE) {
      if (n.x < camX - 120 || n.x > camX + viewW + 120 || n.y < camY - 120 || n.y > camY + viewH + 120) continue;
      const behindTree = player.y < n.y + 8 && Math.hypot(player.x - n.x, player.y - n.y) < (n.type === 'tree' ? 62 : 34);
      if (behindTree) {
        ctx.save();
        ctx.globalAlpha = 0.4;
        drawAtlas(ctx, `prop_${n.type}`, n.x - (n.type === 'tree' ? 48 : 24), n.y - (n.type === 'tree' ? 48 : 24));
        ctx.restore();
      } else {
        drawAtlas(ctx, `prop_${n.type}`, n.x - (n.type === 'tree' ? 48 : 24), n.y - (n.type === 'tree' ? 48 : 24));
      }
    }

    // Sparks, Twilight Fireflies & Floating Damage Texts
    ctx.fillStyle = '#fbbf24';
    for (const s of sparks) ctx.fillRect(s.x, s.y, 3, 3);
    for (const ff of fireflies) {
      if (ff.x < camX - 40 || ff.x > camX + viewW + 40 || ff.y < camY - 40 || ff.y > camY + viewH + 40) continue;
      const a = 0.25 + (Math.sin(ff.phase) * 0.5 + 0.5) * 0.6;
      ctx.fillStyle = `rgba(254, 240, 138, ${a.toFixed(2)})`;
      ctx.beginPath(); ctx.arc(ff.x, ff.y, 2.2, 0, Math.PI * 2); ctx.fill();
    }
    for (const ft of floatingTexts) {
      ctx.font = '800 14px sans-serif'; ctx.textAlign = 'center';
      ctx.fillStyle = ft.color; ctx.strokeStyle = '#0b0d12'; ctx.lineWidth = 3;
      ctx.strokeText(ft.text, ft.x, ft.y); ctx.fillText(ft.text, ft.x, ft.y);
    }

    if (activeSpeech) {
      ctx.font = '600 12px sans-serif';
      const w = Math.min(280, ctx.measureText(activeSpeech.text).width + 20);
      ctx.fillStyle = 'rgba(15,20,28,0.92)';
      ctx.fillRect(activeSpeech.x - w / 2, activeSpeech.y - 22, w, 24);
      ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 1;
      ctx.strokeRect(activeSpeech.x - w / 2, activeSpeech.y - 22, w, 24);
      ctx.fillStyle = '#f8fafc'; ctx.textAlign = 'center';
      ctx.fillText(activeSpeech.text, activeSpeech.x, activeSpeech.y - 6, w - 10);
    }

    // Debug hitboxes overlay (?debug=1 only)
    if (IS_DEBUG) {
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.85)';
      ctx.lineWidth = 2;
      for (const r of (DATA.COLLIDERS || [])) {
        ctx.strokeRect(r.x, r.y, r.w, r.h);
      }
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.9)';
      for (const st of DATA.STATIONS) {
        if (!st.npc) continue;
        const npcPos = getStationNpcPos(st, simGameHour);
        if (!npcPos) continue;
        ctx.strokeRect(npcPos.x - 14, npcPos.y + 4, 28, 18);
      }
      ctx.strokeStyle = '#34d399';
      ctx.beginPath();
      ctx.arc(player.x, player.y + PLAYER_FOOT_Y, PLAYER_RADIUS, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();

    // 9. SEASONAL TINT, LOW-RES REAL NIGHT LIGHTING & WEATHER PARTICLES (Always BELOW HUD!)
    const seasonObj = getCurrentSeason();
    const weatherObj = DATA.WEATHER_TYPES[activeWeather] || DATA.WEATHER_TYPES.clear;
    const h = simGameHour;

    // Season subtle tint
    ctx.fillStyle = seasonObj.tint;
    ctx.fillRect(0, 0, viewW, viewH);

    // Day-Night Phase Tint + Low-Res Darkness Canvas with Punched Real Light Sources!
    let darkness = 0;
    let phaseTint = null;
    if (h >= 5 && h < 7) { darkness = 0.22 * (1 - (h - 5) / 2); phaseTint = 'rgba(255, 168, 128, 0.12)'; }
    else if (h >= 17 && h < 19.5) { darkness = 0.42 * ((h - 17) / 2.5); phaseTint = 'rgba(249, 136, 56, 0.16)'; }
    else if (h >= 19.5 || h < 5) { darkness = 0.62; phaseTint = 'rgba(18, 22, 56, 0.18)'; }
    darkness = Math.min(0.74, darkness + (weatherObj.darken || 0) * weatherIntensity);

    if (phaseTint) {
      ctx.fillStyle = phaseTint;
      ctx.fillRect(0, 0, viewW, viewH);
    }

    if (darkness > 0.04) {
      const lw = lightCanvas.width;
      const lh = lightCanvas.height;
      lightCtx.globalCompositeOperation = 'source-over';
      lightCtx.clearRect(0, 0, lw, lh);
      lightCtx.fillStyle = `rgba(10, 12, 26, ${darkness.toFixed(2)})`;
      lightCtx.fillRect(0, 0, lw, lh);

      // Punch out real flickering circular light holes using pre-baked stamp (0 per-frame gradient allocations!)
      lightCtx.globalCompositeOperation = 'destination-out';
      function punchLight(wx, wy, radius) {
        const lx = (wx - camX) / 4;
        const ly = (wy - camY) / 4;
        const lr = radius / 4;
        if (lx + lr < 0 || lx - lr > lw || ly + lr < 0 || ly - lr > lh) return;
        lightCtx.drawImage(lightPunchStamp, lx - lr, ly - lr, lr * 2, lr * 2);
      }

      const flick = 0.92 + Math.sin(elapsed * 8) * 0.08;
      // Player carries a soft warm aura
      punchLight(player.x, player.y, 130);
      // North Void Portal light
      punchLight(1152, 225, 195 * flick);
      // Tavern warm bright glow at night
      punchLight(1760, 810, 210 * flick);
      // Braziers (Forge hearth turns OFF at night!)
      for (const b of DATA.BRAZIERS) {
        if (isNightHour(h) && b.x < 600 && b.y > 900) continue; // Forge off at night
        punchLight(b.x, b.y, 155 * flick);
      }

      ctx.drawImage(lightCanvas, 0, 0, viewW, viewH);
    }

    // Weather Particles (Rain / Snow / Petals / Leaves from fixed pool)
    if (state.weatherEnabled) {
      ctx.save();
      const count = weatherObj.rainRate > 0 ? Math.min(POOL_MAX, weatherObj.rainRate)
        : (weatherObj.snowRate > 0 ? Math.min(POOL_MAX, weatherObj.snowRate) : Math.min(POOL_MAX, 65));
      for (let i = 0; i < count; i++) {
        const p = weatherPool[i];
        const sx = p.x - camX;
        const sy = p.y - camY;
        if (sx < -20 || sx > viewW + 20 || sy < -20 || sy > viewH + 20) continue;

        if (weatherObj.rainRate > 0) {
          ctx.strokeStyle = 'rgba(186, 230, 253, 0.55)';
          ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx - 6, sy + 16); ctx.stroke();
        } else if (weatherObj.snowRate > 0 || seasonObj.id === 'winter') {
          ctx.fillStyle = 'rgba(241, 245, 249, 0.82)';
          ctx.fillRect(Math.round(sx), Math.round(sy), 3, 3);
        } else if (seasonObj.id === 'spring') {
          ctx.fillStyle = 'rgba(249, 168, 212, 0.8)';
          ctx.fillRect(Math.round(sx), Math.round(sy), 4, 3);
        } else if (seasonObj.id === 'autumn') {
          ctx.fillStyle = 'rgba(249, 115, 22, 0.82)';
          ctx.fillRect(Math.round(sx), Math.round(sy), 5, 3);
        }
      }
      // Blizzard frost edge mist
      if (weatherObj.fogEdge) {
        const fg = ctx.createRadialGradient(viewW / 2, viewH / 2, viewW * 0.25, viewW / 2, viewH / 2, viewW * 0.65);
        fg.addColorStop(0, 'rgba(241, 245, 249, 0)');
        fg.addColorStop(1, 'rgba(226, 232, 240, 0.35)');
        ctx.fillStyle = fg;
        ctx.fillRect(0, 0, viewW, viewH);
      }
      // Safe capped lightning flash
      if (lightningAlpha > 0) {
        ctx.fillStyle = `rgba(224, 242, 254, ${lightningAlpha.toFixed(2)})`;
        ctx.fillRect(0, 0, viewW, viewH);
      }
      ctx.restore();
    }

    if (frameTick % 3 === 0) renderMinimap();
  }

  let frameTick = 0;

  function renderMinimap() {
    if (!mCtx) return;
    const mw = minimapCanvas.width;
    const mh = minimapCanvas.height;
    const sx = mw / DATA.WORLD.width;
    const sy = mh / DATA.WORLD.height;

    // Minimap base: crisp miniature of bg-town-topdown.jpg + station dots + live player dot
    mCtx.fillStyle = '#0b0f17';
    mCtx.fillRect(0, 0, mw, mh);
    if (townMapImg.complete && townMapImg.naturalWidth > 0) {
      mCtx.globalAlpha = 0.72;
      mCtx.drawImage(townMapImg, 0, 0, mw, mh);
      mCtx.globalAlpha = 1;
    }

    // 7 Stations with distinct icon glyphs on Minimap
    const GLYPHS = { portal: 'C', stash: 'K', blacksmith: 'R', sage: 'S', arena: 'Đ', market: '$', tavern: 'Q' };
    for (const st of DATA.STATIONS) {
      const mx = Math.round(st.x * sx);
      const my = Math.round(st.y * sy);
      mCtx.fillStyle = st.minimapColor;
      mCtx.beginPath();
      mCtx.arc(mx, my, 6.5, 0, Math.PI * 2);
      mCtx.fill();
      mCtx.strokeStyle = '#0b0d12';
      mCtx.lineWidth = 1.5;
      mCtx.stroke();
      mCtx.fillStyle = '#0b0d12';
      mCtx.font = '800 8.5px sans-serif';
      mCtx.textAlign = 'center';
      mCtx.textBaseline = 'middle';
      mCtx.fillText(st.minimapGlyph || GLYPHS[st.id] || '•', mx, my + 0.5);
    }

    // Live Player Dot
    mCtx.fillStyle = '#34d399';
    mCtx.beginPath();
    mCtx.arc(player.x * sx, player.y * sy, 3.5, 0, Math.PI * 2);
    mCtx.fill();
  }

  let fpsFrames = 0;
  let fpsLastCheck = performance.now();

  function loop(ts) {
    rafId = requestAnimationFrame(loop);
    if (!lastTs) lastTs = ts;
    const deltaMs = ts - lastTs;
    if (deltaMs < MIN_FRAME_MS) return;
    const dt = Math.min(deltaMs / 1000, 0.05);
    lastTs = ts;
    frameTick++;
    update(dt);
    render();
    if (IS_DEBUG && debugFpsEl) {
      fpsFrames++;
      if (ts - fpsLastCheck >= 500) {
        debugFpsEl.textContent = String(Math.round((fpsFrames * 1000) / (ts - fpsLastCheck)));
        fpsFrames = 0;
        fpsLastCheck = ts;
      }
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = null;
    } else {
      lastTs = 0;
      if (!rafId) rafId = requestAnimationFrame(loop);
    }
  });

  rafId = requestAnimationFrame(loop);
})();
