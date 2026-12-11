const TILE = 96;
const ARENA_W = 2400;
const ARENA_H = 1800;
const CAMERA_ZOOM = 0.85;

const USED_ANIMS = [
  "Idle",
  "Running",
  "Slashing",
  "Run Slashing",
  "Shooting",
  "Run Shooting",
  "Throwing",
  "Sliding",
  "Hurt",
  "Dying",
];

const CHAR_CONFIG = {
  Valkyrie_1: { label: "Valkyrie 1 (Hộ Vệ Thép)", type: "melee", maxHp: 160, speed: 270, dmg: 28, range: 105, scale: 0.2, evasion: 0.12, crit: 0.18 },
  Valkyrie_2: { label: "Valkyrie 2 (Hộ Vệ Thép)", type: "melee", maxHp: 160, speed: 275, dmg: 30, range: 105, scale: 0.2, evasion: 0.12, crit: 0.20 },
  Valkyrie_3: { label: "Valkyrie 3 (Hộ Vệ Thép)", type: "melee", maxHp: 170, speed: 265, dmg: 32, range: 110, scale: 0.2, evasion: 0.14, crit: 0.18 },
  Forest_Ranger_1: { label: "Forest Ranger 1 (Xạ Thủ)", type: "ranged", maxHp: 115, speed: 300, dmg: 24, range: 480, scale: 0.2, evasion: 0.22, crit: 0.26 },
  Forest_Ranger_2: { label: "Forest Ranger 2 (Xạ Thủ)", type: "ranged", maxHp: 115, speed: 305, dmg: 25, range: 480, scale: 0.2, evasion: 0.24, crit: 0.26 },
  Forest_Ranger_3: { label: "Forest Ranger 3 (Cận Chiến)", type: "melee", maxHp: 140, speed: 290, dmg: 27, range: 100, scale: 0.2, evasion: 0.20, crit: 0.22 },
};

const ENEMY_CONFIG = {
  Goblin: { hp: 55, speed: 160, dmg: 10, range: 58, scale: 0.16, attackCd: 1.0, evasion: 0.15 },
  Orc: { hp: 105, speed: 130, dmg: 18, range: 68, scale: 0.19, attackCd: 1.25, evasion: 0.08 },
  Ogre: { hp: 230, speed: 100, dmg: 30, range: 82, scale: 0.25, attackCd: 1.6, evasion: 0.04 },
};

let selectedCharGlobal = "Valkyrie_1";
let activeScene = null;

function showBanner(msg, duration = 2000) {
  const el = document.getElementById("banner-msg");
  el.textContent = msg;
  el.classList.remove("hidden");
  clearTimeout(el._timer);
  el._timer = setTimeout(() => el.classList.add("hidden"), duration);
}

class CombatScene extends Phaser.Scene {
  constructor() {
    super("CombatScene");
    this.texturesReady = false;
  }

  preload() {
    const fill = document.getElementById("progress-fill");
    const text = document.getElementById("loading-text");
    this.load.on("progress", (val) => {
      const pct = Math.round(val * 100);
      fill.style.width = `${pct}%`;
      text.textContent = `${pct}%`;
    });
    this.load.json("manifest", "assets/manifest.json");
  }

  create() {
    activeScene = this;
    if (!this.texturesReady) {
      this.prepareCharacters();
    } else {
      this.startRun();
    }
  }

  prepareCharacters() {
    // Procedural spark texture for hit VFX
    const sparkC = document.createElement("canvas");
    sparkC.width = 24;
    sparkC.height = 24;
    const sCtx = sparkC.getContext("2d");
    const sg = sCtx.createRadialGradient(12, 12, 1, 12, 12, 12);
    sg.addColorStop(0, "rgba(255,255,255,1)");
    sg.addColorStop(0.5, "rgba(255,255,255,0.6)");
    sg.addColorStop(1, "rgba(255,255,255,0)");
    sCtx.fillStyle = sg;
    sCtx.fillRect(0, 0, 24, 24);
    this.textures.addCanvas("spark", sparkC);

    const manifest = this.cache.json.get("manifest");
    for (const [charName, anims] of Object.entries(manifest)) {
      for (const animName of USED_ANIMS) {
        if (!anims[animName]) continue;
        anims[animName].forEach((src, idx) => {
          this.load.image(`${charName}__${animName}__${idx}`, src);
        });
      }
    }

    const fill = document.getElementById("progress-fill");
    const text = document.getElementById("loading-text");
    this.load.on("progress", (val) => {
      const pct = Math.round(val * 100);
      fill.style.width = `${pct}%`;
      text.textContent = `Đang nạp nhân vật... ${pct}%`;
    });

    this.load.once("complete", () => {
      for (const [charName, anims] of Object.entries(manifest)) {
        for (const animName of USED_ANIMS) {
          if (!anims[animName]) continue;
          const frames = anims[animName].map((_, idx) => ({ key: `${charName}__${animName}__${idx}` }));
          const isLoop = animName === "Idle" || animName === "Running";
          this.anims.create({
            key: `${charName}__${animName}`,
            frames,
            frameRate: animName === "Idle" ? 14 : 20,
            repeat: isLoop ? -1 : 0,
          });
        }
      }
      this.texturesReady = true;
      document.getElementById("loading-overlay").classList.add("hidden");
      this.startRun();
    });

    this.load.start();
  }

  startRun() {
    this.children.removeAll(true);
    this.tweens.killAll();
    this.time.removeAllEvents();

    this.globalTime = 0;
    this.kills = 0;
    this.spawnTimer = 2.0;
    this.gameEnded = false;

    // Clean practice arena floor grid + border
    const bg = this.add.graphics().setDepth(-100);
    bg.fillStyle(0x111827, 1).fillRect(0, 0, ARENA_W, ARENA_H);
    bg.lineStyle(1, 0x1f2937, 0.7);
    for (let x = 0; x <= ARENA_W; x += TILE) bg.lineBetween(x, 0, x, ARENA_H);
    for (let y = 0; y <= ARENA_H; y += TILE) bg.lineBetween(0, y, ARENA_W, y);
    bg.lineStyle(6, 0x334155, 1).strokeRect(TILE / 2, TILE / 2, ARENA_W - TILE, ARENA_H - TILE);

    // Player
    const px = ARENA_W / 2, py = ARENA_H / 2;
    const pCfg = CHAR_CONFIG[selectedCharGlobal];
    const pShadow = this.add.ellipse(px, py + 18, 48, 16, 0x000000, 0.48).setDepth(py - 1);
    const pSprite = this.add.sprite(px, py, `${selectedCharGlobal}__Idle__0`).setScale(pCfg.scale).setOrigin(0.5, 0.58).setDepth(py);
    pSprite.play(`${selectedCharGlobal}__Idle`);

    this.player = {
      x: px, y: py, r: 24,
      charName: selectedCharGlobal,
      hp: pCfg.maxHp, maxHp: pCfg.maxHp,
      stamina: 100, maxStamina: 100,
      aimAngle: 0, attackCd: 0, throwCd: 0, ultCd: 0,
      dashTimer: 0, dashVx: 0, dashVy: 0, invulnTimer: 0, flashTimer: 0, missCd: 0,
      lockedAnim: false,
      sprite: pSprite, shadow: pShadow,
    };

    // Enemies
    this.enemies = [];
    const initialSpawns = [
      ["Goblin", px - 360, py - 240],
      ["Goblin", px + 360, py - 220],
      ["Orc", px - 380, py + 260],
      ["Orc", px + 380, py + 240],
      ["Ogre", px, py - 420],
    ];
    for (const [type, ex, ey] of initialSpawns) {
      this.spawnEnemy(type, ex, ey);
    }

    this.projectiles = [];

    this.sparkEmitter = this.add.particles(0, 0, "spark", {
      speed: { min: 90, max: 240 },
      scale: { start: 0.75, end: 0 },
      alpha: { start: 1, end: 0 },
      lifespan: { min: 220, max: 420 },
      blendMode: "ADD",
      emitting: false,
    }).setDepth(5000);

    const cam = this.cameras.main;
    cam.setBounds(0, 0, ARENA_W, ARENA_H);
    cam.setZoom(CAMERA_ZOOM);
    cam.startFollow(this.player.sprite, true, 0.14, 0.14);

    this.keys = this.input.keyboard.addKeys({
      W: "W", A: "A", S: "S", D: "D",
      UP: "UP", DOWN: "DOWN", LEFT: "LEFT", RIGHT: "RIGHT",
      SHIFT: "SHIFT",
    });

    this.input.off("pointerdown");
    this.input.on("pointerdown", (ptr) => {
      if (ptr.rightButtonDown()) this.throwSkill();
      else this.primaryAttack();
    });

    document.getElementById("end-modal").classList.add("hidden");
    this.updateHud();
    showBanner("⚔️ Đấu trường Di chuyển & Chiến đấu sẵn sàng!", 2200);
  }

  spawnEnemy(type, x, y) {
    const cfg = ENEMY_CONFIG[type];
    const shadow = this.add.ellipse(x, y + 18, type === "Ogre" ? 54 : 40, 14, 0x000000, 0.45).setDepth(y - 1);
    const sp = this.add.sprite(x, y, `${type}__Idle__0`).setScale(cfg.scale).setOrigin(0.5, 0.58).setDepth(y);
    sp.play(`${type}__Idle`);
    const bw = type === "Ogre" ? 56 : 40;
    const hpBg = this.add.rectangle(x, y - 46, bw, 6, 0x111827).setDepth(y + 10);
    const hpFill = this.add.rectangle(x - bw / 2, y - 46, bw, 6, 0xef4444).setOrigin(0, 0.5).setDepth(y + 11);
    const label = this.add.text(x, y - 56, type, { font: "11px sans-serif", color: "#cbd5e1", stroke: "#090c12", strokeThickness: 3 }).setOrigin(0.5).setDepth(y + 11);

    this.enemies.push({
      type, x, y, r: type === "Ogre" ? 30 : 22,
      hp: cfg.hp, maxHp: cfg.hp, speed: cfg.speed, dmg: cfg.dmg, range: cfg.range,
      attackCd: 0, flashTimer: 0, dead: false, lockedAnim: false, bw,
      sprite: sp, shadow, hpBg, hpFill, label,
    });
  }

  playOneShot(ent, animName) {
    const key = `${ent.charName || ent.type}__${animName}`;
    if (!this.anims.exists(key)) return;
    ent.lockedAnim = true;
    ent.sprite.play(key);
    ent.sprite.once("animationcomplete", () => {
      ent.lockedAnim = false;
      if (!ent.dead) ent.sprite.play(`${ent.charName || ent.type}__Idle`, true);
    });
  }

  clampArena(ent) {
    const pad = TILE / 2 + ent.r;
    ent.x = Math.max(pad, Math.min(ARENA_W - pad, ent.x));
    ent.y = Math.max(pad, Math.min(ARENA_H - pad, ent.y));
  }

  addFloatingText(x, y, text, color = "#ffffff", scale = 1) {
    const t = this.add.text(x, y, text, {
      font: `bold ${Math.round(18 * scale)}px system-ui, sans-serif`,
      color,
      stroke: "#090c12",
      strokeThickness: 4,
    }).setOrigin(0.5).setDepth(8000);
    this.tweens.add({
      targets: t,
      y: y - 42,
      alpha: 0,
      duration: 750,
      ease: "Cubic.Out",
      onComplete: () => t.destroy(),
    });
  }

  spawnHitVfx(x, y, radius = 40, tint = 0xfbbf24) {
    const ring = this.add.circle(x, y, 8, tint, 0.45).setStrokeStyle(3, 0xffffff, 0.9).setDepth(6000);
    this.tweens.add({
      targets: ring,
      scale: radius / 10,
      alpha: 0,
      duration: 240,
      onComplete: () => ring.destroy(),
    });
    this.sparkEmitter.setParticleTint(tint);
    this.sparkEmitter.emitParticleAt(x, y, 10);
  }

  damageEnemy(e, rawDmg, kx, ky) {
    if (e.dead) return;
    const eCfg = ENEMY_CONFIG[e.type];
    if (Math.random() < (eCfg.evasion || 0.08)) {
      this.addFloatingText(e.x, e.y - 44, "MISS!", "#94a3b8", 1.1);
      return;
    }
    const pCfg = CHAR_CONFIG[this.player.charName];
    const isCrit = Math.random() < (pCfg.crit || 0.15);
    const dmg = Math.round(rawDmg * (isCrit ? 1.65 : 1) * (0.9 + Math.random() * 0.2));
    e.hp -= dmg;
    e.flashTimer = 0.14;
    e.sprite.setTint(0xffffff);
    e.x += kx;
    e.y += ky;
    this.clampArena(e);

    this.addFloatingText(
      e.x + (Math.random() - 0.5) * 14,
      e.y - 44,
      isCrit ? `CRIT -${dmg}!` : `-${dmg}`,
      isCrit ? "#facc15" : "#fb7185",
      isCrit ? 1.35 : 1.05
    );
    this.spawnHitVfx(e.x, e.y - 8, isCrit ? 48 : 34, isCrit ? 0xfacc15 : 0xf97316);
    if (isCrit) this.cameras.main.shake(90, 0.004);

    if (e.hp <= 0) {
      e.hp = 0;
      e.dead = true;
      e.hpBg.setVisible(false);
      e.hpFill.setVisible(false);
      e.label.setVisible(false);
      e.sprite.play(`${e.type}__Dying`);
      this.kills++;
      this.sparkEmitter.setParticleTint(0xef4444);
      this.sparkEmitter.emitParticleAt(e.x, e.y, 16);
      this.time.delayedCall(1500, () => {
        e.sprite.destroy();
        e.shadow.destroy();
        e.hpBg.destroy();
        e.hpFill.destroy();
        e.label.destroy();
        this.enemies = this.enemies.filter((x) => x !== e);
      });
      this.updateHud();
    } else {
      this.playOneShot(e, "Hurt");
    }
  }

  damagePlayer(rawDmg) {
    const p = this.player;
    if (p.invulnTimer > 0 || this.gameEnded) return;
    const pCfg = CHAR_CONFIG[p.charName];
    if (Math.random() < (pCfg.evasion || 0.12)) {
      if (p.missCd <= 0) {
        p.missCd = 0.45;
        this.addFloatingText(p.x, p.y - 46, "MISS!", "#38bdf8", 1.15);
      }
      return;
    }
    const dmg = Math.max(1, Math.round(rawDmg * (0.9 + Math.random() * 0.2)));
    p.hp = Math.max(0, p.hp - dmg);
    p.invulnTimer = 0.55;
    p.flashTimer = 0.18;
    p.sprite.setTint(0xff4444);
    this.addFloatingText(p.x, p.y - 48, `-${dmg}`, "#ef4444", 1.15);
    this.spawnHitVfx(p.x, p.y - 6, 38, 0xef4444);
    this.cameras.main.shake(120, 0.006);
    this.playOneShot(p, "Hurt");
    this.updateHud();

    if (p.hp <= 0) {
      this.gameEnded = true;
      p.sprite.play(`${p.charName}__Dying`);
      this.showEndModal();
    }
  }

  primaryAttack() {
    const p = this.player;
    if (!p || p.attackCd > 0 || this.gameEnded) return;
    const cfg = CHAR_CONFIG[p.charName];
    p.attackCd = cfg.type === "melee" ? 0.38 : 0.34;
    const ang = p.aimAngle;
    p.sprite.setFlipX(Math.cos(ang) < 0);

    if (cfg.type === "melee") {
      this.playOneShot(p, "Slashing");
      const arcGfx = this.add.graphics({ x: p.x, y: p.y }).setDepth(p.y + 5);
      arcGfx.fillStyle(0xfbbf24, 0.75);
      arcGfx.slice(0, 0, cfg.range, ang - 0.9, ang + 0.9, false);
      arcGfx.fillPath();
      this.tweens.add({ targets: arcGfx, alpha: 0, scale: 1.08, duration: 160, onComplete: () => arcGfx.destroy() });

      for (const e of this.enemies) {
        if (e.dead) continue;
        const dx = e.x - p.x, dy = e.y - p.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= cfg.range + e.r) {
          let diff = Math.abs(Math.atan2(dy, dx) - ang);
          if (diff > Math.PI) diff = Math.PI * 2 - diff;
          if (diff <= Math.PI * 0.55) {
            this.damageEnemy(e, cfg.dmg, Math.cos(ang) * 26, Math.sin(ang) * 26);
          }
        }
      }
    } else {
      this.playOneShot(p, "Shooting");
      const sp = this.add.rectangle(p.x + Math.cos(ang) * 24, p.y + Math.sin(ang) * 24, 22, 5, 0xa7f3d0).setRotation(ang).setDepth(p.y + 5);
      this.projectiles.push({
        x: sp.x, y: sp.y, vx: Math.cos(ang) * 760, vy: Math.sin(ang) * 760,
        dmg: cfg.dmg, life: 0.75, pierce: 1, explosive: false, sp, hitSet: new Set(),
      });
    }
  }

  throwSkill() {
    const p = this.player;
    if (!p || p.throwCd > 0 || this.gameEnded) return;
    p.throwCd = 2.4;
    const ang = p.aimAngle;
    p.sprite.setFlipX(Math.cos(ang) < 0);
    this.playOneShot(p, "Throwing");
    const isMelee = CHAR_CONFIG[p.charName].type === "melee";
    const sp = this.add.circle(p.x + Math.cos(ang) * 22, p.y + Math.sin(ang) * 22, 9, isMelee ? 0xfbbf24 : 0x34d399).setStrokeStyle(2, 0xffffff).setDepth(p.y + 5);
    this.projectiles.push({
      x: sp.x, y: sp.y, vx: Math.cos(ang) * 560, vy: Math.sin(ang) * 560,
      dmg: isMelee ? 46 : 38, life: 0.9, pierce: isMelee ? 1 : 4, explosive: isMelee, sp, hitSet: new Set(),
    });
  }

  triggerUltimate() {
    const p = this.player;
    if (!p || p.ultCd > 0 || this.gameEnded) return;
    p.ultCd = 8.0;
    const cfg = CHAR_CONFIG[p.charName];
    const ptr = this.input.activePointer;
    const wp = this.cameras.main.getWorldPoint(ptr.x, ptr.y);
    const tx = cfg.type === "melee" ? p.x : wp.x;
    const ty = cfg.type === "melee" ? p.y : wp.y;
    const rad = cfg.type === "melee" ? 185 : 175;

    this.playOneShot(p, cfg.type === "melee" ? "Slashing" : "Shooting");
    showBanner(cfg.type === "melee" ? "⚡ PHÁO ĐÀI BẤT DIỆT!" : "🏹 MƯA TÊN BÃO TÁP!", 1200);
    const ring = this.add.circle(tx, ty, 20).setStrokeStyle(6, cfg.type === "melee" ? 0xfbbf24 : 0x34d399).setDepth(6500);
    this.tweens.add({ targets: ring, scale: rad / 20, alpha: 0, duration: 360, onComplete: () => ring.destroy() });

    for (const e of this.enemies) {
      if (!e.dead && Math.hypot(e.x - tx, e.y - ty) <= rad + e.r) {
        const ang = Math.atan2(e.y - tx, e.x - ty);
        this.damageEnemy(e, 68, Math.cos(ang) * 32, Math.sin(ang) * 32);
      }
    }
    this.cameras.main.shake(200, 0.008);
  }

  triggerDash(mx, my) {
    const p = this.player;
    if (!p || p.dashTimer > 0 || p.stamina < 28 || this.gameEnded) return;
    p.stamina -= 28;
    const ang = mx === 0 && my === 0 ? p.aimAngle : Math.atan2(my, mx);
    p.dashVx = Math.cos(ang) * 690;
    p.dashVy = Math.sin(ang) * 690;
    p.dashTimer = 0.18;
    p.invulnTimer = Math.max(p.invulnTimer, 0.25);
    this.playOneShot(p, "Sliding");
    this.updateHud();
  }

  switchCharacter(charName) {
    if (!CHAR_CONFIG[charName] || !this.player || this.gameEnded) return;
    selectedCharGlobal = charName;
    const cfg = CHAR_CONFIG[charName];
    const p = this.player;
    const pct = p.hp / p.maxHp;
    p.charName = charName;
    p.maxHp = cfg.maxHp;
    p.hp = Math.max(1, Math.round(cfg.maxHp * pct));
    p.sprite.setScale(cfg.scale);
    p.lockedAnim = false;
    p.sprite.play(`${charName}__Idle`);
    this.updateHud();
    showBanner(`✨ Đã chuyển sang ${cfg.label}`, 1600);
  }

  showEndModal() {
    document.getElementById("end-title").textContent = "WIPED! (TỬ TRẬN)";
    document.getElementById("end-subtitle").textContent = "Bạn đã ngã xuống trong đấu trường.";
    document.getElementById("end-stats").innerHTML = `<div>💀 Quái đã hạ: <strong>${this.kills}</strong></div>`;
    document.getElementById("end-modal").classList.remove("hidden");
  }

  updateHud() {
    if (!this.player) return;
    const p = this.player;
    document.getElementById("char-name").textContent = CHAR_CONFIG[p.charName].label;
    document.getElementById("hp-fill").style.width = `${(p.hp / p.maxHp) * 100}%`;
    document.getElementById("hp-text").textContent = `${Math.ceil(p.hp)} / ${p.maxHp}`;
    document.getElementById("sta-fill").style.width = `${(p.stamina / p.maxStamina) * 100}%`;
    document.getElementById("sta-text").textContent = `${Math.floor(p.stamina)} / ${p.maxStamina}`;
    document.getElementById("kill-count").textContent = this.kills;
  }

  update(time, delta) {
    const dt = Math.min(0.05, delta / 1000);
    this.globalTime += dt;
    const p = this.player;
    if (!p) return;

    if (!this.gameEnded) {
      p.attackCd = Math.max(0, p.attackCd - dt);
      p.throwCd = Math.max(0, p.throwCd - dt);
      p.ultCd = Math.max(0, p.ultCd - dt);
      p.invulnTimer = Math.max(0, p.invulnTimer - dt);
      p.missCd = Math.max(0, p.missCd - dt);
      if (p.flashTimer > 0) {
        p.flashTimer = Math.max(0, p.flashTimer - dt);
        if (p.flashTimer === 0) p.sprite.clearTint();
      }
      if (p.dashTimer <= 0 && p.stamina < p.maxStamina) {
        p.stamina = Math.min(p.maxStamina, p.stamina + 20 * dt);
        this.updateHud();
      }

      const ptr = this.input.activePointer;
      const wp = this.cameras.main.getWorldPoint(ptr.x, ptr.y);
      p.aimAngle = Math.atan2(wp.y - p.y, wp.x - p.x);

      let mx = 0, my = 0;
      if (this.keys.W.isDown || this.keys.UP.isDown) my -= 1;
      if (this.keys.S.isDown || this.keys.DOWN.isDown) my += 1;
      if (this.keys.A.isDown || this.keys.LEFT.isDown) mx -= 1;
      if (this.keys.D.isDown || this.keys.RIGHT.isDown) mx += 1;
      if (Phaser.Input.Keyboard.JustDown(this.keys.SHIFT)) this.triggerDash(mx, my);

      const cfg = CHAR_CONFIG[p.charName];
      if (p.dashTimer > 0) {
        p.dashTimer -= dt;
        p.x += p.dashVx * dt;
        p.y += p.dashVy * dt;
      } else if (mx !== 0 || my !== 0) {
        const len = Math.hypot(mx, my);
        p.x += (mx / len) * cfg.speed * dt;
        p.y += (my / len) * cfg.speed * dt;
        if (!p.lockedAnim) p.sprite.play(`${p.charName}__Running`, true);
        p.sprite.setFlipX(mx < 0);
      } else if (!p.lockedAnim) {
        p.sprite.play(`${p.charName}__Idle`, true);
        p.sprite.setFlipX(Math.cos(p.aimAngle) < 0);
      }

      this.clampArena(p);
      p.sprite.setPosition(p.x, p.y).setDepth(p.y);
      p.shadow.setPosition(p.x, p.y + 18).setDepth(p.y - 1);

      if (ptr.isDown && !ptr.rightButtonDown()) this.primaryAttack();
    }

    // Spawn more enemies if fewer than 6 alive
    this.spawnTimer -= dt;
    const aliveCount = this.enemies.filter((e) => !e.dead).length;
    if (this.spawnTimer <= 0 && aliveCount < 6 && !this.gameEnded) {
      this.spawnTimer = 4.0;
      const types = ["Goblin", "Goblin", "Orc", "Ogre"];
      const t = types[Math.floor(Math.random() * types.length)];
      const ang = Math.random() * Math.PI * 2;
      const sx = Math.max(120, Math.min(ARENA_W - 120, p.x + Math.cos(ang) * 460));
      const sy = Math.max(120, Math.min(ARENA_H - 120, p.y + Math.sin(ang) * 380));
      this.spawnEnemy(t, sx, sy);
    }

    // Update Enemies
    for (const e of this.enemies) {
      e.attackCd = Math.max(0, e.attackCd - dt);
      if (e.flashTimer > 0) {
        e.flashTimer = Math.max(0, e.flashTimer - dt);
        if (e.flashTimer === 0) e.sprite.clearTint();
      }
      if (e.dead) continue;
      const dx = p.x - e.x, dy = p.y - e.y;
      const dist = Math.hypot(dx, dy);
      e.sprite.setFlipX(dx < 0);

      if (dist < 620 && dist > e.range && !this.gameEnded) {
        e.x += (dx / dist) * e.speed * dt;
        e.y += (dy / dist) * e.speed * dt;
        this.clampArena(e);
        if (!e.lockedAnim) e.sprite.play(`${e.type}__Running`, true);
      } else if (dist <= e.range && !this.gameEnded && e.attackCd <= 0) {
        e.attackCd = ENEMY_CONFIG[e.type].attackCd;
        this.playOneShot(e, "Slashing");
        this.damagePlayer(e.dmg);
      } else if (dist >= 620 && !e.lockedAnim) {
        e.sprite.play(`${e.type}__Idle`, true);
      }

      e.sprite.setPosition(e.x, e.y).setDepth(e.y);
      e.shadow.setPosition(e.x, e.y + 18).setDepth(e.y - 1);
      e.hpBg.setPosition(e.x, e.y - 46).setDepth(e.y + 10);
      e.hpFill.setPosition(e.x - e.bw / 2, e.y - 46).setDisplaySize(e.bw * (e.hp / e.maxHp), 6).setDepth(e.y + 11);
      e.label.setPosition(e.x, e.y - 56).setDepth(e.y + 11);
    }

    // Projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.life -= dt;
      pr.sp.setPosition(pr.x, pr.y);

      let remove = pr.life <= 0 || pr.x < TILE / 2 || pr.x > ARENA_W - TILE / 2 || pr.y < TILE / 2 || pr.y > ARENA_H - TILE / 2;
      if (!remove) {
        for (const e of this.enemies) {
          if (e.dead || pr.hitSet.has(e)) continue;
          if (Math.hypot(e.x - pr.x, e.y - pr.y) <= e.r + 12) {
            pr.hitSet.add(e);
            this.damageEnemy(e, pr.dmg, pr.vx * 0.04, pr.vy * 0.04);
            if (pr.explosive) {
              this.spawnHitVfx(pr.x, pr.y, 70, 0xfbbf24);
              remove = true;
              break;
            }
            pr.pierce--;
            if (pr.pierce <= 0) { remove = true; break; }
          }
        }
      }
      if (remove) {
        pr.sp.destroy();
        this.projectiles.splice(i, 1);
      }
    }
  }
}

// Global UI Listeners
document.querySelectorAll(".char-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".char-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    activeScene?.switchCharacter(btn.dataset.char);
  });
});

document.getElementById("restart-btn").addEventListener("click", () => activeScene?.startRun());

window.addEventListener("keydown", (e) => {
  if (!activeScene) return;
  const k = e.key.toLowerCase();
  if (k === "j") activeScene.primaryAttack();
  else if (k === "k") activeScene.throwSkill();
  else if (k === "q") activeScene.triggerUltimate();
  else if (["1", "2", "3", "4", "5", "6"].includes(e.key)) {
    const idx = parseInt(e.key, 10) - 1;
    const btns = document.querySelectorAll(".char-btn");
    if (btns[idx]) btns[idx].click();
  }
});

window.addEventListener("contextmenu", (e) => e.preventDefault());

new Phaser.Game({
  type: Phaser.WEBGL,
  parent: "game-container",
  width: window.innerWidth,
  height: window.innerHeight,
  backgroundColor: "#0b0e14",
  scale: { mode: Phaser.Scale.RESIZE, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [CombatScene],
});
