const TILE = 96;
const MAP_COLS = 40;
const MAP_ROWS = 30;
const WORLD_W = MAP_COLS * TILE; // 3840
const WORLD_H = MAP_ROWS * TILE; // 2880
const CAMERA_ZOOM = 0.8;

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
  Forest_Ranger_2: { label: "Forest Ranger 2 (Xạ Thủ)", type: "ranged", maxHp: 115, speed: 305, dmg: 25, range: 480, scale: 0.2, evasion: 0.22, crit: 0.26 },
  Forest_Ranger_3: { label: "Forest Ranger 3 (Kiếm Sĩ)", type: "melee", maxHp: 135, speed: 290, dmg: 27, range: 100, scale: 0.2, evasion: 0.18, crit: 0.22 },
};

const ENEMY_CONFIG = {
  Goblin: { hp: 55, speed: 160, dmg: 10, range: 58, scale: 0.16, gold: 15, attackCd: 1.0, evasion: 0.15 },
  Orc: { hp: 105, speed: 130, dmg: 18, range: 68, scale: 0.19, gold: 30, attackCd: 1.25, evasion: 0.08 },
  Ogre: { hp: 230, speed: 100, dmg: 30, range: 82, scale: 0.25, gold: 75, attackCd: 1.6, evasion: 0.04 },
  BossLich: { hp: 360, speed: 112, dmg: 24, range: 96, scale: 0.34, gold: 250, attackCd: 1.35, evasion: 0.05, sprite: "Ogre", tint: 0xc084fc, label: "👑 Vua Xác Sống", isBoss: true },
};

const minimapCanvas = document.getElementById("minimap-canvas");
const mCtx = minimapCanvas.getContext("2d");

let currentMapId = 1;
let selectedCharGlobal = "Valkyrie_1";
let fogEnabled = true;
let activeScene = null;

function showBanner(msg, duration = 2400) {
  const el = document.getElementById("banner-msg");
  el.textContent = msg;
  el.classList.remove("hidden");
  clearTimeout(el._timer);
  el._timer = setTimeout(() => el.classList.add("hidden"), duration);
}

function tileCenter(c, r) {
  return { x: c * TILE + TILE / 2, y: r * TILE + TILE / 2 };
}

// Chroma-key & auto-trim helper for white/green-screen sprite sheets
function sliceAndKeyCell(img, sx, sy, sw, sh, bgMode = "white") {
  const w = Math.round(sw);
  const h = Math.round(sh);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const cx = c.getContext("2d");
  cx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
  const imgData = cx.getImageData(0, 0, w, h);
  const d = imgData.data;

  if (bgMode === "green") {
    const wm = Math.max(40, Math.round(w * 0.08));
    for (let y = Math.max(0, h - wm); y < h; y++) {
      for (let x = Math.max(0, w - wm); x < w; x++) {
        d[(y * w + x) * 4 + 3] = 0;
      }
    }
  }

  const visited = new Uint8Array(w * h);
  const greennessAt = (idx) => d[idx + 1] - Math.max(d[idx], d[idx + 2]);
  const isBg = (idx) => {
    if (bgMode === "green") return d[idx + 1] > 85 && greennessAt(idx) > 28;
    return d[idx] > 230 && d[idx + 1] > 230 && d[idx + 2] > 230;
  };
  const queue = [];
  for (let x = 0; x < w; x++) queue.push(x, (h - 1) * w + x);
  for (let y = 1; y < h - 1; y++) queue.push(y * w, y * w + (w - 1));
  while (queue.length > 0) {
    const p = queue.pop();
    if (visited[p]) continue;
    visited[p] = 1;
    const idx = p * 4;
    if (d[idx + 3] === 0 || !isBg(idx)) continue;

    if (bgMode === "green") {
      const gness = greennessAt(idx);
      if (gness >= 95) d[idx + 3] = 0;
      else {
        d[idx + 3] = Math.round(((95 - gness) / 67) * 255);
        d[idx + 1] = Math.max(d[idx], d[idx + 2]);
      }
    } else {
      d[idx + 3] = 0;
    }

    const x = p % w;
    const y = (p - x) / w;
    if (x > 0 && !visited[p - 1]) queue.push(p - 1);
    if (x < w - 1 && !visited[p + 1]) queue.push(p + 1);
    if (y > 0 && !visited[p - w]) queue.push(p - w);
    if (y < h - 1 && !visited[p + w]) queue.push(p + w);
  }

  let minX = w, minY = h, maxX = 0, maxY = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = y * w + x;
      const idx = p * 4;
      if (d[idx + 3] === 0) continue;
      if (x > 0 && x < w - 1 && y > 0 && y < h - 1) {
        const hasTrans =
          d[(p - 1) * 4 + 3] < 220 ||
          d[(p + 1) * 4 + 3] < 220 ||
          d[(p - w) * 4 + 3] < 220 ||
          d[(p + w) * 4 + 3] < 220;
        if (hasTrans) {
          if (bgMode === "green") {
            const maxRB = Math.max(d[idx], d[idx + 2]);
            if (d[idx + 1] > maxRB) d[idx + 1] = maxRB;
          } else {
            const lum = (d[idx] + d[idx + 1] + d[idx + 2]) / 3;
            if (lum > 175) d[idx + 3] = Math.max(0, Math.round((235 - lum) * 3));
          }
        }
      }
      if (d[idx + 3] > 20) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  cx.putImageData(imgData, 0, 0);
  if (maxX <= minX || maxY <= minY) return c;
  const tw = maxX - minX + 1;
  const th = maxY - minY + 1;
  const out = document.createElement("canvas");
  out.width = tw;
  out.height = th;
  out.getContext("2d").drawImage(c, minX, minY, tw, th, 0, 0, tw, th);
  return out;
}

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
    for (let i = 1; i <= 10; i++) {
      this.load.json(`map${i}`, `maps/map${i}.json`);
    }

    this.load.image("raw_floor", "assets/chibi_map/floor_tile.jpg");
    this.load.image("raw_wall", "assets/chibi_map/wall_block.jpg");
    this.load.image("raw_wall_top", "assets/chibi_map/wall_top.jpg");
    this.load.image("raw_floor_forest", "assets/chibi_map/biomes/floor_forest.jpg");
    this.load.image("raw_floor_swamp", "assets/chibi_map/biomes/floor_swamp.jpg");
    this.load.image("raw_floor_crypt", "assets/chibi_map/biomes/floor_crypt.jpg");
    this.load.image("raw_floor_torture", "assets/chibi_map/biomes/floor_torture.jpg");
    this.load.image("raw_floor_hell", "assets/chibi_map/biomes/floor_hell.jpg");
    this.load.image("raw_wall_forest", "assets/chibi_map/biomes/wall_forest_front.jpg");
    this.load.image("raw_wall_torture", "assets/chibi_map/biomes/wall_torture_front.jpg");
    this.load.image("raw_portal", "assets/chibi_map/portal_vfx.jpg");
    this.load.image("raw_props_v2", "assets/chibi_map/dungeon_props_v2.jpg");
    this.load.image("raw_traps", "assets/chibi_map/traps_sheet.jpg");
    this.load.image("raw_wood_closed", "assets/chibi_map/chest_wood_closed_hd.jpg");
    this.load.image("raw_wood_open", "assets/chibi_map/chest_wood_open_hd.jpg");
    this.load.image("raw_water", "assets/chibi_map/water_anim.jpg");
    this.load.image("raw_lava", "assets/chibi_map/lava_anim.jpg");
    this.load.image("raw_fire", "assets/chibi_map/fire_anim.jpg");

    // Load character sprite frames listed in manifest via xhr/fetch first?
    // Load manifest synchronously or queue in second phase:
  }

  create() {
    activeScene = this;
    if (!this.texturesReady) {
      this.prepareTexturesAndCharacters();
    } else {
      this.startRun();
    }
  }

  prepareTexturesAndCharacters() {
    // 1. Bake procedural spark & soft light circle textures for WebGL particles/fog
    const sparkC = document.createElement("canvas");
    sparkC.width = 24;
    sparkC.height = 24;
    const sCtx = sparkC.getContext("2d");
    const sg = sCtx.createRadialGradient(12, 12, 1, 12, 12, 12);
    sg.addColorStop(0, "rgba(255,255,255,1)");
    sg.addColorStop(0.45, "rgba(255,255,255,0.7)");
    sg.addColorStop(1, "rgba(255,255,255,0)");
    sCtx.fillStyle = sg;
    sCtx.fillRect(0, 0, 24, 24);
    this.textures.addCanvas("spark", sparkC);

    const lightDot = document.createElement("canvas");
    lightDot.width = 256;
    lightDot.height = 256;
    const lCtx = lightDot.getContext("2d");
    const lg = lCtx.createRadialGradient(128, 128, 45, 128, 128, 128);
    lg.addColorStop(0, "rgba(255,255,255,1)");
    lg.addColorStop(1, "rgba(255,255,255,0)");
    lCtx.fillStyle = lg;
    lCtx.fillRect(0, 0, 256, 256);
    this.textures.addCanvas("light_mask", lightDot);

    // 2. Slice & chroma-key map props, chests, traps, water, lava, fire
    const pv = this.textures.get("raw_props_v2").getSourceImage();
    const cw = pv.width / 5, ch = pv.height / 2;
    for (let t = 1; t <= 5; t++) {
      this.textures.addCanvas(`chest_t${t}`, sliceAndKeyCell(pv, (t - 1) * cw, 0, cw, ch, "white"));
    }
    this.textures.addCanvas("chest_open", sliceAndKeyCell(pv, 0, ch, cw, ch, "white"));
    this.textures.addCanvas("wall_torch", sliceAndKeyCell(pv, cw, ch, cw, ch, "white"));
    this.textures.addCanvas("campfire_base", sliceAndKeyCell(pv, 2 * cw, ch, cw, ch, "white"));

    const wc = this.textures.get("raw_wood_closed").getSourceImage();
    if (this.textures.exists("chest_t1")) this.textures.remove("chest_t1");
    this.textures.addCanvas("chest_t1", sliceAndKeyCell(wc, 0, 0, wc.width, wc.height, "green"));
    const wo = this.textures.get("raw_wood_open").getSourceImage();
    this.textures.addCanvas("chest_open_t1", sliceAndKeyCell(wo, 0, 0, wo.width, wo.height, "green"));

    const ts = this.textures.get("raw_traps").getSourceImage();
    const tw = ts.width / 5, th = ts.height / 2;
    this.textures.addCanvas("trap_idle", sliceAndKeyCell(ts, 0, 0, tw, th, "white"));
    this.textures.addCanvas("trap_warn", sliceAndKeyCell(ts, tw, 0, tw, th, "white"));
    this.textures.addCanvas("trap_active", sliceAndKeyCell(ts, 2 * tw, 0, tw, th, "white"));
    this.textures.addCanvas("trap_poison", sliceAndKeyCell(ts, 3 * tw, 0, tw, th, "white"));

    const wa = this.textures.get("raw_water").getSourceImage();
    const wcw = wa.width / 4, wch = Math.min(wa.height, wcw);
    for (let i = 0; i < 4; i++) {
      const c = document.createElement("canvas");
      c.width = TILE; c.height = TILE;
      c.getContext("2d").drawImage(wa, i * wcw, 0, wcw, wch, 0, 0, TILE, TILE);
      this.textures.addCanvas(`water_${i}`, c);
    }

    const la = this.textures.get("raw_lava").getSourceImage();
    const lcw = la.width / 4, lch = Math.min(la.height, lcw);
    for (let i = 0; i < 4; i++) {
      const c = document.createElement("canvas");
      c.width = TILE; c.height = TILE;
      c.getContext("2d").drawImage(la, i * lcw, 0, lcw, lch, 0, 0, TILE, TILE);
      this.textures.addCanvas(`lava_${i}`, c);
    }

    const fa = this.textures.get("raw_fire").getSourceImage();
    const ffw = fa.width / 4, ffh = fa.height;
    for (let i = 0; i < 4; i++) {
      this.textures.addCanvas(`fire_${i}`, sliceAndKeyCell(fa, i * ffw, 0, ffw, ffh, "green"));
    }

    this.buildBiomeTextures();

    // 3. Queue all character animation frames from manifest
    const manifest = this.cache.json.get("manifest");
    const frameKeys = [];
    for (const [charName, anims] of Object.entries(manifest)) {
      for (const animName of USED_ANIMS) {
        if (!anims[animName]) continue;
        anims[animName].forEach((src, idx) => {
          const key = `${charName}__${animName}__${idx}`;
          frameKeys.push({ charName, animName, idx, key });
          this.load.image(key, src);
        });
      }
    }

    const fill = document.getElementById("progress-fill");
    const text = document.getElementById("loading-text");
    this.load.on("progress", (val) => {
      const pct = Math.round(val * 100);
      fill.style.width = `${pct}%`;
      text.textContent = `Đang nạp nhân vật WebGL... ${pct}%`;
    });

    this.load.once("complete", () => {
      // Build Phaser animations for every character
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
    // Clear existing scene objects if restarting
    this.children.removeAll(true);
    this.tweens.killAll();

    const mapData = this.cache.json.get(`map${currentMapId}`);
    this.mapData = mapData;
    this.mapGrid = mapData.grid.map((row) => row.slice());
    this.exploredGrid = Array.from({ length: MAP_ROWS }, () => Array(MAP_COLS).fill(false));
    this.rooms = mapData.rooms.map((rm) => ({ ...rm, lit: false }));

    this.globalTime = 0;
    this.kills = 0;
    this.gold = 0;
    this.chestsOpened = 0;
    this.spawnTimer = 2.0;
    this.gameEnded = false;
    this.requireBossKill = Boolean(mapData.requireBossKill);
    this.bossDefeated = false;
    this.miasmaRadius = Math.hypot(WORLD_W, WORLD_H) * 0.55;
    this.miasmaTick = 0;

    const floorTint = parseInt(mapData.floorTint || "0xffffff", 16);
    const wallTint = parseInt(mapData.wallTint || "0xffffff", 16);

    // 1. Floor Layer (seamless TileSprite with authentic per-biome CraftPix-style texture)
    const BIOME_TEX = {
      1: { floor: "raw_floor", wall: "raw_wall", wallTop: "raw_wall_top" },
      2: { floor: "raw_floor_forest", wall: "raw_wall_forest", wallTop: "wall_top_forest" },
      3: { floor: "raw_floor_swamp", wall: "wall_swamp", wallTop: "wall_top_swamp" },
      4: { floor: "raw_floor_swamp", wall: "wall_swamp", wallTop: "wall_top_swamp" },
      5: { floor: "raw_floor_crypt", wall: "wall_crypt", wallTop: "wall_top_crypt" },
      6: { floor: "raw_floor_torture", wall: "raw_wall_torture", wallTop: "wall_top_torture" },
      7: { floor: "raw_floor_crypt", wall: "wall_crypt", wallTop: "wall_top_crypt" },
      8: { floor: "raw_floor_hell", wall: "wall_hell", wallTop: "wall_top_hell" },
      9: { floor: "floor_abyss", wall: "wall_abyss", wallTop: "wall_top_abyss" },
      10: { floor: "floor_abyss", wall: "wall_abyss", wallTop: "wall_top_abyss" },
    };
    const bTex = BIOME_TEX[currentMapId] || BIOME_TEX[1];
    this.floorSprite = this.add.tileSprite(WORLD_W / 2, WORLD_H / 2, WORLD_W, WORLD_H, bTex.floor);
    this.floorSprite.setTileScale(288 / this.textures.get(bTex.floor).getSourceImage().width);
    if (currentMapId === 3) this.floorSprite.setTint(0xd8e8f8);
    else if (currentMapId === 7) this.floorSprite.setTint(0xc8d0dc);
    else if (currentMapId === 10) this.floorSprite.setTint(0xd8c8f0);
    this.floorSprite.setDepth(-100);

    // Biome floor details: moss, ritual circles, boss throne
    const decoGfx = this.add.graphics().setDepth(-90);
    for (const [rc, rr] of (mapData.ritualCircles || [])) {
      const rp = tileCenter(rc, rr);
      decoGfx.fillStyle(0x3b0764, 0.48).fillCircle(rp.x, rp.y, 118);
      decoGfx.lineStyle(4, 0xc084fc, 0.85).strokeCircle(rp.x, rp.y, 114);
      decoGfx.lineStyle(2.5, 0xe879f9, 0.7).strokeCircle(rp.x, rp.y, 76);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const nx = rp.x + Math.cos(a) * 95, ny = rp.y + Math.sin(a) * 95;
        decoGfx.fillStyle(0xf0abfc, 0.9).fillCircle(nx, ny, 7);
      }
      this.add.pointlight(rp.x, rp.y, 0xa855f7, 210, 0.45, 0.06).setDepth(-88);
    }
    if (mapData.bossThrone) {
      const bt = tileCenter(...mapData.bossThrone);
      decoGfx.fillStyle(0x450a0a, 0.65).fillRoundedRect(bt.x - 140, bt.y - 24, 280, 120, 12);
      decoGfx.lineStyle(3, 0xdc2626, 0.6).strokeRoundedRect(bt.x - 140, bt.y - 24, 280, 120, 12);
      const tg = this.add.graphics().setDepth(bt.y - 2);
      tg.fillStyle(0x27272a, 1).lineStyle(3, 0x090c12, 1).fillRoundedRect(bt.x - 36, bt.y - 28, 72, 56, 8).strokeRoundedRect(bt.x - 36, bt.y - 28, 72, 56, 8);
      tg.fillStyle(0x991b1b, 1).fillRoundedRect(bt.x - 24, bt.y - 18, 48, 36, 4);
      tg.fillStyle(0xe2e8f0, 1).fillCircle(bt.x, bt.y - 10, 11).strokeCircle(bt.x, bt.y - 10, 11);
      tg.fillStyle(0xef4444, 1).fillCircle(bt.x - 4, bt.y - 11, 2.5).fillCircle(bt.x + 4, bt.y - 11, 2.5);
      this.add.pointlight(bt.x, bt.y, 0xef4444, 160, 0.42, 0.06).setDepth(bt.y - 3);
    }
    for (const [c, r] of (mapData.moss || [])) {
      const mx = c * TILE + 20 + (c % 3) * 14;
      const my = r * TILE + 20 + (r % 2) * 18;
      const mr = 22 + (c % 4) * 6;
      decoGfx.fillStyle(0x228b22, 0.32);
      decoGfx.fillEllipse(mx, my, mr * 2, mr * 1.4);
      decoGfx.fillStyle(0x4ade80, 0.18);
      decoGfx.fillEllipse(mx - 4, my - 3, mr * 1.1, mr * 0.76);
    }
    const ch = tileCenter(19, 14);
    decoGfx.lineStyle(4, 0x94a3b8, 0.14);
    decoGfx.strokeCircle(ch.x, ch.y, 140);

    // 2. Water (2), Bridges (3), Lava (4), Mud (5), Cracked Walls (6), Void (7), Rising Lava (8)
    this.waterSprites = [];
    this.lavaSprites = [];
    this.risingLavaTiles = [];
    this.crackedWalls = [];
    const bridgeGfx = this.add.graphics().setDepth(-70);
    for (let r = 0; r < MAP_ROWS; r++) {
      for (let c = 0; c < MAP_COLS; c++) {
        const t = this.mapGrid[r][c];
        if (t < 2) continue;
        const wx = c * TILE, wy = r * TILE;
        if (t === 2 || (t === 3 && currentMapId !== 8 && currentMapId !== 10)) {
          const sp = this.add.image(wx + TILE / 2, wy + TILE / 2, "water_0").setDisplaySize(TILE + 1, TILE + 1).setDepth(-85);
          this.waterSprites.push({ sp, c, r });
        } else if (t === 4 || (t === 3 && currentMapId === 8)) {
          const sp = this.add.image(wx + TILE / 2, wy + TILE / 2, "lava_0").setDisplaySize(TILE + 1, TILE + 1).setDepth(-85);
          this.lavaSprites.push({ sp, c, r });
        } else if (t === 5) {
          // Swamp Mud Mire (multi-layered organic mud puddle)
          bridgeGfx.fillStyle(0x271c0e, 0.92).fillEllipse(wx + 48, wy + 48, 86, 74);
          bridgeGfx.fillStyle(0x3f2e18, 0.85).fillEllipse(wx + 44, wy + 46, 68, 52);
          bridgeGfx.fillStyle(0x4d7c0f, 0.35).fillEllipse(wx + 56, wy + 52, 34, 22);
          bridgeGfx.lineStyle(2, 0x090c12, 0.7).strokeEllipse(wx + 48, wy + 48, 86, 74);
        } else if (t === 6) {
          // Cracked Breakable Illusory Wall
          const cg = this.add.graphics().setDepth(r * TILE + 8);
          cg.fillStyle(0x27303f, 1).lineStyle(3, 0x090c12, 1).fillRect(wx, wy, TILE, TILE).strokeRect(wx, wy, TILE, TILE);
          cg.fillStyle(0x334155, 1).fillRect(wx + 6, wy + 6, TILE - 12, TILE - 22);
          cg.lineStyle(3, 0xfbbf24, 0.9);
          cg.lineBetween(wx + 18, wy + 12, wx + 54, wy + 48);
          cg.lineBetween(wx + 54, wy + 48, wx + 32, wy + 82);
          cg.lineBetween(wx + 54, wy + 48, wx + 80, wy + 68);
          this.crackedWalls.push({ r, c, wx, wy, gfx: cg, broken: false });
        } else if (t === 7 || (t === 3 && currentMapId === 10)) {
          // Abyssal Void Chasm (layered dark abyss + eldritch violet rim)
          bridgeGfx.fillStyle(0x05010a, 1).fillRect(wx, wy, TILE + 1, TILE + 1);
          bridgeGfx.fillStyle(0x2e1065, 0.55).fillEllipse(wx + 48, wy + 48, 72, 72);
          bridgeGfx.fillStyle(0x020005, 1).fillEllipse(wx + 48, wy + 48, 50, 50);
          bridgeGfx.lineStyle(2.5, 0xa855f7, 0.78).strokeEllipse(wx + 48, wy + 48, 68, 68);
        } else if (t === 8) {
          // Rising Lava tile (alternates safe floor <-> molten lava!)
          const warnGfx = this.add.rectangle(wx + TILE / 2, wy + TILE / 2, TILE - 6, TILE - 6, 0xf97316, 0).setDepth(-84);
          const lavaSp = this.add.image(wx + TILE / 2, wy + TILE / 2, "lava_0").setDisplaySize(TILE + 1, TILE + 1).setDepth(-83).setVisible(false);
          this.risingLavaTiles.push({ r, c, wx, wy, warnGfx, lavaSp, active: false });
        }

        if (t === 2 || t === 4 || t === 7) {
          bridgeGfx.fillStyle(0x090c12, 1);
          if (this.mapGrid[r - 1]?.[c] === 0) bridgeGfx.fillRect(wx, wy, TILE + 1, 5);
          if (this.mapGrid[r + 1]?.[c] === 0) bridgeGfx.fillRect(wx, wy + TILE - 5, TILE + 1, 5);
          if (this.mapGrid[r]?.[c - 1] === 0) bridgeGfx.fillRect(wx, wy, 5, TILE + 1);
          if (this.mapGrid[r]?.[c + 1] === 0) bridgeGfx.fillRect(wx + TILE - 5, wy, 5, TILE + 1);
        }
        if (t === 3) {
          bridgeGfx.fillStyle(0x7c3f1d, 1).lineStyle(3, 0x090c12, 1);
          bridgeGfx.fillRect(wx + 4, wy + 2, TILE - 8, TILE - 4);
          bridgeGfx.strokeRect(wx + 4, wy + 2, TILE - 8, TILE - 4);
          bridgeGfx.lineStyle(2, 0x4a2511, 1);
          for (let py = 18; py < TILE - 8; py += 20) bridgeGfx.lineBetween(wx + 6, wy + py, wx + TILE - 6, wy + py);
        }
      }
    }

    // 3. Bake Continuous Autotiled Wall Rows (per-biome texture)
    this.buildWallRows(bTex.wall, bTex.wallTop);

    // 4. Traps
    this.traps = mapData.traps.map(([c, r, poison], idx) => {
      const sp = this.add.image(c * TILE + TILE / 2, r * TILE + TILE / 2, "trap_idle").setDisplaySize(TILE - 12, TILE - 12).setDepth(-60);
      const glow = poison ? this.add.pointlight(sp.x, sp.y, 0x4ade80, 60, 0.25, 0.08).setDepth(-59).setVisible(false) : null;
      return { x: c * TILE + 6, y: r * TILE + 6, w: TILE - 12, h: TILE - 12, phase: (idx * 0.9) % 4.0, poison, sp, glow };
    });

    // 5. Extraction Portal
    const pp = tileCenter(...mapData.portal);
    const portalCircle = this.add.circle(pp.x, pp.y, 52, 0x64748b, 0.18).setStrokeStyle(4, 0x475569).setDepth(-55);
    const portalVfx = this.add.image(pp.x, pp.y, "raw_portal").setDisplaySize(136, 136).setBlendMode(Phaser.BlendModes.ADD).setVisible(false).setDepth(-54);
    const portalLight = this.add.pointlight(pp.x, pp.y, 0x34d399, 160, 0.45, 0.06).setVisible(false).setDepth(-53);
    const portalText = this.add.text(pp.x, pp.y - 68, "PORTAL (LOCKED)", { font: "bold 13px sans-serif", color: "#94a3b8", stroke: "#090c12", strokeThickness: 4 }).setOrigin(0.5).setDepth(-50);
    this.portal = { x: pp.x, y: pp.y, active: false, circle: portalCircle, vfx: portalVfx, light: portalLight, label: portalText };

    // 6. Tiered Chests with WebGL PointLights & Sparkles
    const TIER_META = {
      1: { key: "chest_t1", openKey: "chest_open_t1", label: "Rương Gỗ [F]", color: "#d6a87c", hex: 0xd6a87c, size: 70 },
      2: { key: "chest_t2", openKey: "chest_open", label: "Rương Sắt [F]", color: "#cbd5e1", hex: 0x94a3b8, size: 74 },
      3: { key: "chest_t3", openKey: "chest_open", label: "Rương Vàng [F]", color: "#facc15", hex: 0xfacc15, size: 78 },
      4: { key: "chest_t4", openKey: "chest_open", label: "Rương Kim Cương [F]", color: "#38bdf8", hex: 0x38bdf8, size: 82 },
      5: { key: "chest_t5", openKey: "chest_open", label: "Rương Đỏ Rực [F]", color: "#f87171", hex: 0xef4444, size: 88 },
    };
    this.chests = mapData.chests.map(([c, r, tier], i) => {
      const pos = tileCenter(c, r);
      const tm = TIER_META[tier];
      const shadow = this.add.ellipse(pos.x, pos.y + 22, 58, 22, 0x000000, 0.48).setDepth(pos.y - 1);
      const sp = this.add.image(pos.x, pos.y, tm.key).setDepth(pos.y);
      const asp = sp.width / sp.height;
      sp.setDisplaySize(tm.size * 0.84 * asp, tm.size * 0.84);
      const light = tier >= 2 ? this.add.pointlight(pos.x, pos.y, tm.hex, 70 + tier * 16, 0.16 + tier * 0.05, 0.08).setDepth(pos.y - 2) : null;
      const label = this.add.text(pos.x, pos.y - tm.size * 0.54, tm.label, { font: "bold 12px sans-serif", color: tm.color, stroke: "#090c12", strokeThickness: 4 }).setOrigin(0.5).setDepth(pos.y + 5);
      return { x: pos.x, y: pos.y, tier, tm, opened: false, isMimic: tier === 2 && i === 1 && Math.random() < 0.2, sp, shadow, light, label };
    });

    // 7. Props (Crates)
    const propGfx = this.add.graphics();
    for (const [c, r] of mapData.props) {
      const p = tileCenter(c, r);
      const px = p.x - 34, py = p.y - 30;
      propGfx.fillStyle(0x000000, 0.42);
      propGfx.fillRect(px + 6, py + 52, 64, 14);
      propGfx.fillStyle(0x7c4a26, 1);
      propGfx.lineStyle(3.5, 0x090c12, 1);
      propGfx.fillRoundedRect(px, py, 68, 60, 8);
      propGfx.strokeRoundedRect(px, py, 68, 60, 8);
      propGfx.lineStyle(3, 0x4a2a12, 1);
      propGfx.strokeRect(px + 10, py + 10, 48, 40);
      propGfx.lineBetween(px + 10, py + 10, px + 58, py + 50);
    }
    propGfx.setDepth(-40);

    // 8. Campfires with WebGL PointLights & Animated 4-frame Fire
    this.campfires = mapData.campfires.map(([c, r]) => {
      const pos = tileCenter(c, r);
      this.add.ellipse(pos.x, pos.y + 18, 56, 20, 0x000000, 0.44).setDepth(pos.y - 2);
      const base = this.add.image(pos.x, pos.y - 6, "campfire_base").setDepth(pos.y);
      base.setDisplaySize(74 * (base.width / base.height), 74);
      const fire = this.add.image(pos.x, pos.y - 24, "fire_0").setDepth(pos.y + 1);
      fire.setDisplaySize(58 * (fire.width / fire.height), 58);
      const light = this.add.pointlight(pos.x, pos.y - 10, 0xfb923c, 150, 0.42, 0.06).setDepth(pos.y - 1);
      return { x: pos.x, y: pos.y, fire, light };
    });

    // 9. Interactive Wall Torches
    this.torches = mapData.torches.map(([c, r, roomIdx]) => {
      const tx = c * TILE + TILE / 2;
      const ty = r * TILE + TILE * 0.64;
      const depth = r * TILE + 12;
      const unlitGfx = this.add.graphics().setDepth(depth);
      unlitGfx.fillStyle(0x334155, 1).lineStyle(2.5, 0x090c12, 1).fillRoundedRect(tx - 8, ty - 8, 16, 20, 4).strokeRoundedRect(tx - 8, ty - 8, 16, 20, 4);
      unlitGfx.fillStyle(0x5c3317, 1).fillRoundedRect(tx - 4, ty - 10, 8, 28, 3).strokeRoundedRect(tx - 4, ty - 10, 8, 28, 3);
      unlitGfx.fillStyle(0x1e293b, 1).fillEllipse(tx, ty - 12, 12, 9).strokeEllipse(tx, ty - 12, 12, 9);

      const litSp = this.add.image(tx, ty - 4, "wall_torch").setDepth(depth).setVisible(false);
      litSp.setDisplaySize(52 * (litSp.width / litSp.height), 52);
      const fireSp = this.add.image(tx, ty - 24, "fire_0").setDepth(depth + 1).setVisible(false);
      fireSp.setDisplaySize(34 * (fireSp.width / fireSp.height), 34);
      const light = this.add.pointlight(tx, ty - 12, 0xfb923c, 120, 0.42, 0.07).setDepth(depth - 1).setVisible(false);
      const label = this.add.text(tx, ty - 28, "Bật đuốc [F]", { font: "bold 11px sans-serif", color: "#fde68a", stroke: "#090c12", strokeThickness: 3 }).setOrigin(0.5).setDepth(depth + 2).setVisible(false);
      return { r, c, roomIdx, x: tx, y: ty, lightY: (r + 1) * TILE + 12, lit: false, unlitGfx, litSp, fireSp, light, label };
    });

    // 10. Player
    const spPos = tileCenter(...mapData.spawn);
    const pCfg = CHAR_CONFIG[selectedCharGlobal];
    const pShadow = this.add.ellipse(spPos.x, spPos.y + 18, 48, 16, 0x000000, 0.48).setDepth(spPos.y - 1);
    const pSprite = this.add.sprite(spPos.x, spPos.y, `${selectedCharGlobal}__Idle__0`).setScale(pCfg.scale).setOrigin(0.5, 0.58).setDepth(spPos.y);
    pSprite.play(`${selectedCharGlobal}__Idle`);

    this.player = {
      x: spPos.x, y: spPos.y, r: 24,
      charName: selectedCharGlobal,
      hp: pCfg.maxHp, maxHp: pCfg.maxHp,
      stamina: 100, maxStamina: 100,
      aimAngle: 0, attackCd: 0, throwCd: 0, ultCd: 0,
      dashTimer: 0, dashVx: 0, dashVy: 0, invulnTimer: 0, flashTimer: 0, missCd: 0,
      lockedAnim: false,
      sprite: pSprite, shadow: pShadow,
    };

    // 11. Enemies & Biome Props (Bushes, Coffins, Moving Saws, Gargoyles, Miasma)
    this.enemies = [];
    for (const [type, c, r] of mapData.enemies) {
      const p = tileCenter(c, r);
      this.spawnEnemy(type, p.x, p.y);
    }

    for (const [c, r] of (mapData.barricades || [])) {
      const p = tileCenter(c, r);
      const g = this.add.graphics().setDepth(p.y);
      g.fillStyle(0x000000, 0.4).fillEllipse(p.x, p.y + 18, 64, 16);
      g.fillStyle(0x78350f, 1).lineStyle(3, 0x090c12, 1);
      g.fillRoundedRect(p.x - 30, p.y - 8, 60, 16, 4).strokeRoundedRect(p.x - 30, p.y - 8, 60, 16, 4);
      for (const sx of [-20, 0, 20]) {
        g.fillStyle(0x92400e, 1).fillTriangle(p.x + sx - 7, p.y + 8, p.x + sx, p.y - 22, p.x + sx + 7, p.y + 8);
        g.strokeTriangle(p.x + sx - 7, p.y + 8, p.x + sx, p.y - 22, p.x + sx + 7, p.y + 8);
      }
    }
    for (const [c, r] of (mapData.beds || [])) {
      const p = tileCenter(c, r);
      const g = this.add.graphics().setDepth(p.y - 4);
      g.fillStyle(0x000000, 0.4).fillRoundedRect(p.x - 24, p.y - 30, 52, 66, 6);
      g.fillStyle(0x78350f, 1).lineStyle(3, 0x090c12, 1).fillRoundedRect(p.x - 22, p.y - 32, 44, 64, 5).strokeRoundedRect(p.x - 22, p.y - 32, 44, 64, 5);
      g.fillStyle(0x991b1b, 1).fillRoundedRect(p.x - 17, p.y - 10, 34, 38, 3);
      g.fillStyle(0xfef3c7, 1).fillRoundedRect(p.x - 14, p.y - 27, 28, 13, 3);
    }
    for (const [c, r] of (mapData.prisonBars || [])) {
      const p = tileCenter(c, r);
      const g = this.add.graphics().setDepth(p.y + 6);
      g.fillStyle(0x334155, 1).lineStyle(2.5, 0x090c12, 1).fillRect(p.x - 44, p.y - 6, 88, 10).strokeRect(p.x - 44, p.y - 6, 88, 10);
      for (let bx = -36; bx <= 36; bx += 18) {
        g.fillStyle(0x94a3b8, 1).fillRect(p.x + bx - 3, p.y - 28, 6, 36).strokeRect(p.x + bx - 3, p.y - 28, 6, 36);
      }
    }
    for (const [c, r] of (mapData.bookshelves || [])) {
      const p = tileCenter(c, r);
      const g = this.add.graphics().setDepth(p.y);
      g.fillStyle(0x000000, 0.42).fillRect(p.x - 36, p.y + 18, 72, 12);
      g.fillStyle(0x451a03, 1).lineStyle(3, 0x090c12, 1).fillRoundedRect(p.x - 34, p.y - 28, 68, 52, 4).strokeRoundedRect(p.x - 34, p.y - 28, 68, 52, 4);
      const bookCols = [0xef4444, 0x3b82f6, 0xeab308, 0x22c55e, 0xa855f7, 0xf97316];
      for (let row = 0; row < 2; row++) {
        for (let i = 0; i < 6; i++) {
          g.fillStyle(bookCols[(i + row * 2) % bookCols.length], 1);
          g.fillRect(p.x - 28 + i * 9.5, p.y - 22 + row * 22, 7, 16);
        }
      }
    }

    this.bushes = (mapData.bushes || []).map(([c, r]) => {
      const p = tileCenter(c, r);
      const bg = this.add.graphics().setDepth(p.y - 5);
      bg.fillStyle(0x000000, 0.35).fillEllipse(p.x, p.y + 22, 68, 22);
      bg.fillStyle(0x14532d, 1).lineStyle(3, 0x090c12, 1);
      bg.fillCircle(p.x - 16, p.y + 4, 22).strokeCircle(p.x - 16, p.y + 4, 22);
      bg.fillCircle(p.x + 16, p.y + 4, 22).strokeCircle(p.x + 16, p.y + 4, 22);
      bg.fillStyle(0x166534, 1).fillCircle(p.x, p.y - 8, 26).strokeCircle(p.x, p.y - 8, 26);
      bg.fillStyle(0x22c55e, 0.55).fillCircle(p.x - 7, p.y - 14, 12).fillCircle(p.x + 9, p.y - 10, 9);
      return { x: p.x, y: p.y, r: 38 };
    });

    this.coffins = (mapData.coffins || []).map(([c, r]) => {
      const p = tileCenter(c, r);
      const cg = this.add.graphics().setDepth(p.y - 4);
      cg.fillStyle(0x000000, 0.45).fillEllipse(p.x, p.y + 30, 52, 16);
      cg.fillStyle(0x292524, 1).lineStyle(3, 0x090c12, 1);
      cg.fillRoundedRect(p.x - 22, p.y - 32, 44, 64, 6).strokeRoundedRect(p.x - 22, p.y - 32, 44, 64, 6);
      cg.fillStyle(0x57534e, 1).fillRoundedRect(p.x - 16, p.y - 26, 32, 52, 4);
      cg.lineStyle(2.5, 0xa8a29e, 0.85).lineBetween(p.x, p.y - 18, p.x, p.y + 18).lineBetween(p.x - 10, p.y - 6, p.x + 10, p.y - 6);
      return { x: p.x, y: p.y, triggered: false, gfx: cg };
    });

    this.saws = (mapData.saws || []).map(([c1, r1, c2, r2]) => {
      const p1 = tileCenter(c1, r1), p2 = tileCenter(c2, r2);
      const track = this.add.graphics().setDepth(-75);
      track.lineStyle(8, 0x090c12, 0.9).lineBetween(p1.x, p1.y, p2.x, p2.y);
      track.lineStyle(3, 0x475569, 1).lineBetween(p1.x, p1.y, p2.x, p2.y);
      const sg = this.add.graphics({ x: p1.x, y: p1.y }).setDepth(p1.y + 2);
      sg.fillStyle(0x94a3b8, 1).lineStyle(2.5, 0x090c12, 1);
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const a2 = a + 0.28;
        sg.fillTriangle(Math.cos(a) * 20, Math.sin(a) * 20, Math.cos(a + 0.14) * 32, Math.sin(a + 0.14) * 32, Math.cos(a2) * 20, Math.sin(a2) * 20);
      }
      sg.fillStyle(0xcbd5e1, 1).fillCircle(0, 0, 22).strokeCircle(0, 0, 22);
      sg.fillStyle(0xef4444, 1).fillCircle(0, 0, 8).strokeCircle(0, 0, 8);
      return { x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, x: p1.x, y: p1.y, gfx: sg };
    });

    this.gargoyles = (mapData.gargoyles || []).map(([c, r]) => {
      const p = tileCenter(c, r);
      const gg = this.add.graphics().setDepth(p.y + 4);
      gg.fillStyle(0x000000, 0.45).fillEllipse(p.x, p.y + 22, 54, 18);
      gg.fillStyle(0x3b0764, 1).lineStyle(3, 0x090c12, 1).fillRoundedRect(p.x - 24, p.y - 24, 48, 48, 8).strokeRoundedRect(p.x - 24, p.y - 24, 48, 48, 8);
      gg.fillStyle(0x581c87, 1).fillRoundedRect(p.x - 16, p.y - 18, 32, 32, 6);
      gg.fillStyle(0xf43f5e, 1).fillCircle(p.x - 7, p.y - 5, 4.5).fillCircle(p.x + 7, p.y - 5, 4.5);
      this.add.pointlight(p.x, p.y - 4, 0xc026d3, 85, 0.35, 0.08).setDepth(p.y + 3);
      return { x: p.x, y: p.y, cd: 2.0 + Math.random() * 1.5 };
    });

    this.enemyBolts = [];
    this.miasmaGfx = this.add.graphics().setDepth(8500);

    this.projectiles = [];

    // 12. Phaser Particle Emitter for Hit Sparks & Loot Bursts
    this.sparkEmitter = this.add.particles(0, 0, "spark", {
      speed: { min: 90, max: 240 },
      scale: { start: 0.75, end: 0 },
      alpha: { start: 1, end: 0 },
      lifespan: { min: 220, max: 420 },
      blendMode: "ADD",
      emitting: false,
    }).setDepth(5000);

    // 13. Camera Setup (0.8x Zoom + Smooth Follow)
    const cam = this.cameras.main;
    cam.setBounds(0, 0, WORLD_W, WORLD_H);
    cam.setZoom(CAMERA_ZOOM);
    cam.startFollow(this.player.sprite, true, 0.14, 0.14);

    // 14. WebGL Fog of War RenderTexture (tracks cam.worldView directly in world space -> zero zoom/resize border!)
    const initW = Math.ceil(this.scale.width / CAMERA_ZOOM) + 8;
    const initH = Math.ceil(this.scale.height / CAMERA_ZOOM) + 8;
    this.fogRT = this.add.renderTexture(0, 0, initW, initH).setOrigin(0, 0).setDepth(9000);

    // 15. Input Bindings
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

    this.revealAround(this.player.x, this.player.y, 5);
    document.getElementById("end-modal").classList.add("hidden");
    this.updateHud();
    showBanner(`🗺️ ${mapData.name} (Phaser 3 WebGL) — Hạ 3 quái để mở Cổng Thoát!`, 3200);
  }

  buildBiomeTextures() {
    const makeVariant = (srcKey, outKey, fn) => {
      if (this.textures.exists(outKey)) return;
      const img = this.textures.get(srcKey).getSourceImage();
      const w = 512, h = 512;
      const c = document.createElement("canvas");
      c.width = w; c.height = h;
      const ctx = c.getContext("2d");
      ctx.drawImage(img, 0, 0, w, h);
      const id = ctx.getImageData(0, 0, w, h);
      fn(id.data, w, h);
      ctx.putImageData(id, 0, 0);
      this.textures.addCanvas(outKey, c);
    };

    // Extract glowing magma crack mask from raw_floor_hell (512x512) for Hell & Abyss walls/floors
    const hellImg = this.textures.get("raw_floor_hell").getSourceImage();
    const hc = document.createElement("canvas");
    hc.width = 512; hc.height = 512;
    hc.getContext("2d").drawImage(hellImg, 0, 0, 512, 512);
    const hd = hc.getContext("2d").getImageData(0, 0, 512, 512).data;

    makeVariant("raw_floor_crypt", "floor_abyss", (d) => {
      for (let i = 0; i < d.length; i += 4) {
        const magma = Math.max(0, Math.min(1, (hd[i] - hd[i + 2] * 1.15 - 35) / 140));
        const r = d[i] * 0.42, g = d[i + 1] * 0.34, b = d[i + 2] * 0.62;
        d[i] = Math.min(255, r * (1 - magma) + magma * 190);
        d[i + 1] = Math.min(255, g * (1 - magma) + magma * 70);
        d[i + 2] = Math.min(255, b * (1 - magma) + magma * 255);
      }
    });

    makeVariant("raw_wall_forest", "wall_swamp", (d) => {
      for (let i = 0; i < d.length; i += 4) {
        const gGlow = Math.max(0, Math.min(1, (d[i + 1] - d[i] - 12) / 70));
        d[i] = Math.min(255, d[i] * 0.60);
        d[i + 1] = Math.min(255, d[i + 1] * 0.88 + gGlow * 40);
        d[i + 2] = Math.min(255, d[i + 2] * 0.65);
      }
    });

    makeVariant("raw_wall", "wall_crypt", (d) => {
      for (let i = 0; i < d.length; i += 4) {
        d[i] = d[i] * 0.68;
        d[i + 1] = d[i + 1] * 0.70;
        d[i + 2] = d[i + 2] * 0.76;
      }
    });

    makeVariant("raw_wall", "wall_hell", (d) => {
      for (let i = 0; i < d.length; i += 4) {
        const magma = Math.max(0, Math.min(1, (hd[i] - hd[i + 2] * 1.15 - 35) / 140));
        const r = d[i] * 0.36, g = d[i + 1] * 0.28, b = d[i + 2] * 0.28;
        d[i] = Math.min(255, r * (1 - magma) + magma * 255);
        d[i + 1] = Math.min(255, g * (1 - magma) + magma * 105);
        d[i + 2] = Math.min(255, b * (1 - magma) + magma * 25);
      }
    });

    makeVariant("raw_wall_torture", "wall_abyss", (d) => {
      for (let i = 0; i < d.length; i += 4) {
        const magma = Math.max(0, Math.min(1, (hd[i] - hd[i + 2] * 1.15 - 35) / 140)) * 0.85;
        const r = d[i] * 0.44, g = d[i + 1] * 0.34, b = d[i + 2] * 0.64;
        d[i] = Math.min(255, r * (1 - magma) + magma * 185);
        d[i + 1] = Math.min(255, g * (1 - magma) + magma * 65);
        d[i + 2] = Math.min(255, b * (1 - magma) + magma * 255);
      }
    });

    const topTints = {
      forest: [0.68, 0.86, 0.58],
      swamp: [0.52, 0.72, 0.52],
      crypt: [0.66, 0.68, 0.74],
      torture: [0.54, 0.53, 0.58],
      hell: [0.46, 0.30, 0.28],
      abyss: [0.40, 0.30, 0.56],
    };
    for (const [b, [mr, mg, mb]] of Object.entries(topTints)) {
      makeVariant("raw_wall_top", `wall_top_${b}`, (d) => {
        for (let i = 0; i < d.length; i += 4) {
          d[i] *= mr;
          d[i + 1] *= mg;
          d[i + 2] *= mb;
        }
      });
    }
  }

  buildWallRows(wallKey = "raw_wall", wallTopKey = "raw_wall_top") {
    const isWall = (r, c) => (r < 0 || r >= MAP_ROWS || c < 0 || c >= MAP_COLS ? true : this.mapGrid[r][c] === 1);
    const wallTopImg = this.textures.get(wallTopKey).getSourceImage();
    const wallImg = this.textures.get(wallKey).getSourceImage();

    const patCanvas = document.createElement("canvas");
    patCanvas.width = 288; patCanvas.height = 288;
    patCanvas.getContext("2d").drawImage(wallTopImg, 0, 0, 288, 288);
    const wallTopPattern = patCanvas.getContext("2d").createPattern(patCanvas, "repeat");

    const shadowGfx = this.add.graphics().setDepth(-80);

    for (let r = 0; r < MAP_ROWS; r++) {
      let hasWall = false;
      for (let c = 0; c < MAP_COLS; c++) { if (isWall(r, c)) { hasWall = true; break; } }
      if (!hasWall) continue;

      const rowCanvas = document.createElement("canvas");
      rowCanvas.width = WORLD_W;
      rowCanvas.height = TILE + 2;
      const rCtx = rowCanvas.getContext("2d");
      const capH = 34;

      for (let c = 0; c < MAP_COLS; c++) {
        if (!isWall(r, c)) continue;
        const wx = c * TILE;
        const wy = r * TILE;

        // Drop shadows on floor
        if (!isWall(r + 1, c)) shadowGfx.fillStyle(0x000000, 0.36).fillRect(wx, wy + TILE, TILE + 1, 18);
        if (!isWall(r, c + 1)) shadowGfx.fillStyle(0x000000, 0.28).fillRect(wx + TILE, wy, 12, TILE + 1);
        if (!isWall(r, c - 1)) shadowGfx.fillStyle(0x000000, 0.28).fillRect(wx - 12, wy, 12, TILE + 1);

        const nFloor = !isWall(r - 1, c);
        const sFloor = !isWall(r + 1, c);
        const wFloor = !isWall(r, c - 1);
        const eFloor = !isWall(r, c + 1);
        const nwFloor = !isWall(r - 1, c - 1);
        const neFloor = !isWall(r - 1, c + 1);
        const swFloor = !isWall(r + 1, c - 1);
        const seFloor = !isWall(r + 1, c + 1);

        rCtx.save();
        rCtx.translate(0, -r * TILE);
        rCtx.fillStyle = wallTopPattern;
        rCtx.fillRect(wx, wy, TILE + 1, TILE + 1);
        rCtx.restore();

        if (!nFloor && !sFloor && !wFloor && !eFloor && !nwFloor && !neFloor && !swFloor && !seFloor) {
          rCtx.fillStyle = "rgba(5, 7, 12, 0.42)";
          rCtx.fillRect(wx, 0, TILE + 1, TILE + 1);
        }

        if (sFloor) {
          const srcY = Math.floor(wallImg.height * 0.36);
          rCtx.drawImage(wallImg, 0, srcY, wallImg.width, wallImg.height - srcY, wx, capH, TILE + 1, TILE - capH);
          rCtx.fillStyle = "rgba(255, 255, 255, 0.14)";
          rCtx.fillRect(wx, capH - 6, TILE + 1, 3);
          rCtx.fillStyle = "#090c12";
          rCtx.fillRect(wx, capH - 3, TILE + 1, 3);
          rCtx.fillRect(wx, TILE - 4, TILE + 1, 4);
        }
        if (nFloor) {
          rCtx.fillStyle = "rgba(255, 255, 255, 0.14)";
          rCtx.fillRect(wx, 4, TILE + 1, 4);
          rCtx.fillStyle = "#090c12";
          rCtx.fillRect(wx, 0, TILE + 1, 4);
        }
        if (wFloor) {
          rCtx.fillStyle = "rgba(255, 255, 255, 0.10)";
          rCtx.fillRect(wx + 4, 0, 4, TILE + 1);
          rCtx.fillStyle = "#090c12";
          rCtx.fillRect(wx, 0, 4, TILE + 1);
        }
        if (eFloor) {
          rCtx.fillStyle = "rgba(0, 0, 0, 0.25)";
          rCtx.fillRect(wx + TILE - 8, 0, 4, TILE + 1);
          rCtx.fillStyle = "#090c12";
          rCtx.fillRect(wx + TILE - 4, 0, 4, TILE + 1);
        }
        rCtx.fillStyle = "#090c12";
        if (nwFloor && !nFloor && !wFloor) rCtx.fillRect(wx, 0, 4, 4);
        if (neFloor && !nFloor && !eFloor) rCtx.fillRect(wx + TILE - 4, 0, 4, 4);
        if (swFloor && !sFloor && !wFloor) rCtx.fillRect(wx, TILE - 4, 4, 4);
        if (seFloor && !sFloor && !eFloor) rCtx.fillRect(wx + TILE - 4, TILE - 4, 4, 4);
      }

      const texKey = `wall_row_${currentMapId}_${r}`;
      if (this.textures.exists(texKey)) this.textures.remove(texKey);
      this.textures.addCanvas(texKey, rowCanvas);
      this.add.image(WORLD_W / 2, r * TILE + TILE / 2, texKey).setDepth(r * TILE + 8);
    }
  }

  spawnEnemy(type, x, y) {
    const cfg = ENEMY_CONFIG[type];
    const animType = cfg.sprite || type;
    const shadow = this.add.ellipse(x, y + 18, cfg.isBoss ? 78 : (type === "Ogre" ? 54 : 40), cfg.isBoss ? 22 : 14, 0x000000, 0.5).setDepth(y - 1);
    const sp = this.add.sprite(x, y, `${animType}__Idle__0`).setScale(cfg.scale).setOrigin(0.5, 0.58).setDepth(y);
    if (cfg.tint) sp.setTint(cfg.tint);
    sp.play(`${animType}__Idle`);
    const bw = cfg.isBoss ? 92 : (type === "Ogre" ? 56 : 40);
    const hpY = cfg.isBoss ? y - 72 : y - 46;
    const hpBg = this.add.rectangle(x, hpY, bw, cfg.isBoss ? 9 : 6, 0x111827).setDepth(y + 10);
    const hpFill = this.add.rectangle(x - bw / 2, hpY, bw, cfg.isBoss ? 9 : 6, cfg.isBoss ? 0xa855f7 : 0xef4444).setOrigin(0, 0.5).setDepth(y + 11);
    const label = this.add.text(x, hpY - 12, cfg.label || type, { font: cfg.isBoss ? "bold 13px sans-serif" : "11px sans-serif", color: cfg.isBoss ? "#f5d0fe" : "#cbd5e1", stroke: "#090c12", strokeThickness: 3 }).setOrigin(0.5).setDepth(y + 11);

    this.enemies.push({
      type, animType, x, y, r: cfg.isBoss ? 40 : (type === "Ogre" ? 30 : 22),
      hp: cfg.hp, maxHp: cfg.hp, speed: cfg.speed, dmg: cfg.dmg, range: cfg.range, gold: cfg.gold,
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

  resolveCircleWorld(ent) {
    ent.x = Math.max(TILE + ent.r, Math.min(WORLD_W - TILE - ent.r, ent.x));
    ent.y = Math.max(TILE + ent.r, Math.min(WORLD_H - TILE - ent.r, ent.y));
    const minC = Math.max(0, Math.floor((ent.x - ent.r) / TILE) - 1);
    const maxC = Math.min(MAP_COLS - 1, Math.floor((ent.x + ent.r) / TILE) + 1);
    const minR = Math.max(0, Math.floor((ent.y - ent.r) / TILE) - 1);
    const maxR = Math.min(MAP_ROWS - 1, Math.floor((ent.y + ent.r) / TILE) + 1);
    for (let r = minR; r <= maxR; r++) {
      for (let c = minC; c <= maxC; c++) {
        const tile = this.mapGrid[r][c];
        if (tile !== 1 && tile !== 2 && tile !== 4 && tile !== 6 && tile !== 7) continue;
        const rx = c * TILE, ry = r * TILE;
        const cx = Math.max(rx, Math.min(ent.x, rx + TILE));
        const cy = Math.max(ry, Math.min(ent.y, ry + TILE));
        const dx = ent.x - cx, dy = ent.y - cy;
        const dSq = dx * dx + dy * dy;
        if (dSq < ent.r * ent.r) {
          const dist = Math.sqrt(dSq) || 0.001;
          const ov = ent.r - dist;
          ent.x += (dx / dist) * ov;
          ent.y += (dy / dist) * ov;
        }
      }
    }
  }

  isWallAtWorld(wx, wy) {
    const c = Math.floor(wx / TILE);
    const r = Math.floor(wy / TILE);
    if (r < 0 || r >= MAP_ROWS || c < 0 || c >= MAP_COLS) return true;
    return this.mapGrid[r][c] === 1;
  }

  revealAround(wx, wy, radiusTiles = 5) {
    const pc = Math.floor(wx / TILE);
    const pr = Math.floor(wy / TILE);
    for (let r = pr - radiusTiles; r <= pr + radiusTiles; r++) {
      for (let c = pc - radiusTiles; c <= pc + radiusTiles; c++) {
        if (r >= 0 && r < MAP_ROWS && c >= 0 && c < MAP_COLS) {
          if ((r - pr) * (r - pr) + (c - pc) * (c - pc) <= radiusTiles * radiusTiles) {
            this.exploredGrid[r][c] = true;
          }
        }
      }
    }
  }

  addFloatingText(x, y, msg, color = "#fbbf24", scale = 1.0) {
    const txt = this.add.text(x, y, msg, {
      font: `900 ${Math.round(16 * scale)}px sans-serif`,
      color,
      stroke: "#090c12",
      strokeThickness: 4,
    }).setOrigin(0.5).setDepth(8000).setScale(1.3);

    this.tweens.add({
      targets: txt,
      y: y - 48,
      scale: 1.0,
      alpha: 0,
      duration: 850,
      ease: "Cubic.easeOut",
      onComplete: () => txt.destroy(),
    });
  }

  spawnHitVfx(x, y, size = 44, colorHex = 0xfacc15) {
    this.sparkEmitter.setParticleTint(colorHex);
    this.sparkEmitter.emitParticleAt(x, y, 10);

    const g = this.add.graphics({ x, y }).setDepth(7000);
    g.lineStyle(4, colorHex, 1);
    g.strokeCircle(0, 0, size * 0.45);
    this.tweens.add({
      targets: g,
      scale: 1.8,
      alpha: 0,
      duration: 180,
      onComplete: () => g.destroy(),
    });
  }

  damageEnemy(e, amount, knockX = 0, knockY = 0, canMiss = true) {
    if (e.dead) return;
    const eCfg = ENEMY_CONFIG[e.type];
    if (canMiss && Math.random() < eCfg.evasion) {
      this.addFloatingText(e.x, e.y - 42, "MISS!", "#cbd5e1", 1.15);
      return;
    }

    const pCfg = CHAR_CONFIG[this.player.charName];
    const isCrit = Math.random() < pCfg.crit;
    const finalDmg = isCrit ? Math.round(amount * 1.6) : amount;

    e.hp -= finalDmg;
    e.flashTimer = 0.14;
    e.sprite.setTintFill(0xffffff);
    e.x += knockX;
    e.y += knockY;
    this.resolveCircleWorld(e);

    if (isCrit) {
      this.addFloatingText(e.x, e.y - 42, `CRIT -${finalDmg}!`, "#facc15", 1.4);
      this.spawnHitVfx(e.x, e.y - 10, 58, 0xfacc15);
      this.cameras.main.shake(140, 0.006);
    } else {
      this.addFloatingText(e.x, e.y - 38, `-${finalDmg}`, "#fb923c", 1.15);
      this.spawnHitVfx(e.x, e.y - 10, 40, 0xfbbf24);
      this.cameras.main.shake(80, 0.003);
    }

    if (e.hp <= 0) {
      e.hp = 0;
      e.dead = true;
      if (e.isBoss) this.bossDefeated = true;
      e.hpBg.setVisible(false);
      e.hpFill.setVisible(false);
      e.label.setVisible(false);
      e.sprite.play(`${e.animType || e.type}__Dying`);
      this.kills++;
      this.gold += e.gold;
      this.addFloatingText(e.x, e.y - 60, `+${e.gold} Vàng`, "#34d399", 1.1);
      this.sparkEmitter.setParticleTint(0xef4444);
      this.sparkEmitter.emitParticleAt(e.x, e.y, 16);

      const portalReady = this.requireBossKill ? this.bossDefeated : this.kills >= 3;
      if (portalReady && !this.portal.active) {
        this.portal.active = true;
        this.portal.vfx.setVisible(true);
        this.portal.light.setVisible(true);
        this.portal.circle.setVisible(false);
        this.portal.label.setText("EXTRACTION PORTAL [F]").setColor("#a7f3d0");
        showBanner(this.requireBossKill ? "👑 Vua Xác Sống đã bị hạ! Cổng Thoát Hiểm đã mở!" : "🌀 Cổng Dịch Chuyển đã mở ở Điện Phía Bắc!", 3800);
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

  damagePlayer(amount, canMiss = true) {
    const p = this.player;
    if (this.gameEnded) return;
    if (p.dashTimer > 0) {
      if (p.missCd <= 0) {
        this.addFloatingText(p.x, p.y - 44, "MISS!", "#38bdf8", 1.2);
        p.missCd = 0.25;
      }
      return;
    }
    if (p.invulnTimer > 0) return;

    const pCfg = CHAR_CONFIG[p.charName];
    if (canMiss && Math.random() < pCfg.evasion) {
      p.invulnTimer = 0.25;
      this.addFloatingText(p.x, p.y - 44, "MISS!", "#cbd5e1", 1.15);
      return;
    }

    p.hp -= amount;
    p.flashTimer = 0.14;
    p.invulnTimer = 0.35;
    p.sprite.setTintFill(0xef4444);
    this.addFloatingText(p.x, p.y - 40, `-${amount}`, "#ef4444", 1.25);
    this.spawnHitVfx(p.x, p.y - 10, 44, 0xef4444);
    this.cameras.main.shake(120, 0.005);

    if (p.hp <= 0) {
      p.hp = 0;
      this.gameEnded = true;
      p.sprite.play(`${p.charName}__Dying`);
      this.time.delayedCall(900, () => this.showEndModal(false));
    }
    this.updateHud();
  }

  primaryAttack() {
    const p = this.player;
    if (!p || p.attackCd > 0 || p.dashTimer > 0 || this.gameEnded) return;
    const cfg = CHAR_CONFIG[p.charName];
    const moving = this.keys.W.isDown || this.keys.A.isDown || this.keys.S.isDown || this.keys.D.isDown ||
                   this.keys.UP.isDown || this.keys.DOWN.isDown || this.keys.LEFT.isDown || this.keys.RIGHT.isDown;

    if (cfg.type === "melee") {
      p.attackCd = 0.38;
      this.playOneShot(p, moving ? "Run Slashing" : "Slashing");
      const ang = p.aimAngle;

      // Glowing slash arc
      const arcGfx = this.add.graphics({ x: p.x, y: p.y }).setDepth(p.y + 5);
      arcGfx.fillStyle(0xfbbf24, 0.75);
      arcGfx.slice(0, 0, cfg.range, ang - 0.9, ang + 0.9, false);
      arcGfx.fillPath();
      this.tweens.add({ targets: arcGfx, alpha: 0, scale: 1.08, duration: 160, onComplete: () => arcGfx.destroy() });

      let hitAny = false;
      for (const cw of this.crackedWalls) {
        if (!cw.broken && Math.hypot(cw.wx + TILE / 2 - p.x, cw.wy + TILE / 2 - p.y) <= cfg.range + 48) {
          cw.broken = true;
          cw.gfx.destroy();
          this.mapGrid[cw.r][cw.c] = 0;
          this.spawnHitVfx(cw.wx + TILE / 2, cw.wy + TILE / 2, 70, 0xfbbf24);
          showBanner("💥 Đã phá vỡ bức tường nứt bí mật!", 2000);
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
            hitAny = true;
            this.damageEnemy(e, cfg.dmg, Math.cos(ang) * 26, Math.sin(ang) * 26);
          }
        }
      }
      if (!hitAny) {
        this.addFloatingText(p.x + Math.cos(ang) * 48, p.y + Math.sin(ang) * 48 - 18, "MISS!", "#94a3b8", 0.95);
      }
    } else {
      p.attackCd = 0.34;
      this.playOneShot(p, moving ? "Run Shooting" : "Shooting");
      this.spawnProjectile(p.x, p.y, p.aimAngle, 720, cfg.dmg, 0x34d399, 2, false);
    }
  }

  throwSkill() {
    const p = this.player;
    if (!p || p.throwCd > 0 || this.gameEnded) return;
    p.throwCd = 1.6;
    this.playOneShot(p, "Throwing");
    const cfg = CHAR_CONFIG[p.charName];
    this.spawnProjectile(p.x, p.y, p.aimAngle, 540, Math.round(cfg.dmg * 1.45), cfg.type === "melee" ? 0xfbbf24 : 0x38bdf8, 1, true);
  }

  spawnProjectile(x, y, ang, speed, dmg, colorHex, pierce, explosive) {
    const sx = x + Math.cos(ang) * 24;
    const sy = y + Math.sin(ang) * 24;
    const sp = this.add.rectangle(sx, sy, 20, 5, colorHex).setRotation(ang).setDepth(6000);
    this.projectiles.push({
      x: sx, y: sy, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed,
      dmg, life: 0.95, pierce, explosive, hitSet: new Set(), sp,
    });
  }

  ultimateSkill() {
    const p = this.player;
    if (!p || p.ultCd > 0 || this.gameEnded) return;
    p.ultCd = 8.0;
    const cfg = CHAR_CONFIG[p.charName];
    const ptr = this.input.activePointer;
    const wx = ptr.worldX || p.x;
    const wy = ptr.worldY || p.y;
    const tx = cfg.type === "melee" ? p.x : wx;
    const ty = cfg.type === "melee" ? p.y : wy;
    const rad = cfg.type === "melee" ? 220 : 185;

    this.playOneShot(p, cfg.type === "melee" ? "Slashing" : "Shooting");
    showBanner(cfg.type === "melee" ? "⚡ PHÁO ĐÀI BẤT DIỆT!" : "🏹 MƯA TÊN BÃO TÁP!", 1200);
    const ring = this.add.circle(tx, ty, 20).setStrokeStyle(6, cfg.type === "melee" ? 0xfbbf24 : 0x34d399).setDepth(6500);
    this.tweens.add({ targets: ring, scale: rad / 20, alpha: 0, duration: 360, onComplete: () => ring.destroy() });

    for (const cw of this.crackedWalls) {
      if (!cw.broken && Math.hypot(cw.wx + TILE / 2 - tx, cw.wy + TILE / 2 - ty) <= rad + 48) {
        cw.broken = true;
        cw.gfx.destroy();
        this.mapGrid[cw.r][cw.c] = 0;
        this.spawnHitVfx(cw.wx + TILE / 2, cw.wy + TILE / 2, 70, 0xfbbf24);
        showBanner("💥 Đã phá vỡ bức tường nứt bí mật!", 2000);
      }
    }
    for (const e of this.enemies) {
      if (e.dead) continue;
      const dx = e.x - tx, dy = e.y - ty;
      const dist = Math.hypot(dx, dy);
      if (dist <= rad + e.r) {
        this.damageEnemy(e, cfg.dmg * 2, cfg.type === "melee" ? (dx / (dist || 1)) * 45 : 0, cfg.type === "melee" ? (dy / (dist || 1)) * 45 : 0);
      }
    }
  }

  dodgeDash() {
    const p = this.player;
    if (!p || p.dashTimer > 0 || p.stamina < 30 || this.gameEnded) return;
    p.stamina -= 30;
    p.dashTimer = 0.24;
    p.invulnTimer = 0.3;

    let dx = 0, dy = 0;
    if (this.keys.W.isDown || this.keys.UP.isDown) dy -= 1;
    if (this.keys.S.isDown || this.keys.DOWN.isDown) dy += 1;
    if (this.keys.A.isDown || this.keys.LEFT.isDown) dx -= 1;
    if (this.keys.D.isDown || this.keys.RIGHT.isDown) dx += 1;
    if (dx === 0 && dy === 0) {
      dx = Math.cos(p.aimAngle);
      dy = Math.sin(p.aimAngle);
    } else {
      const len = Math.hypot(dx, dy);
      dx /= len; dy /= len;
    }
    p.dashVx = dx * 660;
    p.dashVy = dy * 660;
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

    for (const t of this.torches) {
      if (!t.lit && Math.hypot(p.x - t.x, p.y - t.y) < 115) {
        t.lit = true;
        t.unlitGfx.setVisible(false);
        t.litSp.setVisible(true);
        t.fireSp.setVisible(true);
        t.light.setVisible(true);
        t.label.setVisible(false);
        this.addFloatingText(t.x, t.y - 26, "🔥 Đã bật đuốc!", "#fbbf24", 1.15);
        this.sparkEmitter.setParticleTint(0xfb923c);
        this.sparkEmitter.emitParticleAt(t.x, t.y - 12, 12);
        this.revealAround(t.x, t.lightY, 4);

        const rTorches = this.torches.filter((x) => x.roomIdx === t.roomIdx);
        if (rTorches.length > 0 && rTorches.every((x) => x.lit)) {
          const rm = this.rooms[t.roomIdx];
          if (rm) {
            rm.lit = true;
            showBanner(`✨ Đã thắp sáng toàn bộ ${rm.name}!`, 2400);
          }
        }
        return;
      }
    }

    const CHEST_META = {
      1: { minGold: 45, maxGold: 70, heal: 15, color: "#d6a87c" },
      2: { minGold: 90, maxGold: 130, heal: 25, color: "#cbd5e1" },
      3: { minGold: 170, maxGold: 230, heal: 35, color: "#facc15" },
      4: { minGold: 320, maxGold: 420, heal: 50, color: "#38bdf8" },
      5: { minGold: 650, maxGold: 800, heal: 999, color: "#ef4444" },
    };

    for (const c of this.chests) {
      if (!c.opened && Math.hypot(p.x - c.x, p.y - c.y) < 85) {
        c.opened = true;
        c.label.setVisible(false);
        if (c.light) c.light.setVisible(false);
        if (c.isMimic) {
          showBanner("👹 RƯƠNG GIẢ (MIMIC)!", 1800);
          this.spawnEnemy("Goblin", c.x, c.y);
          this.damagePlayer(20);
        } else {
          const meta = CHEST_META[c.tier];
          const reward = meta.minGold + Math.floor(Math.random() * (meta.maxGold - meta.minGold + 1));
          this.gold += reward;
          this.chestsOpened++;
          p.hp = Math.min(p.maxHp, p.hp + meta.heal);
          c.sp.setTexture(c.tm.openKey);
          const asp = c.sp.width / c.sp.height;
          c.sp.setDisplaySize(c.tm.size * 0.92 * asp, c.tm.size * 0.92);
          const healText = meta.heal >= 999 ? "FULL HP!" : `+${meta.heal} HP`;
          this.addFloatingText(c.x, c.y - 30, `+${reward} Vàng & ${healText}`, meta.color, c.tier >= 4 ? 1.3 : 1.1);
          this.sparkEmitter.setParticleTint(c.tm.hex);
          this.sparkEmitter.emitParticleAt(c.x, c.y - 10, 14 + c.tier * 4);
          if (c.tier === 5) showBanner("🔥 ĐÃ MỞ RƯƠNG ĐỎ RỰC SIÊU HIẾM!", 2200);
          this.updateHud();
        }
        return;
      }
    }
  }

  switchCharacter(charName) {
    if (!CHAR_CONFIG[charName] || !this.player || this.gameEnded) return;
    selectedCharGlobal = charName;
    const cfg = CHAR_CONFIG[charName];
    const p = this.player;
    const hpPct = p.hp / p.maxHp;
    p.charName = charName;
    p.maxHp = cfg.maxHp;
    p.hp = Math.max(1, Math.round(cfg.maxHp * hpPct));
    p.sprite.setScale(cfg.scale);
    p.lockedAnim = false;
    p.sprite.play(`${charName}__Idle`, true);

    document.querySelectorAll(".char-btn").forEach((b) => b.classList.toggle("active", b.dataset.char === charName));
    showBanner(`Đã chuyển sang ${cfg.label}`);
    this.updateHud();
  }

  showEndModal(extracted) {
    const modal = document.getElementById("end-modal");
    const title = document.getElementById("end-title");
    const sub = document.getElementById("end-subtitle");
    const stats = document.getElementById("end-stats");
    title.textContent = extracted ? "EXTRACTED! (THOÁT THÀNH CÔNG)" : "WIPED! (TỬ TRẬN)";
    title.style.color = extracted ? "#34d399" : "#ef4444";
    sub.textContent = extracted
      ? "Toàn bộ vàng và chiến lợi phẩm đã được chuyển về Kho đồ (Stash)!"
      : "Bạn đã gục ngã trong hầm ngục và mất chiến lợi phẩm chuyến này.";
    stats.innerHTML = `
      <div>Nhân vật: <strong>${CHAR_CONFIG[this.player.charName].label}</strong></div>
      <div>Quái đã hạ: <strong>${this.kills}</strong></div>
      <div>Rương đã mở: <strong>${this.chestsOpened}</strong></div>
      <div>Vàng thu được: <strong>${extracted ? this.gold : 0}</strong></div>
    `;
    modal.classList.remove("hidden");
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
    document.getElementById("gold-count").textContent = this.gold;
    document.getElementById("chest-count").textContent = this.chestsOpened;
    document.getElementById("portal-status").textContent = this.portal.active
      ? "🌀 Cổng: ĐÃ MỞ"
      : (this.requireBossKill ? "👑 Cổng: Hạ Vua Xác Sống" : `🌀 Cổng: Hạ ${Math.max(0, 3 - this.kills)} quái nữa`);
  }

  update(time, delta) {
    const dt = Math.min(0.05, delta / 1000);
    this.globalTime += dt;
    const p = this.player;
    if (!p) return;

    p.attackCd = Math.max(0, p.attackCd - dt);
    p.throwCd = Math.max(0, p.throwCd - dt);
    p.ultCd = Math.max(0, p.ultCd - dt);
    p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    p.missCd = Math.max(0, p.missCd - dt);
    if (p.flashTimer > 0) {
      p.flashTimer = Math.max(0, p.flashTimer - dt);
      if (p.flashTimer === 0) p.sprite.clearTint();
    }
    if (p.stamina < p.maxStamina && p.dashTimer <= 0) {
      p.stamina = Math.min(p.maxStamina, p.stamina + 22 * dt);
    }

    const ptr = this.input.activePointer;
    const wx = ptr.worldX || p.x;
    const wy = ptr.worldY || p.y;
    p.aimAngle = Math.atan2(wy - p.y, wx - p.x);

    if (!this.gameEnded) {
      p.sprite.setFlipX(Math.cos(p.aimAngle) < 0);
      if (p.dashTimer > 0) {
        p.dashTimer -= dt;
        p.x += p.dashVx * dt;
        p.y += p.dashVy * dt;
      } else {
        let mx = 0, my = 0;
        if (this.keys.W.isDown || this.keys.UP.isDown) my -= 1;
        if (this.keys.S.isDown || this.keys.DOWN.isDown) my += 1;
        if (this.keys.A.isDown || this.keys.LEFT.isDown) mx -= 1;
        if (this.keys.D.isDown || this.keys.RIGHT.isDown) mx += 1;
        if (mx !== 0 || my !== 0) {
          const len = Math.hypot(mx, my);
          const pc = Math.floor(p.x / TILE), pr = Math.floor(p.y / TILE);
          const onMud = this.mapGrid[pr]?.[pc] === 5;
          const spd = CHAR_CONFIG[p.charName].speed * (onMud ? 0.65 : 1.0);
          p.x += (mx / len) * spd * dt;
          p.y += (my / len) * spd * dt;
          if (!p.lockedAnim) p.sprite.play(`${p.charName}__Running`, true);
        } else if (!p.lockedAnim) {
          p.sprite.play(`${p.charName}__Idle`, true);
        }
      }
      this.resolveCircleWorld(p);
      this.revealAround(p.x, p.y, 5);
      p.sprite.setPosition(p.x, p.y).setDepth(p.y);
      p.shadow.setPosition(p.x, p.y + 18).setDepth(p.y - 1);

      if (ptr.isDown && !ptr.rightButtonDown()) this.primaryAttack();

      // Traps
      for (const tr of this.traps) {
        const cycle = (this.globalTime + tr.phase) % 4.0;
        let tex = "trap_idle";
        if (cycle >= 1.8 && cycle < 2.2) tex = "trap_warn";
        else if (cycle >= 2.2 && cycle <= 3.6) tex = tr.poison ? "trap_poison" : "trap_active";
        else if (cycle > 3.6) tex = "trap_warn";
        tr.sp.setTexture(tex);
        if (tr.glow) tr.glow.setVisible(cycle >= 2.2 && cycle <= 3.6);
        if (cycle >= 2.2 && cycle <= 3.6 && p.x > tr.x + 10 && p.x < tr.x + tr.w - 10 && p.y > tr.y + 10 && p.y < tr.y + tr.h - 10) {
          this.damagePlayer(tr.poison ? 18 : 12);
        }
      }
    }

    // Animated Water, Lava, Fire & Portal
    for (const w of this.waterSprites) w.sp.setTexture(`water_${Math.floor(this.globalTime * 4 + (w.c + w.r) * 0.25) % 4}`);
    for (const l of this.lavaSprites) l.sp.setTexture(`lava_${Math.floor(this.globalTime * 4.5 + (l.c + l.r) * 0.3) % 4}`);
    for (const cf of this.campfires) {
      const fIdx = Math.floor(this.globalTime * 9 + cf.x) % 4;
      cf.fire.setTexture(`fire_${fIdx}`);
      cf.light.intensity = 0.4 + Math.sin(this.globalTime * 11 + cf.x) * 0.06;
    }
    for (const t of this.torches) {
      if (t.lit) {
        t.fireSp.setTexture(`fire_${Math.floor(this.globalTime * 10 + t.c) % 4}`);
        t.light.intensity = 0.4 + Math.sin(this.globalTime * 10 + t.c) * 0.06;
        if (this.mapData.windExtinguish) {
          t.litTime = (t.litTime || 0) + dt;
          if (t.litTime >= 18) {
            t.lit = false;
            t.litTime = 0;
            t.unlitGfx.setVisible(true);
            t.litSp.setVisible(false);
            t.fireSp.setVisible(false);
            t.light.setVisible(false);
            this.addFloatingText(t.x, t.y - 24, "💨 Gió âm tắt đuốc!", "#c084fc", 1.0);
          }
        }
      } else {
        t.label.setVisible(Math.hypot(p.x - t.x, p.y - t.y) < 145);
      }
    }
    if (this.portal.active) this.portal.vfx.rotation = this.globalTime * 0.9;

    // Biome Mechanics: Coffins, Moving Saws, Rising Lava, Gargoyles, Miasma Ring
    for (const cf of this.coffins) {
      if (!cf.triggered && Math.hypot(p.x - cf.x, p.y - cf.y) < 165) {
        cf.triggered = true;
        cf.gfx.clear().fillStyle(0x1c1917, 1).fillRoundedRect(cf.x - 20, cf.y - 30, 40, 60, 6);
        this.spawnEnemy(Math.random() < 0.5 ? "Goblin" : "Orc", cf.x, cf.y);
        this.addFloatingText(cf.x, cf.y - 36, "💀 Quan tài bật nắp!", "#f87171", 1.1);
      }
    }
    for (const s of this.saws) {
      const t = (Math.sin(this.globalTime * 2.2) + 1) * 0.5;
      s.x = s.x1 + (s.x2 - s.x1) * t;
      s.y = s.y1 + (s.y2 - s.y1) * t;
      s.gfx.setPosition(s.x, s.y).setRotation(this.globalTime * 10);
      if (!this.gameEnded && Math.hypot(p.x - s.x, p.y - s.y) < 42) this.damagePlayer(16);
    }
    if (this.mapData.risingLava && this.risingLavaTiles.length > 0) {
      const cycle = this.globalTime % 9.0;
      const isWarn = cycle >= 3.0 && cycle < 5.0;
      const isActive = cycle >= 5.0;
      const lfIdx = Math.floor(this.globalTime * 4.5) % 4;
      for (const rl of this.risingLavaTiles) {
        rl.active = isActive;
        rl.warnGfx.setFillStyle(0xf97316, isWarn ? 0.35 + Math.sin(this.globalTime * 14) * 0.2 : 0);
        rl.lavaSp.setVisible(isActive).setTexture(`lava_${lfIdx}`);
        if (isActive && !this.gameEnded && p.x > rl.wx && p.x < rl.wx + TILE && p.y > rl.wy && p.y < rl.wy + TILE) {
          this.damagePlayer(15);
        }
      }
    }
    for (const g of this.gargoyles) {
      g.cd -= dt;
      if (g.cd <= 0 && !this.gameEnded && Math.hypot(p.x - g.x, p.y - g.y) < 540) {
        g.cd = 3.2;
        const ang = Math.atan2(p.y - g.y, p.x - g.x);
        const sp = this.add.circle(g.x, g.y, 8, 0xef4444).setStrokeStyle(2, 0xfef08a).setDepth(6000);
        this.enemyBolts.push({ x: g.x, y: g.y, vx: Math.cos(ang) * 340, vy: Math.sin(ang) * 340, life: 1.8, sp });
      }
    }
    for (let i = this.enemyBolts.length - 1; i >= 0; i--) {
      const b = this.enemyBolts[i];
      b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      b.sp.setPosition(b.x, b.y);
      let rm = b.life <= 0 || this.isWallAtWorld(b.x, b.y);
      if (!rm && !this.gameEnded && Math.hypot(b.x - p.x, b.y - p.y) < p.r + 8) {
        this.damagePlayer(14);
        rm = true;
      }
      if (rm) { b.sp.destroy(); this.enemyBolts.splice(i, 1); }
    }
    this.miasmaGfx.clear();
    if (this.mapData.miasma && !this.gameEnded) {
      this.miasmaRadius = Math.max(480, this.miasmaRadius - 14 * dt);
      const cx = WORLD_W / 2, cy = WORLD_H / 2;
      this.miasmaGfx.lineStyle(8, currentMapId === 10 ? 0x9333ea : 0x22c55e, 0.55);
      this.miasmaGfx.strokeCircle(cx, cy, this.miasmaRadius);
      if (Math.hypot(p.x - cx, p.y - cy) > this.miasmaRadius) {
        this.miasmaTick += dt;
        if (this.miasmaTick >= 1.0) { this.miasmaTick = 0; this.damagePlayer(6, false); }
      }
    }

    // Spawn reinforcements
    this.spawnTimer -= dt;
    const aliveCount = this.enemies.filter((e) => !e.dead).length;
    if (this.spawnTimer <= 0 && aliveCount < 10 && !this.gameEnded) {
      this.spawnTimer = 5.0;
      const types = ["Goblin", "Goblin", "Orc", "Ogre"];
      const t = types[Math.floor(Math.random() * types.length)];
      const rm = this.rooms[Math.floor(Math.random() * this.rooms.length)];
      const pos = tileCenter(Math.floor((rm.c1 + rm.c2) / 2), Math.floor((rm.r1 + rm.r2) / 2));
      if (Math.hypot(pos.x - p.x, pos.y - p.y) > 360) this.spawnEnemy(t, pos.x, pos.y);
    }

    // Update Enemies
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

      const inBush = this.bushes.some((b) => Math.hypot(p.x - b.x, p.y - b.y) < b.r);
      const aggroDist = inBush ? 160 : 480;

      if (dist < aggroDist && dist > e.range && !this.gameEnded) {
        e.x += (dx / dist) * e.speed * dt;
        e.y += (dy / dist) * e.speed * dt;
        this.resolveCircleWorld(e);
        if (!e.lockedAnim) e.sprite.play(`${e.animType || e.type}__Running`, true);
      } else if (dist <= e.range && !this.gameEnded && e.attackCd <= 0) {
        e.attackCd = ENEMY_CONFIG[e.type].attackCd;
        this.playOneShot(e, "Slashing");
        this.damagePlayer(e.dmg);
      } else if (dist >= aggroDist && !e.lockedAnim) {
        e.sprite.play(`${e.animType || e.type}__Idle`, true);
      }

      e.sprite.setPosition(e.x, e.y).setDepth(e.y);
      e.shadow.setPosition(e.x, e.y + 18).setDepth(e.y - 1);
      const hpY = e.isBoss ? e.y - 72 : e.y - 46;
      e.hpBg.setPosition(e.x, hpY).setDepth(e.y + 10);
      e.hpFill.setPosition(e.x - e.bw / 2, hpY).setDisplaySize(e.bw * (e.hp / e.maxHp), e.isBoss ? 9 : 6).setDepth(e.y + 11);
      e.label.setPosition(e.x, hpY - 12).setDepth(e.y + 11);
    }

    // Projectiles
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
            cw.broken = true;
            cw.gfx.destroy();
            this.mapGrid[cw.r][cw.c] = 0;
            this.spawnHitVfx(cw.wx + TILE / 2, cw.wy + TILE / 2, 70, 0xfbbf24);
            showBanner("💥 Đã phá vỡ bức tường nứt bí mật!", 2000);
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

    this.updateFogAndMinimap();
    this.updateHud();
  }

  updateFogAndMinimap() {
    const cam = this.cameras.main;
    const vw = Math.ceil(cam.worldView.width) + 8;
    const vh = Math.ceil(cam.worldView.height) + 8;
    if (this.fogRT.width !== vw || this.fogRT.height !== vh) {
      this.fogRT.resize(vw, vh);
    }
    this.fogRT.setVisible(fogEnabled);
    if (fogEnabled && this.player) {
      const ox = cam.worldView.x - 4;
      const oy = cam.worldView.y - 4;
      this.fogRT.setPosition(ox, oy);
      this.fogRT.clear();
      this.fogRT.fill(0x06080c, this.mapData.fogAlpha || 0.88);
      const vScale = this.mapData.visionScale || 1.0;
      const carve = (wx, wy, rad) => {
        const lx = wx - ox;
        const ly = wy - oy;
        const d = rad * 2;
        if (lx + rad < 0 || lx - rad > vw || ly + rad < 0 || ly - rad > vh) return;
        const stamp = this.make.image({ key: "light_mask", add: false }).setDisplaySize(d, d);
        this.fogRT.erase(stamp, lx, ly);
        stamp.destroy();
      };
      carve(this.player.x, this.player.y, (this.player.charName.startsWith("Forest_Ranger") ? 500 : 410) * vScale);
      for (const t of this.torches) if (t.lit) carve(t.x, t.lightY, 360);
      for (const cf of this.campfires) carve(cf.x, cf.y, 260);
      for (const rm of this.rooms) {
        if (!rm.lit) continue;
        const rcx = ((rm.c1 + rm.c2 + 1) * 0.5) * TILE;
        const rcy = ((rm.r1 + rm.r2 + 1) * 0.5) * TILE;
        const maxR = Math.hypot((rm.c2 - rm.c1 + 1) * TILE, (rm.r2 - rm.r1 + 1) * TILE) * 0.65;
        carve(rcx, rcy, maxR);
      }
    }

    // Minimap
    const cw = minimapCanvas.width / MAP_COLS;
    const ch = minimapCanvas.height / MAP_ROWS;
    mCtx.fillStyle = "#05070a";
    mCtx.fillRect(0, 0, minimapCanvas.width, minimapCanvas.height);
    for (let r = 0; r < MAP_ROWS; r++) {
      for (let c = 0; c < MAP_COLS; c++) {
        if (fogEnabled && !this.exploredGrid[r][c]) continue;
        const t = this.mapGrid[r][c];
        mCtx.fillStyle = t === 1 ? "#334155" : t === 2 ? "#0284c7" : t === 3 ? "#a16207" : t === 4 ? "#ea580c" : t === 5 ? "#4d381e" : t === 6 ? "#fbbf24" : t === 7 ? "#4c1d95" : t === 8 ? "#c2410c" : "#1e293b";
        mCtx.fillRect(c * cw, r * ch, cw + 0.5, ch + 0.5);
      }
    }
    for (const chst of this.chests) {
      if (chst.opened) continue;
      const c = Math.floor(chst.x / TILE), r = Math.floor(chst.y / TILE);
      if (fogEnabled && !this.exploredGrid[r]?.[c]) continue;
      mCtx.fillStyle = chst.tm.color;
      mCtx.fillRect((chst.x / WORLD_W) * minimapCanvas.width - 2, (chst.y / WORLD_H) * minimapCanvas.height - 2, 4, 4);
    }
    if (this.portal.active || !fogEnabled || this.exploredGrid[Math.floor(this.portal.y / TILE)]?.[Math.floor(this.portal.x / TILE)]) {
      mCtx.fillStyle = this.portal.active ? "#34d399" : "#64748b";
      mCtx.beginPath();
      mCtx.arc((this.portal.x / WORLD_W) * minimapCanvas.width, (this.portal.y / WORLD_H) * minimapCanvas.height, 4, 0, Math.PI * 2);
      mCtx.fill();
    }
    for (const e of this.enemies) {
      if (e.dead) continue;
      const c = Math.floor(e.x / TILE), r = Math.floor(e.y / TILE);
      if (fogEnabled && !this.exploredGrid[r]?.[c]) continue;
      mCtx.fillStyle = e.type === "Ogre" ? "#f97316" : "#ef4444";
      mCtx.beginPath();
      mCtx.arc((e.x / WORLD_W) * minimapCanvas.width, (e.y / WORLD_H) * minimapCanvas.height, e.type === "Ogre" ? 3 : 2, 0, Math.PI * 2);
      mCtx.fill();
    }
    if (this.player) {
      mCtx.fillStyle = "#38bdf8";
      mCtx.beginPath();
      mCtx.arc((this.player.x / WORLD_W) * minimapCanvas.width, (this.player.y / WORLD_H) * minimapCanvas.height, 3.5, 0, Math.PI * 2);
      mCtx.fill();
      mCtx.strokeStyle = "#ffffff";
      mCtx.lineWidth = 1;
      mCtx.stroke();
    }
  }
}

const config = {
  type: Phaser.AUTO,
  parent: "game-container",
  width: window.innerWidth,
  height: window.innerHeight,
  backgroundColor: "#0b0d12",
  scale: { mode: Phaser.Scale.RESIZE, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [DungeonScene],
};

const game = new Phaser.Game(config);

// Global Keyboard & UI Listeners
window.addEventListener("keydown", (e) => {
  if (!activeScene) return;
  if (e.code === "KeyJ" || e.code === "Space") activeScene.primaryAttack();
  if (e.code === "KeyK" || e.code === "KeyE") activeScene.throwSkill();
  if (e.code === "KeyQ") activeScene.ultimateSkill();
  if (e.code === "ShiftLeft" || e.code === "ShiftRight") activeScene.dodgeDash();
  if (e.code === "KeyF" && !e.repeat) activeScene.interact();
  if (e.code === "KeyL" && !e.repeat) {
    fogEnabled = !fogEnabled;
    showBanner(fogEnabled ? "Sương mù chiến thuật: BẬT" : "Sương mù chiến thuật: TẮT", 1200);
  }
  const numMap = {
    Digit1: "Valkyrie_1", Digit2: "Valkyrie_2", Digit3: "Valkyrie_3",
    Digit4: "Forest_Ranger_1", Digit5: "Forest_Ranger_2", Digit6: "Forest_Ranger_3",
  };
  if (numMap[e.code]) activeScene.switchCharacter(numMap[e.code]);
});

document.addEventListener("contextmenu", (e) => e.preventDefault());

document.querySelectorAll(".char-btn").forEach((btn) => {
  btn.addEventListener("click", () => activeScene?.switchCharacter(btn.dataset.char));
});

document.getElementById("restart-btn").addEventListener("click", () => {
  activeScene?.startRun();
});

const mapSelect = document.getElementById("map-select");
const switchToMap = (id) => {
  const clamped = Math.max(1, Math.min(10, Number(id) || 1));
  if (clamped === currentMapId) return;
  currentMapId = clamped;
  mapSelect.value = String(clamped);
  activeScene?.startRun();
};
mapSelect.addEventListener("change", (e) => switchToMap(e.target.value));
document.getElementById("prev-map-btn").addEventListener("click", () => switchToMap(currentMapId - 1));
document.getElementById("next-map-btn").addEventListener("click", () => switchToMap(currentMapId + 1));

document.getElementById("export-map-btn").addEventListener("click", () => {
  if (!activeScene) return;
  const prevFog = fogEnabled;
  fogEnabled = false;
  activeScene.fogRT.setVisible(false);
  activeScene.game.renderer.snapshot((img) => {
    const link = document.createElement("a");
    link.download = `phaser-dungeon-map${currentMapId}.png`;
    link.href = img.src;
    link.click();
    fogEnabled = prevFog;
    activeScene.fogRT.setVisible(prevFog);
    showBanner("📸 Đã xuất ảnh màn hình bản đồ WebGL!", 2200);
  });
});
