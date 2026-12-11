const TILE = 96;
const MAP_COLS = 44;
const MAP_ROWS = 34;
const WORLD_W = MAP_COLS * TILE;
const WORLD_H = MAP_ROWS * TILE;
const CAMERA_ZOOM = 0.82;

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
  BossLich: { hp: 340, speed: 112, dmg: 24, range: 96, scale: 0.34, attackCd: 1.35, evasion: 0.05, sprite: "Ogre", tint: 0xc084fc, label: "👑 Vua Xác Sống", isBoss: true },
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

// Clean residual 1-2px green chroma fringe from transparent PNGs
function cleanChromaCanvas(img, trimPx = 0) {
  const sx = trimPx, sy = trimPx;
  const sw = Math.max(1, img.width - trimPx * 2);
  const sh = Math.max(1, img.height - trimPx * 2);
  const c = document.createElement("canvas");
  c.width = sw;
  c.height = sh;
  const ctx = c.getContext("2d");
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
  const id = ctx.getImageData(0, 0, sw, sh);
  const d = id.data;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    const r = d[i], g = d[i + 1], b = d[i + 2];
    const maxRB = Math.max(r, b);
    const greenness = g - maxRB;
    if (greenness > 14) {
      if (d[i + 3] < 220 || greenness > 42) d[i + 3] = 0;
      else d[i + 1] = maxRB;
    }
  }
  ctx.putImageData(id, 0, 0);
  return c;
}

const ASSET_BASE = "assets/map1_assets";
const FLOOR_FILES = [
  "01_tiles_walls_doors/01_gach_da_thuong",
  "01_tiles_walls_doors/02_gach_nut",
  "01_tiles_walls_doors/03_gach_reu",
  "01_tiles_walls_doors/04_gach_dinh_mau",
  "01_tiles_walls_doors/05_gach_dat_vun",
  "01_tiles_walls_doors/06_gach_hoa_van",
  "01_tiles_walls_doors/08_gach_song_sat",
  "01_tiles_walls_doors/09_gach_vien_mep",
];

const EXTRA_ASSETS = [
  "01_tiles_walls_doors/10_tuong_thang_ngang",
  "01_tiles_walls_doors/11_tuong_thang_doc",
  "01_tiles_walls_doors/12_goc_tuong_ngoai",
  "01_tiles_walls_doors/13_goc_tuong_trong",
  "01_tiles_walls_doors/14_tuong_nga_ba",
  "01_tiles_walls_doors/15_tuong_nga_tu",
  "01_tiles_walls_doors/17_dinh_tuong_da",
  "01_tiles_walls_doors/18_tuong_nut_vo",
  "01_tiles_walls_doors/19_dong_gach_do_nat",
  "01_tiles_walls_doors/20_cot_da_tron",
  "01_tiles_walls_doors/22_cot_da_hoa_van",
  "01_tiles_walls_doors/27_cua_go_nho",
  "01_tiles_walls_doors/28_cua_go_gia_co_sat",
  "01_tiles_walls_doors/30_cong_sat_boss_dau_lau",
  "01_tiles_walls_doors/33_tuong_nut_loi_an",
  "01_tiles_walls_doors/34_hang_dong_thung_tuong",
  "02_props_loot_crypt_prison/01_duoc_gan_tuong_1",
  "02_props_loot_crypt_prison/03_gia_nen_da",
  "02_props_loot_crypt_prison/04_lu_huong_khoi",
  "02_props_loot_crypt_prison/05_lo_than_san",
  "02_props_loot_crypt_prison/07_nen_da_nho",
  "02_props_loot_crypt_prison/09_ruong_go",
  "02_props_loot_crypt_prison/10_ruong_sat",
  "02_props_loot_crypt_prison/11_ruong_khoa_dau_lau",
  "02_props_loot_crypt_prison/12_ruong_kho_bau_vang",
  "02_props_loot_crypt_prison/13_hom_go_nho",
  "02_props_loot_crypt_prison/14_thung_go_tron",
  "02_props_loot_crypt_prison/16_bao_tai",
  "02_props_loot_crypt_prison/17_dong_tien_vang",
  "02_props_loot_crypt_prison/18_vai_gom_co",
  "02_props_loot_crypt_prison/19_binh_gom_vo",
  "02_props_loot_crypt_prison/20_quan_tai_da_kin",
  "02_props_loot_crypt_prison/21_quan_tai_mo_bo_xuong",
  "02_props_loot_crypt_prison/22_bia_mo_da_co",
  "02_props_loot_crypt_prison/23_dong_xuong_kho",
  "02_props_loot_crypt_prison/24_dong_hop_so",
  "02_props_loot_crypt_prison/25_hoc_tuong_hai_cot",
  "02_props_loot_crypt_prison/26_buc_tho_da",
  "02_props_loot_crypt_prison/28_xich_sat_treo_tuong",
  "02_props_loot_crypt_prison/29_song_sat_nha_tu",
  "02_props_loot_crypt_prison/30_cui_sat_treo",
  "02_props_loot_crypt_prison/31_ban_tra_tan_go",
  "02_props_loot_crypt_prison/32_rao_go_nhon",
  "02_props_loot_crypt_prison/33_rao_chan_tam",
  "02_props_loot_crypt_prison/35_dong_rom_kho",
  "03_traps_mechanisms_portals/01_bay_chong_san_thu",
  "03_traps_mechanisms_portals/02_bay_chong_dam_mau",
  "03_traps_mechanisms_portals/09_can_gat_san",
  "03_traps_mechanisms_portals/18_tram_dich_chuyen_waypoint",
  "03_traps_mechanisms_portals/20_cong_thoat_hiem_extraction",
  "03_traps_mechanisms_portals/23_dai_phun_nuoc_hoi_phuc",
];

class DungeonScene extends Phaser.Scene {
  constructor() {
    super("DungeonScene");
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
    this.load.json("map1", "maps/map1.json");
    for (const p of [...FLOOR_FILES, ...EXTRA_ASSETS]) {
      this.load.image(`raw__${p}`, `${ASSET_BASE}/${p}.png`);
    }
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
    const sparkC = document.createElement("canvas");
    sparkC.width = 24; sparkC.height = 24;
    const sCtx = sparkC.getContext("2d");
    const sg = sCtx.createRadialGradient(12, 12, 1, 12, 12, 12);
    sg.addColorStop(0, "rgba(255,255,255,1)");
    sg.addColorStop(0.5, "rgba(255,255,255,0.6)");
    sg.addColorStop(1, "rgba(255,255,255,0)");
    sCtx.fillStyle = sg;
    sCtx.fillRect(0, 0, 24, 24);
    this.textures.addCanvas("spark", sparkC);

    // Soft light radial texture for ambient lighting cutout
    const lightC = document.createElement("canvas");
    lightC.width = 256; lightC.height = 256;
    const lCtx = lightC.getContext("2d");
    const lg = lCtx.createRadialGradient(128, 128, 14, 128, 128, 128);
    lg.addColorStop(0, "rgba(255,255,255,1)");
    lg.addColorStop(0.6, "rgba(255,255,255,0.5)");
    lg.addColorStop(1, "rgba(255,255,255,0)");
    lCtx.fillStyle = lg;
    lCtx.fillRect(0, 0, 256, 256);
    this.textures.addCanvas("light_mask", lightC);

    for (const p of FLOOR_FILES) {
      const img = this.textures.get(`raw__${p}`).getSourceImage();
      this.textures.addCanvas(p, cleanChromaCanvas(img, 3));
    }
    for (const p of EXTRA_ASSETS) {
      const img = this.textures.get(`raw__${p}`).getSourceImage();
      this.textures.addCanvas(p, cleanChromaCanvas(img, 0));
    }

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

    const mapData = this.cache.json.get("map1");
    this.mapData = mapData;
    this.mapGrid = mapData.grid.map((row) => [...row]);

    this.globalTime = 0;
    this.kills = 0;
    this.bossDefeated = false;
    this.trapsDisabled = false;
    this.gameEnded = false;

    // Layer 0 & 1: Void & Clean Varied Floor (70% regular, 15% cracked, 10% moss, 5% dirt/blood, border trim & central carpet)
    this.buildFloorLayer(mapData);

    // Layer 3 & 5: Walls, Corners (12/13), & South Overhangs (17_dinh_tuong_da)
    this.buildWallsAndOverhangs();

    // Layer 3: Doors & Gates (27, 28, 30)
    for (const [key, c, r] of (mapData.doors || [])) {
      const p = tileCenter(c, r);
      const sp = this.add.image(p.x, p.y, key).setDepth(r * TILE + 6);
      sp.setDisplaySize(TILE * 1.15, TILE * 1.15 * (sp.height / sp.width));
    }

    // Layer 3: Breakable Cracked Walls (33 -> 34 on break)
    this.crackedWalls = [];
    for (let r = 0; r < MAP_ROWS; r++) {
      for (let c = 0; c < MAP_COLS; c++) {
        if (this.mapGrid[r][c] === 6) {
          const sp = this.add.image(c * TILE + TILE / 2, r * TILE + TILE / 2, "01_tiles_walls_doors/33_tuong_nut_loi_an")
            .setDisplaySize(TILE, TILE).setDepth(r * TILE + 8);
          this.crackedWalls.push({ r, c, wx: c * TILE, wy: r * TILE, sp, broken: false });
        }
      }
    }

    // Layer 2: Traps (Trigger Colliders - do not block walking)
    this.traps = (mapData.traps || []).map(([c, r], idx) => {
      const sp = this.add.image(c * TILE + TILE / 2, r * TILE + TILE / 2, "03_traps_mechanisms_portals/01_bay_chong_san_thu")
        .setDisplaySize(TILE - 10, TILE - 10).setDepth(-60);
      return { x: c * TILE + 10, y: r * TILE + 10, w: TILE - 20, h: TILE - 20, phase: (idx * 0.65) % 3.6, sp };
    });

    // Lever to disable traps at end of Spike Corridor
    this.lever = null;
    if (mapData.lever) {
      const lp = tileCenter(...mapData.lever);
      const lSp = this.add.image(lp.x, lp.y, "03_traps_mechanisms_portals/09_can_gat_san").setDepth(lp.y);
      lSp.setDisplaySize(64 * (lSp.width / lSp.height), 64);
      const lTxt = this.add.text(lp.x, lp.y - 40, "Tắt bẫy [F]", {
        font: "bold 12px sans-serif", color: "#fde047", stroke: "#090c12", strokeThickness: 4,
      }).setOrigin(0.5).setDepth(lp.y + 5);
      this.lever = { x: lp.x, y: lp.y, sp: lSp, label: lTxt, pulled: false };
    }

    // Layer 4: Props with Y-Sorting & 1/3 Base Colliders for 2.5D depth
    this.propColliders = [];
    for (const [key, c, r] of (mapData.props || [])) {
      const p = tileCenter(c, r);
      const sp = this.add.image(p.x, p.y, key).setDepth(p.y);
      let targetH = 74;
      if (key.includes("cot_da")) targetH = 96;
      else if (key.includes("song_sat") || key.includes("cui_sat")) targetH = 84;
      else if (key.includes("quan_tai") || key.includes("buc_tho") || key.includes("dai_phun")) targetH = 84;
      sp.setDisplaySize(targetH * (sp.width / sp.height), targetH);

      // 1/3 lower base collider for tall obstacles (pillars, coffins, altars, fountains)
      if (key.includes("cot_da") || key.includes("quan_tai") || key.includes("buc_tho") || key.includes("dai_phun")) {
        this.propColliders.push({ x: p.x, y: p.y + 18, r: 22 });
      }
    }

    // Layer 6: Lights (Ambient glow + PointLights)
    this.lightSources = [];
    for (const [name, c, r] of (mapData.lights || [])) {
      const p = tileCenter(c, r);
      const sp = this.add.image(p.x, p.y, `02_props_loot_crypt_prison/${name}`).setDepth(p.y);
      sp.setDisplaySize(72 * (sp.width / sp.height), 72);
      this.add.pointlight(p.x, p.y - 6, 0xfb923c, 165, 0.42, 0.06).setDepth(p.y - 1);
      this.lightSources.push({ x: p.x, y: p.y, radius: 340 });
    }
    for (const [c, r] of (mapData.wallTorches || [])) {
      const tx = c * TILE + TILE / 2;
      const ty = r * TILE + TILE * 0.65;
      const sp = this.add.image(tx, ty, "02_props_loot_crypt_prison/01_duoc_gan_tuong_1").setDepth(r * TILE + 14);
      sp.setDisplaySize(54 * (sp.width / sp.height), 54);
      this.add.pointlight(tx, ty + 18, 0xfbbf24, 145, 0.36, 0.07).setDepth(r * TILE + 10);
      this.lightSources.push({ x: tx, y: ty + 24, radius: 300 });
    }

    // Chests
    const CHEST_META = {
      1: { key: "02_props_loot_crypt_prison/09_ruong_go", label: "Rương Gỗ [F]", color: "#d6a87c" },
      2: { key: "02_props_loot_crypt_prison/10_ruong_sat", label: "Rương Sắt [F]", color: "#cbd5e1" },
      3: { key: "02_props_loot_crypt_prison/11_ruong_khoa_dau_lau", label: "Rương Vàng [F]", color: "#facc15" },
      4: { key: "02_props_loot_crypt_prison/11_ruong_khoa_dau_lau", label: "Rương Kim Cương [F]", color: "#38bdf8" },
      5: { key: "02_props_loot_crypt_prison/11_ruong_khoa_dau_lau", label: "Rương Boss [F]", color: "#f87171" },
    };
    this.chests = (mapData.chests || []).map(([c, r, tier]) => {
      const pos = tileCenter(c, r);
      const tm = CHEST_META[tier] || CHEST_META[1];
      const sp = this.add.image(pos.x, pos.y, tm.key).setDepth(pos.y);
      sp.setDisplaySize(66 * (sp.width / sp.height), 66);
      const label = this.add.text(pos.x, pos.y - 44, tm.label, {
        font: "bold 12px sans-serif", color: tm.color, stroke: "#090c12", strokeThickness: 4,
      }).setOrigin(0.5).setDepth(pos.y + 5);
      this.propColliders.push({ x: pos.x, y: pos.y + 12, r: 20 });
      return { x: pos.x, y: pos.y, tier, opened: false, sp, label };
    });

    // Extraction Portal
    const pp = tileCenter(...mapData.portal);
    const portalCircle = this.add.circle(pp.x, pp.y, 48, 0x334155, 0.25).setStrokeStyle(4, 0x64748b).setDepth(-55);
    const portalVfx = this.add.image(pp.x, pp.y, "03_traps_mechanisms_portals/20_cong_thoat_hiem_extraction")
      .setDisplaySize(116, 116).setVisible(false).setDepth(-54);
    const portalLight = this.add.pointlight(pp.x, pp.y, 0x38bdf8, 195, 0.50, 0.06).setVisible(false).setDepth(-53);
    const portalText = this.add.text(pp.x, pp.y - 68, "CỔNG THOÁT (KHÓA)", {
      font: "bold 13px sans-serif", color: "#94a3b8", stroke: "#090c12", strokeThickness: 4,
    }).setOrigin(0.5).setDepth(-50);
    this.portal = { x: pp.x, y: pp.y, active: false, circle: portalCircle, vfx: portalVfx, light: portalLight, label: portalText };
    this.lightSources.push({ x: pp.x, y: pp.y, radius: 280 });

    // Player
    const spPos = tileCenter(...mapData.spawn);
    const pCfg = CHAR_CONFIG[selectedCharGlobal];
    const pShadow = this.add.ellipse(spPos.x, spPos.y + 18, 48, 16, 0x000000, 0.48).setDepth(spPos.y - 1);
    const pSprite = this.add.sprite(spPos.x, spPos.y, `${selectedCharGlobal}__Idle__0`).setScale(pCfg.scale).setOrigin(0.5, 0.58).setDepth(spPos.y);
    pSprite.play(`${selectedCharGlobal}__Idle`);

    this.player = {
      x: spPos.x, y: spPos.y, r: 22,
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
    for (const [type, c, r] of (mapData.enemies || [])) {
      const p = tileCenter(c, r);
      this.spawnEnemy(type, p.x, p.y);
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

    // Camera
    const cam = this.cameras.main;
    cam.setBounds(0, 0, WORLD_W, WORLD_H);
    cam.setZoom(CAMERA_ZOOM);
    cam.startFollow(this.player.sprite, true, 0.14, 0.14);

    // Layer 6: Atmospheric Ambient Darkness (~38% dark overlay, punched out softly around player & torches)
    const initW = Math.ceil(this.scale.width / CAMERA_ZOOM) + 8;
    const initH = Math.ceil(this.scale.height / CAMERA_ZOOM) + 8;
    this.ambientRT = this.add.renderTexture(0, 0, initW, initH).setOrigin(0, 0).setDepth(8900);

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
    showBanner(`🗺️ ${mapData.name} — Hạ Vua Xác Sống để mở Cổng Thoát!`, 3000);
  }

  buildFloorLayer(mapData) {
    const floorCanvas = document.createElement("canvas");
    floorCanvas.width = WORLD_W;
    floorCanvas.height = WORLD_H;
    const fCtx = floorCanvas.getContext("2d");

    const getImg = (name) => this.textures.get(`01_tiles_walls_doors/${name}`).getSourceImage();
    const tRegular = getImg("01_gach_da_thuong");
    const tCrack = getImg("02_gach_nut");
    const tMoss = getImg("03_gach_reu");
    const tBlood = getImg("04_gach_dinh_mau");
    const tDirt = getImg("05_gach_dat_vun");
    const tPattern = getImg("06_gach_hoa_van");
    const tGrate = getImg("08_gach_song_sat");
    const tBorder = getImg("09_gach_vien_mep");
    const trapSet = new Set((mapData.traps || []).map(([c, r]) => `${c},${r}`));

    for (let r = 0; r < MAP_ROWS; r++) {
      for (let c = 0; c < MAP_COLS; c++) {
        if (this.mapGrid[r][c] === 1) continue;
        const hash = ((c * 73856093) ^ (r * 19349663)) >>> 0;
        let img = tRegular;

        if (trapSet.has(`${c},${r}`)) {
          img = tBlood;
        } else if (r >= 27 && r <= 31 && c >= 2 && c <= 8) {
          // Khu vực 1: Lối vào — giữa gạch thường, viền xung quanh bằng 09_gach_vien_mep
          img = (r === 27 || r === 31 || c === 2 || c === 8) ? tBorder : tRegular;
        } else if (r >= 15 && r <= 20 && c >= 16 && c <= 23) {
          // Khu vực 4: Hầm mộ cổ — thảm gạch hoa văn trung tâm
          img = tPattern;
        } else if (r >= 16 && r <= 23 && c >= 2 && c <= 10 && r === 17 && (c === 4 || c === 7)) {
          img = tGrate; // Nhà tù: rãnh thoát nước
        } else if ((r <= 6 && c >= 13 && c <= 26) || (r >= 8 && r <= 12 && c >= 2 && c <= 10)) {
          img = (c + r) % 2 === 0 ? tPattern : tRegular; // Boss & Phòng Tế Lễ
        } else if ((r >= 2 && r <= 5 && c >= 2 && c <= 8) || (r >= 14 && r <= 19 && c >= 30 && c <= 39)) {
          img = hash % 3 === 0 ? tDirt : (hash % 2 === 0 ? tCrack : tRegular); // Phòng Ẩn & Kho Báu
        } else {
          // 70% thường, 15% nứt, 10% rêu, 5% đất vụn/máu
          const roll = hash % 100;
          if (roll < 70) img = tRegular;
          else if (roll < 85) img = tCrack;
          else if (roll < 95) img = tMoss;
          else img = tDirt;
        }
        fCtx.drawImage(img, c * TILE, r * TILE, TILE + 1, TILE + 1);
      }
    }

    if (this.textures.exists("floor_baked")) this.textures.remove("floor_baked");
    this.textures.addCanvas("floor_baked", floorCanvas);
    this.add.image(WORLD_W / 2, WORLD_H / 2, "floor_baked").setDepth(-100);
  }

  buildWallsAndOverhangs() {
    const isWall = (r, c) => (r < 0 || r >= MAP_ROWS || c < 0 || c >= MAP_COLS ? true : this.mapGrid[r][c] === 1);
    const wallHImg = this.textures.get("01_tiles_walls_doors/10_tuong_thang_ngang").getSourceImage();
    const wallVImg = this.textures.get("01_tiles_walls_doors/11_tuong_thang_doc").getSourceImage();
    const wallTopImg = this.textures.get("01_tiles_walls_doors/17_dinh_tuong_da").getSourceImage();
    const cornerOutImg = this.textures.get("01_tiles_walls_doors/12_goc_tuong_ngoai").getSourceImage();
    const cornerInImg = this.textures.get("01_tiles_walls_doors/13_goc_tuong_trong").getSourceImage();

    const shadowGfx = this.add.graphics().setDepth(-80);

    for (let r = 0; r < MAP_ROWS; r++) {
      let hasWall = false;
      for (let c = 0; c < MAP_COLS; c++) { if (isWall(r, c)) { hasWall = true; break; } }
      if (!hasWall) continue;

      const rowCanvas = document.createElement("canvas");
      rowCanvas.width = WORLD_W;
      rowCanvas.height = TILE + 2;
      const rCtx = rowCanvas.getContext("2d");

      const overhangCanvas = document.createElement("canvas");
      overhangCanvas.width = WORLD_W;
      overhangCanvas.height = TILE + 2;
      const oCtx = overhangCanvas.getContext("2d");
      let hasOverhang = false;

      const capH = 30;

      for (let c = 0; c < MAP_COLS; c++) {
        if (!isWall(r, c)) continue;
        const wx = c * TILE;

        const nFloor = !isWall(r - 1, c);
        const sFloor = !isWall(r + 1, c);
        const wFloor = !isWall(r, c - 1);
        const eFloor = !isWall(r, c + 1);
        const nwFloor = !isWall(r - 1, c - 1);
        const neFloor = !isWall(r - 1, c + 1);
        const swFloor = !isWall(r + 1, c - 1);
        const seFloor = !isWall(r + 1, c + 1);

        // Layer 0: Void outside dungeon
        if (!nFloor && !sFloor && !wFloor && !eFloor && !nwFloor && !neFloor && !swFloor && !seFloor) {
          rCtx.fillStyle = "#0F171E";
          rCtx.fillRect(wx, 0, TILE + 1, TILE + 1);
          continue;
        }

        // Drop shadows onto adjacent floor
        if (sFloor) shadowGfx.fillStyle(0x000000, 0.34).fillRect(wx, (r + 1) * TILE, TILE + 1, 16);
        if (eFloor) shadowGfx.fillStyle(0x000000, 0.24).fillRect(wx + TILE, r * TILE, 10, TILE + 1);
        if (wFloor) shadowGfx.fillStyle(0x000000, 0.24).fillRect(wx - 10, r * TILE, 10, TILE + 1);

        // Base stone cap
        rCtx.fillStyle = "#48525e";
        rCtx.fillRect(wx, 0, TILE + 1, TILE + 1);
        rCtx.strokeStyle = "#323a44";
        rCtx.lineWidth = 2;
        rCtx.strokeRect(wx + 1, 1, TILE / 2 - 1, TILE / 2 - 1);
        rCtx.strokeRect(wx + TILE / 2, 1, TILE / 2, TILE / 2 - 1);
        rCtx.strokeRect(wx + 1, TILE / 2, TILE / 2 - 1, TILE / 2);
        rCtx.strokeRect(wx + TILE / 2, TILE / 2, TILE / 2, TILE / 2);

        // West/East vertical wall using 11_tuong_thang_doc
        if ((wFloor || eFloor) && !sFloor && !nFloor) {
          rCtx.drawImage(wallVImg, 0, 0, wallVImg.width, wallVImg.height, wx, 0, TILE + 1, TILE + 1);
        }

        // North Wall of room (sFloor): 10_tuong_thang_ngang
        if (sFloor) {
          const srcY = Math.floor(wallHImg.height * 0.24);
          const srcH = Math.floor(wallHImg.height * 0.74);
          rCtx.drawImage(wallHImg, 0, srcY, wallHImg.width, srcH, wx, capH, TILE + 1, TILE - capH);
          rCtx.fillStyle = "#8a95a3";
          rCtx.fillRect(wx, capH - 4, TILE + 1, 3);
          rCtx.fillStyle = "#0F171E";
          rCtx.fillRect(wx, capH - 1, TILE + 1, 2);
          rCtx.fillRect(wx, TILE - 4, TILE + 1, 4);
        }

        // Inner corner connectors using 12_goc_tuong_ngoai / 13_goc_tuong_trong (with Flip X)
        if (sFloor && eFloor) {
          rCtx.drawImage(cornerInImg, 0, 0, cornerInImg.width, cornerInImg.height, wx, 0, TILE + 1, TILE + 1);
        } else if (sFloor && wFloor) {
          rCtx.save();
          rCtx.translate(wx + TILE + 1, 0);
          rCtx.scale(-1, 1);
          rCtx.drawImage(cornerInImg, 0, 0, cornerInImg.width, cornerInImg.height, 0, 0, TILE + 1, TILE + 1);
          rCtx.restore();
        } else if (seFloor && !sFloor && !eFloor && !nFloor && !wFloor) {
          rCtx.drawImage(cornerOutImg, 0, 0, cornerOutImg.width, cornerOutImg.height, wx, 0, TILE + 1, TILE + 1);
        } else if (swFloor && !sFloor && !wFloor && !nFloor && !eFloor) {
          rCtx.save();
          rCtx.translate(wx + TILE + 1, 0);
          rCtx.scale(-1, 1);
          rCtx.drawImage(cornerOutImg, 0, 0, cornerOutImg.width, cornerOutImg.height, 0, 0, TILE + 1, TILE + 1);
          rCtx.restore();
        }

        // Layer 5 Overhang: South Wall of room (nFloor && !sFloor) uses 17_dinh_tuong_da above player head
        if (nFloor && !sFloor) {
          hasOverhang = true;
          oCtx.drawImage(wallTopImg, 0, 0, wallTopImg.width, Math.floor(wallTopImg.height * 0.42), wx, 0, TILE + 1, 38);
          oCtx.fillStyle = "#0F171E";
          oCtx.fillRect(wx, 0, TILE + 1, 4);
        }

        // Clean edge borders
        rCtx.fillStyle = "#0F171E";
        if (wFloor) rCtx.fillRect(wx, 0, 4, TILE + 1);
        if (eFloor) rCtx.fillRect(wx + TILE - 4, 0, 5, TILE + 1);
      }

      const texKey = `wall_row_${r}`;
      if (this.textures.exists(texKey)) this.textures.remove(texKey);
      this.textures.addCanvas(texKey, rowCanvas);
      this.add.image(WORLD_W / 2, r * TILE + TILE / 2, texKey).setDepth(r * TILE + 8);

      if (hasOverhang) {
        const oKey = `wall_overhang_${r}`;
        if (this.textures.exists(oKey)) this.textures.remove(oKey);
        this.textures.addCanvas(oKey, overhangCanvas);
        // Layer 5: always renders over player head when walking near south wall
        this.add.image(WORLD_W / 2, r * TILE + TILE / 2, oKey).setDepth(r * TILE + 85);
      }
    }
  }

  spawnEnemy(type, x, y) {
    const cfg = ENEMY_CONFIG[type];
    const animType = cfg.sprite || type;
    const shadow = this.add.ellipse(x, y + 18, cfg.isBoss ? 76 : (type === "Ogre" ? 54 : 40), cfg.isBoss ? 22 : 14, 0x000000, 0.48).setDepth(y - 1);
    const sp = this.add.sprite(x, y, `${animType}__Idle__0`).setScale(cfg.scale).setOrigin(0.5, 0.58).setDepth(y);
    if (cfg.tint) sp.setTint(cfg.tint);
    sp.play(`${animType}__Idle`);
    const bw = cfg.isBoss ? 92 : (type === "Ogre" ? 56 : 40);
    const hpY = cfg.isBoss ? y - 72 : y - 46;
    const hpBg = this.add.rectangle(x, hpY, bw, cfg.isBoss ? 9 : 6, 0x111827).setDepth(y + 10);
    const hpFill = this.add.rectangle(x - bw / 2, hpY, bw, cfg.isBoss ? 9 : 6, cfg.isBoss ? 0xa855f7 : 0xef4444).setOrigin(0, 0.5).setDepth(y + 11);
    const label = this.add.text(x, hpY - 12, cfg.label || type, {
      font: cfg.isBoss ? "bold 13px sans-serif" : "11px sans-serif",
      color: cfg.isBoss ? "#f5d0fe" : "#cbd5e1",
      stroke: "#090c12", strokeThickness: 3,
    }).setOrigin(0.5).setDepth(y + 11);

    this.enemies.push({
      type, animType, x, y, r: cfg.isBoss ? 38 : (type === "Ogre" ? 30 : 22),
      hp: cfg.hp, maxHp: cfg.hp, speed: cfg.speed, dmg: cfg.dmg, range: cfg.range,
      isBoss: Boolean(cfg.isBoss), baseTint: cfg.tint || null,
      attackCd: 0, flashTimer: 0, dead: false, lockedAnim: false, bw,
      sprite: sp, shadow, hpBg, hpFill, label,
    });
  }

  playOneShot(ent, animName) {
    const key = `${ent.animType || ent.charName || ent.type}__${animName}`;
    if (!this.anims.exists(key)) return;
    ent.lockedAnim = true;
    ent.sprite.play(key);
    ent.sprite.once("animationcomplete", () => {
      ent.lockedAnim = false;
      if (!ent.dead) ent.sprite.play(`${ent.animType || ent.charName || ent.type}__Idle`, true);
    });
  }

  isWallAtWorld(wx, wy) {
    const c = Math.floor(wx / TILE);
    const r = Math.floor(wy / TILE);
    if (r < 0 || r >= MAP_ROWS || c < 0 || c >= MAP_COLS) return true;
    const t = this.mapGrid[r][c];
    return t === 1 || t === 6;
  }

  resolveCircleWorld(ent) {
    ent.x = Math.max(TILE + ent.r, Math.min(WORLD_W - TILE - ent.r, ent.x));
    ent.y = Math.max(TILE + ent.r, Math.min(WORLD_H - TILE - ent.r, ent.y));
    const minC = Math.max(0, Math.floor((ent.x - ent.r) / TILE) - 1);
    const maxC = Math.min(MAP_COLS - 1, Math.floor((ent.x + ent.r) / TILE) + 1);
    const minR = Math.max(0, Math.floor((ent.y - ent.r) / TILE) - 1);
    const maxR = Math.min(MAP_ROWS - 1, Math.floor((ent.y + ent.r) / TILE) + 1);
    for (let r = minR; r <= maxR; r++) {
      for (let c = minC; c <= maxC; c++) {
        const t = this.mapGrid[r][c];
        if (t !== 1 && t !== 6) continue;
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
    // Resolve 1/3 lower base colliders on pillars/coffins/chests
    for (const pc of this.propColliders) {
      const dx = ent.x - pc.x, dy = ent.y - pc.y;
      const minD = ent.r + pc.r;
      const dSq = dx * dx + dy * dy;
      if (dSq < minD * minD) {
        const d = Math.sqrt(dSq) || 0.001;
        const ov = minD - d;
        ent.x += (dx / d) * ov;
        ent.y += (dy / d) * ov;
      }
    }
  }

  addFloatingText(x, y, text, color = "#ffffff", scale = 1) {
    const t = this.add.text(x, y, text, {
      font: `bold ${Math.round(18 * scale)}px system-ui, sans-serif`,
      color, stroke: "#090c12", strokeThickness: 4,
    }).setOrigin(0.5).setDepth(8000);
    this.tweens.add({
      targets: t, y: y - 42, alpha: 0, duration: 750, ease: "Cubic.Out",
      onComplete: () => t.destroy(),
    });
  }

  spawnHitVfx(x, y, radius = 40, tint = 0xfbbf24) {
    const ring = this.add.circle(x, y, 8, tint, 0.45).setStrokeStyle(3, 0xffffff, 0.9).setDepth(6000);
    this.tweens.add({ targets: ring, scale: radius / 10, alpha: 0, duration: 240, onComplete: () => ring.destroy() });
    this.sparkEmitter.setParticleTint(tint);
    this.sparkEmitter.emitParticleAt(x, y, 10);
  }

  breakSecretWall(cw) {
    cw.broken = true;
    cw.sp.setTexture("01_tiles_walls_doors/34_hang_dong_thung_tuong");
    cw.sp.setDepth(-50);
    this.mapGrid[cw.r][cw.c] = 0;
    this.spawnHitVfx(cw.wx + TILE / 2, cw.wy + TILE / 2, 70, 0xfbbf24);
    showBanner("💥 Đã phá vỡ Tường Nứt mở lối vào Phòng Ẩn!", 2200);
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
    this.resolveCircleWorld(e);

    this.addFloatingText(e.x + (Math.random() - 0.5) * 14, e.y - 44, isCrit ? `CRIT -${dmg}!` : `-${dmg}`, isCrit ? "#facc15" : "#fb7185", isCrit ? 1.35 : 1.05);
    this.spawnHitVfx(e.x, e.y - 8, isCrit ? 48 : 34, isCrit ? 0xfacc15 : 0xf97316);
    if (isCrit) this.cameras.main.shake(90, 0.004);

    if (e.hp <= 0) {
      e.hp = 0;
      e.dead = true;
      if (e.isBoss) this.bossDefeated = true;
      e.hpBg.setVisible(false);
      e.hpFill.setVisible(false);
      e.label.setVisible(false);
      e.sprite.play(`${e.animType || e.type}__Dying`);
      this.kills++;
      this.sparkEmitter.setParticleTint(0xef4444);
      this.sparkEmitter.emitParticleAt(e.x, e.y, 16);

      if (this.bossDefeated && !this.portal.active) {
        this.portal.active = true;
        this.portal.vfx.setVisible(true);
        this.portal.light.setVisible(true);
        this.portal.circle.setVisible(false);
        this.portal.label.setText("CỔNG THOÁT HIỂM [F]").setColor("#7dd3fc");
        showBanner("👑 Vua Xác Sống đã bị hạ! Cổng Thoát Hiểm đã mở!", 3600);
      }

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
      this.showEndModal(false);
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

      for (const cw of this.crackedWalls) {
        if (!cw.broken && Math.hypot(cw.wx + TILE / 2 - p.x, cw.wy + TILE / 2 - p.y) <= cfg.range + 48) {
          this.breakSecretWall(cw);
        }
      }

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

    for (const cw of this.crackedWalls) {
      if (!cw.broken && Math.hypot(cw.wx + TILE / 2 - tx, cw.wy + TILE / 2 - ty) <= rad + 48) {
        this.breakSecretWall(cw);
      }
    }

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

  interact() {
    const p = this.player;
    if (!p || this.gameEnded) return;

    if (this.portal.active && Math.hypot(p.x - this.portal.x, p.y - this.portal.y) < 95) {
      this.gameEnded = true;
      this.showEndModal(true);
      return;
    }

    if (this.lever && !this.lever.pulled && Math.hypot(p.x - this.lever.x, p.y - this.lever.y) < 88) {
      this.lever.pulled = true;
      this.trapsDisabled = true;
      this.lever.sp.setFlipX(true);
      this.lever.label.setText("Đã tắt bẫy").setColor("#4ade80");
      for (const tr of this.traps) {
        tr.sp.setTexture("03_traps_mechanisms_portals/01_bay_chong_san_thu").setTint(0x64748b);
      }
      showBanner("⚙️ Đã gạt cần! Toàn bộ bẫy chông đã vô hiệu hóa!", 2600);
      return;
    }

    for (const ch of this.chests) {
      if (!ch.opened && Math.hypot(p.x - ch.x, p.y - ch.y) < 88) {
        ch.opened = true;
        ch.sp.setTexture("02_props_loot_crypt_prison/12_ruong_kho_bau_vang");
        ch.label.setText("Đã mở").setColor("#94a3b8");
        const heal = 15 + ch.tier * 8;
        p.hp = Math.min(p.maxHp, p.hp + heal);
        this.addFloatingText(ch.x, ch.y - 44, `+${heal} HP`, "#34d399", 1.15);
        this.spawnHitVfx(ch.x, ch.y, 48, 0xfacc15);
        this.updateHud();
        return;
      }
    }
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

  showEndModal(victory) {
    document.getElementById("end-title").textContent = victory ? "EXTRACTED! (THOÁT HIỂM THÀNH CÔNG)" : "WIPED! (TỬ TRẬN)";
    document.getElementById("end-subtitle").textContent = victory ? "Bạn đã chinh phục Hầm Ngục Bóng Tối!" : "Bạn đã ngã xuống trong hầm ngục.";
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

  updateAmbientLighting() {
    if (!this.ambientRT || !this.player) return;
    const cam = this.cameras.main;
    const wv = cam.worldView;
    const reqW = Math.ceil(wv.width) + 8;
    const reqH = Math.ceil(wv.height) + 8;
    if (Math.abs(this.ambientRT.width - reqW) > 4 || Math.abs(this.ambientRT.height - reqH) > 4) {
      this.ambientRT.resize(reqW, reqH);
    }
    const ox = wv.x - 4, oy = wv.y - 4;
    this.ambientRT.setPosition(ox, oy);
    this.ambientRT.clear();
    // ~38% atmospheric dungeon darkness
    this.ambientRT.fill(0x06090e, 0.38);

    // Cut soft warm light around player and torches/braziers
    this.ambientRT.erase("light_mask", this.player.x - ox - 210, this.player.y - oy - 210, 420 / 256);
    for (const ls of this.lightSources) {
      if (ls.x + ls.radius < ox || ls.x - ls.radius > ox + reqW || ls.y + ls.radius < oy || ls.y - ls.radius > oy + reqH) continue;
      this.ambientRT.erase("light_mask", ls.x - ox - ls.radius, ls.y - oy - ls.radius, (ls.radius * 2) / 256);
    }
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

      this.resolveCircleWorld(p);
      p.sprite.setPosition(p.x, p.y).setDepth(p.y);
      p.shadow.setPosition(p.x, p.y + 18).setDepth(p.y - 1);

      if (ptr.isDown && !ptr.rightButtonDown()) this.primaryAttack();

      if (!this.trapsDisabled) {
        for (const tr of this.traps) {
          const cycle = (this.globalTime + tr.phase) % 3.6;
          const active = cycle >= 2.1 && cycle <= 3.3;
          tr.sp.setTexture(active ? "03_traps_mechanisms_portals/02_bay_chong_dam_mau" : "03_traps_mechanisms_portals/01_bay_chong_san_thu");
          tr.sp.setTint(cycle >= 1.7 && cycle < 2.1 ? 0xfbbf24 : 0xffffff);
          if (active && p.x > tr.x && p.x < tr.x + tr.w && p.y > tr.y && p.y < tr.y + tr.h) {
            this.damagePlayer(12);
          }
        }
      }
    }

    if (this.portal.active) {
      this.portal.vfx.setAlpha(0.88 + Math.sin(this.globalTime * 4) * 0.12);
    }

    for (const e of this.enemies) {
      e.attackCd = Math.max(0, e.attackCd - dt);
      if (e.flashTimer > 0) {
        e.flashTimer = Math.max(0, e.flashTimer - dt);
        if (e.flashTimer === 0) {
          if (e.baseTint) e.sprite.setTint(e.baseTint);
          else e.sprite.clearTint();
        }
      }
      if (e.dead) continue;
      const dx = p.x - e.x, dy = p.y - e.y;
      const dist = Math.hypot(dx, dy);
      e.sprite.setFlipX(dx < 0);

      if (dist < 480 && dist > e.range && !this.gameEnded) {
        e.x += (dx / dist) * e.speed * dt;
        e.y += (dy / dist) * e.speed * dt;
        this.resolveCircleWorld(e);
        if (!e.lockedAnim) e.sprite.play(`${e.animType || e.type}__Running`, true);
      } else if (dist <= e.range && !this.gameEnded && e.attackCd <= 0) {
        e.attackCd = ENEMY_CONFIG[e.type].attackCd;
        this.playOneShot(e, "Slashing");
        this.damagePlayer(e.dmg);
      } else if (dist >= 480 && !e.lockedAnim) {
        e.sprite.play(`${e.animType || e.type}__Idle`, true);
      }

      e.sprite.setPosition(e.x, e.y).setDepth(e.y);
      e.shadow.setPosition(e.x, e.y + 18).setDepth(e.y - 1);
      const hpY = e.isBoss ? e.y - 72 : e.y - 46;
      e.hpBg.setPosition(e.x, hpY).setDepth(e.y + 10);
      e.hpFill.setPosition(e.x - e.bw / 2, hpY).setDisplaySize(e.bw * (e.hp / e.maxHp), e.isBoss ? 9 : 6).setDepth(e.y + 11);
      e.label.setPosition(e.x, hpY - 12).setDepth(e.y + 11);
    }

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.life -= dt;
      pr.sp.setPosition(pr.x, pr.y);

      let remove = pr.life <= 0 || this.isWallAtWorld(pr.x, pr.y);
      if (pr.explosive) {
        for (const cw of this.crackedWalls) {
          if (!cw.broken && Math.hypot(cw.wx + TILE / 2 - pr.x, cw.wy + TILE / 2 - pr.y) < 62) {
            this.breakSecretWall(cw);
            remove = true;
          }
        }
      }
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

    this.updateAmbientLighting();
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
  else if (k === "f") activeScene.interact();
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
  backgroundColor: "#0F171E",
  scale: { mode: Phaser.Scale.RESIZE, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [DungeonScene],
});
