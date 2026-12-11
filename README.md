# ROMANTIC DUNGEON — 2D Extraction Dungeon Crawler (Web & Town Hub)

Giao diện trang web giới thiệu, hệ thống đăng nhập/đăng ký 3 bước và **Thị Trấn Hầm Ngục (Safe-Zone Town Hub)** bằng **HTML + CSS + JavaScript thuần & Canvas 2D** (không thư viện ngoài, không CDN ngoài), đồng bộ mỹ thuật với dự án chiến đấu [HyKin](https://github.com/fisher9126/HyKin).

---

## 1. Cách Chạy Local
```bash
python3 -m http.server 4173 --directory /Users/nguyenthekien/Downloads/GymAi/romantic-dungeon
open -a "Dia" http://localhost:4173/
```
- **Tài khoản mẫu**: `kienthichkhach` / `Dungeon@2026`
- **Chế độ Debug Thị Trấn**: `http://localhost:4173/hub.html?debug=1` (hiện hitbox, FPS, thanh giờ 0–24h, chọn 4 mùa, 6 thời tiết, tua nhanh ×10, tua Cổng `-12s`).
- **Kiểm thử màn kết quả trận**: `http://localhost:4173/hub.html?return=extract` và `http://localhost:4173/hub.html?return=wipe`
- **Xem bảng chữ cục bộ (P1)**: `http://localhost:4173/docs/typography.html`

---

## 2. Cấu Trúc Thư Mục
```
romantic-dungeon/
├── index.html          # Trang chủ giới thiệu game (Hero, 3 trụ cột, 5 lớp, 4 bước, Tin tức)
├── login.html          # Đăng nhập riêng (chia đôi 55/45)
├── register.html       # Đăng ký 3 bước (Tài khoản → Nhân vật & Chế độ → Xác nhận 13+)
├── forgot.html         # Quên mật khẩu 2 bước
├── guide.html          # Cẩm nang GDD render động từ data.js
├── policy.html         # Chính sách & Điều khoản
├── privacy.html        # Quyền riêng tư
├── hub.html            # Sảnh Thị Trấn 2D (yêu cầu đăng nhập)
├── loading.html        # Màn chuyển cảnh vào Hầm Ngục HyKin
├── fonts.css           # @font-face cục bộ (Playfair Display, VT323, Be Vietnam Pro — OFL)
├── styles.css          # Design system dùng chung (hệ màu HyKin, thang --fs-*, micro-interactions)
├── hub.css             # Giao diện HUD, Minimap, Khung thoại NPC, Kho đồ & Tooltip
├── data.js             # NGUỒN DỮ LIỆU DUY NHẤT (map, hitbox, NPC, công thức kinh tế, CLASS_MAP)
├── site.js             # Header/Footer dùng chung, Landing, Auth & bảng động Cẩm nang
├── app.js              # Logic xác thực & lưu trữ tài khoản (localStorage/sessionStorage)
├── hub.js              # Engine Thị Trấn Canvas 2D (va chạm trượt, Y-sort, Ngày–Đêm, Mùa, Thời tiết)
├── docs/
│   ├── research.md     # Nghiên cứu UX từ Moonlighter, Tarkov, Hades, Stardew Valley, Diablo/PoE
│   ├── balance.md      # Công thức chỉ số, Item Power, kinh tế vàng & mô phỏng nâng Kho
│   ├── typography.html # Trang xem trước 3 font OFL cục bộ & chuỗi tiếng Việt mẫu
│   └── review.md       # Đánh giá hình ảnh 5 tiêu chí trước & sau vòng hoàn thiện
└── assets/
    ├── chars/          # 6 sprite HyKin (Valkyrie_1..3, Forest_Ranger_1..3)
    ├── npcs/           # 8 sprite chibi-cartoon 512×512 PNG nền trong suốt
    ├── fonts/          # 18 tệp .woff2 lưu cục bộ (0 CDN ngoài)
    └── CREDITS.md      # Nguồn & giấy phép mọi tài nguyên
```

---

## 3. Cách Thêm NPC hoặc Vật Phẩm Mới (Qua `data.js`)

### Thêm NPC / Trạm mới
1. Đặt ảnh sprite nền trong suốt vào `assets/npcs/npc_<role>.png` (512×512 PNG, chân ở `y=445`).
2. Thêm `<role>` vào danh sách preload `npcSprites` đầu file `hub.js`.
3. Khai báo 1 object mới trong mảng `STATIONS` của `data.js`:
   ```js
   {
     id: 'alchemist', name: 'Tiệm Giả Kim', shortLabel: 'Giả Kim · [E] Nói chuyện',
     subtitle: 'Pha chế thuốc giải độc & bình máu',
     x: 1152, y: 940, w: 180, h: 140, minimapColor: '#22c55e',
     npc: {
       role: 'apothecary', name: 'Mira · Giả Kim', statusIcon: '!',
       actionLabel: 'Mở Tiệm Giả Kim', xOffset: 0, yOffset: 64,
       quotes: ['Mang thảo dược Tầng 4 về đây ta pha thuốc cho!']
     }
   }
   ```

### Thêm Vật Phẩm mới (Tự động tính Item Power & Giá Vàng)
Thêm phần tử vào `INITIAL_STASH.general` hoặc `AUCTION_LISTINGS` trong `data.js` bằng 2 hàm chuẩn:
```js
{
  id: 'itm_new', name: 'Kiếm Hư Không', type: 'Vũ khí chính', slot: 'weapon',
  icon: 'sword_short', rarity: 'epic', tier: 2, level: 1, atk: 42,
  itemPower: calcItemPower(2, 'epic', 1),
  value: calcItemPrice(2, 'epic', 1),
  affixes: ['+10% Chí mạng', '+12% Xuyên giáp', '-6% Hồi chiêu', 'Khe khảm ngọc (Trống)']
}
```
Tooltip so sánh `▲ xanh / ▼ đỏ`, bộ lọc phẩm cấp, kéo-thả Kho đồ và công thức tháo dỡ Lò Rèn sẽ tự động nhận diện vật phẩm mới mà không cần sửa `hub.js`.
