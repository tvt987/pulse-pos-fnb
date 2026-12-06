# 04. Kỹ Năng Kỹ Thuật Đã Dùng / Engineering Skills Matrix

> **Bản Đồ Năng Lực Kiến Trúc Sư Giải Pháp & Kỹ Sư Cấp Cao Được Chứng Minh Thực Tế Trong Mã Nguồn `pulse-pos-fnb`**
>
> *Concrete Solution Architect & Senior/Master software engineering capabilities demonstrated directly across the frontend, 3D WebGL runtime, mathematical engines, `.NET 10` API, and CI/CD pipeline of `pulse-pos-fnb`.*

---

## 1. Kiến Trúc Hệ Thống Phân Tán & Toàn Ngăn Xếp / Distributed Systems & Solution Architecture

| Kỹ Năng Cốt Lõi | Năng Lực Thực Chiến (VI & EN) | Bằng Chứng Trực Tiếp Trong Mã Nguồn |
| :--- | :--- | :--- |
| **Clean Architecture `.NET 10`** | Thiết kế lớp miền `PulsePos.Domain` hoàn toàn độc lập (**0 thư viện bên thứ 3**, `TreatWarningsAsErrors=true`, `Nullable=enable`), tách biệt khỏi lớp vận chuyển HTTP Minimal API (`PulsePos.Api`) và lưu trữ `PosBranchStore`. | `backend/src/PulsePos.Domain/*.csproj`, `backend/src/PulsePos.Api/Program.cs` |
| **Idempotency & Concurrency Control** | Bảo vệ giao dịch tạo đơn bằng header bắt buộc `Idempotency-Key` (replay an toàn kèm `X-Idempotency-Replay: true`) và khóa chỗ ngồi lạc quan trả về chuẩn **`HTTP 409 Conflict`** (`TABLE_SEAT_LOCKED` / `VERSION_CONFLICT`, TTL `900s`). | `src/engines/tableLockEngine.ts`, `backend/src/PulsePos.Api/Services/PosBranchStore.cs` |
| **Atomic BOM Transactions** | Xác thực tồn kho toàn bộ nguyên liệu công thức và modifier trước khi ghi nhận đơn; từ chối nguyên tử với `HTTP 409 OUT_OF_STOCK_LOCK` để loại trừ 100% tình trạng trừ kho nửa vời (*zero partial mutation*). | `src/engines/inventoryEngine.ts`, `src/engines/roastery3dEngine.ts`, `InventoryDeductionEngine.cs`, `docs/ADR-002-*.md` |
| **Offline-First Persistence & Multi-Tab Sync** | Xây dựng sổ cái cục bộ hai tầng (`localStorage` + `IndexedDB`, schema v3 có tự phục hồi lỗi parse) kết hợp giao thức đồng bộ ngang hàng `< 50ms` trên `BroadcastChannel` (`HELLO`, `HEARTBEAT`, `STATE_SYNC`, `GOODBYE`, phát hiện tab chết sau `12s`). | `src/engines/storageEngine.ts`, `src/engines/posSyncEngine.ts`, `docs/ADR-001-*.md` |
| **Cross-Language Parity Architecture** | Thiết kế song song bộ động cơ toán học TypeScript và C# `.NET 10` dùng chung bộ vector chuẩn JSON, kết hợp bộ định tuyến Dual Transport (`DETERMINISTIC TWIN` vs `LIVE API`) không phát sinh lỗi mạng trên static host. | `tests/golden_vectors.json`, `src/engines/apiClient.ts`, `goldenVectorsParity.test.ts`, `GoldenVectorsParityTests.cs` |

---

## 2. Nghiên Cứu Vận Hành, Vật Lý Ứng Dụng & Tài Chính F&B / Operations Research & Applied Math

| Kỹ Năng Toán & Vật Lý | Năng Lực Thực Chiến (VI & EN) | Bằng Chứng Trực Tiếp Trong Mã Nguồn |
| :--- | :--- | :--- |
| **Stochastic Queueing Theory (`M/M/c`)** | Triển khai lời giải chính xác **Erlang-C `M/M/c`** sử dụng hệ thức truy hồi chống tràn số giai thừa, ranh giới ổn định cứng `rho < 1` vs `OVERLOADED`, mô phỏng làn sóng cao điểm 15 phút (`08:00–10:00`) và bài toán tối ưu nhân sự `c*` kèm số phút hoàn vốn. | `src/engines/roasteryPhysicsEngine.ts`, `src/engines/kitchenQueueEngine.ts`, `KitchenQueueSimulator.cs` |
| **Porous-Media Fluid Physics (Darcy-Kozeny)** | Mô hình hóa vật lý dòng chảy qua bánh cà phê 58mm theo định luật Darcy (`Q = k*A*dP / (eta*L)`), độ nhớt nước phụ thuộc nhiệt độ, động học chiết xuất bậc nhất và bất biến bảo toàn khối lượng `TDS% * yield = dose * EY%` theo chuẩn SCA `18–22%`. | `evaluateDarcyEspresso` trong `src/engines/roasteryPhysicsEngine.ts` & `RoasteryPhysicsEngine.cs` |
| **Probabilistic Inventory Optimization** | Cài đặt bài toán **Newsvendor** tìm mức nướng bánh tối ưu `Q* = mu + Phi^-1(c_u / (c_u + c_o)) * sigma` sử dụng xấp xỉ hữu tỷ Acklam có sai số tương đối `< 1.15e-9` cho hàm phân vị chuẩn ngược. | `inverseStandardNormalCdf` & `evaluateNewsvendorPastryPar` (`roasteryPhysicsEngine.ts`) |
| **Hospitality Menu Engineering & Pricing** | Xây dựng ma trận **Kasavana-Smith BCG** (quy tắc phổ biến 70%, phân loại Stars/Plowhorses/Puzzles/Dogs), mô phỏng sốc lạm phát nguyên liệu đầu vào (`-10%..+35%`) và thuật toán tối ưu tái định giá có ràng buộc (`+1,000–5,000 VND`) giữ biên gộp `>= 68%`. | `src/engines/menuEngineeringEngine.ts`, `MenuEngineeringEngine.cs`, `MenuEngineeringLab.tsx` |

---

## 3. Đồ Họa 3D Thời Gian Thực, GLSL & Tạo Hình Thủ Tục / 3D Graphics & Shader Engineering

| Kỹ Năng Đồ Họa | Năng Lực Thực Chiến (VI & EN) | Bằng Chứng Trực Tiếp Trong Mã Nguồn |
| :--- | :--- | :--- |
| **Custom GLSL Shader Authoring** | Viết 4 shader đỉnh/mảnh tùy chỉnh phục vụ cảnh quan kiến trúc thực tế: bầu trời khí quyển theo giờ (`AtmosphericSkyGLSL`), cửa sổ phố Sài Gòn chiều sâu ảo (`InteriorParallaxGLSL`), hơi nước espresso (`VolumetricSteamGLSL`), và mặt cắt mái nhà kiến trúc (`SectionCutawayGLSL`). | `src/graphics/glslShaderLibrary.ts`, `src/graphics/roasteryCustomGraphics.ts` |
| **Procedural PBR Texture Synthesis** | Lập trình hàm nhiễu tuần hoàn đa quãng (Periodic FBM) và bộ lọc gradient **Sobel Normal Map** tạo ra 10 bộ vật liệu PBR liền mạch trong bộ nhớ (`Herringbone Oak`, `Travertine`, `Terracotta`, `Calacatta Marble`, `Fluted Bronze`, `Cognac Leather`) với 0 KB file ảnh 3D tải ngoài. | `src/graphics/roasteryCustomGraphics.ts`, `src/graphics/proceduralPbrFoundry.ts` |
| **Procedural Articulated Rigging & Choreography** | Xây dựng hệ nhân vật 3D có khớp vai/khuỷu/hông/đầu bằng hình học Three.js ghép nối và máy điều phối 4 pha thuần hàm (`RoasteryActivityDirector`), bám đường cong chuyển động tránh va chạm và đồng bộ động theo bàn `T08`. | `src/engines/livingRoasteryActors.ts`, `src/engines/roasteryActivityDirector.ts` |
| **3D Spatial Interaction & Parametric Curves** | Cài đặt `InstancedMesh` raycasting cho 12+ bàn có giới hạn tần suất (`<= 25Hz`), chiếu thẻ gọi 3D-sang-2D chống chồng chéo (`HoverCalloutManager`), đường cong Bezier bậc 2 phóng vé gọi món 3D, và `SkyDiurnalPMREM` phản chiếu ánh sáng thực. | `src/components/RoasteryFloor3DStage.tsx`, `src/graphics/spatialToolsOverlay.ts`, `src/graphics/proceduralPmrem.ts` |

---

## 4. Kỹ Thuật Hiệu Năng 60 FPS & Trải Nghiệm Giao Diện / Performance & UI/UX Architecture

| Kỹ Năng Hiệu Năng & UX | Năng Lực Thực Chiến (VI & EN) | Bằng Chứng Trực Tiếp Trong Mã Nguồn |
| :--- | :--- | :--- |
| **Multi-Tier WebGL Anti-Lag Engineering** | Phân loại 3 tầng phần cứng (Discrete GPU, Integrated GPU, SwiftShader software), loại bỏ `PointLight` và `clearcoat`, nướng bóng theo nhu cầu (`shadowMap.autoUpdate = false`), kiểm soát hàng đợi GPU bằng WebGL2 `fenceSync`, nhường GPU `220ms` khi cuộn trang, và dừng hẳn `0% GPU` qua sự kiện `tvt:pause-bg-webgl`. | `src/graphics/studioStageRuntime.ts`, `src/engines/roasterySceneBuilder.ts` |
| **Zero-Allocation Render Loops** | Cấp phát trước toàn bộ `StageScratchPool`, pool 4 cung vé Bezier, và biến tạm tọa độ ngoài vòng lặp `requestAnimationFrame` để loại bỏ áp lực Garbage Collection gây giật khung hình. | `src/graphics/studioStageRuntime.ts`, `src/components/RoasteryFloor3DStage.tsx` |
| **React 19 Code-Splitting & Responsive UX** | Chia chunk có chủ đích trong `vite.config.ts`, dùng `React.lazy` + `Suspense` + `startTransition` cho toàn bộ workspace, modal và `ProjectDocsDrawer`; thiết kế song ngữ VI/EN, Light/Dark CSS variables, `0px` tràn ngang từ Mobile `390px` đến Desktop `1680px`, cùng bố cục in `@media print` cho giấy nhiệt `80mm` và `A4`. | `vite.config.ts`, `src/App.tsx`, `src/index.css`, `src/components/ProjectDocsDrawer.tsx` |

---

## 5. Thanh Toán, Bảo Mật, Kiểm Thử & DevOps / Payments, Security, QA & DevOps Rigor

| Kỹ Năng | Năng Lực Thực Chiến (VI & EN) | Bằng Chứng Trực Tiếp Trong Mã Nguồn |
| :--- | :--- | :--- |
| **Fintech EMVCo & Checksum Protocols** | Cài đặt chuẩn mã hóa TLV NAPAS 247 VietQR và thuật toán kiểm tổng nhị phân **CRC-16/CCITT-FALSE** (`0x1021` / `0xFFFF`), kết hợp chuyển ma trận ISO/IEC 18004 thành một đường SVG vector sắc nét hoạt động 100% offline. | `src/engines/vietQrEngine.ts`, `VietQrEmvCoBuilder.cs` |
| **Application Security (OWASP / Strict CSP)** | Áp dụng Strict CSP (`script-src 'self'`, `object-src 'none'`, `frame-ancestors 'none'`), loại trừ 100% bề mặt tấn công XSS (`0` `dangerouslySetInnerHTML`, trình phân tích Markdown JSX thuần có lọc giao thức URL), và chuẩn hóa header bảo mật ở Nginx. | `index.html`, `nginx.conf`, `src/components/ProjectDocsDrawer.tsx` |
| **Automated Testing & Contract Rigor** | Duy trì bộ kiểm thử đơn vị toàn diện với Vitest (`16` bộ test bao phủ toàn bộ 15+ engines, parity vectors và tài liệu), xUnit + `WebApplicationFactory` ở `.NET 10`, đặc tả hợp đồng API `docs/openapi.yaml`, và hai tài liệu quyết định kiến trúc (ADR). | `src/engines/__tests__/*`, `src/components/__tests__/projectDocs.test.ts`, `backend/tests/PulsePos.Api.Tests/*`, `docs/openapi.yaml` |
| **Containerization & CI/CD Automation** | Đóng gói đa dịch vụ bằng `docker-compose.yml` (`web` + `api` + `postgres:16` + `redis:7`) có `healthcheck` phụ thuộc theo thứ tự, cấu hình Nginx reverse proxy chuẩn production, và pipeline GitHub Actions tự động test, type-check, build và triển khai. | `Dockerfile`, `backend/Dockerfile`, `docker-compose.yml`, `nginx.conf`, `.github/workflows/ci-and-deploy.yml` |
