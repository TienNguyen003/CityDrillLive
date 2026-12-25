# Thiết lập Overlay cho OBS / TikTok LIVE Studio

Overlay là trang web trong suốt, tỉ lệ thiết kế **1920×1080**, không có điều hướng hay nút quản trị. Mỗi game có một route riêng:

| Game | Route |
| --- | --- |
| Vietnam Battle | `/overlay/battle` |
| Deep Drill | `/overlay/drill` |

---

## 1. Chuẩn bị

1. Máy chủ đang chạy (`npm run dev` hoặc bản production).
2. Đăng nhập quản trị tại `/admin`.
3. Vào **Quản lý overlay** để lấy URL đã kèm token, hoặc tự ghép:
   ```
   http://localhost:5173/overlay/battle?token=<OVERLAY_TOKEN>
   ```
   Token mặc định khi phát triển là `overlay-demo-token` (đổi trong `.env` hoặc nút **Tạo token mới**).
4. Nếu OBS chạy trên **máy khác** hoặc phát trực tiếp qua Internet, dùng URL đã triển khai HTTPS thay vì `localhost`.

> Token overlay chỉ cho phép **đọc** trạng thái game. Nó không cấp quyền quản trị và không chứa thông tin đăng nhập.

---

## 2. Thêm Browser Source trong OBS

1. Scene → nguồn **+** → **Browser**.
2. Đặt tên (ví dụ `VLG - Battle Overlay`).
3. Dán URL overlay (đã kèm token).
4. Kích thước: **Width 1920**, **Height 1080**.
5. **Không** đặt "Custom CSS" nền - trang đã trong suốt. Nếu muốn chắc chắn, thêm:
   ```css
   body { background: transparent !important; }
   ```
6. Tick **Shutdown source when not visible** (giảm CPU) và **Refresh browser when scene becomes active** nếu cần.
7. Nhấn **OK**, kéo nguồn phủ toàn khung hình.
8. Sau khi đổi token/theme/cấu hình: chuột phải nguồn → **Refresh cache of current page**.

### Kích thước và tỉ lệ
- Giữ 1920×1080 để khớp thiết kế. Nếu canvas stream là 1280×720, Browser Source vẫn đặt 1920×1080 rồi scale nguồn xuống 0.667, hoặc dùng tham số `scale` trong URL.
- Không dùng "Fit to screen" cho overlay nếu muốn giữ đúng vị trí các panel.

---

## 3. TikTok LIVE Studio

Các bản TikTok LIVE Studio có hỗ trợ **Browser Source / Nguồn trình duyệt** thao tác tương tự OBS:

1. Thêm nguồn → chọn nguồn trình duyệt/web.
2. Dán URL overlay, đặt 1920×1080.
3. Đảm bảo nền trong suốt (không chọn ảnh nền).
4. Sắp nguồn overlay nằm trên nguồn camera/game.

Giao diện và tên mục có thể khác theo phiên bản TikTok LIVE Studio - nếu bản của bạn không có Browser Source, hãy dùng OBS hỗ trợ Virtual Camera hoặc chạy overlay như một cửa sổ trình duyệt riêng và capture cửa sổ đó.

---

## 4. Tham số URL

Có thể nối thêm bằng `&`:

| Tham số | Giá trị | Mặc định | Ghi chú |
| --- | --- | --- | --- |
| `token` | chuỗi | bắt buộc | Token overlay (bắt buộc). |
| `theme` | `heritage`, `royal`, `neon` | heritage | Chủ đề màu sân khấu. |
| `showScore` | `1`/`0` | `1` | Ẩn/hiện bảng điểm. |
| `showFeed` | `1`/`0` | `1` | Ẩn/hiện dòng sự kiện. |
| `showSpotlight` | `1`/`0` | `1` | Ẩn/hiện spotlight (Battle). |
| `scale` | `0.5` - `1.5` | `1` | Thu phóng thêm trong khung 1920×1080. |
| `animation` | `low`, `normal`, `high` | normal | Cường độ hiệu ứng/hạt nền. |
| `transparent` | `1`/`0` | `1` | Giữ nền trong suốt cho OBS. |

Ví dụ:
```
http://localhost:5173/overlay/battle?token=overlay-demo-token&theme=royal&showFeed=0&animation=low
http://localhost:5173/overlay/drill?token=overlay-demo-token&showScore=1&scale=0.95
```

Cấu hình mặc định (khi URL không có tham số) lấy từ **Overlay Manager** trong bảng điều khiển.

---

## 5. Quy trình kiểm tra nhanh

1. Mở **Kết nối livestream** → **Kết nối demo**.
2. Mở **Battle Control** → chọn hai tỉnh → **Bắt đầu trận đấu**.
3. Mô phỏng bình luận `HN cố lên` và một món quà lớn → overlay đổi điểm, spotlight và banner quà.
4. Mở **Drill Control** → **Bắt đầu khoan** → sau vài giây kích hoạt thử **Dung nham**.
5. Trên OBS: kiểm tra nền trong suốt và tỉ lệ đúng trước khi phát trực tiếp.

---

## 6. Xử lý sự cố

| Hiện tượng | Nguyên nhân thường gặp | Cách xử lý |
| --- | --- | --- |
| Nền đen | Nguồn không trong suốt hoặc tham số `transparent=0` | Bật `transparent=1`, bỏ CSS nền, refresh cache |
| "Không thể mở overlay" | Token sai/hết hiệu lực | Lấy URL mới trong Overlay Manager; tạo token mới nếu cần |
| Trang tải nhưng không cập nhật | WebSocket bị proxy chặn | Kiểm tra Nginx có nâng cấp WebSocket ở `/socket.io/`; mở devtools overlay xem lỗi |
| Chữ quá nhỏ/lớn | Canvas stream khác 1920×1080 | Đặt Browser Source đúng 1920×1080 hoặc chỉnh `scale` |
| CPU cao | Nhiều overlay ẩn vẫn chạy | Bật "Shutdown source when not visible", giảm `animation` |
| Nội dung lệch | Scale nguồn sai | Chuột phải nguồn → Transform → Reset Transform, rồi scale đều |

---

## 7. Bảo mật & vận hành

- Không chia sẻ token overlay công khai nếu không cần; xoay token định kỳ ở Overlay Manager.
- Không bao giờ đưa mật khẩu admin hoặc khoá livestream vào URL overlay.
- Overlay tự kết nối lại khi mất mạng; không cần tải lại OBS sau khi mạng hồi phục.
- Chạy nhiều overlay cùng lúc (Battle + Drill) bằng hai Browser Source riêng - mỗi nguồn khoảng 1 canvas/hạt, nhẹ với cấu hình tầm trung.
