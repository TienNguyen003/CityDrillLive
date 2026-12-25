# TERRITORY WAR VIỆT NAM

Game tranh lãnh thổ nhiều đội cho livestream tương tác, tích hợp trong nền tảng VIETNAM LIVE GAMES.

- Tối đa **12 đội** cùng tô màu lãnh thổ trên một sân lưới chung.
- Viewer thả **bóng nhỏ / vừa / lớn**, **bom**, **sét**, **tăng tốc**, **xoá sân** qua tương tác và quà tặng.
- Hai bản chơi dùng chung một engine: **Tỉnh thành** (63 tỉnh/thành cũ) và **Quốc gia** (40 nước, cờ public domain + huy hiệu dự phòng).
- Hai chế độ xuất quân: **Tactical** (điểm xuất phát riêng của từng đội) và **Chaos** (xuất hiện ngẫu nhiên).

## 1. Chạy thử

Yêu cầu Node.js >= 24 và đã chạy `npm install` ở thư mục gốc.

```bash
npm run build:packages     # build shared + province-data + territory-data
npm run dev                # server 4000 + web 5173
```

1. Mở `http://localhost:5173/territory`.
2. Đăng nhập quản trị tại `/admin/login` (tài khoản seed từ `ADMIN_USERNAME` / `ADMIN_PASSWORD` trong `.env`).
3. Chọn bản chơi **Tỉnh thành** hoặc **Quốc gia**, chọn 2-12 đội, chọn **Tactical/Chaos**, bấm **Bắt đầu trận**.
4. Ở bảng điều khiển thử: chọn đội rồi bấm **Like / Follow / Share / Quà bậc 1-4**, gõ comment `HN`, `Hà Nội`, `ha noi`... để kiểm tra nhận diện đội.
5. Bật **Bot đông người** (1-30 tương tác/giây) để kiểm tra tải và giới hạn bóng.

Phím tắt khi đang điều khiển: `L` like, `F` follow, `S` share, `G` quà, `B` bot, `Space` tạm dừng/tiếp tục.

### Luật ván

- Mỗi ván mở ra với **bóng khởi động sẵn** cho từng đội (mặc định 4 bóng vừa/đội) để sân không trống khi chưa có viewer; bóng này không tính vào bảng xếp hạng cá nhân.
- Đội đầu tiên giữ **>= 51%** diện tích sân **liên tục 10 giây** sẽ thắng ván (hai giá trị cấu hình được trong `win`).
- Khi một đội chạm ngưỡng: hiện banner **SẮP THẮNG**, viền sân nhấp nháy theo màu đội, đếm ngược 10 → 0 kèm âm báo từng giây và lời kêu gọi các đội khác phản công.
- Mất ngưỡng (bị đội khác tô vượt): đếm ngược đặt lại về 0 và có thông báo.
- Tạm dừng không được tính vào 10 giây đếm ngược.
- Kết thúc ván: công bố đội thắng, top 3 viewer đóng góp, số ván thắng từng đội. **Ván tiếp theo tự động sau 10 giây** (hoặc bấm ngay nút *Ván tiếp theo* / gọi `POST /api/territory/next-round`).
- Số ván thắng tích luỹ qua nhiều ván cho tới khi bấm **Đặt lại**.

Âm thanh (thả bóng, nổ, sét, đếm ngược, thắng ván) mặc định tắt - bật bằng nút loa trong bảng điều khiển. Âm thanh được tổng hợp bằng Web Audio API, không dùng tệp bản quyền.

### Sân, độ bền và hiển thị

- Sân là lưới (mặc định 192×108, đổi được trong `config.json`). Mỗi ô có **chủ sở hữu + độ bền 0-3**:
  - bóng cùng đội: +1 độ bền (tối đa `strength.max`);
  - bóng đội khác: -1; về 0 thì đổi chủ với độ bền 1;
  - bom/sét gây nhiều điểm trừ và để lại độ bền cao hơn (`strength.bombHits`, `strength.lightningHits`);
  - mỗi đội bắt đầu với **vùng nhà** ~5% diện tích ở độ bền cao (`homeZonePct`, `strength.homeStrength`).
- 12 màu đội chọn tay, trải đều vòng hue theo số đội (không ngẫu nhiên). Ô trống là nền than `#12141A` có lưới mờ.
- Renderer vẽ lưới ở độ phân giải gốc rồi phóng mượt; chỉ cập nhật ô vừa đổi. Viền lãnh thổ là đường mảnh màu đội sáng hơn, cập nhật tăng dần theo tập cạnh biên.
- Bóng dùng texture dựng sẵn cho từng đội/cỡ: bóng nhỏ chỉ là chấm màu + viền; bóng vừa/lớn hiện cờ (quốc gia, cắt tròn) hoặc mã tỉnh, chữ tự co và tự chọn trắng/đen theo độ sáng nền, có viền chữ.
- Nhãn avatar + tên viewer dưới bóng: chỉ bóng lớn hoặc trong `showViewerLabelSeconds` giây đầu, tối đa `maxViewerLabels` nhãn (ưu tiên bóng lớn).
- Mã đội lớn mờ 35% đặt tại trọng tâm vùng liên thông lớn nhất của mỗi đội (flood-fill mỗi 1,5 giây, chuyển động mượt).
- Sân hình chữ S (mask Việt Nam) là tuỳ chọn cho bản Tỉnh thành; ô ngoài mask tối và không tô được.

### Chọn phe & bảng xếp hạng viewer

- Viewer chọn đội bằng comment mã ngắn hoặc tên: `HN`, `Hà Nội`, `ha noi`, `SG`, `Sài Gòn`... Bộ so khớp bỏ dấu, không phân biệt hoa thường, ưu tiên alias dài/khớp chính xác.
- Lựa chọn được ghi nhớ theo viewer cho cả trận; mặc định đổi đội tối đa **1 lần/trận** (`allowTeamSwitch`, `maxTeamSwitchPerMatch` trong `config.json`).
- Viewer chưa chọn phe: tương tác tự gán vào **đội yếu nhất**, kèm dòng nhắc "Comment mã đội để chọn".
- Mỗi tác động (comment, follow, share, quà) hiện **nhãn tên viewer** bay lên tại điểm tác động trên sân, kèm avatar nếu có ảnh (thiếu ảnh thì vẽ chữ cái đầu).
- Bảng xếp hạng đóng góp tính theo **số ô ròng** viewer đang kiểm soát: hiển thị top 5 ngay trên sân, top 3 của từng đội ở cuối mỗi ván, và một bảng đầy đủ theo đội ngay dưới sân khấu.

### Livestream thật & danh hiệu viewer

- Territory War nhận sự kiện từ **cùng pipeline livestream** của nền tảng (demo hoặc bridge): like, comment, follow, share, quà đều đi qua chống trùng, giới hạn tần suất rồi được quy đổi thành hành động trên sân.
- Với TikTok Live thật: chạy connector đóng gói sẵn `apps/tiktok-bridge` (`npm run bridge:tiktok`, điền `TIKTOK_USERNAME` trong `.env`). Connector dùng `tiktok-live-connector`, đẩy sự kiện theo định dạng bridge của dự án (`{ event: { id, type, viewerId, viewerName, comment, giftId, giftName, giftCount, diamondCount, avatar, ts } }`) tới `LIVESTREAM_BRIDGE_URL`. Ứng dụng không tự đăng nhập TikTok.
- `diamondCount` (nếu connector gửi) quyết định bậc quà; nếu thiếu, dùng điểm của Gift Manager.
- Tổng diện tích đã tô của viewer được lưu trong bảng `territory_viewer_stats` (SQLite) khi mỗi ván kết thúc, và nạp lại ở trận sau. Danh hiệu suy ra từ tổng này theo `viewerTitles` trong `config.json` (Tân binh → Chiến binh → Thống soái → Lãnh chúa → Hoàng đế).

## 2. Kiến trúc

```
packages/shared/src/territory.ts      Kiểu dữ liệu + tên socket event dùng chung
packages/territory-data/src/         Dữ liệu đội + cấu hình mặc định
  config.json                        Toàn bộ ngưỡng: 51%, 10 giây, lưới, giới hạn bóng, quà...
  teams.provinces.json               Mã ngắn 63 đội tỉnh thành
  teams.countries.json               40 quốc gia (tên VI/EN, ISO, màu, alias)
  index.ts                           Ghép dữ liệu tỉnh có sẵn + JSON, palette 12 màu
apps/server/src/services/territoryEngine.ts   Mô phỏng có thẩm quyền (server)
apps/server/src/routes/territory.ts            REST API
apps/web/src/game/territory/                   Canvas renderer + HUD + bảng điều khiển
apps/web/src/pages/TerritoryGame.tsx            Trang /territory
```

- **Máy chủ là nguồn chân lý**: lưới ô, phần trăm, bóng, bot đều chạy ở server.
- Sân là lưới **192×108** (20.736 ô). Diện tích tính bằng bộ đếm tăng/giảm khi tô - không quét lại toàn sân mỗi frame.
- Server mô phỏng **20 tick/giây**. Mỗi tick phát frame gọn: vị trí bóng, các ô vừa đổi màu (delta), phần trăm, hiệu ứng.
- Client nhận frame qua Socket.IO, vẽ lưới ở độ phân giải gốc và nội suy bóng ở 60fps. HUD cập nhật từ snapshot 4 lần/giây.
- Khi kết nối giữa trận, server gửi `territory:init` (lưới gốc base64) rồi các frame tiếp theo.

## 3. Thêm đội mới

### Đội tỉnh thành

Tỉnh thành dùng chung bộ dữ liệu 63 tỉnh của dự án (`packages/province-data`). Để đổi mã hiển thị, sửa `packages/territory-data/src/teams.provinces.json`:

```json
{ "provinceId": "ha-noi", "code": "HN" }
```

Mã phải không trùng với mã của tỉnh khác. Tên, vùng miền, màu và alias comment lấy từ `@vlg/province-data`.

### Đội quốc gia

Thêm một mục vào `packages/territory-data/src/teams.countries.json`:

```json
{
  "id": "viet-nam",
  "code": "VN",
  "name": "Việt Nam",
  "nameEn": "Vietnam",
  "iso2": "vn",
  "color": "#da251d",
  "secondaryColor": "#fcd34d",
  "aliases": ["Việt Nam", "Viet Nam", "VN"]
}
```

- `iso2` dùng để tải cờ từ FlagCDN (`https://flagcdn.com/w160/<iso2>.png`, ảnh cờ phạm vi công cộng). Nếu ảnh lỗi/không có mạng, giao diện tự vẽ huy hiệu tròn màu kèm mã.
- `aliases` là các cách gõ được nhận trong comment; bộ so khớp tự bỏ dấu, chữ hoa/thường.
- `id` phải duy nhất trong bản chơi.

Sau khi sửa dữ liệu: `npm run build:packages` (hoặc chạy lại `npm run dev` nếu đang dev web, vì dữ liệu được server đọc).

## 4. Chỉnh bảng quà / tương tác

Mọi ngưỡng nằm trong `packages/territory-data/src/config.json`:

- `likes.perBall`: bao nhiêu like thì thả 1 bóng nhỏ.
- `giftTiers`: 4 bậc theo `minDiamonds`, mỗi bậc chọn `action`:
  - `ball` + `ballKind` (`small|medium|large`) + `ballCount`
  - `bomb` + `bombCount`
  - `lightning` + `bombCount`
  - `boost` + `boostSec`
  - `clear` (xoá toàn sân)
- `giftOverrides`: ánh xạ theo **tên quà cụ thể**, ưu tiên hơn bậc kim cương. Ví dụ `"Sư tử"` → sét, `"Ngân hà"` → xoá sân.
- `ballKinds`: bán kính, tốc độ, bán kính tô của từng loại bóng.
- `startBallsPerTeam` / `startBallKind`: số bóng khởi động sẵn cho mỗi đội ở đầu ván (mặc định 4 bóng vừa) - sân luôn có chuyển động dù chưa có viewer; đặt 0 để tắt.
- `maxBalls`: giới hạn bóng trên sân (bóng cũ nhất biến mất).
- `buff`: bù đội yếu (dưới `weakTeamPct` %), hệ số bóng to, tăng tốc.
- `win`: `thresholdPct` (51), `holdSec` (10), `autoNextRoundSec` (10).
- `effects`: bán kính tô của bom/sét.
- `strength`: độ bền tối đa, số điểm cộng/trừ của bóng, bom, sét và độ bền vùng nhà.
- `homeZonePct`: % diện tích vùng nhà mỗi đội đầu ván.
- `paintIntervalMs`: khoảng cách tối thiểu giữa hai lần tô của mỗi bóng - núm chỉnh nhịp độ trận.
- `targetMatchDurationSec`: mục tiêu thời lượng một ván (giây) để cân chỉnh tốc độ tô.
- `ballLabelMode` (`flag | code | auto`), `minBallSizeForLabel`, `maxViewerLabels`, `showViewerLabelSeconds`: hiển thị danh tính đội và nhãn viewer trên bóng.
- `viewerTitles`: các mốc danh hiệu theo tổng diện tích tích luỹ qua các trận.

Sau khi sửa `config.json`, khởi động lại server (hoặc `npm run build:packages` rồi restart) để nạp cấu hình mới.

## 5. API

| Method | Đường dẫn | Quyền | Mô tả |
| --- | --- | --- | --- |
| GET | `/api/territory/catalog` | công khai | Danh sách đội hai bản chơi + cấu hình mặc định |
| GET | `/api/territory/state` | công khai | Snapshot trận hiện tại |
| POST | `/api/territory/start` | admin | Bắt đầu trận (`edition`, `teamIds`, `spawnMode`, `arenaShape`) |
| POST | `/api/territory/pause` / `resume` | admin | Tạm dừng / tiếp tục |
| POST | `/api/territory/next-round` | admin | Mở ván kế tiếp ngay khi ván trước đã kết thúc |
| POST | `/api/territory/reset` | admin | Đặt lại toàn bộ |
| POST | `/api/territory/mock` | admin | Giả lập like/comment/follow/share/quà |
| POST | `/api/territory/bot` | admin | Bật/tắt bot đông người |

Socket event: `territory:state`, `territory:init`, `territory:frame`, `territory:feed`, `territory:round`.

Overlay OBS/TikTok LIVE Studio: `http://localhost:5173/overlay/territory` (1920×1080, dùng Browser Source). Sự kiện livestream thật đi qua Kết nối livestream như các game khác.

## 6. Cân bằng thời lượng

`targetMatchDurationSec` (mặc định 300) là mục tiêu để cân chỉnh, không phải luật cứng - luật thắng vẫn là 51% giữ 10 giây. Các núm chính:

- `ballKinds.*.speed` và `paintIntervalMs`: tốc độ di chuyển và nhịp tô mỗi bóng.
- `strength.max`, `homeZonePct`, `strength.homeStrength`: độ bền ô và vùng nhà - càng cao càng lâu bị lật.
- `startBallsPerTeam`, `maxBalls`: mật độ bóng.

Đo thực tế với 40 bóng: khi một đội chiếm ~60% lượng bóng, đội đó có thể đạt 51% và giữ đủ 10 giây trong dưới một phút; khi các đội cân bằng, ván kéo dài nhiều phút vì không ai giữ nổi 51%. Muốn ván dài hơn nữa, giảm tốc độ tô hoặc tăng độ bền; muốn ngắn lại, làm ngược lại.

## 7. Ghi chú vận hành

- Sân có thể là hình chữ nhật hoặc hình chữ S (mask Việt Nam) qua `arenaShape` trong cấu hình trận - mask chỉ tính các ô nằm trong hình.
- Đội yếu (< `weakTeamPct` %) nhận bóng to hơn theo `weakTeamBallScale`.
- Frame gửi dạng JSON gọn. Với 300 bóng, băng thông khoảng vài trăm KB/giây trên localhost - phù hợp máy chủ streamer một máy. Muốn chạy qua mạng diện rộng nên nén hoặc chuyển sang binary.
- Không dùng logo/biểu tượng chính quyền: huy hiệu tỉnh là hình tròn màu + mã chữ do code vẽ.
