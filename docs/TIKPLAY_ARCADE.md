# TIKPLAY ARCADE - 5 game livestream tương tác

Hệ thống gồm 5 game chạy trên cùng nền tảng realtime của VIETNAM LIVE GAMES:

| # | Game | Thể loại | Kiểu chơi | Sân chơi |
| --- | --- | --- | --- | --- |
| 1 | **Tank Clash** | Hành động, sinh tồn | Chat vs Chat | Sân vận động nhìn từ trên xuống, tối đa 100 xe tăng |
| 2 | **Blox Racers** | Đua xe, casual | Chat vs Chat | 5 đường đua khối hộp, xe của người xem |
| 3 | **Battle Pet Royale** | Battle royale, sinh tồn | Chat vs Chat | Đấu trường sa mạc pixel, 150 quái vật |
| 4 | **Marble Rush** | Đua xe, casual | Chat vs Chat | 3 đường đua bi zíc zắc |
| 5 | **Shove the Snow** | Casual, xây dựng & idle | Streamer vs Chat | Thị trấn Giáng sinh phủ 1.000.000 tuyết |

## 1. Nghiên cứu nguồn gốc

Đã truy cập thành công cả 5 trang chính thức:

- <https://tikplay.games/vi/games/tank-clash-1792255861225>
- <https://tikplay.games/vi/games/blox-racers-1792957037609>
- <https://tikplay.games/vi/games/battle-pet-royale-1795038194432>
- <https://tikplay.games/vi/games/marble-rush-1792014678581>
- <https://tikplay.games/vi/games/shove-the-snow-1795982351779>

Từ mỗi trang đã ghi nhận: mô tả gameplay, danh sách hành động từ tương tác, giới hạn người chơi, chế độ chơi, nền tảng và ảnh key art chính thức.

**Giới hạn:** bản thân game client (canvas/iframe sau nút "Đang tải game...") cần đăng nhập
TikPlay / launcher và không thể quan sát trực tiếp từ môi trường phát triển này. Vì vậy:

- **Đã dùng làm chuẩn:** cơ chế, luật, danh sách hành động, điều kiện thắng trong mô tả chính thức + phong cách từ key art chính thức.
- **Không thể xác nhận:** bố cục HUD chính xác từng pixel, âm thanh gốc, tốc độ/độ cân bằng chính xác của từng vòng.
- Nếu cần đạt độ giống tuyệt đối, cung cấp thêm video gameplay hoặc ảnh chụp màn hình từng game để tinh chỉnh.

Toàn bộ hình ảnh, âm thanh, nhân vật trong dự án là **đồ hoạ gốc vẽ bằng Canvas** - không trích xuất tài nguyên từ TikPlay.

## 2. Bảng so sánh cơ chế

| | Tank Clash | Blox Racers | Battle Pet Royale | Marble Rush | Shove the Snow |
| --- | --- | --- | --- | --- | --- |
| Đối tượng | Xe tăng mang tên/ảnh người xem | Xe mang tên người xem | Quái vật pixel của người xem | Viên bi mang tên/ảnh | Streamer (xẻng) + chat |
| Tham gia | Quà, like, comment, follow, share | Quà, like, comment, follow, share | Quà, like, comment, follow | Quà, like, comment, follow | Không cần tham gia - chat tác động trực tiếp |
| Hành động hỗ trợ | Hồi máu +45%, khiên 200/15s | Turbo, khiên, phản lực, cổng dịch chuyển | Hồi máu/EXP, khiên 4s cộng dồn | Tăng tốc 5s cộng dồn | Chim cánh cụt 2.500, tuần lộc 10.000, đội yêu tinh 50.000, xe ủi 50.000 |
| Hành động sức mạnh | Xe tăng sức mạnh 30s (x2 máu/sát thương, pháo đôi) | Khổng lồ 3 bậc (cán bẹp), phượng hoàng (về nhất) | Gacha đổi pet, cam kỹ năng | - | Xe trượt ông già Noel thả 50.000 tuyết |
| Hành động tấn công / hỗn loạn | Xe tăng điên 12s, 6 tên lửa, hố đen 6s, không kích 9 bom | Tên lửa, EMP, laser, UFO | Kỹ năng theo hệ (bắt buộc chat kích hoạt) | Bom thiên hà, vỏ chuối, bão hỗn loạn | Yêu tinh tinh nghịch, bão tuyết, reset tuyết/lần thắng, -1 trận thắng |
| Điều kiện thắng | Nhiều hạ gục nhất khi hết giờ | Về đích đầu tiên; người thắng ở lại | Pet sống sót cuối cùng | Viên bi về đích đầu tiên | Dọn sạch 1.000.000 tuyết (+1 thắng), hoặc chat phủ lại tuyết |
| Điểm nhấn | Xe tăng tự chiến, hồi sinh, tối đa 100 | 5 đường đua, người thắng ở lại | Pet lưu qua các buổi live, boss "Cổ Thần" | Va chạm bi thật, 3 đường đua | Lưới tuyết theo độ dày, xẻng chuột, đếm ngược cứu/reset |

## 3. Kiến trúc

```
packages/shared/src/tikplay.ts        # hợp đồng dữ liệu: snapshot, action, rule, config
packages/shared/src/tikplay-data.ts   # 150 pet, 5 track Blox, 3 track bi, hàm hình học
apps/server/src/services/tikplay/
  store.ts                           # cấu hình + hồ sơ người xem (SQLite)
  common.ts                          # viewer, spam limit, màu, RNG
  base.ts                            # vòng đời vòng đấu, feed, fx, thống kê
  manager.ts                         # tick 25Hz, định tuyến sự kiện, mapping
  games/tankClash.ts
  games/bloxRacers.ts
  games/battlePetRoyale.ts
  games/marbleRush.ts
  games/shoveTheSnow.ts
apps/server/src/routes/tikplay.ts     # tổng quan: dashboard, danh mục game
apps/server/src/routes/tikplayGame.ts # API riêng từng game (mount tại /api/<game-id>)
apps/web/src/game/tikplay/            # canvas renderer + HUD 1920x1080
apps/web/src/pages/TikPlayGame.tsx    # /<game-id> - sân khấu riêng từng game
apps/web/src/pages/overlays/TikPlayOverlay.tsx  # /overlay/<game-id>
apps/web/src/pages/admin/AdminTikPlay.tsx       # /admin/<game-id> - điều khiển riêng
```

- **Máy chủ là nguồn chân lý duy nhất**: mô phỏng chạy trong Node, phát snapshot qua Socket.IO trên **kênh riêng của từng game** (`tikplay:<game>:state`, ~8 lần/giây); client chỉ vẽ, nội suy vị trí ở 60fps.
- **Một pipeline sự kiện chung, 5 engine độc lập**: `LivestreamManager.ingest()` chuẩn hoá sự kiện (chống trùng mã sự kiện, token bucket toàn cục) rồi fan-out tới cả 5 engine TIKPLAY. Mỗi game tự khớp bảng luật riêng (`TikplayRule[]`) và bộ lọc spam riêng (khoảng cách, 60 giây/cửa sổ, hồi chiêu từng luật).
- **Cả 5 game chạy song song** như các game khác của nền tảng; mỗi game có trạng thái, bảng xếp hạng và vòng đấu độc lập, có thể mở đồng thời 5 overlay OBS.
- **Kết nối TikTok LIVE thật** đi qua `apps/tiktok-bridge` sẵn có (`tiktok-live-connector` → WebSocket → `LivestreamManager`). Không có sự kiện quà giả nào được tạo trong chế độ thật; nút test trong admin chỉ dùng để kiểm tra engine.

## 4. Chạy hệ thống

Yêu cầu: Node.js >= 24, npm 10+.

```bash
npm install
cp .env.example .env          # Windows: copy .env.example .env
npm run build:packages
npm run dev                   # server :4000 + web :5173
```

- Dashboard: <http://localhost:5173/admin> (đăng nhập admin).
- Sân khấu từng game: <http://localhost:5173/tank-clash>, `/blox-racers`, `/battle-pet-royale`, `/marble-rush`, `/shove-the-snow`.
- Điều khiển từng game: `/admin/<game-id>`.
- Overlay OBS: `/overlay/<game-id>` (1920x1080, nền trong suốt).

### Kết nối TikTok LIVE

Làm theo hướng dẫn bridge hiện có trong README gốc:

```bash
# .env
LIVESTREAM_MODE=bridge
LIVESTREAM_BRIDGE_URL=ws://localhost:4010
LIVESTREAM_BRIDGE_SECRET=<token>
TIKTOK_USERNAME=<kênh đang live>
BRIDGE_TOKEN=<token>

npm run bridge:tiktok   # cửa sổ 1
npm run dev             # cửa sổ 2
```

Connector TikTok chỉ đọc sự kiện từ kênh đang live; không đăng nhập hộ, không lưu mật khẩu.

## 5. Điều khiển

Tại `/admin/<game-id>`:

- **Mỗi game có trang điều khiển riêng**, liệt kê đủ 5 game trong menu TikPlay Arcade.
- **Bắt đầu / Tạm dừng / Tiếp tục / Kết thúc vòng / Reset** cho từng game độc lập.
- **Mapping quà riêng từng game**: loại kích hoạt (gift/like/comment/follow/share), chuỗi khớp, hành động trong game, hồi chiêu, điểm, bật/tắt.
- **Cấu hình**: thời lượng vòng, số bot lấp sân, giới hạn thực thể/người xem, spam, hiệu ứng, boss, JSON tuỳ chọn.
- **Người xem, bình luận, quà tặng, bảng xếp hạng, nhật ký hoạt động** realtime.
- **Công cụ test** gửi sự kiện qua đúng pipeline mà không cần live.

Với **Shove the Snow**, mở `/shove-the-snow` bằng tài khoản admin: giữ chuột trái để xúc tuyết, chuột phải để đấm yêu tinh. Socket chỉ chấp nhận điều khiển xẻng từ phiên admin.

## 6. Overlay OBS / TikTok LIVE Studio

1. Thêm **Browser Source**.
2. URL: `http://localhost:5173/overlay/<game-id>` (ví dụ `/overlay/tank-clash`).
3. Kích thước `1920x1080`, không thêm nền.

Overlay dùng `StageScaler` nên vẫn đúng bố cục ở mọi độ phân giải canvas.

## 7. Bảng mapping mặc định

Xem trực tiếp trong tab **Mapping quà**. Tóm tắt:

| Quà | Tank Clash | Blox Racers | Battle Pet Royale | Marble Rush | Shove the Snow |
| --- | --- | --- | --- | --- | --- |
| Rose | Tham chiến | Tham gia | Tham gia/Gacha | Tham gia | +2.500 tuyết |
| Heart | Hồi máu | Turbo | Hồi máu/EXP | Tăng tốc | Chim cánh cụt |
| Finger Heart | Khiên | Khiên | Khiên | Tăng tốc | Tuần lộc |
| Star | Tên lửa | Tên lửa | Kỹ năng | Vỏ chuối | Súng phun tuyết |
| Lion | Xe tăng sức mạnh | Khổng lồ | Cam kỹ năng | Bom thiên hà | Đội yêu tinh |
| Galaxy | Hố đen | Phượng hoàng | Gacha | Bão hỗn loạn | Xe trượt ông già Noel |

Like / follow / share / comment cũng có luật riêng và có thể sửa trong dashboard.

## 8. Giới hạn kỹ thuật đã biết

- Game không dùng tài nguyên gốc nên không thể giống 100% về hình ảnh/âm thanh; ưu tiên độ giống về **cơ chế và luật chơi**.
- Chưa có âm thanh (nền tảng hiện tại không đóng gói tài nguyên âm thanh có bản quyền).
- Avatar TikTok là URL ngoài: nếu ảnh không tải được, game hiển thị chữ cái đầu trên nền màu.
- Một máy chủ đơn (SQLite + trạng thái trong bộ nhớ), phù hợp một buổi live; scale ngang cần Redis adapter và DB dùng chung.
- Connector TikTok phụ thuộc API bên thứ ba, có thể hỏng khi TikTok đổi thuật toán.
