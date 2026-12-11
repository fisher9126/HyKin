# GEMINI.md – LUẬT DỰ ÁN ROMANTIC DUNGEON

> ĐỌC TOÀN BỘ FILE NÀY TRƯỚC MỖI TÁC VỤ. Nếu yêu cầu mới mâu thuẫn với file này, DỪNG LẠI VÀ HỎI, không tự chọn.

## 0. Nguồn sự thật (thứ tự ưu tiên)
1. File này (GEMINI.md).
2. TASKS.md: tác vụ đang làm.
3. GDD: https://docs.google.com/document/d/1oZU1YiIwN0k5OwWeO1-euyQ2KuYVtc78Xno11A0FyAU
4. Dự án HyKin (phần đánh quái): https://github.com/fisher9126/HyKin

## 1. Quy trình làm việc (bắt buộc)
- Mỗi lần chỉ làm MỘT tác vụ trong TASKS.md. Không gộp tác vụ, không làm trước tác vụ chưa tới lượt.
- Nếu có tin nhắn mới đến khi đang làm: ghi nó vào cuối TASKS.md, làm xong tác vụ hiện tại rồi mới xét tới.
- Trước khi sửa: đọc các file liên quan và ghi ra 3–5 dòng "Sẽ sửa gì / Không đụng vào gì".
- Không xóa hoặc viết lại tính năng đã chốt ở mục 3 trừ khi tác vụ yêu cầu rõ ràng.
- Sau khi sửa: chạy hết CHECKLIST ở mục 7, rồi báo cáo theo mẫu ở mục 8.

## 2. Cấu trúc file
- index.html, login.html, register.html, forgot.html, guide.html, policy.html, privacy.html
- hub.html + hub.js + hub.css, loading.html
- styles.css, site.js, app.js, data.js
- assets/chars, npcs, props, icons, fx, tiles, CREDITS.md

## 3. Quyết định ĐÃ CHỐT
- Pixel art top-down 3/4, imageSmoothingEnabled = false, phóng bội số nguyên, hệ màu HyKin (#0b0d12, #161b22, #30363d, #d97706/#fbbf24, #7b4dff).
- Không emoji trong HUD/cảnh game. Không popup cho đăng nhập/đăng ký.
- Thị trấn an toàn: WASD + E, KHÔNG HP/STA, KHÔNG Shift, KHÔNG thanh đổi nhân vật trên HUD (đổi trong Quán Rượu), bảng phím tắt lần đầu rồi thu thành "?", D-pad chỉ trên pointer: coarse.
- 7 điểm trên bản đồ & minimap: Cổng Hư Không, Kho Chứa Đồ, Lò Rèn Cổ Đại, Đài Hiền Triết, Đấu Trường, Chợ Đấu Giá (8%), Quán Rượu.
- Đồng hồ Cổng chạy theo Date.now(), không bao giờ hiện "--:--".
- Mọi công cụ debug chỉ hiện khi ?debug=1.
