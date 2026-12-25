# Kiến trúc hệ thống

## 1. Tổng quan

```
┌───────────────────────────── Trình duyệt ─────────────────────────────┐
│  Trang công khai        Overlay OBS              Bảng điều khiển admin │
│  /  /battle  /drill     /overlay/battle|drill    /admin/...            │
│        │                     │                        │              │
│        └────────── Socket.IO (chỉ đọc) ──── REST (có xác thực) ────────┤
└───────────────────────────────┬───────────────────────┬───────────────┘
                                │                       │
                    ┌───────────▼───────────────────────▼───────────┐
                    │              Express + Socket.IO              │
                    │  ┌─────────────┐  ┌──────────────────────┐   │
                    │  │ BattleEngine│  │  DrillEngine (10Hz)  │   │
                    │  │ (sự kiện)   │  │  mô phỏng phía server│   │
                    │  └──────┬──────┘  └──────────┬───────────┘   │
                    │         │                    │               │
                    │  ┌──────▼────────────────────▼───────────┐   │
                    │  │     LivestreamManager (pipeline)      │   │
                    │  │  demo adapter │ bridge adapter        │   │
                    │  └──────────────────┬────────────────────┘   │
                    │                     │                        │
                    │            ┌────────▼────────┐               │
                    │            │  SQLite (WAL)   │               │
                    │            └─────────────────┘               │
                    └────────────────────────────────────────────────┘
```

- **Server là nguồn chân lý.** Điểm số, quặng, vàng, nhiên liệu, độ bền chỉ được thay đổi bởi engine phía máy chủ.
- **Socket.IO chỉ để đọc.** Mọi thao tác ghi đi qua REST có xác thực (admin) hoặc pipeline sự kiện (livestream).
- **Overlay và trang game công khai** nhận cùng một luồng trạng thái; overlay xác thực bằng token riêng.

## 2. Monorepo

| Package | Vai trò |
| --- | --- |
| `packages/shared` | Kiểu dữ liệu, catalog Drill (tầng, tài nguyên, nâng cấp, hành động), giá trị mặc định, tên sự kiện Socket. |
| `packages/province-data` | 63 đơn vị hành chính lịch sử + hàm xác thực, chỉ mục alias, cặp đấu mặc định. |
| `apps/server` | API, realtime, engine, livestream adapters, DB. |
| `apps/web` | Giao diện React (game, overlay, admin). |

Build thứ tự: `shared` → `province-data` → `server` → `web`.

## 3. Luồng xác thực admin

1. `POST /api/auth/login` (scrypt verify) → tạo session ngẫu nhiên 32 byte, lưu bảng `sessions`.
2. Cookie `vlg_session`: `HttpOnly; SameSite=Strict; Secure` ở production.
3. Mọi request ghi phải có header `x-vlg-csrf: 1` (chống CSRF kết hợp SameSite).
4. Các route quản trị dùng middleware `requireAdmin` + `requireRole`.
5. Socket: nếu có cookie phiên hợp lệ → role `admin`; nếu có token overlay hợp lệ → `overlay`; còn lại `public` (chỉ đọc).

## 4. Luồng sự kiện livestream

```
Demo/Simulator hoặc Bridge WebSocket
        │
        ▼
LivestreamManager.ingest(event)
  1. Token bucket toàn cục (200 sự kiện/giây)
  2. Dedupe: Set trong bộ nhớ + PK bảng viewer_events (id)
  3. Lưu viewer_events (provider, type, viewer, gift, payload)
  4. Tra gifts theo gift_id  → GiftMapping
  5. battleEngine.ingest(event, mapping)
       - chống trùng event id, giới hạn tim/giây, sự kiện/phút, chống lặp bình luận
       - ánh xạ từ khoá → đội; quà/tim → đội theo chính sách
       - cập nhật điểm, thống kê, người ủng hộ, feed
       - phát hiện đổi người dẫn đầu → phát spotlight
  6. drillEngine.triggerAction(mapping.drillActionId) nếu quà cấu hình cho Drill
  7. Phát socket: live:event, live:state, battle:*, drill:*
```

Sự kiện mô phỏng đi qua **đúng** pipeline này, không có đường tắt riêng.

## 5. Battle engine

- Trạng thái trong bộ nhớ: `matchId`, `config`, hai đội, leader/previousLeader, spotlight, feed gần nhất, tập viewer, bộ đếm chống spam.
- Điểm:
  - bình luận: khớp từ khoá (từ khoá ≤2 ký tự phải khớp nguyên token).
  - tim: theo `likeTeamPolicy` (`auto` = đội gần nhất, nếu chưa có thì chia đôi).
  - quà: `GiftManager` quy đổi điểm, chia theo `giftTeamPolicy`.
  - theo dõi/chia sẻ: theo đội đã ủng hộ, chưa có thì chia đôi.
- Khi leader đổi → cập nhật spotlight (nonce mới để client phát lại animation) và phát `battle:leader_changed` + `battle:spotlight`.
- Hoà → màn "cân tài"; hết giờ mà hoà → hiệp phụ một lần.
- Lưu `matches`, `match_scores`, `match_events`. Khi khởi động lại, trận đang dở được khôi phục ở trạng thái **tạm dừng**.

## 6. Drill engine

- Vòng lặp 100ms (10Hz) phía server; phát snapshot 5Hz.
- Thống kê suy ra từ cấp nâng cấp (`drillStats`): sức khoan, dung tích, độ bền, máu, tốc độ nâng.
- Mỗi tick: giảm hiệu ứng, sát thương môi trường, hao nhiên liệu/mài mòn theo độ cứng tầng, tăng độ sâu, roll quặng mỗi 2 m, roll hiểm hoạ theo trọng số tầng, boss theo mốc 680/850/950 m.
- Hỏng máy/máu = 0 → quay về căn cứ khẩn cấp, mất 30% quặng trong khoang.
- Tại căn cứ: bán quặng, sửa, nạp nhiên liệu, nâng cấp, tiếp tục khoan.
- Lưu `drill_sessions` + `drill_upgrades`; khôi phục khi khởi động.
- Client (canvas) chỉ nội suy độ sâu để mượt, không quyết định trạng thái.

## 7. Realtime event catalog

| Nhóm | Sự kiện |
| --- | --- |
| Battle | `battle:state`, `battle:started`, `battle:paused`, `battle:resumed`, `battle:score_updated`, `battle:leader_changed`, `battle:spotlight`, `battle:feed`, `battle:ended` |
| Drill | `drill:state`, `drill:started`, `drill:resource_collected`, `drill:machine_damaged`, `drill:upgrade_purchased`, `drill:event_triggered`, `drill:log` |
| Livestream | `live:connected` (qua state), `live:disconnected`, `live:event`, `live:state` |

Tất cả tên nằm trong `packages/shared/src/index.ts` (`SOCKET_EVENTS`).

## 8. Mô hình dữ liệu (SQLite)

| Bảng | Mục đích |
| --- | --- |
| `users`, `admin_roles`, `sessions` | Xác thực và phân quyền |
| `provinces` | 63 đơn vị lịch sử + nội dung admin chỉnh |
| `matches`, `match_scores`, `match_events` | Trận đấu, thống kê từng đội, log sự kiện |
| `drill_sessions`, `drill_upgrades` | Trạng thái phiên khoan và cấp nâng cấp |
| `gifts` | Catalog + mapping quà → điểm/hành động |
| `viewer_events` | Mọi sự kiện livestream đã nhận (dedupe bằng PK) |
| `settings` | Cấu hình JSON theo khoá (token overlay, cấu hình mặc định...) |
| `event_logs`, `audit_logs` | Nhật ký hệ thống và thao tác quản trị |

Chỉ mục chính: `matches(status, created_at)`, `match_events(match_id, created_at)` + unique `(match_id, event_id)`, `viewer_events(received_at)`, `event_logs(created_at)`.

## 9. Quyết định thiết kế

1. **SQLite thay Postgres** - giảm phụ thuộc native, phù hợp triển khai một node; lớp DB tập trung để thay thế sau.
2. **Không dùng Redis** - trạng thái realtime trong bộ nhớ; cần Redis khi scale ngang.
3. **REST cho ghi + Socket cho đọc** - dễ kiểm soát xác thực, CSRF, audit; overlay chỉ cần đọc.
4. **Engine thuần, dễ test** - tách khỏi HTTP/socket; unit test chạy không cần DB thật.
5. **Dedupe hai lớp** - bộ nhớ nóng + khoá chính DB đảm bảo idempotent kể cả khi hai nguồn gửi cùng event.
6. **Overlay 1920×1080 cố định + StageScaler** - đảm bảo bố cục chính xác ở mọi độ phân giải OBS.
7. **Không tự đăng nhập nền tảng livestream** - tuân thủ điều khoản và bảo mật thông tin streamer.

## 10. Hướng mở rộng

- **Scale ngang:** Postgres thay SQLite; Redis adapter cho Socket.IO; sticky session; drill state trong Redis/Postgres với khoá lạc quan; tách worker mô phỏng.
- **Đa phòng (multi-tenant):** thêm `room_id` vào settings/matches/drill; mỗi phòng một overlay token.
- **Âm thanh:** thêm SFX có giấy phép, cấu hình bật/tắt trong overlay.
- **Quản lý người dùng admin:** CRUD users + phân quyền chi tiết.
- **Connector TikTok chính thức:** thay BridgeAdapter bằng SDK/connector được cấp quyền, giữ nguyên interface.
- **Gift image thật:** bổ sung ảnh quà tặng qua upload trong Gift Manager (đã hỗ trợ trường ảnh).
