const canvas = document.getElementById("game-canvas");
let ctx = canvas.getContext("2d");
const minimapCanvas = document.getElementById("minimap-canvas");
const mCtx = minimapCanvas.getContext("2d");
const lightCanvas = document.createElement("canvas");
const lCtx = lightCanvas.getContext("2d");

const TILE = 96;
const MAP_COLS = 40;
const MAP_ROWS = 30;
const WORLD_W = MAP_COLS * TILE; // 3840
const WORLD_H = MAP_ROWS * TILE; // 2880
const CAMERA_ZOOM = 0.8;

const USED_ANIMS = [
  "Idle",
  "Running",
  "Walking",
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
  Valkyrie_1: { label: "Valkyrie 1 (Hộ Vệ Thép)", type: "melee", maxHp: 160, speed: 270, dmg: 28, range: 100, scale: 0.2, evasion: 0.12, crit: 0.18 },
  Valkyrie_2: { label: "Valkyrie 2 (Hộ Vệ Thép)", type: "melee", maxHp: 160, speed: 275, dmg: 30, range: 100, scale: 0.2, evasion: 0.12, crit: 0.20 },
  Valkyrie_3: { label: "Valkyrie 3 (Hộ Vệ Thép)", type: "melee", maxHp: 170, speed: 265, dmg: 32, range: 105, scale: 0.2, evasion: 0.14, crit: 0.18 },
  Forest_Ranger_1: { label: "Forest Ranger 1 (Xạ Thủ)", type: "ranged", maxHp: 115, speed: 300, dmg: 24, range: 480, scale: 0.2, evasion: 0.22, crit: 0.26 },
  Forest_Ranger_2: { label: "Forest Ranger 2 (Xạ Thủ)", type: "ranged", maxHp: 115, speed: 305, dmg: 25, range: 480, scale: 0.2, evasion: 0.22, crit: 0.26 },
  Forest_Ranger_3: { label: "Forest Ranger 3 (Kiếm Sĩ)", type: "melee", maxHp: 135, speed: 290, dmg: 27, range: 95, scale: 0.2, evasion: 0.18, crit: 0.22 },
};

const ENEMY_CONFIG = {
  Goblin: { hp: 55, speed: 160, dmg: 10, range: 58, scale: 0.16, gold: 15, attackCd: 1.0, evasion: 0.15 },
  Orc: { hp: 105, speed: 130, dmg: 18, range: 68, scale: 0.19, gold: 30, attackCd: 1.25, evasion: 0.08 },
  Ogre: { hp: 230, speed: 100, dmg: 30, range: 82, scale: 0.25, gold: 75, attackCd: 1.6, evasion: 0.04 },
};

const sprites = {};
const mapImages = {};
let floorPattern = null;
let wallTopPattern = null;
let fogEnabled = true;

const keys = {};
const mouse = { x: 0, y: 0, worldX: 0, worldY: 0, down: false };

// Map & Game state
let currentMapId = 2;
let mapGrid = []; // 1 = wall, 0 = floor, 2 = water, 3 = bridge, 4 = lava
let exploredGrid = [];
let rooms = [];
let mossPatches = [];
let player, enemies, projectiles, chests, traps, braziers, torches, props, floatingTexts, effects, particles, portal;
let kills = 0;
let gold = 0;
let chestsOpened = 0;
let spawnTimer = 0;
let globalTime = 0;
let shakeTimer = 0;
let shakeMag = 0;
let gameEnded = false;
let camera = { x: 0, y: 0 };
let lastTime = performance.now();

function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  lightCanvas.width = canvas.width;
  lightCanvas.height = canvas.height;
}
window.addEventListener("resize", resizeCanvas);
resizeCanvas();

function buildDungeonLayout(mapId = currentMapId) {
  mapGrid = Array.from({ length: MAP_ROWS }, () => Array(MAP_COLS).fill(1));
  exploredGrid = Array.from({ length: MAP_ROWS }, () => Array(MAP_COLS).fill(false));
  mossPatches = [];

  const setRect = (c1, r1, c2, r2, val) => {
    for (let r = r1; r <= r2; r++) {
      for (let c = c1; c <= c2; c++) {
        if (r > 0 && r < MAP_ROWS - 1 && c > 0 && c < MAP_COLS - 1) {
          mapGrid[r][c] = val;
        }
      }
    }
  };
  const carveRect = (c1, r1, c2, r2) => setRect(c1, r1, c2, r2, 0);
  const addBlock = (c1, r1, c2, r2) => setRect(c1, r1, c2, r2, 1);

  if (mapId === 2) {
    // MAP 2: Phế Tích Ngập Nước & Lò Dung Nham (CraftPix-inspired water moats, bridges, lava & moss)
    rooms = [
      { name: "Sảnh Cầu Trung Tâm", c1: 14, r1: 11, c2: 25, r2: 18 },
      { name: "Phế Tích Ngập Nước (Tây)", c1: 3, r1: 9, c2: 11, r2: 20 },
      { name: "Lò Dung Nham (Đông)", c1: 28, r1: 9, c2: 36, r2: 20 },
      { name: "Thánh Điện Cổng Thoát (Bắc)", c1: 13, r1: 2, c2: 26, r2: 7 },
      { name: "Hầm Mộ Độc (Nam)", c1: 14, r1: 22, c2: 25, r2: 27 },
      { name: "Thủy Lao Tây Bắc", c1: 3, r1: 2, c2: 10, r2: 7 },
      { name: "Huyết Đàn Đông Nam", c1: 29, r1: 22, c2: 36, r2: 27 },
    ];
    for (const rm of rooms) carveRect(rm.c1, rm.r1, rm.c2, rm.r2);

    // Wide connecting corridors
    carveRect(11, 14, 14, 15);
    carveRect(25, 14, 28, 15);
    carveRect(19, 7, 20, 11);
    carveRect(19, 18, 20, 22);
    carveRect(6, 7, 7, 9);
    carveRect(10, 4, 13, 5);
    carveRect(32, 20, 33, 22);
    carveRect(25, 24, 29, 25);

    // Underground Water Moats (2) & Wooden Bridges (3) in Center Hall & West Sunken Wing
    setRect(15, 11, 16, 18, 2);
    setRect(23, 11, 24, 18, 2);
    setRect(15, 14, 16, 15, 3); // West bridge
    setRect(23, 14, 24, 15, 3); // East bridge

    // West Sunken Ruin water channels + bridge
    setRect(5, 12, 9, 13, 2);
    setRect(5, 16, 9, 17, 2);
    setRect(7, 12, 7, 17, 3); // Bridge across both canals!

    // Twin Water Fountains in North Sanctum
    setRect(15, 4, 16, 5, 2);
    setRect(23, 4, 24, 5, 2);

    // Magma / Lava Pools (4) & Stone Bridges (3) in East Magma Forge & SE Altar
    setRect(30, 12, 34, 13, 4);
    setRect(30, 16, 34, 17, 4);
    setRect(32, 12, 32, 17, 3); // Bridge over lava!
    setRect(31, 24, 34, 25, 4); // SE lava pit

    // Tactical stone pillars
    addBlock(17, 24, 18, 24);
    addBlock(21, 24, 22, 24);
    addBlock(6, 4, 7, 4);

    // Decorative mossy stone patches on floor
    const mossCoords = [
      [18, 12], [21, 17], [4, 10], [10, 18], [14, 6], [25, 3],
      [15, 23], [24, 26], [4, 6], [9, 3], [29, 10], [35, 19],
    ];
    mossPatches = mossCoords.map(([c, r]) => ({
      x: c * TILE + 20 + (c % 3) * 14,
      y: r * TILE + 20 + (r % 2) * 18,
      r: 22 + (c % 4) * 6,
    }));
    return;
  }

  // MAP 1: Hầm Ngục Đá Cổ (Original 7-room layout)
  rooms = [
    { name: "Sảnh Trung Tâm", c1: 15, r1: 11, c2: 24, r2: 18 },
    { name: "Kho Vũ Khí (Tây)", c1: 3, r1: 10, c2: 11, r2: 19 },
    { name: "Kho Báu (Đông)", c1: 28, r1: 10, c2: 36, r2: 19 },
    { name: "Điện Cổng Thoát (Bắc)", c1: 14, r1: 2, c2: 25, r2: 7 },
    { name: "Hầm Mộ Cổ (Nam)", c1: 14, r1: 22, c2: 25, r2: 27 },
    { name: "Mật Thất Tây Bắc", c1: 3, r1: 2, c2: 10, r2: 7 },
    { name: "Lò Luyện Đông Nam", c1: 29, r1: 22, c2: 36, r2: 27 },
  ];

  for (const rm of rooms) {
    carveRect(rm.c1, rm.r1, rm.c2, rm.r2);
  }

  carveRect(11, 14, 15, 15);
  carveRect(24, 14, 28, 15);
  carveRect(19, 7, 20, 11);
  carveRect(19, 18, 20, 22);
  carveRect(6, 7, 7, 10);
  carveRect(10, 4, 14, 5);
  carveRect(32, 19, 33, 22);
  carveRect(25, 24, 29, 25);

  addBlock(16, 12, 17, 13);
  addBlock(22, 16, 23, 17);
  addBlock(6, 13, 8, 13);
  addBlock(6, 16, 8, 16);
  addBlock(31, 13, 33, 13);
  addBlock(31, 16, 33, 16);
  addBlock(16, 4, 17, 4);
  addBlock(22, 4, 23, 4);
  addBlock(16, 24, 18, 24);
  addBlock(21, 24, 23, 24);
  addBlock(6, 4, 7, 5);
  addBlock(32, 24, 33, 25);
}

function tileCenter(c, r) {
  return { x: c * TILE + TILE / 2, y: r * TILE + TILE / 2 };
}

function isWallAtWorld(wx, wy) {
  const c = Math.floor(wx / TILE);
  const r = Math.floor(wy / TILE);
  if (r < 0 || r >= MAP_ROWS || c < 0 || c >= MAP_COLS) return true;
  return mapGrid[r][c] === 1;
}

function revealAround(wx, wy, radiusTiles = 5) {
  const pc = Math.floor(wx / TILE);
  const pr = Math.floor(wy / TILE);
  for (let r = pr - radiusTiles; r <= pr + radiusTiles; r++) {
    for (let c = pc - radiusTiles; c <= pc + radiusTiles; c++) {
      if (r >= 0 && r < MAP_ROWS && c >= 0 && c < MAP_COLS) {
        if ((r - pr) * (r - pr) + (c - pc) * (c - pc) <= radiusTiles * radiusTiles) {
          exploredGrid[r][c] = true;
        }
      }
    }
  }
}

async function loadAssets() {
  const res = await fetch("assets/manifest.json");
  const manifest = await res.json();

  const tasks = [];
  for (const [charName, anims] of Object.entries(manifest)) {
    sprites[charName] = {};
    for (const animName of USED_ANIMS) {
      if (!anims[animName]) continue;
      sprites[charName][animName] = [];
      anims[animName].forEach((src, idx) => {
        tasks.push(
          new Promise((resolve) => {
            const img = new Image();
            img.onload = () => {
              sprites[charName][animName][idx] = img;
              resolve();
            };
            img.onerror = () => resolve();
            img.src = src;
          })
        );
      });
    }
  }

  const mapFiles = {
    chibiFloor: "assets/chibi_map/floor_tile.jpg",
    chibiWall: "assets/chibi_map/wall_block.jpg",
    chibiWallTop: "assets/chibi_map/wall_top.jpg",
    portalVfx: "assets/chibi_map/portal_vfx.jpg",
    propsV2: "assets/chibi_map/dungeon_props_v2.jpg",
    trapsSheet: "assets/chibi_map/traps_sheet.jpg",
    woodClosedHd: "assets/chibi_map/chest_wood_closed_hd.jpg",
    woodOpenHd: "assets/chibi_map/chest_wood_open_hd.jpg",
    waterAnim: "assets/chibi_map/water_anim.jpg",
    lavaAnim: "assets/chibi_map/lava_anim.jpg",
    fireAnim: "assets/chibi_map/fire_anim.jpg",
  };
  for (const [key, src] of Object.entries(mapFiles)) {
    tasks.push(
      new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
          mapImages[key] = img;
          resolve();
        };
        img.onerror = () => resolve();
        img.src = src;
      })
    );
  }

  let loaded = 0;
  const total = tasks.length;
  const fill = document.getElementById("progress-fill");
  const text = document.getElementById("loading-text");

  await Promise.all(
    tasks.map((p) =>
      p.then(() => {
        loaded++;
        const pct = Math.round((loaded / total) * 100);
        fill.style.width = `${pct}%`;
        text.textContent = `${pct}% (${loaded}/${total} frames)`;
      })
    )
  );

  // Build seamless 288x288 stone floor pattern so slabs match character scale with zero tile seams
  if (mapImages.chibiFloor) {
    const pCanvas = document.createElement("canvas");
    pCanvas.width = 288;
    pCanvas.height = 288;
    const pCtx = pCanvas.getContext("2d");
    pCtx.drawImage(mapImages.chibiFloor, 0, 0, 288, 288);
    floorPattern = ctx.createPattern(pCanvas, "repeat");
  }

  // Build seamless 288x288 stone wall-top pattern so multi-tile walls form 1 solid stone mass
  if (mapImages.chibiWallTop) {
    const cCanvas = document.createElement("canvas");
    cCanvas.width = 288;
    cCanvas.height = 288;
    const cCtx = cCanvas.getContext("2d");
    cCtx.drawImage(mapImages.chibiWallTop, 0, 0, 288, 288);
    wallTopPattern = ctx.createPattern(cCanvas, "repeat");
  }

  // Slice cell from sprite sheet, remove white or green-screen background cleanly, and auto-trim
  const sliceAndKeyCell = (img, sx, sy, sw, sh, bgMode = "white") => {
    const w = Math.round(sw);
    const h = Math.round(sh);
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const cx = c.getContext("2d");
    cx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
    const imgData = cx.getImageData(0, 0, w, h);
    const d = imgData.data;

    // Clear tiny corner watermark if green-screen
    if (bgMode === "green") {
      const wm = Math.max(40, Math.round(w * 0.08));
      for (let y = Math.max(0, h - wm); y < h; y++) {
        for (let x = Math.max(0, w - wm); x < w; x++) {
          const idx = (y * w + x) * 4;
          d[idx + 3] = 0;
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
        if (gness >= 95) {
          d[idx + 3] = 0;
        } else {
          // Smooth anti-aliased alpha + complete green despill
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
          const hasTransparentNeighbor =
            d[(p - 1) * 4 + 3] < 220 ||
            d[(p + 1) * 4 + 3] < 220 ||
            d[(p - w) * 4 + 3] < 220 ||
            d[(p + w) * 4 + 3] < 220;
          if (hasTransparentNeighbor) {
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
  };

  if (mapImages.propsV2) {
    const pv = mapImages.propsV2;
    const cw = pv.width / 5;
    const ch = pv.height / 2;
    for (let t = 1; t <= 5; t++) {
      mapImages[`chestT${t}`] = sliceAndKeyCell(pv, (t - 1) * cw, 0, cw, ch);
    }
    mapImages.chestOpen = sliceAndKeyCell(pv, 0, ch, cw, ch);
    mapImages.wallTorch = sliceAndKeyCell(pv, cw, ch, cw, ch);
    mapImages.campfire = sliceAndKeyCell(pv, 2 * cw, ch, cw, ch);
  }
  if (mapImages.trapsSheet) {
    const ts = mapImages.trapsSheet;
    const tw = ts.width / 5;
    const th = ts.height / 2;
    mapImages.trapIdle = sliceAndKeyCell(ts, 0, 0, tw, th);
    mapImages.trapWarn = sliceAndKeyCell(ts, tw, 0, tw, th);
    mapImages.trapActive = sliceAndKeyCell(ts, 2 * tw, 0, tw, th);
    mapImages.trapPoison = sliceAndKeyCell(ts, 3 * tw, 0, tw, th);
  }
  if (mapImages.woodClosedHd) {
    const wc = mapImages.woodClosedHd;
    mapImages.chestT1 = sliceAndKeyCell(wc, 0, 0, wc.width, wc.height, "green");
  }
  if (mapImages.woodOpenHd) {
    const wo = mapImages.woodOpenHd;
    mapImages.chestOpenT1 = sliceAndKeyCell(wo, 0, 0, wo.width, wo.height, "green");
  }
  if (mapImages.waterAnim) {
    const wa = mapImages.waterAnim;
    const cw = wa.width / 4;
    const ch = Math.min(wa.height, cw);
    mapImages.waterFrames = [];
    for (let i = 0; i < 4; i++) {
      const c = document.createElement("canvas");
      c.width = TILE;
      c.height = TILE;
      c.getContext("2d").drawImage(wa, i * cw, 0, cw, ch, 0, 0, TILE, TILE);
      mapImages.waterFrames.push(c);
    }
  }
  if (mapImages.lavaAnim) {
    const la = mapImages.lavaAnim;
    const cw = la.width / 4;
    const ch = Math.min(la.height, cw);
    mapImages.lavaFrames = [];
    for (let i = 0; i < 4; i++) {
      const c = document.createElement("canvas");
      c.width = TILE;
      c.height = TILE;
      c.getContext("2d").drawImage(la, i * cw, 0, cw, ch, 0, 0, TILE, TILE);
      mapImages.lavaFrames.push(c);
    }
  }
  if (mapImages.fireAnim) {
    const fa = mapImages.fireAnim;
    const fw = fa.width / 4;
    const fh = fa.height;
    mapImages.fireFrames = [];
    for (let i = 0; i < 4; i++) {
      mapImages.fireFrames.push(sliceAndKeyCell(fa, i * fw, 0, fw, fh, "green"));
    }
  }

  document.getElementById("loading-overlay").classList.add("hidden");
}

class SpriteAnimator {
  constructor(charName) {
    this.charName = charName;
    this.anim = "Idle";
    this.frame = 0;
    this.timer = 0;
    this.fps = 18;
    this.loop = true;
    this.locked = false;
    this.onFinish = null;
  }

  setChar(charName) {
    this.charName = charName;
    this.play("Idle", true, true);
  }

  play(animName, loop = true, force = false, fps = 18, onFinish = null) {
    if (!sprites[this.charName]?.[animName]) {
      if (animName === "Run Slashing" || animName === "Slashing") animName = "Slashing";
      else if (animName === "Run Shooting" || animName === "Shooting") animName = "Shooting";
      if (!sprites[this.charName]?.[animName]) animName = "Idle";
    }
    if (this.locked && !force) return;
    if (this.anim === animName && !force) return;

    this.anim = animName;
    this.frame = 0;
    this.timer = 0;
    this.loop = loop;
    this.fps = fps;
    this.locked = !loop;
    this.onFinish = onFinish;
  }

  update(dt) {
    const frames = sprites[this.charName]?.[this.anim];
    if (!frames || frames.length === 0) return;

    this.timer += dt;
    const step = 1 / this.fps;
    while (this.timer >= step) {
      this.timer -= step;
      this.frame++;
      if (this.frame >= frames.length) {
        if (this.loop) {
          this.frame = 0;
        } else {
          this.frame = frames.length - 1;
          this.locked = false;
          const cb = this.onFinish;
          this.onFinish = null;
          if (cb) cb();
          break;
        }
      }
    }
  }

  draw(ctx, x, y, scale, facingRight, flash = false) {
    const frames = sprites[this.charName]?.[this.anim];
    if (!frames || frames.length === 0) return;
    const img = frames[Math.min(this.frame, frames.length - 1)];
    if (!img) return;

    const w = img.width * scale;
    const h = img.height * scale;

    ctx.save();
    ctx.translate(x, y);
    if (!facingRight) ctx.scale(-1, 1);

    ctx.fillStyle = "rgba(0, 0, 0, 0.48)";
    ctx.beginPath();
    ctx.ellipse(0, h * 0.21, w * 0.22, h * 0.063, 0, 0, Math.PI * 2);
    ctx.fill();

    if (flash) {
      ctx.filter = "brightness(2.4) saturate(1.4)";
    }
    ctx.drawImage(img, -w / 2, -h * 0.58, w, h);
    ctx.restore();
  }
}

function showBanner(msg, duration = 2400) {
  const el = document.getElementById("banner-msg");
  el.textContent = msg;
  el.classList.remove("hidden");
  clearTimeout(el._timer);
  el._timer = setTimeout(() => el.classList.add("hidden"), duration);
}

function initGame(selectedChar = "Valkyrie_1") {
  buildDungeonLayout();

  const cfg = CHAR_CONFIG[selectedChar];
  const startPos = tileCenter(19, 14);
  player = {
    x: startPos.x,
    y: startPos.y,
    r: 24,
    charName: selectedChar,
    hp: cfg.maxHp,
    maxHp: cfg.maxHp,
    stamina: 100,
    maxStamina: 100,
    facingRight: true,
    aimAngle: 0,
    attackCd: 0,
    throwCd: 0,
    ultCd: 0,
    dashTimer: 0,
    dashVx: 0,
    dashVy: 0,
    invulnTimer: 0,
    flashTimer: 0,
    animator: new SpriteAnimator(selectedChar),
  };

  revealAround(player.x, player.y, 5);

  enemies = [];
  projectiles = [];
  floatingTexts = [];
  effects = [];
  particles = [];
  kills = 0;
  gold = 0;
  chestsOpened = 0;
  spawnTimer = 2.0;
  gameEnded = false;

  // Tiered Chests placed across the dungeon (1: Gỗ, 2: Sắt, 3: Vàng, 4: Kim Cương, 5: Đỏ Rực Siêu Hiếm)
  const chestSpecs = currentMapId === 2
    ? [
        [18, 12, 1], [21, 17, 2],
        [4, 14, 3], [19, 25, 3],
        [35, 14, 4], [4, 4, 4],
        [29, 10, 5], [35, 26, 5],
      ]
    : [
        [15, 17, 1], [23, 12, 2],
        [5, 12, 3], [19, 25, 3],
        [34, 12, 4], [4, 4, 4],
        [34, 17, 5], [35, 25, 5],
      ];
  chests = chestSpecs.map(([c, r, tier], i) => {
    const p = tileCenter(c, r);
    return { x: p.x, y: p.y, tier, opened: false, isMimic: tier === 2 && i === 1 && Math.random() < 0.2 };
  });

  // Floor Spike Traps in corridors & crypt (last 2 in South Crypt are Poison Traps!)
  const trapTiles = [
    [13, 14, false], [26, 14, false], [19, 9, false], [19, 20, false],
    [15, 26, true], [24, 26, true],
  ];
  traps = trapTiles.map(([c, r, poison], idx) => ({
    x: c * TILE + 6,
    y: r * TILE + 6,
    w: TILE - 12,
    h: TILE - 12,
    phase: (idx * 0.9) % 4.0,
    poison,
  }));

  // Animated Fire Braziers / Campfires in room corners
  const brazierTiles = [
    [15, 11], [24, 11], [15, 18], [24, 18],
    [15, 3], [24, 3], [4, 11], [35, 11],
    [4, 3], [35, 23],
  ];
  braziers = brazierTiles.map(([c, r]) => tileCenter(c, r));

  // Symmetrical Per-Room Wall Torches (all start unlit; press [F] near a torch to light it!)
  const roomTorchSpecs = currentMapId === 2
    ? [
        [18, 10, 0], [21, 10, 0],
        [4, 8, 1], [10, 8, 1],
        [29, 8, 2], [35, 8, 2],
        [15, 1, 3], [19, 1, 3], [24, 1, 3],
        [15, 21, 4], [24, 21, 4], [17, 24, 4], [22, 24, 4],
        [4, 1, 5], [9, 1, 5], [6, 4, 5],
        [30, 21, 6], [35, 21, 6],
      ]
    : [
        // 0: Sảnh Trung Tâm
        [16, 10, 0], [23, 10, 0], [17, 13, 0], [22, 17, 0],
        // 1: Kho Vũ Khí (Tây)
        [4, 9, 1], [10, 9, 1], [7, 13, 1], [7, 16, 1],
        // 2: Kho Báu (Đông)
        [29, 9, 2], [35, 9, 2], [32, 13, 2], [32, 16, 2],
        // 3: Điện Cổng Thoát (Bắc)
        [15, 1, 3], [19, 1, 3], [24, 1, 3],
        // 4: Hầm Mộ Cổ (Nam)
        [15, 21, 4], [24, 21, 4], [17, 24, 4], [22, 24, 4],
        // 5: Mật Thất Tây Bắc
        [4, 1, 5], [9, 1, 5], [6, 5, 5],
        // 6: Lò Luyện Đông Nam
        [30, 21, 6], [35, 21, 6], [33, 25, 6],
      ];
  torches = roomTorchSpecs.map(([c, r, roomIdx]) => ({
    r,
    c,
    roomIdx,
    x: c * TILE + TILE / 2,
    y: r * TILE + TILE * 0.64,
    lightY: (r + 1) * TILE + 12,
    lit: false,
  }));

  // Decorative crates/barrels
  const propCoords = [
    [4, 18], [10, 11], [29, 11], [35, 18], [9, 3], [30, 26],
  ];
  props = propCoords.map(([c, r], i) => {
    const p = tileCenter(c, r);
    return i % 2 === 0
      ? { x: p.x - 24, y: p.y - 24, sx: 32, sy: 64, sw: 32, sh: 32 }
      : { x: p.x - 24, y: p.y - 32, sx: 288, sy: 48, sw: 32, sh: 48 };
  });

  const portalPos = tileCenter(19, 4);
  portal = {
    x: portalPos.x,
    y: portalPos.y,
    active: false,
  };

  // Populate rooms with enemies (kept clear of 2x2 & 3x1 obstacles)
  const enemySpawns = [
    ["Goblin", 16, 15], ["Goblin", 22, 14],
    ["Orc", 7, 14], ["Goblin", 5, 17],
    ["Orc", 32, 14], ["Goblin", 34, 16],
    ["Ogre", 19, 5], ["Orc", 15, 5],
    ["Orc", 19, 23], ["Goblin", 21, 26],
    ["Goblin", 4, 6], ["Ogre", 35, 24],
  ];
  for (const [type, c, r] of enemySpawns) {
    const p = tileCenter(c, r);
    spawnEnemy(type, p.x, p.y);
  }

  document.getElementById("end-modal").classList.add("hidden");
  updateHud();
  showBanner("Khám phá 7 phòng hầm ngục! Hạ 3 quái để mở Cổng Thoát ở Điện Phía Bắc!", 3200);
}

function spawnEnemy(type, x, y) {
  const cfg = ENEMY_CONFIG[type];
  enemies.push({
    type,
    x,
    y,
    r: type === "Ogre" ? 30 : 22,
    hp: cfg.hp,
    maxHp: cfg.hp,
    speed: cfg.speed,
    dmg: cfg.dmg,
    range: cfg.range,
    scale: cfg.scale,
    gold: cfg.gold,
    attackCd: 0,
    facingRight: true,
    flashTimer: 0,
    dead: false,
    removeTimer: 0,
    animator: new SpriteAnimator(type),
  });
}

function switchCharacter(charName) {
  if (!CHAR_CONFIG[charName] || !player || gameEnded) return;
  const cfg = CHAR_CONFIG[charName];
  const hpPct = player.hp / player.maxHp;
  player.charName = charName;
  player.maxHp = cfg.maxHp;
  player.hp = Math.max(1, Math.round(cfg.maxHp * hpPct));
  player.animator.setChar(charName);

  document.querySelectorAll(".char-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.char === charName);
  });
  showBanner(`Đã chuyển sang ${cfg.label}`);
  updateHud();
}

function addFloatingText(x, y, text, color = "#fbbf24", scale = 1.0) {
  floatingTexts.push({ x, y, text, color, scale, life: 0.9, maxLife: 0.9, vy: -52 });
}

function spawnHitSparks(x, y, color = "#fbbf24", count = 8) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const spd = 90 + Math.random() * 170;
    particles.push({
      x,
      y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      size: 2.5 + Math.random() * 3.5,
      color,
      life: 0.25 + Math.random() * 0.18,
      maxLife: 0.43,
    });
  }
}

function triggerShake(mag = 4, dur = 0.12) {
  shakeMag = Math.max(shakeMag, mag);
  shakeTimer = Math.max(shakeTimer, dur);
}

function addSlashEffect(x, y, angle, radius, color = "#fde047") {
  effects.push({ type: "arc", x, y, angle, radius, color, life: 0.16, maxLife: 0.16 });
}

function addHitVfx(x, y, size = 46, tint = "gold") {
  effects.push({
    type: "hitVfx",
    x,
    y,
    size,
    tint,
    angle: Math.random() * Math.PI * 2,
    life: 0.18,
    maxLife: 0.18,
  });
}

function addRingEffect(x, y, maxRadius, color = "rgba(56, 189, 248, 0.7)") {
  effects.push({ type: "ring", x, y, radius: 15, maxRadius, color, life: 0.38, maxLife: 0.38 });
}

function resolveCircleWorld(ent) {
  ent.x = Math.max(TILE + ent.r, Math.min(WORLD_W - TILE - ent.r, ent.x));
  ent.y = Math.max(TILE + ent.r, Math.min(WORLD_H - TILE - ent.r, ent.y));

  const minC = Math.max(0, Math.floor((ent.x - ent.r) / TILE) - 1);
  const maxC = Math.min(MAP_COLS - 1, Math.floor((ent.x + ent.r) / TILE) + 1);
  const minR = Math.max(0, Math.floor((ent.y - ent.r) / TILE) - 1);
  const maxR = Math.min(MAP_ROWS - 1, Math.floor((ent.y + ent.r) / TILE) + 1);

  for (let r = minR; r <= maxR; r++) {
    for (let c = minC; c <= maxC; c++) {
      const tile = mapGrid[r][c];
      if (tile !== 1 && tile !== 2 && tile !== 4) continue;
      const rx = c * TILE;
      const ry = r * TILE;
      const cx = Math.max(rx, Math.min(ent.x, rx + TILE));
      const cy = Math.max(ry, Math.min(ent.y, ry + TILE));
      const dx = ent.x - cx;
      const dy = ent.y - cy;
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

function damageEnemy(e, amount, knockX = 0, knockY = 0, canMiss = true) {
  if (e.dead) return;
  const eCfg = ENEMY_CONFIG[e.type];

  // Miss check (enemy evasion)
  if (canMiss && Math.random() < (eCfg.evasion || 0.08)) {
    addFloatingText(e.x, e.y - 42, "MISS!", "#cbd5e1", 1.15);
    spawnHitSparks(e.x, e.y - 10, "#94a3b8", 4);
    return;
  }

  // Crit check
  const pCfg = CHAR_CONFIG[player.charName];
  const isCrit = Math.random() < (pCfg.crit || 0.18);
  const finalDmg = isCrit ? Math.round(amount * 1.6) : amount;

  e.hp -= finalDmg;
  e.flashTimer = 0.15;
  e.x += knockX;
  e.y += knockY;
  resolveCircleWorld(e);

  if (isCrit) {
    addFloatingText(e.x, e.y - 42, `CRIT -${finalDmg}!`, "#facc15", 1.45);
    addHitVfx(e.x, e.y - 10, 62, "gold");
    spawnHitSparks(e.x, e.y - 8, "#facc15", 12);
    triggerShake(6, 0.15);
  } else {
    addFloatingText(e.x, e.y - 38, `-${finalDmg}`, "#fb923c", 1.15);
    addHitVfx(e.x, e.y - 10, 42, "gold");
    spawnHitSparks(e.x, e.y - 8, "#fbbf24", 7);
    triggerShake(3, 0.09);
  }

  if (e.hp <= 0) {
    e.hp = 0;
    e.dead = true;
    e.removeTimer = 1.6;
    e.animator.play("Dying", false, true, 16);
    kills++;
    gold += e.gold;
    addFloatingText(e.x, e.y - 60, `+${e.gold} Vàng`, "#34d399", 1.1);
    spawnHitSparks(e.x, e.y, "#ef4444", 14);

    if (kills >= 3 && !portal.active) {
      portal.active = true;
      showBanner("🌀 Cổng Dịch Chuyển đã mở ở Điện Phía Bắc! Xem Minimap để tìm đường!", 3800);
    }
    updateHud();
  } else {
    e.animator.play("Hurt", false, false, 20, () => {
      if (!e.dead) e.animator.play("Idle", true, true);
    });
  }
}

function damagePlayer(amount, canMiss = true) {
  if (gameEnded) return;

  // Dash i-frames show explicit DODGE / MISS!
  if (player.dashTimer > 0) {
    if (player.missCd <= 0 || player.missCd === undefined) {
      addFloatingText(player.x, player.y - 44, "MISS!", "#38bdf8", 1.2);
      player.missCd = 0.25;
    }
    return;
  }

  if (player.invulnTimer > 0) return;

  const pCfg = CHAR_CONFIG[player.charName];
  if (canMiss && Math.random() < (pCfg.evasion || 0.12)) {
    player.invulnTimer = 0.25;
    addFloatingText(player.x, player.y - 44, "MISS!", "#cbd5e1", 1.15);
    spawnHitSparks(player.x, player.y - 10, "#94a3b8", 4);
    return;
  }

  player.hp -= amount;
  player.flashTimer = 0.16;
  player.invulnTimer = 0.35;
  addFloatingText(player.x, player.y - 40, `-${amount}`, "#ef4444", 1.25);
  addHitVfx(player.x, player.y - 10, 46, "red");
  spawnHitSparks(player.x, player.y - 8, "#ef4444", 9);
  triggerShake(5, 0.14);

  if (player.hp <= 0) {
    player.hp = 0;
    gameEnded = true;
    player.animator.play("Dying", false, true, 16);
    setTimeout(() => showEndModal(false), 900);
  }
  updateHud();
}

function primaryAttack() {
  if (player.attackCd > 0 || player.dashTimer > 0 || gameEnded) return;
  const cfg = CHAR_CONFIG[player.charName];
  const isMoving = keys["KeyW"] || keys["KeyA"] || keys["KeyS"] || keys["KeyD"] || keys["ArrowUp"] || keys["ArrowDown"] || keys["ArrowLeft"] || keys["ArrowRight"];

  if (cfg.type === "melee") {
    player.attackCd = 0.38;
    const anim = isMoving ? "Run Slashing" : "Slashing";
    player.animator.play(anim, false, true, 24, () => player.animator.play("Idle", true, true));

    const angle = player.aimAngle;
    addSlashEffect(player.x, player.y, angle, cfg.range);

    let hitAny = false;
    for (const e of enemies) {
      if (e.dead) continue;
      const dx = e.x - player.x;
      const dy = e.y - player.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= cfg.range + e.r) {
        const angleToE = Math.atan2(dy, dx);
        let diff = Math.abs(angleToE - angle);
        if (diff > Math.PI) diff = Math.PI * 2 - diff;
        if (diff <= Math.PI * 0.55) {
          hitAny = true;
          damageEnemy(e, cfg.dmg, Math.cos(angle) * 26, Math.sin(angle) * 26);
        }
      }
    }
    if (!hitAny) {
      addFloatingText(
        player.x + Math.cos(angle) * 48,
        player.y + Math.sin(angle) * 48 - 18,
        "MISS!",
        "#94a3b8",
        0.95
      );
    }
  } else {
    player.attackCd = 0.34;
    const anim = isMoving ? "Run Shooting" : "Shooting";
    player.animator.play(anim, false, true, 24, () => player.animator.play("Idle", true, true));

    const angle = player.aimAngle;
    projectiles.push({
      x: player.x + Math.cos(angle) * 24,
      y: player.y + Math.sin(angle) * 24,
      vx: Math.cos(angle) * 720,
      vy: Math.sin(angle) * 720,
      dmg: cfg.dmg,
      life: 0.9,
      color: "#34d399",
      pierce: 2,
      hitSet: new Set(),
    });
  }
}

function throwSkill() {
  if (player.throwCd > 0 || gameEnded) return;
  player.throwCd = 1.6;
  player.animator.play("Throwing", false, true, 24, () => player.animator.play("Idle", true, true));

  const angle = player.aimAngle;
  const cfg = CHAR_CONFIG[player.charName];
  projectiles.push({
    x: player.x + Math.cos(angle) * 24,
    y: player.y + Math.sin(angle) * 24,
    vx: Math.cos(angle) * 540,
    vy: Math.sin(angle) * 540,
    dmg: Math.round(cfg.dmg * 1.45),
    life: 1.0,
    color: cfg.type === "melee" ? "#fbbf24" : "#38bdf8",
    pierce: 1,
    explosive: true,
    hitSet: new Set(),
  });
}

function ultimateSkill() {
  if (player.ultCd > 0 || gameEnded) return;
  player.ultCd = 8.0;
  const cfg = CHAR_CONFIG[player.charName];

  if (cfg.type === "melee") {
    player.animator.play("Slashing", false, true, 26, () => player.animator.play("Idle", true, true));
    addRingEffect(player.x, player.y, 220, "rgba(251, 191, 36, 0.85)");
    showBanner("⚡ PHÁO ĐÀI BẤT DIỆT!", 1200);
    for (const e of enemies) {
      if (e.dead) continue;
      const dx = e.x - player.x;
      const dy = e.y - player.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= 220 + e.r) {
        damageEnemy(e, cfg.dmg * 2, (dx / (dist || 1)) * 45, (dy / (dist || 1)) * 45);
      }
    }
  } else {
    player.animator.play("Shooting", false, true, 26, () => player.animator.play("Idle", true, true));
    const tx = mouse.worldX;
    const ty = mouse.worldY;
    addRingEffect(tx, ty, 185, "rgba(52, 211, 153, 0.85)");
    showBanner("🏹 MƯA TÊN BÃO TÁP!", 1200);
    for (const e of enemies) {
      if (e.dead) continue;
      const dist = Math.hypot(e.x - tx, e.y - ty);
      if (dist <= 185 + e.r) {
        damageEnemy(e, cfg.dmg * 2, 0, 0);
      }
    }
  }
}

function dodgeDash() {
  if (player.dashTimer > 0 || player.stamina < 30 || gameEnded) return;
  player.stamina -= 30;
  player.dashTimer = 0.24;
  player.invulnTimer = 0.3;

  let dx = 0;
  let dy = 0;
  if (keys["KeyW"] || keys["ArrowUp"]) dy -= 1;
  if (keys["KeyS"] || keys["ArrowDown"]) dy += 1;
  if (keys["KeyA"] || keys["ArrowLeft"]) dx -= 1;
  if (keys["KeyD"] || keys["ArrowRight"]) dx += 1;

  if (dx === 0 && dy === 0) {
    dx = Math.cos(player.aimAngle);
    dy = Math.sin(player.aimAngle);
  } else {
    const len = Math.hypot(dx, dy);
    dx /= len;
    dy /= len;
  }

  player.dashVx = dx * 660;
  player.dashVy = dy * 660;
  player.animator.play("Sliding", false, true, 22, () => player.animator.play("Idle", true, true));
  updateHud();
}

function interact() {
  if (gameEnded) return;

  if (portal.active && Math.hypot(player.x - portal.x, player.y - portal.y) < 95) {
    gameEnded = true;
    showEndModal(true);
    return;
  }

  const CHEST_META = {
    1: { name: "Rương Gỗ", minGold: 45, maxGold: 70, heal: 15, color: "#d6a87c" },
    2: { name: "Rương Sắt", minGold: 90, maxGold: 130, heal: 25, color: "#cbd5e1" },
    3: { name: "Rương Vàng", minGold: 170, maxGold: 230, heal: 35, color: "#facc15" },
    4: { name: "Rương Kim Cương", minGold: 320, maxGold: 420, heal: 50, color: "#38bdf8" },
    5: { name: "Rương Đỏ Rực", minGold: 650, maxGold: 800, heal: 999, color: "#ef4444" },
  };

  // Light nearby unlit wall torch with [F]
  for (const t of torches) {
    if (!t.lit && Math.hypot(player.x - t.x, player.y - t.y) < 115) {
      t.lit = true;
      addFloatingText(t.x, t.y - 26, "🔥 Đã bật đuốc!", "#fbbf24", 1.15);
      spawnHitSparks(t.x, t.y - 12, "#fb923c", 10);
      revealAround(t.x, t.lightY, 4);

      const roomTorches = torches.filter((x) => x.roomIdx === t.roomIdx);
      if (roomTorches.length > 0 && roomTorches.every((x) => x.lit)) {
        const rm = rooms[t.roomIdx];
        if (rm) {
          rm.lit = true;
          showBanner(`✨ Đã thắp sáng toàn bộ ${rm.name}!`, 2400);
        }
      }
      return;
    }
  }

  for (const c of chests) {
    if (!c.opened && Math.hypot(player.x - c.x, player.y - c.y) < 85) {
      c.opened = true;
      if (c.isMimic) {
        showBanner("👹 RƯƠNG GIẢ (MIMIC)!", 1800);
        spawnEnemy("Goblin", c.x, c.y);
        damagePlayer(20);
      } else {
        const meta = CHEST_META[c.tier || 1];
        const reward = meta.minGold + Math.floor(Math.random() * (meta.maxGold - meta.minGold + 1));
        gold += reward;
        chestsOpened++;
        player.hp = Math.min(player.maxHp, player.hp + meta.heal);
        const healText = meta.heal >= 999 ? "FULL HP!" : `+${meta.heal} HP`;
        addFloatingText(c.x, c.y - 30, `+${reward} Vàng & ${healText}`, meta.color, c.tier >= 4 ? 1.3 : 1.1);
        spawnHitSparks(c.x, c.y - 10, meta.color, 6 + c.tier * 3);
        if (c.tier === 5) showBanner("🔥 ĐÃ MỞ RƯƠNG ĐỎ RỰC SIÊU HIẾM!", 2200);
        updateHud();
      }
      return;
    }
  }
}

function showEndModal(extracted) {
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
    <div>Nhân vật: <strong>${CHAR_CONFIG[player.charName].label}</strong></div>
    <div>Quái đã hạ: <strong>${kills}</strong></div>
    <div>Rương đã mở: <strong>${chestsOpened}</strong></div>
    <div>Vàng thu được: <strong>${extracted ? gold : 0}</strong></div>
  `;
  modal.classList.remove("hidden");
}

function updateHud() {
  if (!player) return;
  document.getElementById("char-name").textContent = CHAR_CONFIG[player.charName].label;
  document.getElementById("hp-fill").style.width = `${(player.hp / player.maxHp) * 100}%`;
  document.getElementById("hp-text").textContent = `${Math.ceil(player.hp)} / ${player.maxHp}`;
  document.getElementById("sta-fill").style.width = `${(player.stamina / player.maxStamina) * 100}%`;
  document.getElementById("sta-text").textContent = `${Math.floor(player.stamina)} / ${player.maxStamina}`;
  document.getElementById("kill-count").textContent = kills;
  document.getElementById("gold-count").textContent = gold;
  document.getElementById("chest-count").textContent = chestsOpened;
  document.getElementById("portal-status").textContent = portal.active
    ? "🌀 Cổng: ĐÃ MỞ (Phía Bắc)"
    : `🌀 Cổng: Hạ ${Math.max(0, 3 - kills)} quái nữa`;
}

function update(dt) {
  if (!player) return;
  globalTime += dt;

  player.attackCd = Math.max(0, player.attackCd - dt);
  player.throwCd = Math.max(0, player.throwCd - dt);
  player.ultCd = Math.max(0, player.ultCd - dt);
  player.invulnTimer = Math.max(0, player.invulnTimer - dt);
  player.flashTimer = Math.max(0, player.flashTimer - dt);
  player.missCd = Math.max(0, (player.missCd || 0) - dt);
  if (shakeTimer > 0) {
    shakeTimer = Math.max(0, shakeTimer - dt);
    if (shakeTimer === 0) shakeMag = 0;
  }

  if (player.stamina < player.maxStamina && player.dashTimer <= 0) {
    player.stamina = Math.min(player.maxStamina, player.stamina + 22 * dt);
  }

  mouse.worldX = mouse.x / CAMERA_ZOOM + camera.x;
  mouse.worldY = mouse.y / CAMERA_ZOOM + camera.y;
  player.aimAngle = Math.atan2(mouse.worldY - player.y, mouse.worldX - player.x);
  if (!gameEnded) {
    player.facingRight = Math.cos(player.aimAngle) >= 0;
  }

  if (!gameEnded) {
    if (player.dashTimer > 0) {
      player.dashTimer -= dt;
      player.x += player.dashVx * dt;
      player.y += player.dashVy * dt;
    } else {
      let mx = 0;
      let my = 0;
      if (keys["KeyW"] || keys["ArrowUp"]) my -= 1;
      if (keys["KeyS"] || keys["ArrowDown"]) my += 1;
      if (keys["KeyA"] || keys["ArrowLeft"]) mx -= 1;
      if (keys["KeyD"] || keys["ArrowRight"]) mx += 1;

      if (mx !== 0 || my !== 0) {
        const len = Math.hypot(mx, my);
        const spd = CHAR_CONFIG[player.charName].speed;
        player.x += (mx / len) * spd * dt;
        player.y += (my / len) * spd * dt;
        player.animator.play("Running", true, false, 20);
      } else {
        player.animator.play("Idle", true, false, 14);
      }
    }
    resolveCircleWorld(player);
    revealAround(player.x, player.y, 5);

    if (mouse.down) primaryAttack();

    for (const tr of traps) {
      const cycle = (globalTime + tr.phase) % 4.0;
      if (cycle >= 2.2 && cycle <= 3.6) {
        if (player.x > tr.x + 10 && player.x < tr.x + tr.w - 10 && player.y > tr.y + 10 && player.y < tr.y + tr.h - 10) {
          damagePlayer(tr.poison ? 18 : 12);
        }
      }
    }
  }
  player.animator.update(dt);

  const viewW = canvas.width / CAMERA_ZOOM;
  const viewH = canvas.height / CAMERA_ZOOM;
  camera.x = Math.max(0, Math.min(WORLD_W - viewW, player.x - viewW / 2));
  camera.y = Math.max(0, Math.min(WORLD_H - viewH, player.y - viewH / 2));

  // Spawn reinforcements in random rooms
  spawnTimer -= dt;
  const aliveEnemies = enemies.filter((e) => !e.dead).length;
  if (spawnTimer <= 0 && aliveEnemies < 10 && !gameEnded) {
    spawnTimer = 5.0;
    const types = ["Goblin", "Goblin", "Orc", "Ogre"];
    const t = types[Math.floor(Math.random() * types.length)];
    const rm = rooms[Math.floor(Math.random() * rooms.length)];
    const c = Math.floor((rm.c1 + rm.c2) / 2);
    const r = Math.floor((rm.r1 + rm.r2) / 2);
    const pos = tileCenter(c, r);
    if (Math.hypot(pos.x - player.x, pos.y - player.y) > 360) {
      spawnEnemy(t, pos.x, pos.y);
    }
  }

  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];
    e.flashTimer = Math.max(0, e.flashTimer - dt);
    e.attackCd = Math.max(0, e.attackCd - dt);
    e.animator.update(dt);

    if (e.dead) {
      e.removeTimer -= dt;
      if (e.removeTimer <= 0) enemies.splice(i, 1);
      continue;
    }

    const dx = player.x - e.x;
    const dy = player.y - e.y;
    const dist = Math.hypot(dx, dy);
    e.facingRight = dx >= 0;

    // Aggro within 480px
    if (dist < 480 && dist > e.range && !gameEnded) {
      e.x += (dx / dist) * e.speed * dt;
      e.y += (dy / dist) * e.speed * dt;
      resolveCircleWorld(e);
      e.animator.play("Running", true, false, 16);
    } else if (dist <= e.range && !gameEnded && e.attackCd <= 0) {
      e.attackCd = ENEMY_CONFIG[e.type].attackCd;
      e.animator.play("Slashing", false, true, 18, () => {
        if (!e.dead) e.animator.play("Idle", true, true);
      });
      damagePlayer(e.dmg);
    } else if (dist >= 480) {
      e.animator.play("Idle", true, false, 12);
    }
  }

  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;

    let remove = p.life <= 0 || isWallAtWorld(p.x, p.y);
    if (!remove) {
      for (const e of enemies) {
        if (e.dead || p.hitSet.has(e)) continue;
        if (Math.hypot(e.x - p.x, e.y - p.y) <= e.r + 12) {
          p.hitSet.add(e);
          damageEnemy(e, p.dmg, p.vx * 0.04, p.vy * 0.04);
          if (p.explosive) {
            addRingEffect(p.x, p.y, 75, "rgba(251, 191, 36, 0.7)");
            remove = true;
            break;
          }
          p.pierce--;
          if (p.pierce <= 0) {
            remove = true;
            break;
          }
        }
      }
    }

    if (remove) projectiles.splice(i, 1);
  }

  for (let i = floatingTexts.length - 1; i >= 0; i--) {
    const f = floatingTexts[i];
    f.y += f.vy * dt;
    f.life -= dt;
    if (f.life <= 0) floatingTexts.splice(i, 1);
  }
  for (let i = effects.length - 1; i >= 0; i--) {
    const ef = effects[i];
    ef.life -= dt;
    if (ef.type === "ring") ef.radius = ef.maxRadius * (1 - ef.life / ef.maxLife);
    if (ef.life <= 0) effects.splice(i, 1);
  }
  for (let i = particles.length - 1; i >= 0; i--) {
    const pt = particles[i];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vx *= 0.92;
    pt.vy *= 0.92;
    pt.life -= dt;
    if (pt.life <= 0) particles.splice(i, 1);
  }

  updateHud();
}

function drawMinimap() {
  const cellW = minimapCanvas.width / MAP_COLS;
  const cellH = minimapCanvas.height / MAP_ROWS;

  mCtx.fillStyle = "#05070a";
  mCtx.fillRect(0, 0, minimapCanvas.width, minimapCanvas.height);

  for (let r = 0; r < MAP_ROWS; r++) {
    for (let c = 0; c < MAP_COLS; c++) {
      if (fogEnabled && !exploredGrid[r][c]) continue;
      const t = mapGrid[r][c];
      mCtx.fillStyle =
        t === 1 ? "#334155" :
        t === 2 ? "#0284c7" :
        t === 3 ? "#a16207" :
        t === 4 ? "#ea580c" : "#1e293b";
      mCtx.fillRect(c * cellW, r * cellH, cellW + 0.5, cellH + 0.5);
    }
  }

  // Chests on minimap
  for (const ch of chests) {
    if (ch.opened) continue;
    const c = Math.floor(ch.x / TILE);
    const r = Math.floor(ch.y / TILE);
    if (fogEnabled && !exploredGrid[r]?.[c]) continue;
    mCtx.fillStyle = "#fbbf24";
    mCtx.fillRect((ch.x / WORLD_W) * minimapCanvas.width - 2, (ch.y / WORLD_H) * minimapCanvas.height - 2, 4, 4);
  }

  // Portal on minimap (always visible when unlocked!)
  if (portal.active || !fogEnabled || exploredGrid[Math.floor(portal.y / TILE)]?.[Math.floor(portal.x / TILE)]) {
    mCtx.fillStyle = portal.active ? "#34d399" : "#64748b";
    mCtx.beginPath();
    mCtx.arc((portal.x / WORLD_W) * minimapCanvas.width, (portal.y / WORLD_H) * minimapCanvas.height, 4, 0, Math.PI * 2);
    mCtx.fill();
  }

  // Enemies on minimap
  for (const e of enemies) {
    if (e.dead) continue;
    const c = Math.floor(e.x / TILE);
    const r = Math.floor(e.y / TILE);
    if (fogEnabled && !exploredGrid[r]?.[c]) continue;
    mCtx.fillStyle = e.type === "Ogre" ? "#f97316" : "#ef4444";
    mCtx.beginPath();
    mCtx.arc((e.x / WORLD_W) * minimapCanvas.width, (e.y / WORLD_H) * minimapCanvas.height, e.type === "Ogre" ? 3 : 2, 0, Math.PI * 2);
    mCtx.fill();
  }

  // Player dot
  if (player) {
    const px = (player.x / WORLD_W) * minimapCanvas.width;
    const py = (player.y / WORLD_H) * minimapCanvas.height;
    mCtx.fillStyle = "#38bdf8";
    mCtx.beginPath();
    mCtx.arc(px, py, 3.5, 0, Math.PI * 2);
    mCtx.fill();
    mCtx.strokeStyle = "#ffffff";
    mCtx.lineWidth = 1;
    mCtx.stroke();
  }
}

function drawCelFlame(ctx, x, y, scale, seed, time) {
  const f1 = Math.sin(time * 9 + seed) * 0.14;
  const f2 = Math.cos(time * 13 + seed * 1.7) * 0.12;
  const sway = Math.sin(time * 6 + seed * 0.5) * 4 * scale;

  ctx.save();
  ctx.translate(x, y);

  // Additive warm light bloom illuminating surrounding stone
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const bloomR = 92 * scale * (1 + f1 * 0.35);
  const bloom = ctx.createRadialGradient(0, -14 * scale, 2, 0, -14 * scale, bloomR);
  bloom.addColorStop(0, "rgba(251, 146, 60, 0.34)");
  bloom.addColorStop(0.5, "rgba(234, 88, 12, 0.14)");
  bloom.addColorStop(1, "rgba(234, 88, 12, 0)");
  ctx.fillStyle = bloom;
  ctx.beginPath();
  ctx.arc(0, -14 * scale, bloomR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Outer crimson-orange tongues (left, right, center)
  const drawTongue = (ox, w, h, tipX, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(ox - w, 0);
    ctx.bezierCurveTo(ox - w * 1.15, -h * 0.45, ox + tipX - w * 0.35, -h * 0.8, ox + tipX, -h);
    ctx.bezierCurveTo(ox + tipX + w * 0.35, -h * 0.8, ox + w * 1.15, -h * 0.45, ox + w, 0);
    ctx.closePath();
    ctx.fill();
  };

  drawTongue(-6 * scale, 9 * scale, (26 + f2 * 22) * scale, sway - 5 * scale, "#dc2626");
  drawTongue(6 * scale, 9 * scale, (25 - f1 * 20) * scale, sway + 5 * scale, "#dc2626");
  drawTongue(0, 14 * scale, (38 + f1 * 28) * scale, sway, "#ea580c");

  // Mid bright orange-gold flame
  drawTongue(-3 * scale, 7 * scale, (20 + f1 * 14) * scale, sway * 0.7 - 2 * scale, "#f97316");
  drawTongue(0, 10 * scale, (29 + f2 * 22) * scale, sway * 0.8, "#fbbf24");

  // Inner hot golden-white core
  drawTongue(0, 5.5 * scale, (17 + f1 * 12) * scale, sway * 0.45, "#fef08a");
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.ellipse(sway * 0.2, -5 * scale, 3.2 * scale, 5.2 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  // Rising glowing ember sparks
  for (let i = 0; i < 4; i++) {
    const t = (time * 0.85 + seed * 0.3 + i * 0.25) % 1;
    const ex = Math.sin(t * 7 + seed + i * 2) * 10 * scale;
    const ey = -(12 + t * 44) * scale;
    const er = (2.4 - t * 1.8) * scale;
    if (er > 0.3) {
      ctx.globalAlpha = (1 - t) * 0.9;
      ctx.fillStyle = i % 2 === 0 ? "#fde047" : "#fb923c";
      ctx.beginPath();
      ctx.arc(ex, ey, er, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

function draw(viewX = camera.x, viewY = camera.y, viewW = canvas.width / CAMERA_ZOOM, viewH = canvas.height / CAMERA_ZOOM, isExport = false) {
  if (!isExport) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    ctx.filter = "none";
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#0b0d12";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  ctx.save();
  try {
  if (!isExport) ctx.scale(CAMERA_ZOOM, CAMERA_ZOOM);
  const sx = !isExport && shakeTimer > 0 ? (Math.random() - 0.5) * 2 * shakeMag : 0;
  const sy = !isExport && shakeTimer > 0 ? (Math.random() - 0.5) * 2 * shakeMag : 0;
  ctx.translate(-viewX + sx, -viewY + sy);

  const startC = Math.max(0, Math.floor(viewX / TILE));
  const endC = Math.min(MAP_COLS - 1, Math.ceil((viewX + viewW) / TILE));
  const startR = Math.max(0, Math.floor(viewY / TILE));
  const endR = Math.min(MAP_ROWS - 1, Math.ceil((viewY + viewH) / TILE));

  // Seamless Floor Layer (covers carved rooms & corridors)
  ctx.imageSmoothingEnabled = true;
  if (floorPattern) {
    ctx.fillStyle = floorPattern;
    ctx.fillRect(viewX, viewY, viewW, viewH);
  } else {
    ctx.fillStyle = "#1e2430";
    ctx.fillRect(viewX, viewY, viewW, viewH);
  }

  // Subtle decorative stone sanctum circle & Map 2 Carpet / Moss / Water / Lava / Bridges
  const centerHall = tileCenter(19, 14);
  ctx.save();
  if (currentMapId === 2) {
    // Royal crimson-gold rug in Central Bridge Hall
    ctx.fillStyle = "rgba(153, 27, 27, 0.45)";
    ctx.strokeStyle = "rgba(250, 204, 21, 0.55)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(17.2 * TILE, 12.2 * TILE, 5.6 * TILE, 5.6 * TILE, 14);
    ctx.fill();
    ctx.stroke();

    // Mossy stone patches
    for (const m of mossPatches) {
      ctx.fillStyle = "rgba(34, 139, 34, 0.28)";
      ctx.beginPath();
      ctx.ellipse(m.x, m.y, m.r, m.r * 0.7, 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(74, 222, 128, 0.16)";
      ctx.beginPath();
      ctx.ellipse(m.x - 4, m.y - 3, m.r * 0.55, m.r * 0.38, 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.strokeStyle = "rgba(148, 163, 184, 0.14)";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(centerHall.x, centerHall.y, 140, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(centerHall.x, centerHall.y, 110, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Animated Water Moats (2), Lava Pools (4), and Wooden Bridges (3)
  for (let r = startR; r <= endR; r++) {
    for (let c = startC; c <= endC; c++) {
      const t = mapGrid[r][c];
      if (t !== 2 && t !== 3 && t !== 4) continue;
      const wx = c * TILE;
      const wy = r * TILE;

      const isEastLavaBridge = (t === 3 && currentMapId === 2 && c >= 28);
      if (t === 2 || (t === 3 && !isEastLavaBridge)) {
        // Animated 4-frame cel-shaded underground water
        if (mapImages.waterFrames) {
          const wfIdx = Math.floor(globalTime * 4 + (c + r) * 0.25) % 4;
          ctx.drawImage(mapImages.waterFrames[wfIdx], wx, wy, TILE + 1, TILE + 1);
        } else {
          ctx.fillStyle = "#0c4a6e";
          ctx.fillRect(wx, wy, TILE + 1, TILE + 1);
        }
        ctx.fillStyle = "#090c12";
        if (mapGrid[r - 1]?.[c] === 0) ctx.fillRect(wx, wy, TILE + 1, 5);
        if (mapGrid[r + 1]?.[c] === 0) ctx.fillRect(wx, wy + TILE - 5, TILE + 1, 5);
        if (mapGrid[r]?.[c - 1] === 0) ctx.fillRect(wx, wy, 5, TILE + 1);
        if (mapGrid[r]?.[c + 1] === 0) ctx.fillRect(wx + TILE - 5, wy, 5, TILE + 1);
      } else if (t === 4 || isEastLavaBridge) {
        // Animated 4-frame cel-shaded bubbling molten lava
        if (mapImages.lavaFrames) {
          const lfIdx = Math.floor(globalTime * 4.5 + (c + r) * 0.3) % 4;
          ctx.drawImage(mapImages.lavaFrames[lfIdx], wx, wy, TILE + 1, TILE + 1);
        } else {
          ctx.fillStyle = "#7f1d1d";
          ctx.fillRect(wx, wy, TILE + 1, TILE + 1);
        }
        ctx.fillStyle = "#090c12";
        if (mapGrid[r - 1]?.[c] === 0) ctx.fillRect(wx, wy, TILE + 1, 5);
        if (mapGrid[r + 1]?.[c] === 0) ctx.fillRect(wx, wy + TILE - 5, TILE + 1, 5);
        if (mapGrid[r]?.[c - 1] === 0) ctx.fillRect(wx, wy, 5, TILE + 1);
        if (mapGrid[r]?.[c + 1] === 0) ctx.fillRect(wx + TILE - 5, wy, 5, TILE + 1);
      }

      if (t === 3) {
        // Sturdy cel-shaded wooden bridge planks over water/lava
        ctx.fillStyle = "#7c3f1d";
        ctx.strokeStyle = "#090c12";
        ctx.lineWidth = 3;
        ctx.fillRect(wx + 4, wy + 2, TILE - 8, TILE - 4);
        ctx.strokeRect(wx + 4, wy + 2, TILE - 8, TILE - 4);
        ctx.strokeStyle = "#4a2511";
        ctx.lineWidth = 2;
        for (let py = 18; py < TILE - 8; py += 20) {
          ctx.beginPath();
          ctx.moveTo(wx + 6, wy + py);
          ctx.lineTo(wx + TILE - 6, wy + py);
          ctx.stroke();
        }
      }
    }
  }

  // Cel-shaded Floor Spike & Poison Traps (from traps_sheet.jpg)
  ctx.imageSmoothingEnabled = true;
  for (const tr of traps) {
    const cycle = (globalTime + tr.phase) % 4.0;
    let trapImg = mapImages.trapIdle;
    if (cycle >= 1.8 && cycle < 2.2) trapImg = mapImages.trapWarn;
    else if (cycle >= 2.2 && cycle <= 3.6) trapImg = tr.poison ? mapImages.trapPoison : mapImages.trapActive;
    else if (cycle > 3.6) trapImg = mapImages.trapWarn;

    if (trapImg) {
      ctx.save();
      if (tr.poison && cycle >= 2.2 && cycle <= 3.6) {
        const pg = ctx.createRadialGradient(tr.x + tr.w / 2, tr.y + tr.h / 2, 8, tr.x + tr.w / 2, tr.y + tr.h / 2, 54);
        pg.addColorStop(0, "rgba(74, 222, 128, 0.35)");
        pg.addColorStop(1, "rgba(74, 222, 128, 0)");
        ctx.fillStyle = pg;
        ctx.fillRect(tr.x - 16, tr.y - 16, tr.w + 32, tr.h + 32);
      }
      ctx.drawImage(trapImg, tr.x, tr.y, tr.w, tr.h);
      ctx.restore();
    }
  }

  // Extraction Portal (Chibi Magic Vortex)
  ctx.save();
  ctx.translate(portal.x, portal.y);
  if (portal.active && mapImages.portalVfx) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.rotate(globalTime * 0.9);
    const pSize = 136 + Math.sin(globalTime * 4) * 6;
    ctx.drawImage(mapImages.portalVfx, -pSize / 2, -pSize / 2, pSize, pSize);
    ctx.restore();
  } else {
    ctx.beginPath();
    ctx.arc(0, 0, 52, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(100, 116, 139, 0.18)";
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#475569";
    ctx.stroke();
  }
  ctx.fillStyle = portal.active ? "#a7f3d0" : "#94a3b8";
  ctx.font = "bold 13px sans-serif";
  ctx.textAlign = "center";
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#090c12";
  const pLabel = portal.active ? "EXTRACTION PORTAL [F]" : "PORTAL (LOCKED)";
  ctx.strokeText(pLabel, 0, -68);
  ctx.fillText(pLabel, 0, -68);
  ctx.restore();

  // 5-Tier Chibi Treasure Chests with Rarity Auras & Surrounding Effects
  const TIER_VISUAL = {
    1: { imgKey: "chestT1", label: "Rương Gỗ [F]", color: "#d6a87c", glow: null, size: 70 },
    2: { imgKey: "chestT2", label: "Rương Sắt [F]", color: "#cbd5e1", glow: "rgba(148, 163, 184, 0.28)", size: 74 },
    3: { imgKey: "chestT3", label: "Rương Vàng [F]", color: "#facc15", glow: "rgba(250, 204, 21, 0.36)", size: 78 },
    4: { imgKey: "chestT4", label: "Rương Kim Cương [F]", color: "#38bdf8", glow: "rgba(56, 189, 248, 0.44)", size: 82 },
    5: { imgKey: "chestT5", label: "Rương Đỏ Rực [F]", color: "#f87171", glow: "rgba(239, 68, 68, 0.56)", size: 88 },
  };

  for (const c of chests) {
    const tier = c.tier || 1;
    const tv = TIER_VISUAL[tier];
    ctx.save();
    ctx.translate(c.x, c.y);

    // Ground shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.48)";
    ctx.beginPath();
    ctx.ellipse(0, 22, 30, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    if (!c.opened) {
      // Tier-based surrounding aura & animated effects
      if (tv.glow) {
        const pulse = 1 + Math.sin(globalTime * (3 + tier)) * 0.09;
        const auraR = (38 + tier * 7) * pulse;
        const ag = ctx.createRadialGradient(0, 0, 6, 0, 0, auraR);
        ag.addColorStop(0, tv.glow);
        ag.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = ag;
        ctx.beginPath();
        ctx.arc(0, 0, auraR, 0, Math.PI * 2);
        ctx.fill();
      }

      // Tier 4 & 5 rotating magic rarity ring
      if (tier >= 4) {
        ctx.save();
        ctx.rotate(globalTime * (tier === 5 ? 1.4 : 0.9));
        ctx.strokeStyle = tier === 5 ? "rgba(248, 113, 113, 0.8)" : "rgba(56, 189, 248, 0.75)";
        ctx.lineWidth = tier === 5 ? 3 : 2;
        ctx.setLineDash(tier === 5 ? [10, 6] : [7, 7]);
        ctx.beginPath();
        ctx.arc(0, 2, 36 + tier * 3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Orbiting sparkles / rising flames for Tier 2..5
      const sparkCount = tier >= 3 ? tier + 1 : tier === 2 ? 2 : 0;
      for (let i = 0; i < sparkCount; i++) {
        const ang = globalTime * (1.2 + tier * 0.3) + (i * Math.PI * 2) / sparkCount;
        const ox = Math.cos(ang) * (30 + tier * 3);
        const oy = Math.sin(ang) * (18 + tier * 2) - (tier === 5 ? ((globalTime * 22 + i * 10) % 24) : 0);
        ctx.fillStyle = tier === 5 ? (i % 2 === 0 ? "#fde047" : "#ef4444") : tv.color;
        ctx.beginPath();
        ctx.arc(ox, oy, tier >= 4 ? 3.2 : 2.3, 0, Math.PI * 2);
        ctx.fill();
      }

      const chestImg = mapImages[tv.imgKey];
      if (chestImg) {
        const aspect = chestImg.width / chestImg.height;
        const dh = tv.size * 0.84;
        const dw = dh * aspect;
        ctx.drawImage(chestImg, -dw / 2, -dh / 2, dw, dh);
      }

      // Rarity label
      ctx.fillStyle = tv.color;
      ctx.font = tier >= 4 ? "bold 13px sans-serif" : "bold 12px sans-serif";
      ctx.textAlign = "center";
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = "#090c12";
      ctx.strokeText(tv.label, 0, -tv.size * 0.52);
      ctx.fillText(tv.label, 0, -tv.size * 0.52);
    } else if (mapImages.chestOpen) {
      const openImg = (tier === 1 && mapImages.chestOpenT1) ? mapImages.chestOpenT1 : mapImages.chestOpen;
      const aspect = openImg.width / openImg.height;
      const dh = tv.size * 0.92;
      const dw = dh * aspect;
      ctx.drawImage(openImg, -dw / 2, -dh * 0.56, dw, dh);
    }
    ctx.restore();
  }

  // Cel-shaded 2D Vector Crates & Props (larger, chunkier supply crates)
  for (const pr of props) {
    ctx.save();
    ctx.translate(pr.x - 10, pr.y - 8);
    ctx.fillStyle = "rgba(0, 0, 0, 0.42)";
    ctx.fillRect(6, 52, 64, 14);
    ctx.fillStyle = "#7c4a26";
    ctx.strokeStyle = "#090c12";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.roundRect(0, 0, 68, 60, 8);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = "#4a2a12";
    ctx.lineWidth = 3;
    ctx.strokeRect(10, 10, 48, 40);
    ctx.beginPath();
    ctx.moveTo(10, 10);
    ctx.lineTo(58, 50);
    ctx.stroke();
    ctx.restore();
  }

  // Front-facing Cel-Shaded Campfires (from sprite sheet) + warm flickering glow & embers
  for (const b of braziers) {
    ctx.save();
    ctx.translate(b.x, b.y);
    const flicker = 1 + Math.sin(globalTime * 10 + b.x) * 0.05;

    // Ground shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.44)";
    ctx.beginPath();
    ctx.ellipse(0, 18, 28, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // Additive warm firelight bloom
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const bloom = ctx.createRadialGradient(0, -10, 4, 0, -10, 96 * flicker);
    bloom.addColorStop(0, "rgba(251, 146, 60, 0.34)");
    bloom.addColorStop(0.55, "rgba(234, 88, 12, 0.12)");
    bloom.addColorStop(1, "rgba(234, 88, 12, 0)");
    ctx.fillStyle = bloom;
    ctx.beginPath();
    ctx.arc(0, -10, 96 * flicker, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (mapImages.campfire) {
      const cf = mapImages.campfire;
      const dh = 74;
      const dw = dh * (cf.width / cf.height);
      ctx.drawImage(cf, -dw / 2, -dh * 0.72, dw, dh);
    }
    if (mapImages.fireFrames) {
      const ff = mapImages.fireFrames[Math.floor(globalTime * 9 + b.x) % 4];
      const fh = 58 * flicker;
      const fw = fh * (ff.width / ff.height);
      ctx.drawImage(ff, -fw / 2, -fh * 0.92, fw, fh);
    }

    // Rising embers
    for (let i = 0; i < 4; i++) {
      const t = (globalTime * 0.85 + b.x * 0.1 + i * 0.25) % 1;
      const ex = Math.sin(t * 7 + b.y + i * 2) * 12;
      const ey = -(18 + t * 44);
      const er = 2.4 - t * 1.8;
      if (er > 0.3) {
        ctx.globalAlpha = (1 - t) * 0.9;
        ctx.fillStyle = i % 2 === 0 ? "#fde047" : "#fb923c";
        ctx.beginPath();
        ctx.arc(ex, ey, er, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // Continuous Autotiled Dungeon Walls (Thick vertical/horizontal stone parapets + seamless corners)
  ctx.imageSmoothingEnabled = true;
  const isWall = (r, c) => (r < 0 || r >= MAP_ROWS || c < 0 || c >= MAP_COLS ? true : mapGrid[r][c] === 1);
  const wallImg = mapImages.chibiWall;
  const wallThick = 30; // Thick, chunky stone wall cap for vertical & horizontal edges

  // Pass 1: Wall drop shadows onto adjacent floor tiles (gives strong 3D depth)
  for (let r = startR; r <= endR; r++) {
    for (let c = startC; c <= endC; c++) {
      if (!isWall(r, c)) continue;
      const wx = c * TILE;
      const wy = r * TILE;

      if (!isWall(r + 1, c)) {
        const sg = ctx.createLinearGradient(0, wy + TILE, 0, wy + TILE + 24);
        sg.addColorStop(0, "rgba(0, 0, 0, 0.55)");
        sg.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = sg;
        ctx.fillRect(wx, wy + TILE, TILE + 1, 24);
      }
      if (!isWall(r, c + 1)) {
        const sg = ctx.createLinearGradient(wx + TILE, 0, wx + TILE + 16, 0);
        sg.addColorStop(0, "rgba(0, 0, 0, 0.42)");
        sg.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = sg;
        ctx.fillRect(wx + TILE, wy, 16, TILE + 1);
      }
      if (!isWall(r, c - 1)) {
        const sg = ctx.createLinearGradient(wx, 0, wx - 16, 0);
        sg.addColorStop(0, "rgba(0, 0, 0, 0.42)");
        sg.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = sg;
        ctx.fillRect(wx - 16, wy, 16, TILE + 1);
      }
    }
  }

  // Pass 2: Y-Sorted Wall Rows + Torches + Entities (walls cleanly occlude characters & shadows behind them!)
  const capH = 34; // Top stone roof lip above south-facing brick facade
  const drawWallRow = (r) => {
    for (let c = startC; c <= endC; c++) {
      if (!isWall(r, c)) continue;
      const wx = c * TILE;
      const wy = r * TILE;

      const nFloor = !isWall(r - 1, c);
      const sFloor = !isWall(r + 1, c);
      const wFloor = !isWall(r, c - 1);
      const eFloor = !isWall(r, c + 1);
      const nwFloor = !isWall(r - 1, c - 1);
      const neFloor = !isWall(r - 1, c + 1);
      const swFloor = !isWall(r + 1, c - 1);
      const seFloor = !isWall(r + 1, c + 1);

      ctx.fillStyle = wallTopPattern || "#1c2230";
      ctx.fillRect(wx, wy, TILE + 1, TILE + 1);

      if (!nFloor && !sFloor && !wFloor && !eFloor && !nwFloor && !neFloor && !swFloor && !seFloor) {
        ctx.fillStyle = "rgba(5, 7, 12, 0.42)";
        ctx.fillRect(wx, wy, TILE + 1, TILE + 1);
      }

      if (sFloor) {
        if (wallImg) {
          const srcY = Math.floor(wallImg.height * 0.36);
          const srcH = wallImg.height - srcY;
          ctx.drawImage(wallImg, 0, srcY, wallImg.width, srcH, wx, wy + capH, TILE + 1, TILE - capH);
        } else {
          ctx.fillStyle = "#333d4f";
          ctx.fillRect(wx, wy + capH, TILE + 1, TILE - capH);
        }
        ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
        ctx.fillRect(wx, wy + capH - 6, TILE + 1, 3);
        ctx.fillStyle = "#090c12";
        ctx.fillRect(wx, wy + capH - 3, TILE + 1, 3);
        ctx.fillRect(wx, wy + TILE - 4, TILE + 1, 4);
      }

      if (nFloor) {
        ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
        ctx.fillRect(wx, wy + 4, TILE + 1, 4);
        ctx.fillStyle = "#090c12";
        ctx.fillRect(wx, wy, TILE + 1, 4);
      }
      if (wFloor) {
        ctx.fillStyle = "rgba(255, 255, 255, 0.10)";
        ctx.fillRect(wx + 4, wy, 4, TILE + 1);
        ctx.fillStyle = "#090c12";
        ctx.fillRect(wx, wy, 4, TILE + 1);
      }
      if (eFloor) {
        ctx.fillStyle = "rgba(0, 0, 0, 0.25)";
        ctx.fillRect(wx + TILE - 8, wy, 4, TILE + 1);
        ctx.fillStyle = "#090c12";
        ctx.fillRect(wx + TILE - 4, wy, 4, TILE + 1);
      }

      ctx.fillStyle = "#090c12";
      if (nwFloor && !nFloor && !wFloor) ctx.fillRect(wx, wy, 4, 4);
      if (neFloor && !nFloor && !eFloor) ctx.fillRect(wx + TILE - 4, wy, 4, 4);
      if (swFloor && !sFloor && !wFloor) ctx.fillRect(wx, wy + TILE - 4, 4, 4);
      if (seFloor && !sFloor && !eFloor) ctx.fillRect(wx + TILE - 4, wy + TILE - 4, 4, 4);
    }

    // Interactive Wall Torches on this row's south-facing brick facade
    for (const t of torches) {
      if (t.r !== r || t.c < startC || t.c > endC) continue;
      const flicker = t.lit ? 1 + Math.sin(globalTime * 11 + t.c * 1.7) * 0.05 : 1;

      ctx.save();
      ctx.translate(t.x, t.y);
      if (t.lit) {
        // Lit torch: warm radial glow + sprite with flame
        const tb = ctx.createRadialGradient(0, -14, 2, 0, -14, 72 * flicker);
        tb.addColorStop(0, "rgba(251, 146, 60, 0.35)");
        tb.addColorStop(1, "rgba(251, 146, 60, 0)");
        ctx.fillStyle = tb;
        ctx.beginPath();
        ctx.arc(0, -14, 72 * flicker, 0, Math.PI * 2);
        ctx.fill();

        if (mapImages.wallTorch) {
          const wt = mapImages.wallTorch;
          const dh = 52;
          const dw = dh * (wt.width / wt.height);
          ctx.drawImage(wt, -dw / 2, -dh * 0.6, dw, dh);
        }
        if (mapImages.fireFrames) {
          const ff = mapImages.fireFrames[Math.floor(globalTime * 10 + t.c) % 4];
          const fh = 34 * flicker;
          const fw = fh * (ff.width / ff.height);
          ctx.drawImage(ff, -fw / 2, -fh * 0.95 - 8, fw, fh);
        }
      } else {
        // Unlit torch: dark iron sconce + unlit wooden torch head (no flame!)
        ctx.fillStyle = "#334155";
        ctx.strokeStyle = "#090c12";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(-8, -8, 16, 20, 4);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#5c3317";
        ctx.beginPath();
        ctx.roundRect(-4, -10, 8, 28, 3);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#1e293b";
        ctx.beginPath();
        ctx.ellipse(0, -12, 6, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        if (player && Math.hypot(player.x - t.x, player.y - t.y) < 145) {
          ctx.fillStyle = "#fde68a";
          ctx.font = "bold 11px sans-serif";
          ctx.textAlign = "center";
          ctx.lineWidth = 3;
          ctx.strokeStyle = "#090c12";
          ctx.strokeText("Bật đuốc [F]", 0, -26);
          ctx.fillText("Bật đuốc [F]", 0, -26);
        }
      }
      ctx.restore();
    }
  };

  const drawables = [];
  for (let r = startR; r <= endR; r++) {
    drawables.push({ y: r * TILE + 8, kind: "wallRow", r });
  }
  if (player) drawables.push({ y: player.y, kind: "player", ref: player });
  for (const e of enemies) drawables.push({ y: e.y, kind: "enemy", ref: e });
  drawables.sort((a, b) => a.y - b.y);

  for (const item of drawables) {
    if (item.kind === "wallRow") {
      drawWallRow(item.r);
    } else if (item.kind === "player") {
      const cfg = CHAR_CONFIG[player.charName];
      player.animator.draw(ctx, player.x, player.y, cfg.scale, player.facingRight, player.flashTimer > 0);
    } else {
      const e = item.ref;
      e.animator.draw(ctx, e.x, e.y, e.scale, e.facingRight, e.flashTimer > 0);
      if (!e.dead) {
        const bw = e.type === "Ogre" ? 56 : 40;
        ctx.fillStyle = "#111827";
        ctx.fillRect(e.x - bw / 2, e.y - 46, bw, 6);
        ctx.fillStyle = "#ef4444";
        ctx.fillRect(e.x - bw / 2, e.y - 46, bw * (e.hp / e.maxHp), 6);
        ctx.fillStyle = "#cbd5e1";
        ctx.font = "11px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(e.type, e.x, e.y - 52);
      }
    }
  }

  // Projectiles
  for (const p of projectiles) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(Math.atan2(p.vy, p.vx));
    ctx.fillStyle = p.color;
    ctx.fillRect(-10, -2.5, 20, 5);
    ctx.restore();
  }

  // Crisp Procedural Slash Crescent, Impact Starburst & Skill Rings
  for (const ef of effects) {
    const alpha = ef.life / ef.maxLife;
    ctx.save();
    ctx.globalAlpha = alpha;
    if (ef.type === "arc") {
      // Tapered glowing anime slash wave
      const rOuter = ef.radius * (1.06 - alpha * 0.08);
      const rInner = rOuter * 0.62;
      ctx.beginPath();
      ctx.arc(ef.x, ef.y, rOuter, ef.angle - 0.95, ef.angle + 0.95);
      ctx.arc(ef.x, ef.y, rInner, ef.angle + 0.85, ef.angle - 0.85, true);
      ctx.closePath();
      ctx.fillStyle = "rgba(251, 191, 36, 0.72)";
      ctx.fill();

      // Bright white hot core arc
      ctx.beginPath();
      ctx.arc(ef.x, ef.y, rOuter * 0.94, ef.angle - 0.75, ef.angle + 0.75);
      ctx.arc(ef.x, ef.y, rInner * 1.08, ef.angle + 0.65, ef.angle - 0.65, true);
      ctx.closePath();
      ctx.fillStyle = "#ffffff";
      ctx.fill();
    } else if (ef.type === "hitVfx") {
      // Clean expanding shockwave ring + sharp directional hit-starburst
      const progress = 1 - alpha;
      const ringR = ef.size * (0.35 + progress * 0.75);
      const isRed = ef.tint === "red";
      const mainColor = isRed ? "#ef4444" : "#facc15";

      ctx.translate(ef.x, ef.y);
      ctx.beginPath();
      ctx.arc(0, 0, ringR, 0, Math.PI * 2);
      ctx.strokeStyle = mainColor;
      ctx.lineWidth = 4 * alpha;
      ctx.stroke();

      // 6 sharp anime impact needles
      ctx.rotate(ef.angle);
      for (let k = 0; k < 6; k++) {
        ctx.rotate(Math.PI / 3);
        const len = ef.size * (0.55 + progress * 0.4);
        ctx.fillStyle = k % 2 === 0 ? "#ffffff" : mainColor;
        ctx.beginPath();
        ctx.moveTo(4, -3.5 * alpha);
        ctx.lineTo(len, 0);
        ctx.lineTo(4, 3.5 * alpha);
        ctx.closePath();
        ctx.fill();
      }
    } else if (ef.type === "ring") {
      ctx.beginPath();
      ctx.arc(ef.x, ef.y, ef.radius, 0, Math.PI * 2);
      ctx.strokeStyle = ef.color;
      ctx.lineWidth = 6;
      ctx.stroke();
    }
    ctx.restore();
  }

  // Hit-Spark Particles
  for (const pt of particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Floating Damage / CRIT / MISS text
  for (const f of floatingTexts) {
    const progress = 1 - f.life / (f.maxLife || 0.9);
    const popScale = progress < 0.15 ? 1 + (0.15 - progress) * 2.2 : 1.0;
    const fontSize = Math.round(16 * (f.scale || 1.0) * popScale);
    ctx.save();
    ctx.globalAlpha = Math.min(1, f.life * 1.6);
    ctx.font = `900 ${fontSize}px sans-serif`;
    ctx.textAlign = "center";
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#090c12";
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
    ctx.restore();
  }

  } finally {
    ctx.restore();
  }

  // Smooth Tactical Fog of War + Persistent Soft Light Pools for Lit Torches & Campfires
  if (!isExport && fogEnabled && player) {
    const sw = canvas.width;
    const sh = canvas.height;
    if (lightCanvas.width !== sw || lightCanvas.height !== sh) {
      lightCanvas.width = sw;
      lightCanvas.height = sh;
    }

    lCtx.globalCompositeOperation = "source-over";
    lCtx.clearRect(0, 0, sw, sh);
    lCtx.fillStyle = "rgba(6, 8, 12, 0.88)";
    lCtx.fillRect(0, 0, sw, sh);

    lCtx.globalCompositeOperation = "destination-out";
    const carveSoftCircle = (lx, ly, radius) => {
      const cx = (lx - viewX) * CAMERA_ZOOM;
      const cy = (ly - viewY) * CAMERA_ZOOM;
      const sr = radius * CAMERA_ZOOM;
      if (cx + sr < 0 || cx - sr > sw || cy + sr < 0 || cy - sr > sh) return;
      const g = lCtx.createRadialGradient(cx, cy, sr * 0.35, cx, cy, sr);
      g.addColorStop(0, "rgba(0, 0, 0, 1)");
      g.addColorStop(1, "rgba(0, 0, 0, 0)");
      lCtx.fillStyle = g;
      lCtx.beginPath();
      lCtx.arc(cx, cy, sr, 0, Math.PI * 2);
      lCtx.fill();
    };

    const playerRadius = player.charName.startsWith("Forest_Ranger") ? 500 : 410;
    carveSoftCircle(player.x, player.y, playerRadius);

    for (const t of torches) {
      if (t.lit) carveSoftCircle(t.x, t.lightY, 360);
    }
    for (const b of braziers) {
      carveSoftCircle(b.x, b.y, 260);
    }
    // If all torches in a room are lit, illuminate the entire room with a smooth circular falloff into corridors
    for (const rm of rooms) {
      if (!rm.lit) continue;
      const rcx = (((rm.c1 + rm.c2 + 1) * 0.5) * TILE - viewX) * CAMERA_ZOOM;
      const rcy = (((rm.r1 + rm.r2 + 1) * 0.5) * TILE - viewY) * CAMERA_ZOOM;
      const rw = (rm.c2 - rm.c1 + 1) * TILE;
      const rh = (rm.r2 - rm.r1 + 1) * TILE;
      const maxR = Math.hypot(rw, rh) * 0.65 * CAMERA_ZOOM;
      const rg = lCtx.createRadialGradient(rcx, rcy, maxR * 0.48, rcx, rcy, maxR);
      rg.addColorStop(0, "rgba(0, 0, 0, 1)");
      rg.addColorStop(1, "rgba(0, 0, 0, 0)");
      lCtx.fillStyle = rg;
      lCtx.beginPath();
      lCtx.arc(rcx, rcy, maxR, 0, Math.PI * 2);
      lCtx.fill();
    }

    ctx.drawImage(lightCanvas, 0, 0);
  }

  if (!isExport) drawMinimap();
}

function exportFullMapPng() {
  const scale = 0.5; // 1920 x 1440 crisp full-dungeon PNG
  const outCanvas = document.createElement("canvas");
  outCanvas.width = WORLD_W * scale;
  outCanvas.height = WORLD_H * scale;
  const outCtx = outCanvas.getContext("2d");

  const prevCtx = ctx;
  ctx = outCtx;
  outCtx.save();
  outCtx.scale(scale, scale);
  draw(0, 0, WORLD_W, WORLD_H, true);
  outCtx.restore();
  ctx = prevCtx;

  const link = document.createElement("a");
  link.download = "dungeon-full-map.png";
  link.href = outCanvas.toDataURL("image/png");
  link.click();
  showBanner("📸 Đã xuất ảnh toàn bộ bản đồ (dungeon-full-map.png)!", 2400);
}

function loop(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}

window.addEventListener("keydown", (e) => {
  keys[e.code] = true;
  if (e.code === "KeyJ" || e.code === "Space") primaryAttack();
  if (e.code === "KeyK" || e.code === "KeyE") throwSkill();
  if (e.code === "KeyQ") ultimateSkill();
  if (e.code === "ShiftLeft" || e.code === "ShiftRight") dodgeDash();
  if (e.code === "KeyF" && !e.repeat) interact();
  if (e.code === "KeyL") {
    fogEnabled = !fogEnabled;
    showBanner(fogEnabled ? "Sương mù chiến thuật: BẬT" : "Sương mù chiến thuật: TẮT", 1200);
  }
  const numMap = {
    Digit1: "Valkyrie_1",
    Digit2: "Valkyrie_2",
    Digit3: "Valkyrie_3",
    Digit4: "Forest_Ranger_1",
    Digit5: "Forest_Ranger_2",
    Digit6: "Forest_Ranger_3",
  };
  if (numMap[e.code]) switchCharacter(numMap[e.code]);
});

window.addEventListener("keyup", (e) => {
  keys[e.code] = false;
});

canvas.addEventListener("mousemove", (e) => {
  const rect = canvas.getBoundingClientRect();
  mouse.x = e.clientX - rect.left;
  mouse.y = e.clientY - rect.top;
});

canvas.addEventListener("mousedown", (e) => {
  if (e.button === 0) {
    mouse.down = true;
    primaryAttack();
  } else if (e.button === 2) {
    throwSkill();
  }
});

window.addEventListener("mouseup", (e) => {
  if (e.button === 0) mouse.down = false;
});

canvas.addEventListener("contextmenu", (e) => e.preventDefault());

document.querySelectorAll(".char-btn").forEach((btn) => {
  btn.addEventListener("click", () => switchCharacter(btn.dataset.char));
});

document.getElementById("restart-btn").addEventListener("click", () => {
  initGame(player ? player.charName : "Valkyrie_1");
});

document.getElementById("export-map-btn").addEventListener("click", exportFullMapPng);

document.querySelectorAll(".map-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    const id = Number(btn.dataset.map);
    if (!id || id === currentMapId) return;
    currentMapId = id;
    document.querySelectorAll(".map-btn").forEach((b) => b.classList.toggle("active", Number(b.dataset.map) === id));
    initGame(player ? player.charName : "Valkyrie_1");
    showBanner(id === 2 ? "🗺️ Map 2: Phế Tích Ngập Nước & Lò Dung Nham!" : "🗺️ Map 1: Hầm Ngục Đá Cổ!", 2400);
  });
});

loadAssets().then(() => {
  initGame("Valkyrie_1");
  requestAnimationFrame(loop);
});
