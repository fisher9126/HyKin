# Cân Bằng Số Liệu & Kinh Tế — ROMANTIC DUNGEON (P2)

Mọi chỉ số trong [data.js](../data.js) được tính từ công thức thống nhất, đồng bộ trực tiếp với `CHAR_CONFIG` của dự án HyKin và các thông số đã chốt trong GDD.

---

## 1. Mốc Chỉ Số Nhân Vật (Đồng bộ `CHAR_CONFIG` HyKin)
| Sprite HyKin | Lớp GDD (ánh xạ tạm thời) | Máu tối đa (`maxHp`) | Sát thương cơ bản (`dmg`) |
| --- | --- | ---: | ---: |
| `Valkyrie_1` | Hộ Vệ Thép | 160 | 28 |
| `Valkyrie_2` | Pháp Sư Nguyên Tố | 160 | 30 |
| `Valkyrie_3` | Tu Sĩ Ánh Sáng | 150 | 26 |
| `Forest_Ranger_1` | Xạ Thủ Bóng Đêm | 120 | 24 |
| `Forest_Ranger_2` | Xạ Thủ Bóng Đêm | 120 | 26 |
| `Forest_Ranger_3` | Thích Khách Hư Không | 130 | 32 |

---

## 2. Công Thức Vật Phẩm (Item Power & Giá Vàng)
- **Mốc bậc tầng (`tierBase`)**: Sơ cấp T1–3 = `100` · Trung cấp T4–7 = `180` · Cao cấp T8–10 = `300`.
- **Item Power**: `round(tierBase × rarityMult × (1 + (level - 1) × 0.08))`
- **Giá trị chuẩn (Vàng)**: `round(60 × (tierBase / 100) × priceMult × (1 + (level - 1) × 0.12))`

| Phẩm cấp | Hệ số IP | Hệ số giá | Số dòng GDD | Tháo dỡ (Thép / Bột) | Giá T1–3 (Lv1) | Giá T4–7 (Lv1) | Giá T8–10 (Lv1) |
| --- | ---: | ---: | --- | :---: | ---: | ---: | ---: |
| **Uncommon (Lục)** | 1.00× | 1.0× | 1 dòng | 2 / 1 | 60g | 108g | 180g |
| **Rare (Lam)** | 1.30× | 2.2× | 2 dòng | 3 / 2 | 132g | 238g | 396g |
| **Epic (Tím)** | 1.65× | 4.8× | 3 dòng + 1 khe ngọc | 5 / 4 | 288g | 518g | 864g |
| **Legendary (Cam)** | 2.15× | 12.5× | 4 dòng + 1 Nội tại | 9 / 8 | 750g | 1,350g | 2,250g |
| **Mythic (Đỏ)** | 2.75× | 28.0× | 4 dòng + Nội tại + Kích hoạt | 15 / 14 | 1,680g | 3,024g | 5,040g |

*Giá Legendary (1,350g–2,250g) và Mythic (5,040g) phản ánh trực tiếp tỷ lệ rơi cực hiếm 0.1% / 2.9% / 17.5% (Cam) và 0.0% / 0.1% / 2.5% (Đỏ) trong GDD.*

---

## 3. Đường Cong Nâng Cấp Kho Chứa Đồ (30 → 200 ô, 7 mốc)
| Mốc mở rộng | 30 → 50 | 50 → 75 | 75 → 100 | 100 → 125 | 125 → 150 | 150 → 175 | 175 → 200 | Tổng |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **Chi phí (Vàng)** | 150g | 280g | 450g | 700g | 1,050g | 1,500g | 2,100g | **6,230g** |

---

## 4. Mô Phỏng Kinh Tế (Kiểm Chứng Độ Cân Bằng)
- **Thu nhập trung bình 1 chuyến rút lui thành công**:
  - Bậc Sơ cấp (Tầng 1–3): **~450 Vàng** (vàng nhặt + bán/tháo đồ Lục/Lam).
  - Bậc Trung cấp (Tầng 4–7): **~1,150 Vàng**.
  - Bậc Cao cấp (Tầng 8–10): **~2,600 Vàng**.
- **Chi phí Buff Quán Rượu mỗi chuyến**:
  - 1 món ăn (`30–45g`) + 1 đồ uống (`30–45g`) = **60–90g**, mỗi món chiếm đúng **6.7%–10%** thu nhập trung bình chuyến Sơ cấp (`450g`). Người chơi luôn đủ khả năng ăn buff trước khi vào cổng mà không bị cạn vàng.
- **Số chuyến cần để lên Kho 100 ô**:
  - Tổng chi phí 30 → 100 ô = `150 + 280 + 450 = 880 Vàng`.
  - Sau khi trừ 1–2 lần mua buff (~140g), người chơi cần **~2–3 chuyến Sơ cấp rút lui thành công** để đạt Kho 100 ô (không quá dễ trong 1 trận, cũng không gây nản).
  - Để đạt tối đa 200 ô (`6,230g`), cần **~6–8 chuyến Trung/Cao cấp** kết hợp bán đồ Sử thi trên Nhà Đấu Giá (**phí sàn 8%** giữ ổn định lạm phát vàng).
