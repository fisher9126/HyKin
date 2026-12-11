/* ==========================================================================
   ROMANTIC DUNGEON — Top-Down 2D Town Hub Data (Synced with HyKin)
   Integrates: Market, Guard Post, Training Arena, 4 NPCs (Blacksmith,
   Jeweler, Sage, Warlord), Skill Book, 32x32 Weapons, Currency, Trees/Bushes
   ========================================================================== */

window.RD_DATA = (function () {
  'use strict';

  const WORLD = {
    tile: 64,
    cols: 36,
    rows: 20,
    width: 2304,   // Exact 16:9 matching bg-town-topdown.jpg
    height: 1296,
    playerSpeed: 265,
    interactDistance: 120
  };

  // Fixed portal schedule: opens every 5 minutes (300s) for 60 seconds
  const PORTAL_SCHEDULE = {
    cycleSeconds: 300,
    openDurationSeconds: 60,
    warningSeconds: 10
  };

  // Day-Night Cycle: 1 full in-game day = 24 real minutes (1440s)
  const TIME_CONFIG = {
    realSecondsPerGameDay: 1440,
    phases: {
      dawn: { start: 5, end: 7, label: 'Bình minh', tint: [255, 168, 128, 0.14], darkness: 0.22 },
      day: { start: 7, end: 17, label: 'Ban ngày', tint: [255, 250, 235, 0.03], darkness: 0.0 },
      dusk: { start: 17, end: 19.5, label: 'Hoàng hôn', tint: [249, 136, 56, 0.22], darkness: 0.34 },
      night: { start: 19.5, end: 5, label: 'Đêm', tint: [18, 22, 52, 0.28], darkness: 0.64 }
    }
  };

  // 4 Seasons (each lasts 1 real day, or follows machine month in Settings)
  const SEASONS = {
    spring: { id: 'spring', name: 'Xuân', tint: 'rgba(52, 211, 153, 0.08)', particle: 'petal', weatherPool: ['clear', 'cloudy', 'rain'] },
    summer: { id: 'summer', name: 'Hè', tint: 'rgba(251, 191, 36, 0.07)', particle: 'firefly', weatherPool: ['clear', 'cloudy', 'rain', 'storm'] },
    autumn: { id: 'autumn', name: 'Thu', tint: 'rgba(249, 115, 22, 0.14)', particle: 'leaf', weatherPool: ['clear', 'cloudy', 'rain', 'storm'] },
    winter: { id: 'winter', name: 'Đông', tint: 'rgba(186, 230, 253, 0.16)', particle: 'snow', weatherPool: ['clear', 'cloudy', 'snow', 'blizzard'] }
  };

  const WEATHER_TYPES = {
    clear: { id: 'clear', name: 'Quang đãng', darken: 0, wind: 1, rainRate: 0, snowRate: 0 },
    cloudy: { id: 'cloudy', name: 'Nhiều mây', darken: 0.12, wind: 1.4, rainRate: 0, snowRate: 0 },
    rain: { id: 'rain', name: 'Mưa', darken: 0.22, wind: 2.2, rainRate: 180, snowRate: 0 },
    storm: { id: 'storm', name: 'Bão', darken: 0.34, wind: 4.5, rainRate: 300, snowRate: 0, lightning: true },
    snow: { id: 'snow', name: 'Tuyết rơi', darken: 0.1, wind: 1.5, rainRate: 0, snowRate: 160 },
    blizzard: { id: 'blizzard', name: 'Bão tuyết', darken: 0.2, wind: 5.0, rainRate: 0, snowRate: 320, fogEdge: true }
  };

  // ==========================================================================
  // CLASS_MAP — TẠM THỜI (chờ chủ dự án chốt ánh xạ chính thức)
  // Ánh xạ 5 lớp nhân vật trong GDD <-> 6 sprite nhân vật trong HyKin
  // Lưu ý: Không tự đặt tên lớp ngoài GDD (chỉ dùng đúng 5 lớp GDD).
  // ==========================================================================
  const CLASS_MAP = {
    vanguard: {
      gddName: 'Hộ Vệ Thép',
      role: 'Đỡ đòn (Tank)',
      defaultSprite: 'Valkyrie_1',
      hykinSprites: ['Valkyrie_1', 'Valkyrie_2'],
      note: 'TẠM THỜI: ghép 2 mẫu Valkyrie 1–2 cho Hộ Vệ Thép'
    },
    ranger: {
      gddName: 'Xạ Thủ Bóng Đêm',
      role: 'Sát thương tầm xa',
      defaultSprite: 'Forest_Ranger_1',
      hykinSprites: ['Forest_Ranger_1', 'Forest_Ranger_2'],
      note: 'TẠM THỜI: ghép 2 mẫu Forest Ranger 1–2 (Cung) cho Xạ Thủ Bóng Đêm'
    },
    weaver: {
      gddName: 'Pháp Sư Nguyên Tố',
      role: 'Sát thương phép AoE',
      defaultSprite: 'Valkyrie_2',
      hykinSprites: ['Valkyrie_2'],
      note: 'TẠM THỜI: HyKin chưa có sprite Pháp Sư riêng, tạm mượn Valkyrie_2'
    },
    assassin: {
      gddName: 'Thích Khách Hư Không',
      role: 'Dồn sát thương',
      defaultSprite: 'Forest_Ranger_3',
      hykinSprites: ['Forest_Ranger_3'],
      note: 'TẠM THỜI: ghép Forest_Ranger_3 (song đao/đánh gần) cho Thích Khách Hư Không'
    },
    cleric: {
      gddName: 'Tu Sĩ Ánh Sáng',
      role: 'Hồi phục & Hỗ trợ',
      defaultSprite: 'Valkyrie_3',
      hykinSprites: ['Valkyrie_3'],
      note: 'TẠM THỜI: HyKin chưa có sprite Tu Sĩ riêng, tạm mượn Valkyrie_3'
    }
  };

  // Synced with HyKin/game.js CHAR_CONFIG (uses exact GDD class names)
  const CLASS_VISUALS = {
    Valkyrie_1: {
      gddId: 'vanguard',
      name: 'Valkyrie 1 · Hộ Vệ Thép',
      gddClass: 'Hộ Vệ Thép',
      maxHp: 160, dmg: 28, type: 'melee',
      sprite: 'assets/chars/Valkyrie_1.png',
      skills: [
        { key: 'Q', name: 'Khiên Xung Kích', cd: '6s', desc: 'Lao 5m ủi bay quái và làm choáng 1.2s.' },
        { key: 'E', name: 'Tường Thành Bất Hoại', cd: '10s', desc: 'Dựng khiên 4s chặn toàn bộ đạn tầm xa.' },
        { key: 'R', name: 'Gầm Thét Khiêu Khích', cd: '12s', desc: 'Khiêu khích 6m và nhận lá chắn 18% máu tối đa.' },
        { key: 'ULT', name: 'Pháo Đài Bất Diệt', cd: '30s', desc: 'Thánh địa 5m: miễn khống chế, giảm 35% sát thương.' }
      ]
    },
    Valkyrie_2: {
      gddId: 'weaver',
      name: 'Valkyrie 2 · Pháp Sư Nguyên Tố',
      gddClass: 'Pháp Sư Nguyên Tố',
      maxHp: 160, dmg: 30, type: 'melee',
      sprite: 'assets/chars/Valkyrie_2.png',
      skills: [
        { key: 'Q', name: 'Cầu Lửa Bùng Nổ', cd: '5s', desc: 'Nổ bán kính 2.5m, phá ngay tường nứt.' },
        { key: 'E', name: 'Tường Băng Ngăn Cách', cd: '10s', desc: 'Dựng tường băng dài 6m trong 4s.' },
        { key: 'R', name: 'Dịch Chuyển Tức Thời', cd: '12s', desc: 'Tốc biến 3.5m xuyên chướng ngại mỏng.' },
        { key: 'ULT', name: 'Bão Tuyết Vĩnh Cửu', cd: '30s', desc: 'Cuồng phong băng 4s, đóng băng 1.5s.' }
      ]
    },
    Valkyrie_3: {
      gddId: 'cleric',
      name: 'Valkyrie 3 · Tu Sĩ Ánh Sáng',
      gddClass: 'Tu Sĩ Ánh Sáng',
      maxHp: 170, dmg: 32, type: 'melee',
      sprite: 'assets/chars/Valkyrie_3.png',
      skills: [
        { key: 'Q', name: 'Suối Nguồn Hồi Phục', cd: '6s', desc: 'Hồi máu liên tục mỗi 0.5s trong 3s.' },
        { key: 'E', name: 'Xung Chấn Thánh Quang', cd: '9s', desc: 'Hất văng quái 2m và thanh tẩy 1 hiệu ứng xấu.' },
        { key: 'R', name: 'Liên Kết Sinh Mệnh', cd: '12s', desc: 'Tăng 20% tốc chạy và gánh hộ 25% sát thương.' },
        { key: 'ULT', name: 'Thánh Địa Hồi Sinh', cd: '30s', desc: 'Pháp trận 5s hồi máu lớn và hồi sinh đồng đội.' }
      ]
    },
    Forest_Ranger_1: {
      gddId: 'ranger',
      name: 'Ranger 1 · Xạ Thủ Bóng Đêm',
      gddClass: 'Xạ Thủ Bóng Đêm',
      maxHp: 115, dmg: 24, type: 'ranged',
      sprite: 'assets/chars/Forest_Ranger_1.png',
      skills: [
        { key: 'Q', name: 'Mũi Tên Xuyên Phá', cd: '5s', desc: 'Bắn tên năng lượng xuyên mọi kẻ địch.' },
        { key: 'E', name: 'Nhảy Lùi Bắn Bẫy', cd: '9s', desc: 'Lộn ngược 4m và thả bẫy làm chậm 60%.' },
        { key: 'R', name: 'Pháo Sáng Trinh Sát', cd: '14s', desc: 'Lộ Fog of War xuyên tường 8s, giảm 15% giáp địch.' },
        { key: 'ULT', name: 'Mưa Tên Bão Táp', cd: '28s', desc: 'Mưa tên 5.5m gây sát thương liên tục & làm chậm.' }
      ]
    },
    Forest_Ranger_2: {
      gddId: 'ranger',
      name: 'Ranger 2 · Xạ Thủ Bóng Đêm',
      gddClass: 'Xạ Thủ Bóng Đêm',
      maxHp: 115, dmg: 25, type: 'ranged',
      sprite: 'assets/chars/Forest_Ranger_2.png',
      skills: [
        { key: 'Q', name: 'Mũi Tên Xuyên Phá', cd: '5s', desc: 'Bắn tên năng lượng xuyên mọi kẻ địch.' },
        { key: 'E', name: 'Nhảy Lùi Bắn Bẫy', cd: '9s', desc: 'Lộn ngược 4m và thả bẫy làm chậm 60%.' },
        { key: 'R', name: 'Pháo Sáng Trinh Sát', cd: '14s', desc: 'Lộ Fog of War xuyên tường 8s, giảm 15% giáp địch.' },
        { key: 'ULT', name: 'Mưa Tên Bão Táp', cd: '28s', desc: 'Mưa tên 5.5m gây sát thương liên tục & làm chậm.' }
      ]
    },
    Forest_Ranger_3: {
      gddId: 'assassin',
      name: 'Ranger 3 · Thích Khách Hư Không',
      gddClass: 'Thích Khách Hư Không',
      maxHp: 135, dmg: 27, type: 'melee',
      sprite: 'assets/chars/Forest_Ranger_3.png',
      skills: [
        { key: 'Q', name: 'Bước Nhảy Bóng Tối', cd: '6s', desc: 'Lướt ra sau lưng mục tiêu chém chí mạng chảy máu.' },
        { key: 'E', name: 'Bom Khói Ẩn Thân', cd: '12s', desc: 'Tạo màn khói vô hình 3.5s cắt dấu quái.' },
        { key: 'R', name: 'Phi Tiêu Độc', cd: '8s', desc: 'Phóng 3 phi tiêu giảm 50% hồi máu địch.' },
        { key: 'ULT', name: 'Vũ Điệu Tử Thần', cd: '30s', desc: 'Chém liên hoàn 5 nhát, miễn nhiễm sát thương.' }
      ]
    }
  };

  // Pixel-aligned to bg-town-topdown.jpg (2304 x 1296)
  const STATIONS = [
    {
      id: 'portal',
      name: 'Cổng Hư Không (Phía Bắc)',
      shortLabel: 'Cổng Hư Không [E]',
      subtitle: 'Mở theo đợt 5 phút / 60s · Chọn bậc tầng & tổ đội',
      x: 1152,
      y: 225,
      w: 220,
      h: 170,
      minimapColor: '#a855f7',
      isPortal: true,
      npc: null
    },
    {
      id: 'stash',
      name: 'Trạm Gác & Kho Chứa Đồ',
      shortLabel: 'Thợ Kim Hoàn · [E] Nói chuyện',
      subtitle: 'NPC Thợ Kim Hoàn (Jeweler) · Kho 30/200 ô, Dược liệu & Đá quý',
      x: 610,
      y: 410,
      w: 280,
      h: 180,
      minimapColor: '#38bdf8',
      npc: {
        role: 'jeweler',
        sprite: 'assets/npcs/jeweler.png',
        name: 'Alaric · Thợ Kim Hoàn',
        statusIcon: '!',
        actionLabel: 'Mở Kho Chứa Đồ',
        color: '#38bdf8',
        xOffset: 20,
        yOffset: 92,
        quotes: [
          'Ngọc từ Tầng 8 sáng lắm, nhớ cất vào ngăn Đá quý riêng nhé!',
          'Kho Trạm Gác bảo vệ đồ an toàn ngay cả khi ngươi tử trận.'
        ]
      }
    },
    {
      id: 'blacksmith',
      name: 'Lò Rèn Cổ Đại',
      shortLabel: 'Thợ Rèn · [E] Nói chuyện',
      subtitle: 'NPC Thợ Rèn (Blacksmith) · Tháo dỡ Phôi Thép & Cường hóa vũ khí',
      x: 610,
      y: 950,
      w: 280,
      h: 180,
      minimapColor: '#f97316',
      hasForge: true,
      npc: {
        role: 'blacksmith',
        sprite: 'assets/npcs/blacksmith.png',
        name: 'Bram · Thợ Rèn',
        statusIcon: '!',
        actionLabel: 'Mở Lò Rèn Cổ Đại',
        nightPos: { x: 1620, y: 760 },
        color: '#f97316',
        xOffset: 70,
        yOffset: 138,
        quotes: [
          'Phôi Thép từ Tầng 8 cứng lắm đấy!',
          'Mang vũ khí thừa lại đây ta tháo lấy Bột Ma Thuật cho.',
          'Đêm rồi, ta tắt lò sang Quán Rượu làm một vại mật ong!'
        ]
      }
    },
    {
      id: 'sage',
      name: 'Đài Hiền Triết · Sách Kỹ Năng',
      shortLabel: 'Hiền Triết · [E] Nói chuyện',
      subtitle: 'NPC Hiền Triết (Sage) · Sách Ma Pháp & Kỹ năng Q / E / R / ULT',
      x: 345,
      y: 650,
      w: 190,
      h: 170,
      minimapColor: '#c084fc',
      hasMagicBook: true,
      npc: {
        role: 'sage',
        sprite: 'assets/npcs/sage.png',
        name: 'Lyra · Hiền Triết',
        statusIcon: '…',
        actionLabel: 'Mở Sách Ma Pháp',
        color: '#c084fc',
        xOffset: 118,
        yOffset: 26,
        quotes: [
          'Lật mở Sách Ma Pháp để nắm rõ bộ kỹ năng trước khi qua cổng.',
          'Pháp lực Hư Không đang dao động mạnh ở phía Bắc...'
        ]
      }
    },
    {
      id: 'arena',
      name: 'Đấu Trường Tập Luyện',
      shortLabel: 'Chiến Tướng · [E] Nói chuyện',
      subtitle: 'NPC Chiến Tướng (Warlord) · Thử đòn [J / Click] lên bù nhìn rơm',
      x: 1740,
      y: 415,
      w: 360,
      h: 220,
      minimapColor: '#ef4444',
      isArena: true,
      npc: {
        role: 'warlord',
        sprite: 'assets/npcs/warlord.png',
        name: 'Kael · Chiến Tướng',
        statusIcon: '!',
        actionLabel: 'Vào Đấu Trường',
        color: '#ef4444',
        xOffset: -285,
        yOffset: 45,
        quotes: [
          'Thử vung kiếm [J] hoặc [Click] lên bù nhìn rơm trước khi xuống tầng!',
          'Đội hình 4 người cân bằng là chìa khóa vượt Tầng 8–10.'
        ]
      }
    },
    {
      id: 'market',
      name: 'Chợ Đấu Giá (Phí 8%)',
      shortLabel: 'Chợ Đấu Giá · [E] Nói chuyện',
      subtitle: 'Nhà Đấu Giá P2P · Phí sàn 8% · Tiền tệ: Vàng Hầm Ngục',
      x: 1510,
      y: 925,
      w: 220,
      h: 170,
      minimapColor: '#fbbf24',
      minimapGlyph: '$',
      isMarket: true,
      npc: {
        role: 'merchant',
        sprite: 'assets/npcs/townsfolk_merchant.png',
        isFourDirSheet: true,
        nightOnly: true,
        name: 'Vex · Chợ Đen',
        statusIcon: '!',
        actionLabel: 'Mở Chợ Đấu Giá (8%)',
        color: '#fbbf24',
        xOffset: -10,
        yOffset: 72,
        quotes: [
          'Chợ Đen chỉ họp khi màn đêm buông xuống — phí sàn 8%, không mặc cả.',
          'Đặt giá thầu 12h–24h hoặc Mua Đứt đều tính bằng Vàng Hầm Ngục.'
        ]
      }
    },
    {
      id: 'tavern',
      name: 'Quán Rượu Mạo Hiểm',
      shortLabel: 'Quán Rượu · [E] Nói chuyện',
      subtitle: 'Buff 1 món ăn + 1 đồ uống & Đổi nhân vật',
      x: 1790,
      y: 780,
      w: 230,
      h: 180,
      minimapColor: '#22c55e',
      minimapGlyph: 'Q',
      isTavern: true,
      npc: {
        role: 'innkeeper',
        sprite: 'assets/npcs/townsfolk_apothecary.png',
        isFourDirSheet: true,
        name: 'Maren · Chủ Quán',
        statusIcon: '!',
        actionLabel: 'Mở Quán Rượu & Đổi Nhân Vật',
        color: '#22c55e',
        xOffset: -195,
        yOffset: 20,
        quotes: [
          'Làm 1 món ăn + 1 đồ uống buff chỉ số trước khi vào cổng nhé.',
          'Muốn đổi nhân vật khác? Ngồi xuống quán ta đổi giúp ngay!'
        ]
      }
    }
  ];

  // Pixel-aligned to the 3 straw dummies in the Northeast Training Arena
  const TRAINING_DUMMIES = [
    { id: 'dum_1', x: 1850, y: 325, hp: 200, maxHp: 200, shake: 0 },
    { id: 'dum_2', x: 1935, y: 365, hp: 200, maxHp: 200, shake: 0 },
    { id: 'dum_3', x: 1945, y: 460, hp: 200, maxHp: 200, shake: 0 }
  ];

  // Pixel-aligned to the 4 stone braziers surrounding the central well + forge fire
  const BRAZIERS = [
    { x: 955, y: 492 },
    { x: 1348, y: 492 },
    { x: 955, y: 816 },
    { x: 1348, y: 816 },
    { x: 545, y: 985 }
  ];

  const NATURE = [];

  // Solid 2D Obstacle Colliders aligned to bg-town-topdown.jpg (2304 x 1296)
  // Player cannot walk through buildings, well, braziers, arena fences, portal pillars, or dummies!
  const COLLIDERS = [
    // Central Stone Well
    { id: 'well', x: 1086, y: 552, w: 132, h: 158 },

    // 4 Stone Braziers around central plaza
    { id: 'brazier_nw', x: 924, y: 470, w: 62, h: 66 },
    { id: 'brazier_ne', x: 1317, y: 470, w: 62, h: 66 },
    { id: 'brazier_sw', x: 924, y: 792, w: 62, h: 66 },
    { id: 'brazier_se', x: 1317, y: 792, w: 62, h: 66 },

    // North Void Portal Stone Pillars (left & right pillars solid; center arch open)
    { id: 'portal_left', x: 988, y: 120, w: 86, h: 170 },
    { id: 'portal_right', x: 1230, y: 120, w: 86, h: 170 },

    // Northwest Guard Post & Vault + Chests
    { id: 'guard_post', x: 315, y: 195, w: 515, h: 255 },

    // Mid-Left Sage Rune Obelisk Pedestal
    { id: 'sage_obelisk', x: 260, y: 530, w: 170, h: 175 },

    // Southwest Blacksmith Forge + Anvil + Weapon Racks
    { id: 'forge_house', x: 355, y: 780, w: 485, h: 280 },

    // Northeast Training Arena Fences (with an open entrance gap on the west/bottom-left so player can enter!)
    { id: 'arena_fence_top', x: 1500, y: 252, w: 525, h: 42 },
    { id: 'arena_fence_right', x: 1995, y: 252, w: 32, h: 330 },
    { id: 'arena_fence_bottom', x: 1500, y: 545, w: 525, h: 38 },
    { id: 'arena_fence_left_top', x: 1495, y: 252, w: 32, h: 118 },
    // Arena targets & dummies (solid so you swing at them rather than walking through them)
    { id: 'arena_target1', x: 1540, y: 298, w: 140, h: 78 },
    { id: 'dummy_col1', x: 1828, y: 295, w: 46, h: 62 },
    { id: 'dummy_col2', x: 1912, y: 335, w: 46, h: 62 },
    { id: 'dummy_col3', x: 1922, y: 428, w: 46, h: 62 },

    // Southeast Market Stalls & Tavern Building
    { id: 'tavern_house', x: 1650, y: 705, w: 410, h: 330 },
    { id: 'market_stall_top', x: 1475, y: 755, w: 165, h: 155 },
    { id: 'market_stall_bot', x: 1350, y: 985, w: 375, h: 150 }
  ];

  // 3 Wandering Townsfolk with 4-direction sprite sheets patrolling the plaza
  const TOWNSFOLK = [
    {
      id: 'f1', name: 'Lính Gác', sprite: 'assets/npcs/townsfolk_guard.png',
      x: 840, y: 635,
      waypoints: [[840, 635], [1030, 635], [1030, 420], [840, 420]],
      wpIdx: 0, speed: 52, pause: 0, dir: 'right', facing: 1,
      chat: 'Cổng Phía Bắc sắp mở đợt mới!'
    },
    {
      id: 'f2', name: 'Dược Sĩ', sprite: 'assets/npcs/townsfolk_apothecary.png',
      x: 1270, y: 745,
      waypoints: [[1270, 745], [1270, 920], [1040, 920], [1040, 745]],
      wpIdx: 0, speed: 46, pause: 0, dir: 'down', facing: 1,
      chat: 'Nhớ mang thuốc giải độc Tầng 4 nhé.'
    },
    {
      id: 'f3', name: 'Thương Lái', sprite: 'assets/npcs/townsfolk_merchant.png',
      x: 1410, y: 635,
      waypoints: [[1410, 635], [1260, 635], [1260, 440], [1410, 440]],
      wpIdx: 0, speed: 48, pause: 0, dir: 'left', facing: -1,
      chat: 'Phí Nhà Đấu Giá 8% mà đồ bán chạy lắm!'
    }
  ];

  // Interactive Pixel Display Props placed cleanly at all 5 zones (scale = 2x integer, hitbox at base)
  // Coordinates chosen on walkable plaza edges in front of each zone so nothing overlaps awkwardly
  const DISPLAY_PROPS = [
    // 1. Lò Rèn Cổ Đại (Forge 128x96@2x + Weapon Rack 64x32@2x)
    { id: 'prop_forge', key: 'forge', x: 790, y: 980, scale: 2, overheadH: 36, hasForgeFire: true, hasQuenchSteam: true, hitbox: { ox: -105, oy: 12, w: 210, h: 66 } },
    { id: 'prop_weap_rack', key: 'weapon_rack', x: 960, y: 1020, scale: 2, overheadH: 0, hitbox: { ox: -54, oy: 6, w: 108, h: 24 } },

    // 2. Kho Chứa Đồ (Interactive Chest opens when player near + Stash Rack)
    { id: 'prop_stash_chest', key: 'stash_chest_closed', openKey: 'stash_chest_open', x: 750, y: 495, scale: 2, overheadH: 0, isInteractiveChest: true, hitbox: { ox: -22, oy: 2, w: 44, h: 24 } },
    { id: 'prop_stash_rack', key: 'stash_rack', x: 845, y: 490, scale: 2, overheadH: 0, hitbox: { ox: -54, oy: 2, w: 108, h: 26 } },

    // 3. Đài Hiền Triết (Stone Dais + Staff Rack + Animated 6f Magic Book)
    { id: 'prop_sage_dais', key: 'sage_dais', x: 525, y: 695, scale: 2, overheadH: 0, hasMagicBookFx: true, hitbox: { ox: -46, oy: 6, w: 92, h: 42 } },
    { id: 'prop_staff_rack', key: 'staff_rack', x: 615, y: 710, scale: 2, overheadH: 0, hitbox: { ox: -22, oy: 4, w: 44, h: 22 } },

    // 4. Quầy Chợ & Quầy Chợ Đen (96x64@2x with overhead awning that fades to 40% behind!)
    { id: 'prop_market_stall', key: 'market_stall', x: 1410, y: 905, scale: 2, overheadH: 24, hasPotionGlint: true, hitbox: { ox: -82, oy: 10, w: 164, h: 46 } },
    { id: 'prop_blackmarket', key: 'blackmarket_stall', x: 1615, y: 905, scale: 2, overheadH: 24, hasPurpleLantern: true, hitbox: { ox: -82, oy: 10, w: 164, h: 46 } },

    // 5. Quán Rượu Mạo Hiểm (Patio barrels, chalk menu, table & warm lantern)
    { id: 'prop_tavern_patio', key: 'tavern_patio', x: 1550, y: 710, scale: 2, overheadH: 0, hasWarmLantern: true, hitbox: { ox: -82, oy: 6, w: 164, h: 44 } }
  ];

  // ==========================================================================
  // P2: FORMULA-DRIVEN ECONOMY & GDD BALANCE TABLES (Single Source of Truth)
  // ==========================================================================
  const ECONOMY = {
    auctionFeeRate: 0.08, // 8% per GDD
    avgRunIncome: { tier1: 450, tier2: 1150, tier3: 2600 },
    tierBasePower: { 1: 100, 2: 180, 3: 300 },
    rarityConfig: {
      uncommon:  { label: 'Không phổ biến', color: '#22C55E', mult: 1.00, priceMult: 1.0,  affixCount: 1, gemSlots: 0, hasPassive: false, hasActive: false, salvageSteel: 2,  salvageDust: 1 },
      rare:      { label: 'Hiếm',           color: '#3B82F6', mult: 1.30, priceMult: 2.2,  affixCount: 2, gemSlots: 0, hasPassive: false, hasActive: false, salvageSteel: 3,  salvageDust: 2 },
      epic:      { label: 'Sử thi',         color: '#A855F7', mult: 1.65, priceMult: 4.8,  affixCount: 3, gemSlots: 1, hasPassive: false, hasActive: false, salvageSteel: 5,  salvageDust: 4 },
      legendary: { label: 'Truyền thuyết',  color: '#F59E0B', mult: 2.15, priceMult: 12.5, affixCount: 4, gemSlots: 1, hasPassive: true,  hasActive: false, salvageSteel: 9,  salvageDust: 8 },
      mythic:    { label: 'Thần thoại',     color: '#EF4444', mult: 2.75, priceMult: 28.0, affixCount: 4, gemSlots: 1, hasPassive: true,  hasActive: true,  salvageSteel: 15, salvageDust: 14 },
      material:  { label: 'Nguyên liệu',    color: '#94A3B8', mult: 1.00, priceMult: 1.5,  affixCount: 0, gemSlots: 0, hasPassive: false, hasActive: false, salvageSteel: 0,  salvageDust: 0 }
    },
    stashUpgradeCurve: [
      { toCap: 50,  cost: 150 },
      { toCap: 75,  cost: 280 },
      { toCap: 100, cost: 450 },
      { toCap: 125, cost: 700 },
      { toCap: 150, cost: 1050 },
      { toCap: 175, cost: 1500 },
      { toCap: 200, cost: 2100 }
    ]
  };

  function calcItemPower(tier, rarity, level = 1) {
    const base = ECONOMY.tierBasePower[tier] || 100;
    const rc = ECONOMY.rarityConfig[rarity] || ECONOMY.rarityConfig.uncommon;
    return Math.round(base * rc.mult * (1 + (level - 1) * 0.08));
  }

  function calcItemPrice(tier, rarity, level = 1) {
    const base = ECONOMY.tierBasePower[tier] || 100;
    const rc = ECONOMY.rarityConfig[rarity] || ECONOMY.rarityConfig.uncommon;
    return Math.round(60 * (base / 100) * rc.priceMult * (1 + (level - 1) * 0.12));
  }

  // GDD Exact Drop Rates & Party Scaling (Used by guide.html & docs/balance.md)
  const GDD_DROP_RATES = [
    { rarity: 'uncommon',  label: 'Không phổ biến (Lục)', t1: '70.0%', t2: '35.0%', t3: '10.0%' },
    { rarity: 'rare',      label: 'Hiếm (Lam)',           t1: '25.0%', t2: '45.0%', t3: '30.0%' },
    { rarity: 'epic',      label: 'Sử thi (Tím)',         t1: '4.9%',  t2: '17.0%', t3: '40.0%' },
    { rarity: 'legendary', label: 'Truyền thuyết (Cam)',  t1: '0.1%',  t2: '2.9%',  t3: '17.5%' },
    { rarity: 'mythic',    label: 'Thần thoại (Đỏ)',      t1: '0.0%',  t2: '0.1%',  t3: '2.5%' }
  ];

  const GDD_PARTY_BALANCE = [
    { metric: 'Hệ số Máu quái thường', solo: '100% (Chuẩn)', duo: '165%', squad: '240% – 310%' },
    { metric: 'Sát thương quái & Bẫy', solo: '100%', duo: '120%', squad: '145%' },
    { metric: 'Tỷ lệ quái Tinh anh (Elite)', solo: '10%', duo: '25%', squad: '45% (có hào quang)' },
    { metric: 'Gục ngã (Downed)', solo: 'Chết ngay khi hết máu', duo: 'Gục ngã 30s', squad: 'Gục ngã 30s' },
    { metric: 'Hồi sinh (Revive)', solo: 'Không hỗ trợ', duo: 'Cứu trực tiếp (4s) / Tế đàn', squad: 'Cứu trực tiếp (5s) / Tế đàn' },
    { metric: 'Câu đố Địa hình', solo: 'Gạt cần đơn lẻ', duo: 'Bệ áp lực kép (2 người)', squad: '3–4 chốt đồng bộ thời gian' },
    { metric: 'Cổng Thoát hiểm', solo: 'Cổng cá nhân (1 người)', duo: 'Cổng đôi / 2 cổng đơn', squad: 'Cổng lớn hoặc nhiều cổng lẻ' }
  ];

  const INITIAL_EQUIPPED = {
    weapon: {
      id: 'eq_start', name: 'Kiếm Thép Hộ Vệ', type: 'Vũ khí chính', slot: 'weapon',
      icon: 'sword_short', rarity: 'uncommon', tier: 1, level: 1, atk: 28,
      itemPower: calcItemPower(1, 'uncommon', 1),
      value: calcItemPrice(1, 'uncommon', 1),
      affix: '+3% Tốc độ đánh',
      affixes: ['+3% Tốc độ đánh']
    }
  };

  // Initial Stash with formula-computed Item Power, Gold Value & GDD-exact affix counts
  const INITIAL_STASH = {
    capacity: 30,
    maxCapacity: 200,
    upgradeIdx: 0,
    upgradeStep: 20,
    upgradeCost: 150,
    steelIngots: 12,
    magicDust: 8,
    general: [
      { id: 'itm_1', name: 'Kiếm Ngắn Rèn Sắt', type: 'Vũ khí chính', slot: 'weapon', icon: 'sword_short', rarity: 'uncommon', tier: 1, atk: 26, level: 1, itemPower: calcItemPower(1, 'uncommon', 1), value: calcItemPrice(1, 'uncommon', 1), affix: '+4% Tốc độ đánh', affixes: ['+4% Tốc độ đánh'] },
      { id: 'itm_2', name: 'Khiên Lớn Trạm Gác', type: 'Vũ khí phụ', slot: 'weapon', icon: 'shield_tower', rarity: 'rare', tier: 1, atk: 22, level: 2, itemPower: calcItemPower(1, 'rare', 2), value: calcItemPrice(1, 'rare', 2), affix: '+8% Kháng vật lý · -5% Thể lực đỡ', affixes: ['+8% Kháng vật lý', '-5% Thể lực khi đỡ'] },
      { id: 'itm_3', name: 'Trượng Nguyên Tố Tím', type: 'Vũ khí chính', slot: 'weapon', icon: 'staff_elemental', rarity: 'epic', tier: 2, atk: 38, level: 1, itemPower: calcItemPower(2, 'epic', 1), value: calcItemPrice(2, 'epic', 1), affix: '+8% Chí mạng · +12% Sát thương phép · 1 Khe ngọc', affixes: ['+8% Tỷ lệ chí mạng', '+12% Sát thương nguyên tố', '-6% Hồi chiêu kỹ năng', 'Khe khảm ngọc nguyên tố (Trống)'] },
      { id: 'itm_4', name: 'Cung Dài Săn Rừng', type: 'Vũ khí chính', slot: 'weapon', icon: 'bow_long', rarity: 'rare', tier: 2, atk: 32, level: 1, itemPower: calcItemPower(2, 'rare', 1), value: calcItemPrice(2, 'rare', 1), affix: '+10% Tầm bắn · +6% Xuyên giáp', affixes: ['+10% Tầm bắn kỹ năng', '+6% Xuyên giáp mục tiêu'] },
      { id: 'itm_5', name: 'Chùy Gai Phượng Hoàng', type: 'Vũ khí chính', slot: 'weapon', icon: 'mace_spiked', rarity: 'legendary', tier: 2, atk: 48, level: 3, itemPower: calcItemPower(2, 'legendary', 3), value: calcItemPrice(2, 'legendary', 3), affix: 'Nội tại: Khiên Xung Kích để lại vệt lửa', affixes: ['+14% Sát thương vật lý', '+10% Chí mạng', '+12% Kháng lửa', '-8% Thể lực lăn né', 'Khe khảm ngọc (Trống)', 'Nội tại: Khiên Xung Kích để lại vệt lửa 4s'] }
    ],
    potions: [
      { id: 'pot_1', name: 'Bình Máu Hồi Phục', icon: 'potion_hp', qty: 4, desc: 'Hồi 35% sinh lực trong 3s' },
      { id: 'pot_2', name: 'Thuốc Giải Độc Miasma', icon: 'potion_antidote', qty: 2, desc: 'Xóa trạng thái trúng độc' },
      { id: 'pot_3', name: 'Đuốc Chiếu Sáng', icon: 'torch', qty: 3, desc: 'Mở rộng tầm nhìn Fog of War' },
      { id: 'pot_4', name: 'Cuộn Giấy Giải Bùa', icon: 'scroll_dispel', qty: 2, desc: 'Hóa giải ấn nguyền rủa' },
      { id: 'pot_5', name: 'Bom Phá Đá', icon: 'bomb_rock', qty: 2, desc: 'Phá tường ảo mở phòng bí mật' }
    ],
    gems: [
      { id: 'gem_1', name: 'Đá Quý Lam Ngọc', icon: 'gem_ruby', qty: 2, desc: '+5% Sát thương nguyên tố' },
      { id: 'gem_2', name: 'Chìa Khóa Bạc', icon: 'key_silver', qty: 1, desc: 'Mở khóa Bậc Trung cấp (Tầng 4–7)' },
      { id: 'gem_3', name: 'Chìa Khóa Hắc Ngân', icon: 'key_darksilver', qty: 0, desc: 'Rơi từ Boss Tầng 7 (Mở Tầng 8–10)' }
    ]
  };

  const AUCTION_LISTINGS = [
    { id: 'auc_1', name: 'Song Đao Tẩm Độc', type: 'Vũ khí chính', slot: 'weapon', icon: 'daggers_poison', rarity: 'epic', tier: 2, level: 1, atk: 40, itemPower: calcItemPower(2, 'epic', 1), rarityLabel: 'Sử thi', stats: '+14% Chí mạng · Độc +18/s · 1 Khe ngọc', affixes: ['+14% Chí mạng', 'Sát thương độc +18/s', '+6% Tốc độ đánh', 'Khe khảm ngọc (Trống)'], seller: 'VoidKien', duration: '18h', currentBid: 390, buyout: calcItemPrice(2, 'epic', 1) },
    { id: 'auc_2', name: 'Nỏ Đôi Hắc Ngân', type: 'Vũ khí chính', slot: 'weapon', icon: 'crossbow_dual', rarity: 'legendary', tier: 2, level: 1, atk: 54, itemPower: calcItemPower(2, 'legendary', 1), rarityLabel: 'Truyền thuyết', stats: 'Nội tại: Bắn 2 mũi tên xuyên giáp', affixes: ['+16% Xuyên giáp', '+12% Chí mạng', '+10% Tốc chạy', '-8% Hồi chiêu', 'Nội tại: Bắn 2 mũi tên xuyên giáp'], seller: 'ShadowEye', duration: '22h', currentBid: 1080, buyout: calcItemPrice(2, 'legendary', 1) },
    { id: 'auc_3', name: 'Sách Ma Pháp Cổ Đại', type: 'Vũ khí chính', slot: 'weapon', icon: 'book_magic', rarity: 'mythic', tier: 3, level: 1, atk: 72, itemPower: calcItemPower(3, 'mythic', 1), rarityLabel: 'Thần thoại', stats: 'Kích hoạt: Nổ cộng hưởng 3 ấn ngay lập tức', affixes: ['+24% Sát thương phép', '+18% Chí mạng', '-12% Hồi chiêu', '+20% Năng lượng', 'Nội tại: Ấn Ký cộng hưởng lan 3.5m', 'Kích hoạt: Nổ ngay 3 Ấn Ký diện rộng'], seller: 'ArcaneSage', duration: '24h', currentBid: 3900, buyout: calcItemPrice(3, 'mythic', 1) },
    { id: 'auc_4', name: 'Quyền Trượng Thánh Quang', type: 'Vũ khí chính', slot: 'weapon', icon: 'scepter_holy', rarity: 'epic', tier: 2, level: 2, atk: 39, itemPower: calcItemPower(2, 'epic', 2), rarityLabel: 'Sử thi', stats: '+20% Hiệu lực hồi máu · 1 Khe ngọc', affixes: ['+20% Hiệu lực hồi máu', '+10% Tốc độ cứu đồng đội', '+8% Kháng phép', 'Khe khảm ngọc (Trống)'], seller: 'LightCleric', duration: '14h', currentBid: 440, buyout: calcItemPrice(2, 'epic', 2) },
    { id: 'auc_5', name: '10 Phôi Thép Tầng 8', type: 'Nguyên liệu', slot: 'material', icon: 'ingot_steel', rarity: 'material', tier: 3, level: 1, atk: 0, itemPower: 180, rarityLabel: 'Nguyên liệu', stats: 'Cường hóa vũ khí bậc cao', affixes: ['Dùng tại Lò Rèn Cổ Đại'], seller: 'ForgeMaster', duration: '15h', currentBid: 180, buyout: 270 }
  ];

  // Tavern Buffs priced at 6.7% - 10% of Tier 1-3 average run income (450g)
  const TAVERN_MENU = {
    food: [
      { id: 'food_stew', name: 'Hầm Thịt Rừng Khói', effect: '+10% Kháng độc trong 20 phút', price: 35 },
      { id: 'food_bread', name: 'Bánh Mì Nướng Bơ Tỏi', effect: '+12% Thể lực tối đa trong 20 phút', price: 30 },
      { id: 'food_roast', name: 'Sườn Nướng Lò Đá', effect: '+8% Máu tối đa trong 25 phút', price: 45 }
    ],
    drink: [
      { id: 'drink_ale', name: 'Rượu Mật Ong Quán Rượu', effect: '+5% Tốc độ di chuyển trong 20 phút', price: 30 },
      { id: 'drink_tea', name: 'Trà Thảo Mộc Hầm Mộ', effect: '-10% Thời gian niệm Cổng', price: 40 },
      { id: 'drink_elixir', name: 'Rượu Vang Nho Tím', effect: '+8% Tỷ lệ rơi Vàng Hầm Ngục', price: 45 }
    ]
  };

  const PORTAL_TIERS = [
    { id: 'tier1', name: 'Bậc Sơ cấp (Tầng 1 – 3)', reqLevel: 1, reqKey: null, desc: 'Hầm ngục đá ẩm · Niệm cổng 5s · Miễn phí.' },
    { id: 'tier2', name: 'Bậc Trung cấp (Tầng 4 – 7)', reqLevel: 15, reqKey: 'Chìa khóa Bạc', desc: 'Vòng bo Khí Độc sau phút thứ 8.' },
    { id: 'tier3', name: 'Bậc Cao cấp (Tầng 8 – 10)', reqLevel: 30, reqKey: 'Chìa khóa Hắc Ngân', desc: 'Vực dung nham · Rơi đồ Cam & Đỏ.' }
  ];

  // 5 GDD Classes for Landing Carousel & 3-Step Registration
  const SITE_CLASSES = [
    {
      id: 'vanguard',
      hykinChar: 'Valkyrie_1',
      name: 'Hộ Vệ Thép',
      en: 'Vanguard / Ironclad',
      role: 'Đỡ đòn (Tank) · Tuyến đầu',
      weapon: 'Khiên lớn & Chùy gai / Kiếm ngắn',
      sprite: 'assets/chars/Valkyrie_1.png',
      quote: '“Khiên chưa vỡ, đồng đội chưa gục.”',
      skills: [
        { key: 'Q', icon: 'shield_tower', name: 'Khiên Xung Kích', desc: 'Lao 5m theo con trỏ, ủi bay quái và làm choáng kẻ đầu tiên 1.2s.' },
        { key: 'E', icon: 'sword_short', name: 'Tường Thành Bất Hoại', desc: 'Dựng khiên 4s vô hiệu hóa toàn bộ đạn tầm xa từ phía trước.' },
        { key: 'R', icon: 'mace_spiked', name: 'Gầm Thét Khiêu Khích', desc: 'Ép kẻ địch trong 6m tấn công mình 3s, nhận lá chắn 18% máu tối đa.' },
        { key: 'ULT', icon: 'shield_tower', name: 'Pháo Đài Bất Diệt', desc: 'Thánh địa 5m trong 6s: miễn khống chế cứng, giảm 35% sát thương.' }
      ]
    },
    {
      id: 'ranger',
      hykinChar: 'Forest_Ranger_1',
      name: 'Xạ Thủ Bóng Đêm',
      en: 'Shadow Ranger',
      role: 'Sát thương tầm xa · Trinh sát',
      weapon: 'Cung dài chuẩn xác / Nỏ đôi liên thanh',
      sprite: 'assets/chars/Forest_Ranger_1.png',
      quote: '“Mắt ưng xuyên sương mù, mũi tên không bao giờ lạc đích.”',
      skills: [
        { key: 'Q', icon: 'bow_long', name: 'Mũi Tên Xuyên Phá', desc: 'Bắn mũi tên năng lượng xuyên mọi kẻ địch trên đường thẳng.' },
        { key: 'E', icon: 'crossbow_dual', name: 'Nhảy Lùi Bắn Bẫy', desc: 'Lộn ngược 4m và thả bẫy chông làm chậm 60% trong 3s.' },
        { key: 'R', icon: 'torch', name: 'Pháo Sáng Trinh Sát', desc: 'Lộ tầm nhìn xuyên tường trong 8s và giảm 15% giáp kẻ địch.' },
        { key: 'ULT', icon: 'bow_long', name: 'Mưa Tên Bão Táp', desc: 'Mưa tên 5.5m trong 3s, gây sát thương liên tục và làm chậm 30%.' }
      ]
    },
    {
      id: 'weaver',
      hykinChar: 'Valkyrie_2',
      name: 'Pháp Sư Nguyên Tố',
      en: 'Elemental Weaver',
      role: 'Sát thương phép AoE · Địa hình',
      weapon: 'Trượng nguyên tố / Sách ma pháp',
      sprite: 'assets/chars/Valkyrie_2.png',
      quote: '“Ba Ấn Ký tụ hội — cả hành lang hóa tro tàn.”',
      skills: [
        { key: 'Q', icon: 'staff_elemental', name: 'Cầu Lửa Bùng Nổ', desc: 'Nổ bán kính 2.5m, phá ngay tường nứt mà không cần bom phá đá.' },
        { key: 'E', icon: 'book_magic', name: 'Tường Băng Ngăn Cách', desc: 'Dựng tường băng dài 6m trong 4s chắn quái và đạn đạo.' },
        { key: 'R', icon: 'dust_magic', name: 'Dịch Chuyển Tức Thời', desc: 'Tốc biến 3.5m xuyên chướng ngại mỏng và giải làm chậm.' },
        { key: 'ULT', icon: 'book_magic', name: 'Bão Tuyết Vĩnh Cửu', desc: 'Cuồng phong băng 4s; kẻ địch ở trong quá 2s bị Đóng băng 1.5s.' }
      ]
    },
    {
      id: 'assassin',
      hykinChar: 'Forest_Ranger_3',
      name: 'Thích Khách Hư Không',
      en: 'Void Assassin',
      role: 'Dồn sát thương · Mở rương nhanh',
      weapon: 'Song đao tẩm độc',
      sprite: 'assets/chars/Forest_Ranger_3.png',
      quote: '“Mở rương trong chớp mắt, rút lui trước khi bóng tối kịp khép.”',
      skills: [
        { key: 'Q', icon: 'daggers_poison', name: 'Bước Nhảy Bóng Tối', desc: 'Xuất hiện sau lưng mục tiêu 5m, chém chí mạng gây Chảy máu 3s.' },
        { key: 'E', icon: 'bomb_rock', name: 'Bom Khói Ẩn Thân', desc: 'Màn khói 3.5s giúp bản thân Vô hình và ẩn thân đồng đội 1.5s đầu.' },
        { key: 'R', icon: 'potion_antidote', name: 'Phi Tiêu Độc', desc: 'Phóng 3 phi tiêu gây độc và giảm 50% hồi máu trong 5s.' },
        { key: 'ULT', icon: 'daggers_poison', name: 'Vũ Điệu Tử Thần', desc: 'Chém liên hoàn 5 nhát; miễn nhiễm hoàn toàn sát thương & khống chế.' }
      ]
    },
    {
      id: 'cleric',
      hykinChar: 'Valkyrie_3',
      name: 'Tu Sĩ Ánh Sáng',
      en: 'Radiant Cleric',
      role: 'Hồi phục · Thanh tẩy',
      weapon: 'Quyền trượng thánh & Kinh thư cổ',
      sprite: 'assets/chars/Valkyrie_3.png',
      quote: '“Ánh sáng giữ lại mạng sống nơi đáy hầm ngục sâu nhất.”',
      skills: [
        { key: 'Q', icon: 'scepter_holy', name: 'Suối Nguồn Hồi Phục', desc: 'Luồng sáng nối liền đồng đội, hồi máu liên tục mỗi 0.5s trong 3s.' },
        { key: 'E', icon: 'tome_holy', name: 'Xung Chấn Thánh Quang', desc: 'Hất văng quái 2m và thanh tẩy 1 hiệu ứng xấu cho đồng đội.' },
        { key: 'R', icon: 'scroll_dispel', name: 'Liên Kết Sinh Mệnh', desc: 'Tăng 20% tốc chạy đồng đội 5s và gánh hộ 25% sát thương.' },
        { key: 'ULT', icon: 'scepter_holy', name: 'Thánh Địa Hồi Sinh', desc: 'Pháp trận 5s hồi máu lớn và tự động hồi sinh 1 đồng đội vừa gục.' }
      ]
    }
  ];

  // 3 Mock News / Patch Update Articles for Landing Page Section E
  const SITE_NEWS = [
    {
      id: 'news_1',
      date: '11/12/2026',
      tag: 'CẬP NHẬT LỚN',
      title: 'Mở cửa Thị Trấn Hầm Ngục & Chu Kỳ Ngày–Đêm 4 Mùa',
      summary: 'Khám phá Lò Rèn Cổ Đại, Nhà Đấu Giá 8%, Kho Chứa Đồ, Quán Rượu và Đấu Trường Tập Luyện ngay trước Cổng Hư Không.',
      image: 'assets/bg-town-topdown.jpg'
    },
    {
      id: 'news_2',
      date: '08/12/2026',
      tag: 'CÂN BẰNG',
      title: 'Cơ chế Lòng Tham & Tỷ lệ rơi đồ Thần Thoại Tầng 8–10',
      summary: 'Đi tiếp xuống tầng sâu sau khi hạ Boss tăng +35% tỷ lệ rơi trang bị Cam và Đỏ — rủi ro cực đại cho tổ đội bản lĩnh.',
      image: 'assets/bg-welcome-forest.jpg'
    },
    {
      id: 'news_3',
      date: '04/12/2026',
      tag: 'SỰ KIỆN',
      title: 'Giải Đua Rút Lui Hardcore Mùa 1 — Săn Chìa Khóa Hắc Ngân',
      summary: 'Tổ đội 4 người đầu tiên chinh phục Boss Tầng 7 ở chế độ Nghiệt Ngã sẽ khắc tên vĩnh viễn tại Quán Rượu Mạo Hiểm.',
      image: 'assets/bg-armory-street.jpg'
    }
  ];

  // NPC reactive quotes after returning from a dungeon run (?return=extract or ?return=wipe)
  const RETURN_QUOTES = {
    extract: [
      'Ngươi sống sót trở về rồi! Chiến lợi phẩm lần này tỏa sáng rực rỡ đấy!',
      'Cổng Hư Không vừa khép sau lưng ngươi — mau cất đồ Sử thi vào Kho ngay đi.',
      'Một chuyến rút lui hoàn hảo! Nếu có đồ thừa cứ mang qua Lò Rèn tháo lấy Phôi Thép.',
      'Quán Rượu đang truyền tai nhau chiến tích rút lui của ngươi đó!'
    ],
    wipe: [
      'Ngươi vừa thoát chết từ cõi Hư Không về à? Nghỉ ngơi chút đi rồi chuẩn bị lại.',
      'Mất chiến lợi phẩm lần này đừng nản — kiểm tra lại bình máu và buff ở Quán Rượu trước khi xuống lại nhé.',
      'Hầm ngục không khoan nhượng ai cả. Thử tập lại combo ở Đấu Trường rồi hãy vào đợt cổng sau.',
      'Còn giữ được mạng về Thị Trấn là còn cơ hội làm lại. Cần rèn lại vũ khí thì cứ gọi!'
    ]
  };

  return {
    WORLD,
    PORTAL_SCHEDULE,
    TIME_CONFIG,
    SEASONS,
    WEATHER_TYPES,
    ECONOMY,
    calcItemPower,
    calcItemPrice,
    GDD_DROP_RATES,
    GDD_PARTY_BALANCE,
    INITIAL_EQUIPPED,
    CLASS_MAP,
    CLASS_VISUALS,
    SITE_CLASSES,
    SITE_NEWS,
    RETURN_QUOTES,
    STATIONS,
    TRAINING_DUMMIES,
    BRAZIERS,
    NATURE,
    COLLIDERS,
    DISPLAY_PROPS,
    TOWNSFOLK,
    INITIAL_STASH,
    AUCTION_LISTINGS,
    TAVERN_MENU,
    PORTAL_TIERS
  };
})();
