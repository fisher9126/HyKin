# TASKS.md — Hàng đợi Tác vụ Romantic Dungeon

- [x] **TÁC VỤ 1 (HOÀN THÀNH): SỬA NHANH `hub.html`**
  1. Sửa đồng hồ Cổng chạy ngay theo `Date.now()` (`Mở sau MM:SS` / `ĐANG MỞ 00:SS`), không bao giờ hiện `--:--`.
  2. Bỏ thanh HP/STA và bỏ cơ chế lướt Shift; HUD trên trái hiện avatar, tên, cấp, lớp GDD, chế độ Standard/Hardcore.
  3. Bỏ thanh Đổi Nhân Vật khỏi HUD, chuyển vào Quán Rượu (`[Đổi nhân vật]`).
  4. Bảng phím tắt chỉ hiện lần chơi đầu (`localStorage`), sau đó thu thành nút `?`; xóa dòng Shift.
  5. Minimap đủ 7 điểm (Cổng, Kho Chứa Đồ, Lò Rèn, Đài Hiền Triết, Đấu Trường, Chợ Đấu Giá, Quán Rượu) có ký hiệu riêng.
  6. D-pad chỉ hiện trên `pointer: coarse` (ẩn trên desktop).
  7. Tạo `CLASS_MAP` trong `data.js` (5 lớp GDD ↔ 6 sprite HyKin, ghi chú TẠM THỜI, bỏ nhãn "Cận chiến" tự đặt).

- [x] **TÁC VỤ 2 (HOÀN THÀNH): NPC ngang tầm nhân vật chính + Hệ thống Thời gian – Mùa – Thời tiết (`hub.html`)**
  - NPC đồng bộ phong cách 2D chibi-cartoon viền đậm cùng hệ nhân vật HyKin (`idle`, `walk` 4 hướng, `work`, `talk`), tên + chức danh, icon trạng thái `!` / `…`, khung thoại đáy màn hình có chữ chạy, 3 lựa chọn & phản ứng theo kết quả trận (`?return=extract` / `?return=wipe`).
  - Chu kỳ Ngày–Đêm (24 phút/ngày, nguồn sáng thật ban đêm đục thủng lớp tối, lịch NPC theo giờ — Bram sang Quán Rượu ban đêm, Vex Chợ Đen chỉ xuất hiện ban đêm, đồng hồ ngày/đêm trên HUD).
  - 4 Mùa (Xuân/Hè/Thu/Đông) & Thời tiết (Quang/Mây/Mưa/Bão/Tuyết/Bão tuyết, dân phố tự trú mưa/trú đêm tại Quán Rượu), pool ≤ 360 hạt, bảng `?debug=1` chỉnh giờ/mùa/thời tiết/×10/tua cổng/hitbox.
  - Đồng nhất toàn bộ icon 2D cartoon trên cả trang chủ `index.html` và thị trấn `hub.html`, loại bỏ hitbox ẩn `DISPLAY_PROPS` và tối ưu vẽ minimap.

- [x] **NGHIÊN CỨU UX (`docs/research.md`)**: Ghi 2–3 bài học UX từ Moonlighter, Dark and Darker / Tarkov, Hades / Gungeon, Stardew Valley, Diablo / PoE (tối đa 1 trang).
- [x] **P1 — HỆ THỐNG CHỮ (TYPOGRAPHY)**: Tải tối đa 3 font OFL về `assets/fonts/` (không gọi CDN ngoài), kiểm chứng đủ dấu tiếng Việt `"Tiếng Việt: ắ ằ ẳ ẵ ặ ơ ư ữ ỹ Đ"`, khai báo thang `--fs-*` & `tabular-nums`, xuất `docs/typography.html`, cập nhật `assets/CREDITS.md`.
- [x] **P2 — SỐ LIỆU & CÂN BẰNG KINH TẾ**: Công thức chỉ số theo `CHAR_CONFIG` HyKin, Item Power, kinh tế vàng/tháo dỡ/nâng Kho 30→200 ô/buff Quán Rượu/phí 8%, viết `docs/balance.md`, tooltip vật phẩm so sánh ▲ xanh / ▼ đỏ.
- [x] **P3 — HOÀN THIỆN TRANG NGOÀI GAME**: Cẩm nang (`guide.html`) render động từ `data.js`, micro-interaction nút/ô nhập/chuyển trang fade 200ms, rà soát hình ảnh nghệ thuật trang login/register.
- [x] **P4 — HOÀN THIỆN SẢNH (`hub.html`)**: Game feel (gia tốc/giảm tốc, camera lerp + deadzone, hạt vàng bay về HUD + số vàng chạy), Kho đồ kéo-thả/lọc/sắp xếp kiểu Tarkov, màn kết quả `?return=extract`/`wipe` đếm số lên từ 0, âm thanh tổng hợp/CC0 có thanh chỉnh âm lượng riêng.
- [x] **P5 — TỰ KIỂM TRA HÌNH ẢNH (`docs/review.md`)**: Chụp màn hình các trang & khu hub (desktop/mobile, sáng/đêm/mưa/đông), chấm 5 tiêu chí 1–5 điểm, sửa mục < 4 điểm và ghi trước/sau.
- [x] **P6 — TỐI ƯU & BÀN GIAO**: Kiểm tra FPS, thời gian tải < 2s (1321 ms), WCAG AA, điều hướng bàn phím, `prefers-reduced-motion`, cập nhật `README.md`.
