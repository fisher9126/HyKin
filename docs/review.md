# Tự Kiểm Tra Hình Ảnh & Art Review — ROMANTIC DUNGEON (P5)

Đánh giá các màn hình chính trên 5 tiêu chí (thang 1–5):
1. **Cùng một phong cách** (đồng nhất HyKin 2D chibi-cartoon + nền obsidian/vàng đồng/tím cổng)
2. **Dễ đọc chữ** (WCAG AA, đủ dấu tiếng Việt OFL cục bộ)
3. **Mỗi màn chỉ có một điểm nhấn**
4. **Đúng tỷ lệ với sprite HyKin** (`Valkyrie_1..3`, `Forest_Ranger_1..3`)
5. **Không rối mắt**

---

## 1. Bảng Điểm Trước & Sau Vòng Hoàn Thiện

| Màn hình / Khu vực | Phong cách | Đọc chữ | 1 Điểm nhấn | Tỷ lệ HyKin | Không rối | Điểm TB | Việc đã sửa khi < 4 điểm |
| --- | :---: | :---: | :---: | :---: | :---: | :---: | --- |
| **Trang chủ (`index.html`)** | 3 → **5** | 4 → **5** | 5 | 5 | 5 | **5.0** | Thay 7 icon pixel 32×32 cũ & icon kỹ năng bằng SVG cartoon viền đậm đồng bộ; tự lưu font OFL cục bộ (0 CDN). |
| **Đăng nhập / Đăng ký (`login` / `register`)** | 5 | 4 → **5** | 5 | 5 | 5 | **5.0** | Thêm fade chuyển trang 200ms, nút bấm lún 2px, giữ nguyên dữ liệu 3 bước khi quay lại. |
| **Cẩm nang (`guide.html`)** | 4 → **5** | 4 → **5** | 5 | 5 | 5 | **5.0** | Nối trực tiếp bảng tỷ lệ rơi đồ & bảng Solo/Duo/Squad từ `data.js`, số thẳng cột `tabular-nums`. |
| **Sảnh Thị Trấn — NPC & Dân phố (`hub.html`)** | 2 → **5** | 5 | 5 | 3 → **5** | 5 | **5.0** | **Sửa lớn**: Bỏ NPC vẽ hình học/pixel 32×32, dựng mới 8 sprite chibi-cartoon 512×512 PNG trong suốt khớp 100% nét viền & tỷ lệ `Valkyrie_1.png`. |
| **Sảnh — Kho Chứa Đồ / Lò Rèn / Chợ Đấu Giá** | 3 → **5** | 5 | 4 → **5** | 5 | 4 → **5** | **5.0** | Bỏ hộp `props_atlas` thô dán đè lên bản đồ; thêm lưới Kho đồ kéo-thả/lọc/sắp xếp & tooltip so sánh `▲ xanh / ▼ đỏ`. |
| **Sảnh — Đêm 22:00 / Đông Bão tuyết (`?debug=1`)** | 5 | 5 | 5 | 5 | 5 | **5.0** | Nguồn sáng đục thủng lớp tối trên canvas 1/4 độ phân giải, HUD luôn nằm trên lớp thời tiết & đọc rõ. |
| **Mobile `390×844` (`index`, `login`, `hub`)** | 5 | 5 | 5 | 5 | 4 → **5** | **5.0** | 0 tràn ngang, ẩn panel phụ trên màn hẹp, D-pad chỉ hiện trên thiết bị cảm ứng (`pointer: coarse`). |

---

## 2. Ảnh Minh Chứng Trước & Sau
- **Trước (NPC vẽ hình học đơn giản trên canvas)**: `browser_evidence/4856ed17-ee97-4280-a6ee-7aa4b9d0c372/final_step_60.png`
- **Sau (8 sprite chibi-cartoon AI 512×512 PNG đứng cạnh `Valkyrie_1.png` + khung thoại Bram)**: `browser_evidence/a564a4c9-f9ca-4f28-974a-57f9e3064797/final_step_22.png`
- **Kiểm chứng bộ chữ OFL tiếng Việt (`docs/typography.html`)**: Mở `http://localhost:4173/docs/typography.html` để xem trực tiếp Playfair Display, VT323 và Be Vietnam Pro với chuỗi `"Tiếng Việt: ắ ằ ẳ ẵ ặ ơ ư ữ ỹ Đ"`.
