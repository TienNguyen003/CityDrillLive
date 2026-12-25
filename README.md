# VIETNAM LIVE GAMES

Nền tảng game livestream tương tác đậm chất Việt Nam, gồm **bảy tựa game độc lập** cùng **TIKPLAY ARCADE** (5 game livestream) chạy trên cùng một lõi realtime có thẩm quyền:

- **Vietnam Battle** - đấu trường giữa hai trong **63 đơn vị hành chính cấp tỉnh lịch sử** (58 tỉnh + 5 thành phố trực thuộc trung ương, dữ liệu trước sáp nhập 2025). Tỉnh dẫn đầu được **spotlight** ngay lập tức với địa danh, món ăn, văn hoá riêng.
- **Deep Drill** - máy khoan xuống 12 tầng địa chất, tối đa **1.020 m**, thu quặng, nâng cấp thiết bị, chống chịu hiểm hoạ; khán giả tiếp tế hoặc thả hiểm hoạ qua quà tặng.
- **Territory War** - tối đa **12 đội** tranh nhau tô lãnh thổ trên một sân lưới chung; viewer chọn phe bằng comment mã tỉnh/quốc gia, thả bóng - bom - sét - tăng tốc - xoá sân qua tương tác và quà tặng. Hai bản chơi: **63 tỉnh thành** và **40 quốc gia**.
- **Game Hub** - hai đấu trường 2D nhập từ NewGameLive: **Zombie Survival** (100 người sống sót bảo vệ căn cứ trước các đợt zombie, boss, nâng cấp) và **Viewer Battle** (đấu trường sinh tồn với 7 lớp nhân vật, kỹ năng, buff, vùng an toàn thu nhỏ, chế độ solo/team/boss/endless).
- **Spin Clash** - đấu trường con quay 3D nhập từ SpinClashLive: vật lý Rapier thật, 10 mẫu con quay, 10 buff, combo quà tặng, vòng đấu tự động và nhà vô địch ở lại bảo vệ ngôi.
- **Thế Giới Mini Live** - thành phố pixel tương tác nhập từ MiniWorldLive: bản đồ tile nhiều khu vực, NPC và cư dân đi lại bằng pathfinding, camera tự động, quà tặng mở đại tiệc thành phố, nâng cấp nhà, rồng con.
- **TIKPLAY ARCADE** - 5 game livestream lấy cảm hứng từ TikPlay: **Tank Clash** (đấu trường xe tăng tự chiến, tối đa 100 xe), **Blox Racers** (đua xe khối hộp trên 5 đường đua), **Battle Pet Royale** (gacha 150 pet, battle royale, lưu pet qua các buổi live), **Marble Rush** (đua bi trên 3 đường đua) và **Shove the Snow** (streamer xúc 1.000.000 tuyết trong khi chat làm tuyết rơi). Mỗi game có bảng mapping quà riêng, chống spam riêng và chuyển game nhanh trong dashboard.

Kèm theo: **trung tâm điều khiển quản trị**, **overlay OBS/TikTok LIVE Studio trong suốt 1920×1080**, lớp **kết nối livestream độc lập nhà cung cấp** (demo + bridge có xác thực), và **hệ thống sự kiện realtime** qua Socket.IO.

Giao diện tiếng Việt, thiết kế desktop-first, tối ưu cho 1920×1080.

---

## 1. Tính năng chính

**Vietnam Battle**
- Chọn bất kỳ hai trong 63 tỉnh thành; bộ dữ liệu lịch sử đầy đủ (địa danh, món ăn, văn hoá, lễ hội, khẩu hiệu, màu sắc, biệt danh).
- Từ khoá ủng hộ đội có thể cấu hình; khớp token chính xác với từ khoá 2 ký tự (`HN`, `HCM`...).
- Điểm cho bình luận / tim / theo dõi / chia sẻ / quà tặng, đổi nguyên tắc chia đội (`auto`, `last-team`, `split`, `none`).
- Chống spam: chống trùng event ID, giới hạn tim/giây, số sự kiện/phút, cửa sổ chống lặp bình luận.
- Tự động đổi spotlight khi tỉnh dẫn đầu thay đổi; trạng thái hoà có màn "cân tài"; hiệp phụ khi hết giờ mà hoà.
- **Ảnh thật cho spotlight**: ảnh minh hoạ địa danh / món ăn tự luân phiên kèm chú thích và ghi công tác giả; admin tải/thay ảnh cho từng mục nội dung của cả 63 tỉnh.
- Điều khiển: bắt đầu, tạm dừng, tiếp tục, kết thúc, đặt lại, cộng/trừ/đặt điểm, gọi spotlight thủ công.
- Lịch sử trận đấu + sự kiện chi tiết được lưu trong cơ sở dữ liệu.

**Deep Drill**
- Mô phỏng thẩm quyền phía máy chủ: khoan, tiêu hao nhiên liệu, mài mòn, thu quặng, khoang chứa, quay về căn cứ, bán quặng, nâng cấp.
- 12 tầng địa chất với độ cứng, khoáng sản và hiểm hoạ khác nhau; 12 loại tài nguyên từ đá đến tinh thể lõi.
- Dung nham, khí độc, đá sập, sinh vật, trùm lòng đất; hệ thống hồi chiêu và hiệu ứng.
- Quà tặng khán giả ánh xạ thành hành động hỗ trợ/giết chóc (drone, tiếp nhiên liệu, sửa chữa, thang nâng, pháo sáng, dung nham, khí độc...).
- Nâng cấp mũi khoan, nhiên liệu, khoang chứa, độ bền, máu, thang nâng.
- Lưu trạng thái vào cơ sở dữ liệu, khôi phục sau khi tải lại trang hoặc khởi động lại máy chủ.

**Territory War**
- Sân lưới 192×108, tối đa 12 đội, mỗi đội một màu tương phản; tô màu theo vệt bóng và tính phần trăm diện tích tăng/giảm liên tục.
- Ba loại bóng (nhỏ nhanh - vừa - lớn chậm toả rộng), bom, sét, tăng tốc, xoá lãnh thổ; hiệu ứng hình ảnh và dòng sự kiện.
- Đầu mỗi ván có bóng khởi động sẵn cho từng đội để sân luôn sống động khi chưa có viewer.
- Thắng ván khi giữ **>= 51%** diện tích liên tục **10 giây**: banner "SẮP THẮNG", viền sân nhấp nháy, đếm ngược, màn hình kết ván với top 3 viewer, tự sang ván sau sau 10 giây và tích luỹ số ván thắng. Âm thanh Web Audio bật/tắt được (thả bóng, nổ, sét, đếm ngược, thắng).
- Hai chế độ xuất quân **Tactical** (điểm xuất phát từng đội) và **Chaos** (ngẫu nhiên); sân chữ nhật hoặc mask hình chữ S Việt Nam.
- Bản **Tỉnh thành** dùng bộ dữ liệu 63 tỉnh sẵn có + mã ngắn; bản **Quốc gia** dùng 40 nước với cờ public domain từ FlagCDN và huy hiệu dự phòng khi thiếu ảnh.
- Viewer chọn đội bằng comment mã/tên (bỏ dấu, không phân biệt hoa thường), ghi nhớ theo phiên trận, giới hạn đổi đội cấu hình được; viewer chưa chọn được gán cho đội yếu nhất.
- Bù đội yếu (bóng to hơn), nhãn tên/avatar viewer tại điểm tác động, bảng xếp hạng viewer tổng hợp và theo từng đội, bot đông người và bảng điều khiển mock (like/comment/follow/share/quà 4 bậc) để kiểm tra tải.
- Nhận sự kiện livestream thật qua pipeline demo/bridge hiện có (kể cả `diamondCount`), lưu danh hiệu viewer qua các trận trong SQLite; overlay riêng tại `/overlay/territory`.
- Dữ liệu đội và toàn bộ ngưỡng nằm trong `packages/territory-data` (`config.json`, `teams.provinces.json`, `teams.countries.json`) - xem [`docs/TERRITORY_WAR.md`](docs/TERRITORY_WAR.md).

**Quản trị & hạ tầng**
- Đăng nhập admin (scrypt), phiên cookie HttpOnly SameSite=Strict, chống CSRF bằng header tuỳ biến, phân quyền owner/operator/viewer, audit log.
- Quản lý 63 tỉnh (nội dung, màu, motif, tải ảnh), thư viện nội dung spotlight, Gift Manager, Drill Control, Connections, Overlay Manager, History, Settings.
- Livestream: **demo mode** (mô phỏng đi qua đúng pipeline xử lý) và **bridge mode** (WebSocket tới connector có xác thực do đơn vị vận hành triển khai). Ứng dụng **không tự đăng nhập TikTok**.
- Overlay có token riêng, tham số URL cho theme/tỉ lệ/hiển thị; không chứa thông tin đăng nhập.
- Chống trùng lặp sự kiện, lưu sự kiện vào DB, tự kết nối lại.

---

## 2. Kiến trúc & công nghệ

| Lớp | Công nghệ dùng trong dự án |
| --- | --- |
| Frontend | React 19, TypeScript, Vite 6, Tailwind CSS 3, Framer Motion, Lucide, Socket.IO client |
| Đồ hoạ game | SVG thủ công + Canvas 2D (Vietnam Battle, Deep Drill, Territory War, Mini World) + Phaser 3 (Game Hub) + Three.js (Spin Clash) |
| Vật lý | Rapier 3D WASM chạy trực tiếp trong máy chủ Node (Spin Clash), có mô hình dự phòng |
| Backend | Node.js 24+, Express 4, Socket.IO 4, Zod |
| Cơ sở dữ liệu | **SQLite tích hợp sẵn của Node (`node:sqlite`)** + lớp truy cập viết tay |
| Realtime | Socket.IO, server là nguồn chân lý duy nhất |
| Triển khai | Docker multi-stage, Docker Compose, ví dụ Nginx TLS |

### Khác biệt so với khuyến nghị ban đầu (có chủ đích)

Đề bài gợi ý PostgreSQL + Prisma + Redis. Môi trường phát triển/triển khai của dự án không có các dịch vụ này, và việc thêm native module (Prisma engine, pg, redis) làm tăng rủi ro cài đặt. Vì vậy:

- **SQLite (node:sqlite)** thay PostgreSQL: không có native build, dữ liệu nằm trong một tệp duy nhất, sao lưu đơn giản. Lớp truy cập DB tập trung tại `apps/server/src/db/` để có thể thay bằng Postgres sau này.
- **Không dùng Prisma**: schema được quản lý bằng migration SQL thuần (`src/db/migrate.ts`).
- **Không dùng Redis**: trạng thái realtime nằm trong bộ nhớ tiến trình duy nhất; phù hợp mô hình một máy chủ. Muốn scale nhiều instance cần thêm Redis adapter và DB dùng chung (xem `docs/ARCHITECTURE.md`).
- Việc tách lớp vẫn giữ: engine thuần (dễ test), adapter livestream độc lập, REST cho thao tác ghi + Socket.IO cho đọc trạng thái.

---

## 3. Cấu trúc thư mục

```
VietnamLiveGames/
├── apps/
│   ├── server/                  # Express + Socket.IO + SQLite
│   │   ├── src/
│   │   │   ├── app.ts           # app Express, realtime, static
│   │   │   ├── index.ts         # bootstrap: seed, restore, loop game
│   │   │   ├── config.ts        # đọc .env
│   │   │   ├── db/              # kết nối, migration, seed
│   │   │   ├── lib/             # auth, session, rate limit, upload, http, events
│   │   │   ├── routes/          # auth, battle, drill, territory, arena, hub, spin, miniworld, gifts, connections, overlays, settings, history, stats, uploads
│   │   │   └── services/
│   │   │       ├── battleEngine.ts
│   │   │       ├── drillEngine.ts
│   │   │       ├── territoryEngine.ts
│   │   │       ├── arenaEngine.ts
│   │   │       ├── hub/         # Zombie Survival + Viewer Battle (Phaser, realtime)
│   │   │       ├── spin/        # Spin Clash 3D + vật lý Rapier + store
│   │   │       ├── miniworld/   # thành phố pixel, NPC, cư dân, camera
│   │   │       ├── settings.ts
│   │   │       └── livestream/  # adapter demo, bridge, manager
│   │   ├── tests/              # unit test engine + dữ liệu (node:test)
│   │   └── data/               # SQLite + ảnh tải lên (gitignore)
│   └── web/                     # React + Vite + Tailwind
│       ├── miniworld.html      # entry riêng cho thành phố pixel (iframe)
│       ├── src/
│       │   ├── pages/          # Home, BattleGame, DrillGame, TerritoryGame, HubStage, SpinGame, MiniWorldGame, overlays/, admin/
│       │   ├── game/           # sân khấu battle, drill, territory, arena, hub/, spin/, miniworld/
│       │   ├── components/     # brand, layout, ui, admin
│       │   └── lib/            # api, socket, hooks, auth
│       └── public/             # brand + assets game (hub, spin, miniworld)
├── packages/
│   ├── shared/                  # kiểu dữ liệu, catalog Drill, luật mặc định, Territory, Hub, Spin
│   ├── province-data/           # 63 đơn vị lịch sử + tiện ích xác thực
│   └── territory-data/          # config.json + teams.provinces.json + teams.countries.json
├── deploy/nginx.conf.example
├── Dockerfile
├── docker-compose.yml
├── docs/                        # OBS_SETUP, ARCHITECTURE, ASSETS
└── README.md
```

---

## 4. Yêu cầu hệ thống

- **Node.js >= 24** (bắt buộc vì dùng `node:sqlite` ổn định; dự án phát triển trên Node 26).
- npm 10+.
- Trình duyệt hiện đại (Chrome/Edge/Firefox/Safari gần đây).
- Tuỳ chọn: Docker + Docker Compose cho triển khai.

---

## 5. Cài đặt nhanh

```bash
# 1. Cài phụ thuộc
npm install

# 2. Tạo file môi trường
cp .env.example .env      # Windows: copy .env.example .env
#    -> đổi SESSION_SECRET, ADMIN_PASSWORD

# 3. Build hai package dùng chung
npm run build:packages

# 4. Chạy dev (server 4000 + web 5173)
npm run dev
```

Mở **http://localhost:5173**. Lần chạy đầu, máy chủ tự động:
- chạy migration tạo schema,
- seed **63 tỉnh lịch sử** (nếu chưa có),
- tạo tài khoản admin từ `ADMIN_USERNAME` / `ADMIN_PASSWORD`,
- tạo 11 quà tặng mặc định và cấu hình mặc định.

Đăng nhập quản trị tại **http://localhost:5173/admin** bằng tài khoản vừa tạo.

> Mật khẩu mặc định chỉ dùng cho phát triển. Luôn đổi trước khi mở công khai và đổi mật khẩu ngay trong Cài đặt.

---

## 6. Biến môi trường

Sao chép từ `.env.example`:

| Biến | Mặc định | Ý nghĩa |
| --- | --- | --- |
| `PORT` | `4000` | Cổng máy chủ API/Socket/static |
| `NODE_ENV` | `development` | `production` bật cookie Secure |
| `WEB_ORIGIN` | `http://localhost:5173` | Origin Vite khi dev |
| `SESSION_SECRET` | dev-only | Bí mật phiên (bắt buộc đổi ở production) |
| `SESSION_TTL_HOURS` | `12` | Thời hạn phiên admin |
| `ADMIN_USERNAME` | `admin` | Tài khoản admin khởi tạo |
| `ADMIN_PASSWORD` | `ChangeMe123!` | Mật khẩu admin khởi tạo (chỉ dùng lần seed đầu) |
| `DATABASE_PATH` | `data/vietnam-live-games.db` | Đường dẫn SQLite tương đối với `apps/server` |
| `OVERLAY_TOKEN` | `overlay-demo-token` | Token overlay khởi tạo (đổi được trong giao diện) |
| `LIVESTREAM_MODE` | `demo` | `demo` hoặc `bridge` |
| `LIVESTREAM_BRIDGE_URL` | trống | WebSocket của connector sự kiện |
| `LIVESTREAM_BRIDGE_SECRET` | trống | Token gửi tới bridge |

Lưu ý: `.env` nằm ở thư mục gốc và được nạp tự động. Không commit `.env`.

---

## 7. Cơ sở dữ liệu

- Tệp: `apps/server/data/vietnam-live-games.db` (chế độ WAL). Ảnh tải lên nằm ở `apps/server/data/uploads/`.
- Schema: `users`, `admin_roles`, `sessions`, `provinces`, `matches`, `match_scores`, `match_events`, `drill_sessions`, `drill_upgrades`, `gifts`, `viewer_events`, `settings`, `event_logs`, `audit_logs`, `territory_viewer_stats`, `arena_viewers`, `arena_matches`, `hub_players`, `hub_gift_rules`, `hub_settings`, `spin_config`, `spin_event_log`, cùng bộ bảng `players/characters/houses/npcs/...` của Mini World.
- Bảng `gifts` đảm nhiệm luôn vai trò `gift_mappings`; `drill_sessions` + `drill_upgrades` lưu trạng thái Deep Drill; `game_sessions` không cần thiết trong thiết kế này.
- **63 tỉnh** là dữ liệu lịch sử cố định, độc lập với địa giới hiện hành (từ 2025 còn 34 đơn vị). Dự án **không** thay thế bằng bộ dữ liệu 34 đơn vị.

Lệnh:

```bash
npm run db:migrate        # áp dụng migration
npm run db:seed           # seed idempotent (không ghi đè nội dung admin đã sửa)
```

**Detective case seed -> SQL:** dữ liệu case nằm ở `apps/server/src/services/detective/seedCases.ts`. DB là nguồn chạy thật (`detective_cases`, JSON columns). Khi sửa seed, chạy sync để upsert vào SQL:

```bash
npm run detective:sync-seed -w @vlg/server                 # sync tất cả case
npm run detective:sync-seed -w @vlg/server -- --slug tin-nhan-luc-02-17  # sync 1 case
```

Script: `apps/server/src/scripts/syncDetectiveSeed.ts` (validate case rồi `upsertCase()` vào DB).

**Câu hỏi điều tra theo chặng (`gate.task`):** mỗi chương có thể khai báo `chapters[i].gate.task` với 5 dạng: `audit_stamps`, `suspect_lineup`, `mcq`, `two_testimonies`, `contradiction_pair`. `hint` và `answer` chỉ nằm ở server, được chấm qua `POST /api/detective/cases/:slug/check-task`; mở manh mối qua `POST /api/detective/cases/:slug/task-hint`. Mỗi lần trả lời sai hoặc mở manh mối bị trừ đúng `penalty` (cộng dồn, lưu trong `progress.verdict_draft.gates[chapterId].tasks[taskId]`). Xem mẫu cấu trúc đầy đủ tại `docs/detective-gate-task.example.json`.

**Sao lưu:** dừng máy chủ rồi sao chép tệp DB (kèm `-wal`/`-shm` nếu có), hoặc dùng `sqlite3 apps/server/data/vietnam-live-games.db ".backup 'backup.db'"`.

**Làm lại từ đầu:** dừng server, xoá thư mục `apps/server/data`, chạy lại - hệ thống tự migrate + seed.

---

## 8. Lệnh phát triển & kiểm thử

```bash
npm run dev            # server + web song song
npm run dev:server     # chỉ API/Socket (tsx watch)
npm run dev:web        # chỉ Vite
npm run build          # build toàn bộ (packages -> server -> web)
npm start              # chạy server production (phục vụ web dist)
npm test               # 86 unit test engine + dataset
npm run typecheck      # typecheck server + web
```

---

## 9. Livestream: demo và bridge

- **Demo (mặc định):** không kết nối nền tảng thật. Trang *Quản trị → Kết nối livestream* có bộ mô phỏng (bình luận, tim, quà, theo dõi, chia sẻ) và chế độ tự sinh sự kiện. Sự kiện mô phỏng đi qua **đúng pipeline** xử lý như thật (chống trùng, giới hạn tần suất, lưu DB, định tuyến engine).
- **Bridge + connector TikTok có sẵn:** `apps/tiktok-bridge` dùng thư viện `tiktok-live-connector` để đọc sự kiện từ một kênh TikTok đang live và phát qua WebSocket cho app chính (`LIVESTREAM_BRIDGE_URL`, `LIVESTREAM_BRIDGE_SECRET`). App chính **không** tự đăng nhập TikTok và không lưu mật khẩu; connector chỉ tuỳ chọn dùng cookie phiên nếu bạn tự cấu hình.

Chạy chế độ thật:
```bash
# .env
LIVESTREAM_MODE=bridge
LIVESTREAM_BRIDGE_URL=ws://localhost:4010
LIVESTREAM_BRIDGE_SECRET=<token>
TIKTOK_USERNAME=<kênh đang live>   # không cần @
BRIDGE_TOKEN=<token>               # trùng LIVESTREAM_BRIDGE_SECRET

npm run bridge:tiktok   # cửa sổ 1: connector TikTok
npm run dev             # cửa sổ 2: server + web
```
Máy chủ tự kết nối bridge khi `LIVESTREAM_MODE=bridge`; connector tự thử lại khi mất kết nối. Nếu thiếu URL, trạng thái hiển thị lỗi rõ ràng thay vì giả kết nối.

Định dạng message bridge:
```json
{ "event": { "id": "unique-id", "type": "comment", "viewerId": "u1", "viewerName": "Tên", "comment": "HN cố lên", "ts": 1760000000000 } }
```
`type` gồm `comment | like | gift | follow | share`. Với `gift`, thêm `giftId`, `giftName`, `giftCount`, `diamondCount`.

---

## 10. OBS / TikTok LIVE Studio

Xem hướng dẫn đầy đủ: [`docs/OBS_SETUP.md`](docs/OBS_SETUP.md). Tóm tắt:

1. Quản trị → **Overlay** → sao chép URL `/overlay/battle` hoặc `/overlay/drill` (đã kèm token). Territory War dùng trực tiếp `http://localhost:5173/overlay/territory`; Game Hub dùng `http://localhost:5173/overlay/hub`; Spin Clash dùng `http://localhost:5173/overlay/spin`.
2. Thêm **Browser Source** trong OBS (hoặc TikTok LIVE Studio), dán URL.
3. Kích thước **1920×1080**. Không thêm nền - overlay đã trong suốt.
4. Tham số URL tuỳ chọn: `theme`, `showScore`, `showFeed`, `showSpotlight`, `scale`, `animation`, `transparent`.
5. Sau khi đổi cấu hình, nhấn *Refresh cache of current page* trong OBS.

---

## 11. Triển khai production

### Cách A - chạy trực tiếp bằng Node

```bash
npm install
npm run build
NODE_ENV=production SESSION_SECRET="..." ADMIN_PASSWORD="..." npm start
```
Server phục vụ cả SPA tại `http://localhost:4000` (đã kiểm tra `apps/web/dist` tồn tại).

### Cách B - Docker Compose

Tạo `.env` với ít nhất `SESSION_SECRET` và `ADMIN_PASSWORD`, sau đó:

```bash
docker compose up -d --build
# hoặc
docker compose logs -f app
```

- Ứng dụng: `http://localhost:4000`
- Dữ liệu (DB + uploads) nằm trong volume `vlg-data`.
- Đặt Nginx/Cloudflare phía trước nếu cần HTTPS; mẫu cấu hình tại `deploy/nginx.conf.example`.

### Checklist production
- [ ] Đổi `SESSION_SECRET` dài, ngẫu nhiên.
- [ ] Đặt `ADMIN_PASSWORD` mạnh trước lần seed đầu, rồi đổi mật khẩu trong Cài đặt.
- [ ] Bật HTTPS (cookie Secure chỉ bật khi `NODE_ENV=production`).
- [ ] Sao lưu định kỳ thư mục dữ liệu.
- [ ] Đặt `NODE_ENV=production`, giới hạn truy cập quản trị (VPN/IP) nếu cần.
- [ ] Xoay token overlay định kỳ.

---

## 12. Bảo mật đã áp dụng

- Mật khẩu băm bằng scrypt + salt ngẫu nhiên; so khớp thời gian hằng định.
- Phiên lưu DB, cookie `HttpOnly`, `SameSite=Strict`, `Secure` ở production.
- CSRF: bắt buộc header `x-vlg-csrf: 1` cho mọi request thay đổi dữ liệu (cùng SameSite).
- Giới hạn tần suất đăng nhập (10 lần / 5 phút / IP), giới hạn sự kiện toàn cục và theo người xem.
- Upload giới hạn 5MB, chỉ PNG/JPEG/WebP; thư mục upload được phục vụ với `nosniff` + CSP chặt.
- Token overlay chỉ để đọc, so sánh thời gian hằng định, không chứa thông tin đăng nhập.
- Audit log thao tác quản trị; nhật ký hệ thống trong DB.
- Không có secret nào được nhúng vào bundle frontend.

---

## 13. Kiểm thử đã thực hiện

- `npm test`: **92/92** unit test pass (battle: từ khoá, spotlight, chống trùng, rate limit, spam, chính sách chia đội, kết thúc trận; drill: khoan, nhiên liệu, nâng cấp, hiểm hoạ, quay về căn cứ, bán quặng, trùm; province-data: 63 đơn vị, 5 thành phố, không alias mơ hồ; territory: tô màu, giới hạn bóng, nhận diện comment, đổi đội, bom, xoá sân, bù đội yếu, mask chữ S, thắng 51%/10 giây, đếm ngược, tự chuyển ván; arena: ô di sản, kéo co, kỹ năng; hub: zombie wave, quà tặng, boss, viewer battle, kẹp cấu hình; spin: chuẩn hoá tên quà, gift mapping, vòng đấu, combat, nâng cấp; miniworld: pathfinding A*, camera và zone; tikplay: 150 pet duy nhất, 5 track Blox, 3 track bi, xe tăng/kỹ năng, đua xe, bão bi, pet royale, lưới tuyết).
- Kiểm tra trình duyệt thật (Chrome headless qua Playwright, tạm thời không đưa vào repo): tất cả 19 route chính - `/`, `/battle`, `/drill`, hai overlay, đăng nhập admin và 10 trang admin - **không có lỗi console/page error**; có chụp màn hình đối chiếu giao diện.
- Kiểm tra API end-to-end: đăng nhập, khởi động trận, mô phỏng sự kiện, đổi spotlight, cộng điểm, kết thúc, lịch sử; drill start → khoan → kích hoạt hiểm hoạ → nâng lên; xác thực token overlay.

Các kiểm tra trên chạy trong quá trình phát triển; repo chỉ đóng gói bộ unit test tự động.

---

## 14. Hạn chế đã biết

- **Chỉ một máy chủ**: SQLite + trạng thái realtime trong bộ nhớ. Chưa hỗ trợ scale ngang (cần Postgres + Redis adapter + sticky session).
- **Bridge livestream**: connector TikTok nằm ở `apps/tiktok-bridge` (tuỳ chọn, dùng `tiktok-live-connector`). Nó phụ thuộc API bên thứ ba của TikTok nên có thể hỏng khi TikTok đổi thuật toán; không đóng gói trong Docker image của app chính.
- **Không có âm nhạc/âm thanh** (tránh dùng tài nguyên chưa cấp phép).
- **Chưa có quản lý nhiều người dùng admin qua UI** - tài khoản đầu tiên là owner; tạo thêm người dùng cần thao tác DB (roles đã có sẵn).
- **Overlay preview** dùng iframe; chưa có trình chỉnh kéo-thả.
- Hình minh hoạ tỉnh là nghệ thuật SVG/canvas gốc sinh tự động theo dữ liệu (màu sắc, motif) - không phải ảnh chụp thật; admin có thể tải ảnh riêng lên.
- Chưa có backup tự động theo lịch (hướng dẫn sao lưu thủ công ở mục 7).
- Không có native app; đây là web app.

---

## 15. Ghi công dữ liệu và hình ảnh

- Bộ dữ liệu địa danh/ẩm thực/văn hoá 63 tỉnh được biên soạn cho dự án dựa trên kiến thức công khai về các địa phương; mang tính giới thiệu, không dùng cho mục đích nghiên cứu lịch sử.
- Toàn bộ hình ảnh game (huy hiệu tỉnh, phong cảnh, máy khoan, hang động) là **đồ hoạ gốc** tạo bằng SVG/Canvas trong mã nguồn.
- Biểu tượng: [Lucide](https://lucide.dev) - giấy phép ISC.
- Phông chữ: Be Vietnam Pro và Lora qua Fontsource/Google Fonts - giấy phép SIL Open Font License 1.1.
- Không sử dụng ảnh stock, sprite game thương mại hay tài nguyên có bản quyền chưa cấp phép.
- Chi tiết: [`docs/ASSETS.md`](docs/ASSETS.md).

---

## 16. Tài liệu bổ sung

- [docs/OBS_SETUP.md](docs/OBS_SETUP.md) - thiết lập overlay từng bước.
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) - luồng dữ liệu, realtime event, mô hình DB, hướng scale.
- [docs/ASSETS.md](docs/ASSETS.md) - manifest tài nguyên và giấy phép.
- [docs/TERRITORY_WAR.md](docs/TERRITORY_WAR.md) - chạy thử, kiến trúc, cách thêm đội và chỉnh bảng quà Territory War.
- [docs/TIKPLAY_ARCADE.md](docs/TIKPLAY_ARCADE.md) - nghiên cứu 5 game gốc, so sánh cơ chế, kiến trúc, hướng dẫn chạy và mapping TIKPLAY ARCADE.
