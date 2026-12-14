const SRC_TILE = 16;
const PIXEL_SCALE = 4;
const TILE = SRC_TILE * PIXEL_SCALE; // 64px per tile (crisp 4x integer pixel scale)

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
  Valkyrie_1: { label: "Valkyrie 1 (Hộ Vệ Thép)", type: "melee", maxHp: 160, speed: 220, dmg: 28, range: 86, scale: 0.14, evasion: 0.12, crit: 0.18 },
  Valkyrie_2: { label: "Valkyrie 2 (Hộ Vệ Thép)", type: "melee", maxHp: 160, speed: 225, dmg: 30, range: 86, scale: 0.14, evasion: 0.12, crit: 0.20 },
  Valkyrie_3: { label: "Valkyrie 3 (Hộ Vệ Thép)", type: "melee", maxHp: 170, speed: 215, dmg: 32, range: 90, scale: 0.14, evasion: 0.14, crit: 0.18 },
  Forest_Ranger_1: { label: "Forest Ranger 1 (Xạ Thủ)", type: "ranged", maxHp: 115, speed: 245, dmg: 24, range: 380, scale: 0.14, evasion: 0.22, crit: 0.26 },
  Forest_Ranger_2: { label: "Forest Ranger 2 (Xạ Thủ)", type: "ranged", maxHp: 115, speed: 250, dmg: 25, range: 380, scale: 0.14, evasion: 0.24, crit: 0.26 },
  Forest_Ranger_3: { label: "Forest Ranger 3 (Cận Chiến)", type: "melee", maxHp: 140, speed: 240, dmg: 27, range: 82, scale: 0.14, evasion: 0.20, crit: 0.22 },
};

const ENEMY_CONFIG = {
  Goblin: { hp: 55, speed: 135, dmg: 10, range: 48, scale: 0.12, attackCd: 1.0, evasion: 0.15 },
  Orc: { hp: 105, speed: 110, dmg: 18, range: 54, scale: 0.14, attackCd: 1.25, evasion: 0.08 },
  Ogre: { hp: 230, speed: 85, dmg: 30, range: 64, scale: 0.18, attackCd: 1.6, evasion: 0.04 },
};

let selectedCharGlobal = "Valkyrie_1";
let activeScene = null;

function tileCenter(c, r) {
  return { x: c * TILE + TILE / 2, y: r * TILE + TILE / 2 };
}

function showBanner(msg, duration = 2200) {
  const el = document.getElementById("banner-msg");
  el.textContent = msg;
  el.classList.remove("hidden");
  clearTimeout(el._timer);
  el._timer = setTimeout(() => el.classList.add("hidden"), duration);
}

class PixelDungeonScene extends Phaser.Scene {
  constructor() {
    super("PixelDungeonScene");
    this.texturesReady = false;
    this.animTiles = [];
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
    this.load.json("dungeon1", "maps/dungeon1.json");
  }

  create() {
    activeScene = this;
    if (!this.texturesReady) {
      this.prepareAssetsAndCharacters();
    } else {
      this.startRun();
    }
  }

  prepareAssetsAndCharacters() {
    // Procedural spark texture for hit VFX
    const sparkC = document.createElement("canvas");
    sparkC.width = 16; sparkC.height = 16;
    const sCtx = sparkC.getContext("2d");
    sCtx.fillStyle = "#ffffff";
    sCtx.fillRect(4, 4, 8, 8);
    this.textures.addCanvas("spark", sparkC);

    // Queue all tileset PNGs from dungeon1.json
    const mapData = this.cache.json.get("dungeon1");
    for (const ts of mapData.tilesets) {
      this.load.spritesheet(`ts_${ts.name}`, ts.source, {
        frameWidth: SRC_TILE,
        frameHeight: SRC_TILE,
      });
    }

    // Queue character sprites from manifest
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
      text.textContent = `Đang nạp Pixel Dungeon & Nhân vật... ${pct}%`;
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

  resolveGid(rawGid) {
    const gid = rawGid & 0x1fffffff;
    const flipX = Boolean(rawGid & 0x80000000);
    const flipY = Boolean(rawGid & 0x40000000);
    const mapData = this.mapData;
    for (let i = mapData.tilesets.length - 1; i >= 0; i--) {
      const ts = mapData.tilesets[i];
      if (gid >= ts.firstgid) {
        return { ts, frame: gid - ts.firstgid, gid, flipX, flipY };
      }
    }
    return null;
  }

  startRun() {
    this.children.removeAll(true);
    this.tweens.killAll();
    this.time.removeAllEvents();

    const mapData = this.cache.json.get("dungeon1");
    this.mapData = mapData;
    this.mapCols = mapData.width;
    this.mapRows = mapData.height;
    this.worldW = this.mapCols * TILE;
    this.worldH = this.mapRows * TILE;
    this.solidGrid = mapData.solid;

    this.globalTime = 0;
    this.kills = 0;
    this.spawnTimer = 2.5;
    this.gameEnded = false;

    // 1. Render all 15 TMX layers: bake static tiles into crisp 16px canvas scaled 4x, arch overhangs on top of player, and animated/door sprites!
    const staticCanvas = document.createElement("canvas");
    staticCanvas.width = this.mapCols * SRC_TILE;
    staticCanvas.height = this.mapRows * SRC_TILE;
    const sCtx = staticCanvas.getContext("2d");
    sCtx.imageSmoothingEnabled = false;

    const overhangCanvas = document.createElement("canvas");
    overhangCanvas.width = this.mapCols * SRC_TILE;
    overhangCanvas.height = this.mapRows * SRC_TILE;
    const oCtx = overhangCanvas.getContext("2d");
    oCtx.imageSmoothingEnabled = false;

    this.animTiles = [];
    this.doorSprites = [];
    const animMap = mapData.animations || {};

    for (let li = 0; li < mapData.layers.length; li++) {
      const layer = mapData.layers[li];
      for (let i = 0; i < layer.data.length; i++) {
        const rawGid = layer.data[i];
        if (rawGid === 0) continue;
        const info = this.resolveGid(rawGid);
        if (!info) continue;

        const c = i % this.mapCols;
        const r = Math.floor(i / this.mapCols);
        const animFrames = animMap[String(info.gid)];

        if (animFrames && animFrames.length > 0) {
          const sp = this.add.sprite(c * TILE + TILE / 2, r * TILE + TILE / 2, `ts_${info.ts.name}`, info.frame)
            .setScale(PIXEL_SCALE)
            .setFlip(info.flipX, info.flipY)
            .setDepth(-95 + li);
          this.animTiles.push({
            sp,
            frames: animFrames.map((f) => this.resolveGid(f.gid)),
            dur: (animFrames[0].duration || 150) / 1000,
            phase: ((c * 7 + r * 13) % 5) * 0.08,
          });
        } else if (info.ts.name === "doors_lever_chest_animation" && (info.frame % info.ts.columns) < 10) {
          const sp = this.add.sprite(c * TILE + TILE / 2, r * TILE + TILE / 2, `ts_${info.ts.name}`, info.frame)
            .setScale(PIXEL_SCALE)
            .setFlip(info.flipX, info.flipY)
            .setDepth(-20);
          this.doorSprites.push({ sp, x: c * TILE + TILE / 2, y: r * TILE + TILE / 2, cols: info.ts.columns, baseFrame: info.frame, opened: false });
        } else {
          const col = info.frame % info.ts.columns;
          const row = Math.floor(info.frame / info.ts.columns);
          const isArchOverhang = layer.name === "Walls" && info.ts.name === "walls_floor" && row === 25 && col >= 4;
          const targetCtx = isArchOverhang ? oCtx : sCtx;
          const srcImg = this.textures.get(`ts_${info.ts.name}`).getSourceImage();
          const sx = col * SRC_TILE;
          const sy = row * SRC_TILE;
          targetCtx.save();
          targetCtx.translate(c * SRC_TILE + (info.flipX ? SRC_TILE : 0), r * SRC_TILE + (info.flipY ? SRC_TILE : 0));
          targetCtx.scale(info.flipX ? -1 : 1, info.flipY ? -1 : 1);
          targetCtx.drawImage(srcImg, sx, sy, SRC_TILE, SRC_TILE, 0, 0, SRC_TILE, SRC_TILE);
          targetCtx.restore();
        }
      }
    }

    if (this.textures.exists("tmx_static_baked")) this.textures.remove("tmx_static_baked");
    this.textures.addCanvas("tmx_static_baked", staticCanvas);
    this.add.image(this.worldW / 2, this.worldH / 2, "tmx_static_baked")
      .setDisplaySize(this.worldW, this.worldH)
      .setDepth(-100);

    if (this.textures.exists("tmx_overhang_baked")) this.textures.remove("tmx_overhang_baked");
    this.textures.addCanvas("tmx_overhang_baked", overhangCanvas);
    this.add.image(this.worldW / 2, this.worldH / 2, "tmx_overhang_baked")
      .setDisplaySize(this.worldW, this.worldH)
      .setDepth(4500);

    // 2. Player
    const spPos = tileCenter(...mapData.spawn);
    const pCfg = CHAR_CONFIG[selectedCharGlobal];
    const pShadow = this.add.ellipse(spPos.x, spPos.y + 14, 34, 12, 0x000000, 0.48).setDepth(spPos.y - 1);
    const pSprite = this.add.sprite(spPos.x, spPos.y, `${selectedCharGlobal}__Idle__0`)
      .setScale(pCfg.scale).setOrigin(0.5, 0.58).setDepth(spPos.y);
    pSprite.play(`${selectedCharGlobal}__Idle`);

    this.player = {
      x: spPos.x, y: spPos.y, r: 16,
      charName: selectedCharGlobal,
      hp: pCfg.maxHp, maxHp: pCfg.maxHp,
      stamina: 100, maxStamina: 100,
      aimAngle: 0, attackCd: 0, throwCd: 0, ultCd: 0,
      dashTimer: 0, dashVx: 0, dashVy: 0, invulnTimer: 0, flashTimer: 0, missCd: 0,
      lockedAnim: false,
      sprite: pSprite, shadow: pShadow,
    };

    // 3. Enemies
    this.enemies = [];
    for (const [type, c, r] of (mapData.enemies || [])) {
      const p = tileCenter(c, r);
      this.spawnEnemy(type, p.x, p.y);
    }

    this.projectiles = [];
    this.sparkEmitter = this.add.particles(0, 0, "spark", {
      speed: { min: 70, max: 190 },
      scale: { start: 0.7, end: 0 },
      alpha: { start: 1, end: 0 },
      lifespan: { min: 200, max: 380 },
      blendMode: "ADD",
      emitting: false,
    }).setDepth(5000);

    // 4. Camera
    const cam = this.cameras.main;
    cam.setBounds(0, 0, this.worldW, this.worldH);
    cam.setZoom(1.0);
    cam.startFollow(this.player.sprite, true, 0.16, 0.16);

    // 5. Input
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
    showBanner("⚔️ Pixel Art Dungeon (CraftPix TMX 15 Layers) — Sẵn sàng chiến đấu!", 2600);
  }

  spawnEnemy(type, x, y) {
    const cfg = ENEMY_CONFIG[type];
    const shadow = this.add.ellipse(x, y + 14, type === "Ogre" ? 38 : 28, 10, 0x000000, 0.45).setDepth(y - 1);
    const sp = this.add.sprite(x, y, `${type}__Idle__0`).setScale(cfg.scale).setOrigin(0.5, 0.58).setDepth(y);
    sp.play(`${type}__Idle`);
    const bw = type === "Ogre" ? 44 : 32;
    const hpBg = this.add.rectangle(x, y - 34, bw, 5, 0x111827).setDepth(y + 10);
    const hpFill = this.add.rectangle(x - bw / 2, y - 34, bw, 5, 0xef4444).setOrigin(0, 0.5).setDepth(y + 11);
    const label = this.add.text(x, y - 43, type, {
      font: "10px sans-serif", color: "#cbd5e1", stroke: "#090c12", strokeThickness: 3,
    }).setOrigin(0.5).setDepth(y + 11);

    this.enemies.push({
      type, x, y, r: type === "Ogre" ? 22 : 16,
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

  isSolidAtWorld(wx, wy) {
    const c = Math.floor(wx / TILE);
    const r = Math.floor(wy / TILE);
    if (r < 0 || r >= this.mapRows || c < 0 || c >= this.mapCols) return true;
    return this.solidGrid[r * this.mapCols + c] === 1;
  }

  resolveCircleWorld(ent) {
    ent.x = Math.max(ent.r, Math.min(this.worldW - ent.r, ent.x));
    ent.y = Math.max(ent.r, Math.min(this.worldH - ent.r, ent.y));
    const minC = Math.max(0, Math.floor((ent.x - ent.r) / TILE) - 1);
    const maxC = Math.min(this.mapCols - 1, Math.floor((ent.x + ent.r) / TILE) + 1);
    const minR = Math.max(0, Math.floor((ent.y - ent.r) / TILE) - 1);
    const maxR = Math.min(this.mapRows - 1, Math.floor((ent.y + ent.r) / TILE) + 1);
    for (let r = minR; r <= maxR; r++) {
      for (let c = minC; c <= maxC; c++) {
        if (this.solidGrid[r * this.mapCols + c] !== 1) continue;
        const rx = c * TILE, ry = r * TILE;
        const nx = Math.max(rx, Math.min(ent.x, rx + TILE));
        const ny = Math.max(ry, Math.min(ent.y, ry + TILE));
        const dx = ent.x - nx, dy = ent.y - ny;
        const distSq = dx * dx + dy * dy;
        if (distSq < ent.r * ent.r) {
          const dist = Math.sqrt(distSq) || 0.001;
          const overlap = ent.r - dist;
          ent.x += (dx / dist) * overlap;
          ent.y += (dy / dist) * overlap;
        }
      }
    }
  }

  addFloatingText(x, y, text, color = "#ffffff", scale = 1) {
    const t = this.add.text(x, y, text, {
      font: `bold ${Math.round(16 * scale)}px system-ui, sans-serif`,
      color, stroke: "#090c12", strokeThickness: 4,
    }).setOrigin(0.5).setDepth(8000);
    this.tweens.add({
      targets: t, y: y - 34, alpha: 0, duration: 700, ease: "Cubic.Out",
      onComplete: () => t.destroy(),
    });
  }

  spawnHitVfx(x, y, radius = 32, tint = 0xfbbf24) {
    const ring = this.add.circle(x, y, 6, tint, 0.45).setStrokeStyle(2, 0xffffff, 0.9).setDepth(6000);
    this.tweens.add({ targets: ring, scale: radius / 8, alpha: 0, duration: 220, onComplete: () => ring.destroy() });
    this.sparkEmitter.setParticleTint(tint);
    this.sparkEmitter.emitParticleAt(x, y, 10);
  }

  damageEnemy(e, rawDmg, kx, ky) {
    if (e.dead) return;
    const eCfg = ENEMY_CONFIG[e.type];
    if (Math.random() < (eCfg.evasion || 0.08)) {
      this.addFloatingText(e.x, e.y - 34, "MISS!", "#94a3b8", 1.05);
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
    this.resolveCircleWorld(e);

    this.addFloatingText(e.x + (Math.random() - 0.5) * 12, e.y - 34, isCrit ? `CRIT -${dmg}!` : `-${dmg}`, isCrit ? "#facc15" : "#fb7185", isCrit ? 1.3 : 1.0);
    this.spawnHitVfx(e.x, e.y - 6, isCrit ? 38 : 28, isCrit ? 0xfacc15 : 0xf97316);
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
      this.sparkEmitter.emitParticleAt(e.x, e.y, 14);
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
        this.addFloatingText(p.x, p.y - 38, "MISS!", "#38bdf8", 1.1);
      }
      return;
    }
    const dmg = Math.max(1, Math.round(rawDmg * (0.9 + Math.random() * 0.2)));
    p.hp = Math.max(0, p.hp - dmg);
    p.invulnTimer = 0.55;
    p.flashTimer = 0.18;
    p.sprite.setTint(0xff4444);
    this.addFloatingText(p.x, p.y - 38, `-${dmg}`, "#ef4444", 1.1);
    this.spawnHitVfx(p.x, p.y - 6, 30, 0xef4444);
    this.cameras.main.shake(110, 0.005);
    this.playOneShot(p, "Hurt");
    this.updateHud();

    if (p.hp <= 0) {
      this.gameEnded = true;
      p.sprite.play(`${p.charName}__Dying`);
      document.getElementById("end-title").textContent = "WIPED! (TỬ TRẬN)";
      document.getElementById("end-subtitle").textContent = "Bạn đã ngã xuống trong hầm ngục.";
      document.getElementById("end-stats").innerHTML = `<div>💀 Quái đã hạ: <strong>${this.kills}</strong></div>`;
      document.getElementById("end-modal").classList.remove("hidden");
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
            this.damageEnemy(e, cfg.dmg, Math.cos(ang) * 20, Math.sin(ang) * 20);
          }
        }
      }
    } else {
      this.playOneShot(p, "Shooting");
      const sp = this.add.rectangle(p.x + Math.cos(ang) * 20, p.y + Math.sin(ang) * 20, 18, 4, 0xa7f3d0).setRotation(ang).setDepth(p.y + 5);
      this.projectiles.push({
        x: sp.x, y: sp.y, vx: Math.cos(ang) * 650, vy: Math.sin(ang) * 650,
        dmg: cfg.dmg, life: 0.7, pierce: 1, explosive: false, sp, hitSet: new Set(),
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
    const sp = this.add.circle(p.x + Math.cos(ang) * 18, p.y + Math.sin(ang) * 18, 7, isMelee ? 0xfbbf24 : 0x34d399).setStrokeStyle(2, 0xffffff).setDepth(p.y + 5);
    this.projectiles.push({
      x: sp.x, y: sp.y, vx: Math.cos(ang) * 480, vy: Math.sin(ang) * 480,
      dmg: isMelee ? 46 : 38, life: 0.85, pierce: isMelee ? 1 : 4, explosive: isMelee, sp, hitSet: new Set(),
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
    const rad = cfg.type === "melee" ? 150 : 140;

    this.playOneShot(p, cfg.type === "melee" ? "Slashing" : "Shooting");
    showBanner(cfg.type === "melee" ? "⚡ PHÁO ĐÀI BẤT DIỆT!" : "🏹 MƯA TÊN BÃO TÁP!", 1200);
    const ring = this.add.circle(tx, ty, 18).setStrokeStyle(5, cfg.type === "melee" ? 0xfbbf24 : 0x34d399).setDepth(6500);
    this.tweens.add({ targets: ring, scale: rad / 18, alpha: 0, duration: 340, onComplete: () => ring.destroy() });

    for (const e of this.enemies) {
      if (!e.dead && Math.hypot(e.x - tx, e.y - ty) <= rad + e.r) {
        const ang = Math.atan2(e.y - tx, e.x - ty);
        this.damageEnemy(e, 68, Math.cos(ang) * 26, Math.sin(ang) * 26);
      }
    }
    this.cameras.main.shake(180, 0.007);
  }

  triggerDash(mx, my) {
    const p = this.player;
    if (!p || p.dashTimer > 0 || p.stamina < 28 || this.gameEnded) return;
    p.stamina -= 28;
    const ang = mx === 0 && my === 0 ? p.aimAngle : Math.atan2(my, mx);
    p.dashVx = Math.cos(ang) * 560;
    p.dashVy = Math.sin(ang) * 560;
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
    if (!this.texturesReady) return;
    const dt = Math.min(0.05, delta / 1000);
    this.globalTime += dt;

    // Update TMX animated tiles (water ripples, torches, braziers, traps)
    for (const at of this.animTiles) {
      const fIdx = Math.floor((this.globalTime + at.phase) / at.dur) % at.frames.length;
      const f = at.frames[fIdx];
      if (f) at.sp.setTexture(`ts_${f.ts.name}`, f.frame);
    }

    const p = this.player;
    if (!p) return;

    // Auto-open doors when player approaches
    for (const ds of (this.doorSprites || [])) {
      if (!ds.opened && Math.hypot(p.x - ds.x, p.y - ds.y) < 110) {
        ds.opened = true;
        const maxFrame = ds.baseFrame + ds.cols * 12;
        if (ds.sp.texture.has(maxFrame)) ds.sp.setFrame(maxFrame);
        else ds.sp.setAlpha(0.2);
      }
    }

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

      this.resolveCircleWorld(p);
      p.sprite.setPosition(p.x, p.y).setDepth(p.y);
      p.shadow.setPosition(p.x, p.y + 14).setDepth(p.y - 1);

      if (ptr.isDown && !ptr.rightButtonDown()) this.primaryAttack();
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

      if (dist < 380 && dist > e.range && !this.gameEnded) {
        e.x += (dx / dist) * e.speed * dt;
        e.y += (dy / dist) * e.speed * dt;
        this.resolveCircleWorld(e);
        if (!e.lockedAnim) e.sprite.play(`${e.type}__Running`, true);
      } else if (dist <= e.range && !this.gameEnded && e.attackCd <= 0) {
        e.attackCd = ENEMY_CONFIG[e.type].attackCd;
        this.playOneShot(e, "Slashing");
        this.damagePlayer(e.dmg);
      } else if (dist >= 380 && !e.lockedAnim) {
        e.sprite.play(`${e.type}__Idle`, true);
      }

      e.sprite.setPosition(e.x, e.y).setDepth(e.y);
      e.shadow.setPosition(e.x, e.y + 14).setDepth(e.y - 1);
      e.hpBg.setPosition(e.x, e.y - 34).setDepth(e.y + 10);
      e.hpFill.setPosition(e.x - e.bw / 2, e.y - 34).setDisplaySize(e.bw * (e.hp / e.maxHp), 5).setDepth(e.y + 11);
      e.label.setPosition(e.x, e.y - 43).setDepth(e.y + 11);
    }

    // Projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.life -= dt;
      pr.sp.setPosition(pr.x, pr.y);

      let remove = pr.life <= 0 || this.isSolidAtWorld(pr.x, pr.y);
      if (!remove) {
        for (const e of this.enemies) {
          if (e.dead || pr.hitSet.has(e)) continue;
          if (Math.hypot(e.x - pr.x, e.y - pr.y) <= e.r + 10) {
            pr.hitSet.add(e);
            this.damageEnemy(e, pr.dmg, pr.vx * 0.03, pr.vy * 0.03);
            if (pr.explosive) {
              this.spawnHitVfx(pr.x, pr.y, 50, 0xfbbf24);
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
  backgroundColor: "#0c0e14",
  pixelArt: true,
  roundPixels: true,
  scale: { mode: Phaser.Scale.RESIZE, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [PixelDungeonScene],
});
