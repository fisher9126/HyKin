# Nghiên Cứu UX & Game Feel — ROMANTIC DUNGEON

Tài liệu chắt lọc các nguyên tắc UX cốt lõi (không sao chép tài sản hay bố cục) để nâng chất lượng sảnh thị trấn, hệ thống kinh tế và vòng lặp extraction của **Romantic Dungeon**.

---

## 1. Moonlighter (Thị trấn + Cửa hàng + Hầm ngục)
- **Tách nhịp ngày – đêm rõ rệt giữa chuẩn bị & mạo hiểm**:
  - *Áp dụng*: `hub.html` (chu kỳ 24 phút/ngày, Thợ Rèn nghỉ về Quán Rượu ban đêm, Chợ Đen Vex chỉ mở sau 19:30).
  - *Lý do hợp GDD*: Tạo cảm giác thị trấn đang sống, khuyến khích người chơi canh thời điểm giao dịch Chợ Đen trước khi vào đợt cổng Hư Không.
- **Hiển thị giá trị vật phẩm tức thì qua khung phẩm cấp & biểu tượng vàng**:
  - *Áp dụng*: Modal Kho Chứa Đồ, Nhà Đấu Giá 8% và Lò Rèn (`hub.js`).
  - *Lý do hợp GDD*: Giúp người chơi quyết định nhanh giữa *tháo dỡ lấy Phôi Thép/Bột Ma Thuật* hay *niêm yết đấu giá*.

## 2. Dark and Darker & Escape from Tarkov (Extraction Stash & Rủi ro)
- **Kho đồ lưới trực quan có sắp xếp & lọc phẩm cấp**:
  - *Áp dụng*: Modal Kho Chứa Đồ (`hub.html`), hỗ trợ kéo thả sắp xếp ô, lọc theo phẩm cấp (Lục/Lam/Tím/Cam/Đỏ) và 2 ngăn riêng Bình dược liệu / Đá quý.
  - *Lý do hợp GDD*: Phản ánh trực tiếp tính năng nâng cấp Kho 30 → 200 ô trong GDD và giảm thao tác rối khi chuẩn bị trang bị trước trận.
- **Màn tổng kết kết quả trận rõ giá trị được / mất**:
  - *Áp dụng*: Màn `?return=extract` (đếm tổng vàng & liệt kê vật phẩm mang về bay vào Kho) và `?return=wipe` (phân tách rõ luật Standard giữ đồ gốc vs Hardcore mất cả trang bị mang vào).
  - *Lý do hợp GDD*: Nhấn mạnh bản chất rủi ro cao (High-Stakes Extraction) ở Giai đoạn 4 của GDD.

## 3. Hades & Enter the Gungeon (Nhịp quay về Sảnh & NPC phản ứng)
- **NPC nhớ kết quả trận vừa chơi và không lặp lại câu thoại cũ**:
  - *Áp dụng*: Khung thoại đáy màn hình `#dialogueBox` đọc `rd_last_run_result` (`extract`/`wipe`) để đổi lời thoại của Bram, Alaric, Lyra, Kael, Maren, Vex.
  - *Lý do hợp GDD*: Giảm cảm giác hụt hẫng sau khi tử trận (Wipe) và biến Thị Trấn thành nơi neo cảm xúc giữa các lượt chạy.
- **Khu thử vũ khí ngay cạnh cổng vào trận**:
  - *Áp dụng*: Đấu Trường Tập Luyện với Chiến Tướng Kael & bảng đo DPS 10 giây trực tiếp trên bù nhìn rơm trước khi bước lên 4 ô Sẵn sàng Cổng Hư Không.
  - *Lý do hợp GDD*: Cho phép kiểm thử sát thương từng lớp nhân vật (chuẩn `CHAR_CONFIG` HyKin) ngay trong vùng an toàn.

## 4. Stardew Valley (Lịch NPC, Ngày–Đêm & 4 Mùa)
- **Lịch sinh hoạt & phản ứng thời tiết của NPC / dân phố**:
  - *Áp dụng*: `hub.js` — ban ngày làm việc tại quầy, ban đêm Thợ Rèn sang Quán Rượu, dân phố tự trú mưa/tuyết dưới mái hiên.
  - *Lý do hợp GDD*: Tăng chiều sâu thế giới trung cổ mà không cần thêm HUD phức tạp hay tiêu tốn hiệu năng.
- **Đổi không khí 4 Mùa bằng bảng màu & hạt hiệu ứng nhẹ**:
  - *Áp dụng*: `SEASONS` & `WEATHER_TYPES` trong `data.js` (cánh hoa Xuân, đom đóm Hè, lá rơi Thu, tuyết & dấu chân Đông) kết hợp pool hạt cố định ≤ 360 hạt.
  - *Lý do hợp GDD*: Giữ tốc độ khung hình mượt trong khi tạo lý do quay lại sảnh mỗi ngày.

## 5. Diablo & Path of Exile (Phẩm cấp, Tooltip & So sánh chỉ số)
- **Mã màu phẩm cấp nhất quán toàn hệ thống**:
  - *Áp dụng*: `styles.css`, `hub.css`, `data.js` — Uncommon `#22C55E`, Rare `#3B82F6`, Epic `#A855F7`, Legendary `#F59E0B`, Mythic `#EF4444` (đúng 5 phẩm cấp GDD).
  - *Lý do hợp GDD*: Người chơi nhận diện độ hiếm chỉ trong 0.2 giây dù đang ở Kho đồ, Chợ Đấu Giá hay trang Cẩm nang.
- **Tooltip có Item Power & so sánh ▲ xanh / ▼ đỏ với món đang mang**:
  - *Áp dụng*: Hover/focus mọi vật phẩm trong Kho đồ, Lò Rèn và Chợ Đấu Giá (`hub.js`).
  - *Lý do hợp GDD*: Giúp người chơi cân đo nâng cấp trang bị có căn cứ số học thay vì phỏng đoán.
