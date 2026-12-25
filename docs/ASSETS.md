# Manifest tài nguyên & giấy phép

Nguyên tắc: **không dùng tài nguyên game thương mại/có bản quyền khi chưa được cấp phép**. Hình ảnh chính của dự án được tạo gốc bằng SVG/Canvas; chỉ dùng thư viện mã nguồn mở có giấy phép rõ ràng.

## 1. Hình ảnh & đồ hoạ

| Tài nguyên | Vị trí | Nguồn | Tác giả | Giấy phép |
| --- | --- | --- | --- | --- |
| Huy hiệu tỉnh (crest) | `apps/web/src/game/province/ProvinceArt.tsx` | Sinh tự động bằng SVG từ dữ liệu tỉnh | Dự án Vietnam Live Games | Tác phẩm gốc của dự án |
| Phong cảnh tỉnh (scene card) | `apps/web/src/game/province/ProvinceArt.tsx` | SVG thủ công theo motif/màu của tỉnh | Dự án Vietnam Live Games | Tác phẩm gốc |
| Máy khoan, hầm khoan, địa tầng, dung nham, khí độc, trùm | `apps/web/src/game/drill/DrillCanvas.tsx` | Vẽ bằng Canvas 2D, sinh theo trạng thái game | Dự án Vietnam Live Games | Tác phẩm gốc |
| Minh hoạ trang chủ Deep Drill | `apps/web/src/game/drill/DrillKeyArt.tsx` | SVG thủ công | Dự án Vietnam Live Games | Tác phẩm gốc |
| Logo & favicon | `apps/web/src/components/brand/Logo.tsx`, `apps/web/public/brand/favicon.svg` | Thiết kế gốc lấy cảm hứng trống đồng/lotus | Dự án Vietnam Live Games | Tác phẩm gốc |
| Hoa văn nền / hạt bụi | CSS & Canvas trong source | Gradient, SVG data-URI, hạt sinh ngẫu nhiên | Dự án Vietnam Live Games | Tác phẩm gốc |

## 1b. Ảnh minh hoạ tỉnh thành (Wikimedia Commons)

Spotlight của Vietnam Battle hiển thị ảnh thật cho địa danh / món ăn khi có dữ liệu.

| Hạng mục | Chi tiết |
| --- | --- |
| Vị trí | `apps/web/public/media/provinces/<tỉnh>/` |
| Nguồn | [Wikimedia Commons](https://commons.wikimedia.org) - chỉ tệp có giấy phép tự do |
| Ghi công | Manifest `apps/server/src/data/provinceMedia.ts` lưu **từng ảnh**: nhãn, tác giả, giấy phép, trang nguồn |
| Hiển thị | Spotlight hiện "Ảnh: <tác giả> · <giấy phép>" ngay dưới ảnh |
| Công cụ | `scripts/fetch-commons-media.mjs` (tải có kiểm chứng khớp tiêu đề + tôn trọng rate limit) |
| Thay ảnh | Quản trị → Tỉnh thành → sửa tỉnh → "Hình ảnh nội dung" (tải ảnh riêng, sửa tác giả/giấy phép) |

Giấy phép thường gặp của các ảnh này là CC BY, CC BY-SA và CC0; mỗi mục đều ghi rõ giấy phép cụ thể. Khi phát lại ảnh ra công chúng, giữ nguyên phần ghi công do spotlight hiển thị.

Ngoài bộ ảnh Commons ở trên, không có ảnh chụp, ảnh stock, sprite hay texture bên ngoài nào khác được nhúng trong repo. Admin có thể tải ảnh của mình lên cho từng tỉnh thành; người vận hành chịu trách nhiệm về giấy phép của ảnh đó.

## 1c. Tài nguyên TIKPLAY ARCADE (3D & pixel art)

Bản gốc nằm trong thư mục `assets/` của repo; bản web dùng để chạy được copy (chỉ các file cần thiết) vào `apps/web/public/assets/tikplay/` để Vite phục vụ tĩnh. Không có tài nguyên nào của game gốc TikPlay.

| Hạng mục | Vị trí trong web | Nguồn / tác giả | Giấy phép |
| --- | --- | --- | --- |
| Sân bóng đá cho Tank Clash (`soccer_field`) | `apps/web/public/assets/tikplay/tank/soccer_field.fbx` (gốc `assets/soccer_field/Soccer Field.fbx`) | Tác giả/link gốc: **TODO: bổ sung tác giả/link** | **TODO: bổ sung giấy phép** (chưa xác nhận) trước khi phát hành công khai |
| Mẫu xe tăng, nòng, thân, đạn (`ArmTank`, `Barrel`, `Base`, `Bullet` + texture 512) | `apps/web/public/assets/tikplay/tank/tank-clash/` (gốc `assets/Tank Clash/Artizau_Tanks_1.0_FREE/Assets/gltf/`) | Artizau - Toy Tanks 1.0 - <https://aitordsgn.itch.io/> | CC0 1.0 (Creative Commons Zero) |
| Xe, mảnh đường đua, cổng, item, support, khói | `apps/web/public/assets/tikplay/blox/glb/` (gốc `assets/Blox Racers/Models/GLB format/`) | Kenney - Toy Car Kit 1.0 - <https://www.kenney.nl> | CC0 1.0 (Creative Commons Zero) |
| Mảnh đường đua bi, máng, cây, đạo cụ và texture biến thể | `apps/web/public/assets/tikplay/marble/glb/`, `apps/web/public/assets/tikplay/marble/textures/` (gốc `assets/Marble Rush/Models/`) | Kenney - Marble Kit 2.0 - <https://www.kenney.nl> | CC0 1.0 (Creative Commons Zero) |
| Sprite pixel + JSON animation của 5 creature (Fire/Frost/Grass/Shadow/Water × 3 tiến hoá) | `apps/web/public/assets/tikplay/pet/` (gốc `assets/Battle Pet Royale/`, lược bỏ frame rời/gif/godot) | MEKAI GAMES - Evolving Creatures (free trial) - <https://mekai-games.itch.io> | Cho phép dùng thương mại & phi thương mại, được sửa/đổi màu/đổi kích thước; cấm bán lại hoặc phát hành lại asset riêng lẻ (kể cả trong asset pack khác), cấm dùng cho NFT hoặc huấn luyện AI. Credit khuyến khích: "Evolving Creatures by MEKAI GAMES" |
| 29 model low-poly mùa đông (cây, nhà gỗ, tuyết, quà, đèn, người tuyết, tuần lộc, xe trượt, chim cánh cụt...) | `apps/web/public/assets/tikplay/snow/glb/` (gốc `assets/Shove the Snow/GLB/`) | reodesuxz - Low Poly Winter Pack (Free) | Cho phép dùng thương mại & phi thương mại, được sửa cho dự án; cấm bán lại/phát hành lại file asset (gốc hoặc đã sửa) như asset pack riêng, cấm dùng để huấn luyện AI. Credit khuyến khích: "Low Poly Winter Pack by reodesuxz" |

Ghi chú:
- File gốc kèm license gốc vẫn nằm trong `assets/` (`License.txt` của từng pack).
- Khi phát hành công khai cần xử lý dòng **TODO** của `soccer_field` (bổ sung tác giả/link và giấy phép) trong bảng trên.
- Nhãn hiển thị trong game (tên, mô tả, hành động) là nội dung gốc của dự án.

## 2. Biểu tượng

| Tài nguyên | Nguồn | Giấy phép | Ghi công |
| --- | --- | --- | --- |
| Lucide Icons (qua `lucide-react`) | https://lucide.dev | ISC | © Lucide Contributors |

## 3. Phông chữ

| Phông | Nguồn | Giấy phép | Ghi công |
| --- | --- | --- | --- |
| Be Vietnam Pro | Google Fonts, đóng gói qua Fontsource | SIL Open Font License 1.1 | © Lâm Bảo - Be Vietnam Pro |
| Lora | Google Fonts, đóng gói qua Fontsource | SIL Open Font License 1.1 | © Cyreal |

Cả hai phông hỗ trợ đầy đủ dấu tiếng Việt. Chỉ import subset `latin` + `vietnamese`.

## 4. Thư viện phần mềm chính

| Thư viện | Giấy phép |
| --- | --- |
| React, React DOM, React Router | MIT |
| Framer Motion | MIT |
| Socket.IO / socket.io-client | MIT |
| Express | MIT |
| Zod | MIT |
| Multer | MIT |
| Vite, Tailwind CSS, TypeScript | MIT / Apache-2.0 (TypeScript) |
| node:sqlite | Mô-đun tích hợp của Node.js |

## 5. Dữ liệu nội dung tỉnh thành

Danh sách địa danh, món ăn, văn hoá, lễ hội được biên soạn cho mục đích giới thiệu sản phẩm dựa trên thông tin công khai về các địa phương Việt Nam. Bộ dữ liệu phản ánh 63 đơn vị hành chính cấp tỉnh **trước sáp nhập 2025** và được lưu độc lập với địa giới hiện hành. Đây là dữ liệu giới thiệu, không phải ấn phẩm nghiên cứu lịch sử.

## 6. Câu ghi công gợi ý

> Hình ảnh game, huy hiệu tỉnh thành và khung cảnh Deep Drill là đồ hoạ gốc của Vietnam Live Games. Biểu tượng từ Lucide (ISC). Phông chữ Be Vietnam Pro và Lora theo SIL Open Font License.
