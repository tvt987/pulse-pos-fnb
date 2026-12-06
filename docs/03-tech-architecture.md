# 03. Công Nghệ Bên Trong / Tech Stack & System Architecture

> **Hồ sơ Kiến trúc Toàn ngăn xếp: React 19 + Three.js 0.187 + 4 Custom GLSL Shaders + Clean Architecture `.NET 10` + Chiến lược Chống Lag 60 FPS SwiftShader & Bảo mật OWASP Strict CSP**
>
> *Complete full-stack technical dossier verified directly from `package.json`, `vite.config.ts`, `PulsePos.sln`, `nginx.conf`, and `src/graphics/studioStageRuntime.ts`.*

---

## 1. Ma Trận Công Nghệ Chính Xác / Exact Technology Stack

### 1.1 Frontend SPA & Real-Time 3D Graphics (`package.json`)

| Lớp Công Nghệ | Thư Viện / Công Cụ | Phiên Bản Chính Xác | Vai Trò Kiến Trúc |
| :--- | :--- | :--- | :--- |
| **UI Runtime** | `react`, `react-dom` | `^19.0.0` | Giao diện POS/KDS/Labs, `startTransition`, `React.lazy` + `Suspense` |
| **Language** | `typescript` | `~5.7.2` | `strict: true`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch` |
| **Build & Bundler** | `vite`, `@vitejs/plugin-react` | `^6.2.0`, `^4.3.4` | Code-splitting theo chunk vendor & engine, hỗ trợ `?raw` asset bundling |
| **Styling System** | `tailwindcss`, `@tailwindcss/vite` | `^4.0.9` | Design tokens CSS variables Light/Dark Roastery, `@media print` 80mm & A4 |
| **3D WebGL Engine** | `three`, `@types/three` | `^0.187.0` | Sàn xưởng rang 3D, `InstancedMesh`, PBR procedural, 4 shader GLSL tùy chỉnh |
| **Vector Icons** | `lucide-react` | `^0.475.0` | Biểu tượng UI đồng bộ (100% không sử dụng Unicode emoji/dingbat) |
| **Offline QR Matrix** | `qrcode`, `@types/qrcode` | `^1.5.4`, `^1.5.6` | Sinh ma trận ISO/IEC 18004 dựng thành một đường SVG path thuần |
| **Unit Testing** | `vitest` | `^3.0.7` (`3.2.7`) | Kiểm thử thuần Node cho toàn bộ engines, parity golden vectors & docs |

### 1.2 Backend Cloud API & Infrastructure (`backend/PulsePos.sln`, `docker-compose.yml`)

| Thành Phần | Công Nghệ | Cấu Hình Chính Xác | Vai Trò Kiến Trúc |
| :--- | :--- | :--- | :--- |
| **Domain Layer** | `PulsePos.Domain` (`net10.0`) | `TreatWarningsAsErrors=true`, `Nullable=enable`, **0 NuGet phụ thuộc ngoài** | Các engine thuần hàm: Pricing, KDS SLA, Atomic BOM, EMVCo VietQR, BCG Matrix, Erlang-C, Roastery Physics |
| **API Layer** | `PulsePos.Api` (`net10.0`) | ASP.NET Core Minimal API, `TimeProvider.System`, `JsonStringEnumConverter` | 10 REST endpoints có `Idempotency-Key` guard và `Optimistic 409` seat locks |
| **Backend Tests** | `PulsePos.Api.Tests` | xUnit + `WebApplicationFactory<Program>` | Kiểm thử tích hợp API và đối chiếu bit-identical `tests/golden_vectors.json` |
| **Edge Proxy** | Nginx (`nginx.conf`) | Gzip, Immutable `1y` `/assets/`, `/api/*` reverse proxy, Security Headers | Phục vụ SPA tĩnh và định tuyến cùng nguồn `/api/*` sang container `api:8080` |
| **Data Services** | PostgreSQL 16 + Redis 7 | `postgres:16-alpine`, `redis:7-alpine` (`--appendonly yes`) | Lưu trữ đơn hàng/BOM đa chi nhánh & lớp cache idempotency/backplane trong Docker Compose |
| **CI/CD** | GitHub Actions | `Node 22`, `npm ci -> npm test -> npm run build -> deploy-pages@v4` | Tự động kiểm thử, build kiểm tra kiểu nghiêm ngặt, tạo `404.html` SPA và triển khai Pages |

---

## 2. Kiến Trúc Mô-Đun / Modular Architecture Breakdown

```text
pulse-pos-fnb/
|-- src/
|   |-- App.tsx                       # Persistent A1 Hero 3D Stage + lazy workspaces/modals + keyboard shortcuts
|   |-- state/usePulseStore.ts        # Central multi-branch state, dual ledger hydration, BroadcastChannel sync
|   |-- engines/                      # 19 pure TypeScript domain, physics, sync & 3D logic modules
|   |   |-- roasteryPhysicsEngine.ts  # Exact Erlang-C M/M/c, Darcy Espresso SCA, Newsvendor Pastry Q*
|   |   |-- kitchenQueueEngine.ts     # Morning rush 15-min wave backlog & marginal +1 barista ROI
|   |   |-- menuEngineeringEngine.ts  # Kasavana-Smith BCG matrix, inflation shock & dynamic repricing
|   |   |-- tableLockEngine.ts        # Optimistic concurrency HTTP 409 seat lock (900s TTL, versioned)
|   |   |-- roastery3dEngine.ts       # 12 table layouts, camera presets, Bezier arcs, 409 stock lock
|   |   |-- roasterySceneBuilder.ts   # Architectural roastery hall, 10 PBR stacks, 4 GLSL shaders, 0 PointLights
|   |   |-- livingRoasteryActors.ts   # Procedural articulated humans, NFC terminal, server tray, T08 guests
|   |   |-- roasteryActivityDirector.ts # Deterministic 4-phase choreography evaluator (max dt = 0.05s)
|   |   |-- posSyncEngine.ts          # BroadcastChannel('pulsepos_fnb_live_v3') HELLO/HEARTBEAT/STATE_SYNC
|   |   |-- storageEngine.ts          # Dual localStorage ('pulsepos_v6_shift_ledger') + IndexedDB schema v3
|   |   |-- vietQrEngine.ts           # NAPAS 247 EMVCo TLV builder, CRC-16/CCITT-FALSE, SVG QR path
|   |   |-- floorplanEditorEngine.ts  # 2D-3D coordinate clamping & 60-seat fire code compliance
|   |   |-- pricingEngine.ts          # Modifier deltas, promo codes, 8% VAT, VND/USD formatting
|   |   |-- kdsEngine.ts              # KDS state transitions & 180s/360s SLA telemetry
|   |   |-- inventoryEngine.ts        # Recipe + modifier BOM deduction & automated Auto-PO generator
|   |   |-- analyticsEngine.ts        # Shift KPIs, hourly buckets & SLA attainment aggregation
|   |   |-- paymentEngine.ts          # Cash change calculator & branch order code sequencing
|   |   |-- apiClient.ts              # Zero-error dual transport ('deterministic-twin' | 'live')
|   |   |-- wave9Studio.ts            # Keyboard shortcut resolver & custom stage control events
|   |-- graphics/                     # Dedicated AAA WebGL infrastructure chunk ('graphics-aaa')
|   |   |-- studioStageRuntime.ts     # 3-tier GPU detection, anti-lag pacing, fenceSync, telemetry publisher
|   |   |-- glslShaderLibrary.ts      # AtmosphericSkyGLSL, InteriorParallaxGLSL, SectionCutawayGLSL, etc.
|   |   |-- roasteryCustomGraphics.ts # Procedural periodic FBM + Sobel normal PBR stacks & VolumetricSteamGLSL
|   |   |-- proceduralPbrFoundry.ts   # DisposableRegistry & reusable PBR wood/metal/marble generators
|   |   |-- proceduralPmrem.ts        # SkyDiurnalPMREM real-time directional sky environment baking
|   |   |-- spatialToolsOverlay.ts    # SectionPlaneController & HoverCalloutManager projection
|   |-- components/                   # Lazy-loaded workspaces, 3D stage, inspector rail, modals & Docs Drawer
|   |-- docs/                         # TypeScript '*.md?raw' declaration & docs catalog
|-- backend/
|   |-- src/PulsePos.Domain/          # Zero-dependency C# .NET 10 domain models & mathematical services
|   |-- src/PulsePos.Api/             # Minimal API host + thread-safe PosBranchStore
|   |-- tests/PulsePos.Api.Tests/     # xUnit domain, integration & GoldenVectorsParityTests
|-- docs/                             # 4 standalone Wave 18 docs + ADR-001, ADR-002, openapi.yaml
|-- tests/golden_vectors.json         # Shared TS & .NET 10 mathematical parity fixture
```

### 2.1 Chiến Lược Chia Chunk Tối Ưu (`vite.config.ts`)
`vite.config.ts` tách thủ công các khối tài nguyên lớn để giữ gói khởi động nhẹ và tận dụng bộ nhớ đệm trình duyệt (`Cache-Control: immutable`):
- `react-vendor`: `react`, `react-dom`, `scheduler`.
- `three`: lõi `three` và `OrbitControls` / `EffectComposer`.
- `icons-vendor` & `qrcode-vendor`: tách biệt hoàn toàn khỏi logic nghiệp vụ.
- `graphics-aaa`: toàn bộ `src/graphics/*` và `roasterySceneBuilder.ts`.
- `workbench-core`: toàn bộ `src/data/*` và `src/engines/*`.
- Các màn hình phụ (`PosWorkspace`, `KdsWorkspace`, `AnalyticsWorkspace`, `MenuEngineeringLab`, `KitchenQueueLab`), 7 hộp thoại modal, và ngăn tài liệu **`ProjectDocsDrawer`** (cùng 4 file `.md?raw`) đều được tải lười (`React.lazy` + `Suspense`), đồng thời 4 workspace chính được pre-warm sau `700ms` rảnh rỗi sau lần vẽ đầu tiên.

---

## 3. Các Động Cơ Toán Học, Đồng Thời & Đồng Bộ / Core Engines Deep Dive

### 3.1 Cross-Language Parity (`.NET 10` <-> `TypeScript`)
Cả `src/engines/roasteryPhysicsEngine.ts` và `backend/src/PulsePos.Domain/Services/RoasteryPhysicsEngine.cs` chia sẻ cùng bộ kiểm chứng `tests/golden_vectors.json`:
- **Exact Erlang-C `M/M/c`:** Tính tổng mẫu số bằng hệ thức truy hồi `term *= a / k` để triệt tiêu tràn số giai thừa `c!`. Bắt buộc kiểm tra ranh giới ổn định `rho >= 1 - 1e-12 -> stabilityStatus = 'OVERLOADED'` với thời gian chờ ổn định là `null` thay vì số âm hoặc `Infinity`.
- **Darcy-Kozeny Espresso:** Dùng đường kính giỏ lọc thương mại `58mm` (`r = 0.029m`), độ nhớt động học nước theo nhiệt độ `eta(T) = 0.000282 + 0.0000032 * (100 - T)`, độ thấm Kozeny-Carman tỷ lệ bình phương cỡ xay `(grindMicrons / 280)^2`, động học chiết xuất bậc nhất giới hạn `28.5%` chất hòa tan, bảo toàn khối lượng tuyệt đối `|(TDS/100)*yield - dose*(EY/100)| = 0`.
- **Newsvendor Pastry Par `Q*`:** Dùng xấp xỉ hữu tỷ của Acklam cho hàm nghịch đảo phân phối chuẩn `Phi^-1(p)` (sai số tương đối `< 1.15e-9`) với cùng bộ hệ số giữa TS và C#.

### 3.2 Optimistic Concurrency 409 & Atomic Inventory Guard
- **Seat Lock (`tableLockEngine.ts` + `POST /api/v1/branches/{branchId}/tables/{tableId}/lock`):** Tự động dọn khóa hết hạn (`DEFAULT_TABLE_LOCK_TTL_SECONDS = 900s`), trả `HTTP 409 TABLE_SEAT_LOCKED` nếu máy POS khác đang giữ bàn hoặc `HTTP 409 VERSION_CONFLICT` khi `expectedVersion !== currentVersion`.
- **Atomic BOM Guard (`checkAtomicItemAvailability` + `POST /api/v1/branches/{branchId}/orders`):** Xác thực tồn kho toàn bộ nguyên liệu công thức + modifier trước khi trừ; nếu thiếu bất kỳ thành phần nào (ví dụ mẻ bánh Croissant chạm `0`) thì từ chối toàn bộ đơn với `HTTP 409 OUT_OF_STOCK_LOCK` và không gây đột biến cục bộ. API còn bắt buộc header `Idempotency-Key`, phát lại kết quả cũ kèm `X-Idempotency-Replay: true` khi retry mạng.

### 3.3 Offline-First Dual Ledger & Multi-Tab `BroadcastChannel`
- **Dual Local Persistence (`storageEngine.ts`):** Ghi đồng bộ vào `localStorage` (`pulsepos_v6_shift_ledger`, schema v3) để khởi động tức thì không chớp trắng, đồng thời sao lưu bất đồng bộ vào `IndexedDB` (`PulsePOS_ShiftLedger_DB`). Hàm `parsePersistedLedger` tự phục hồi từng chi nhánh bằng dữ liệu mẫu nếu storage bị hỏng.
- **Multi-Tab Live Bus (`posSyncEngine.ts`):** Kênh `BroadcastChannel('pulsepos_fnb_live_v3')` trao đổi 4 thông điệp (`HELLO`, `HEARTBEAT` chu kỳ `4s`, `STATE_SYNC`, `GOODBYE`), tự loại bỏ tab cũ sau `12s` (`PEER_STALE_TTL_MS`), và chống ghi đè ngược thời gian bằng mốc `sentAtMs` đơn điệu theo từng chi nhánh.

### 3.4 NAPAS 247 EMVCo VietQR (`vietQrEngine.ts`)
- Đóng gói chuẩn TLV Merchant-Presented QR với AID `A000000727`, mã dịch vụ chuyển nhanh tài khoản `QRIBFTTA`, mã tiền tệ ISO 4217 `704` (VND), Tag `54` số tiền động, Tag `62-08` nội dung đơn hàng đã làm sạch, và Tag `6304` + kiểm tổng **CRC-16/CCITT-FALSE** (đa thức `0x1021`, khởi tạo `0xFFFF`).

---

## 4. Chiến Lược Đồ Họa 3D 60 FPS & Chống Lag SwiftShader

`StudioStageRuntime` (`src/graphics/studioStageRuntime.ts`) và `roasterySceneBuilder.ts` áp dụng kỷ luật tối ưu đồ họa đa tầng để giữ khung hình mượt mà trên cả GPU rời, GPU tích hợp laptop lẫn trình kết xuất phần mềm headless SwiftShader:

1. **Tuyệt Đối 0 `PointLight` & 0 `MeshPhysicalMaterial` Clearcoat:**
   - Hệ thống chiếu sáng chỉ gồm `1 HemisphereLight`, `1 DirectionalLight` mặt trời đổ bóng qua cửa sổ Crittall, `1 DirectionalLight` bù ánh sáng ấm không tính bóng, và ánh sáng môi trường `SkyDiurnalPMREM` IBL. Việc loại bỏ hoàn toàn `PointLight` và lớp `clearcoat` triệt tiêu nghẽn biên dịch shader và sụt FPS trên SwiftShader.
2. **10 Bộ Vật Liệu PBR Thuần Thủ Tục & 4 Custom GLSL Shaders:**
   - Sinh 10 bộ texture `DataTexture` (`map`, `normalMap` Sobel, `roughnessMap`, `metalnessMap`) ngay trong RAM (`256x256` tuần hoàn không mối nối) mà không cần tải hàng chục megabyte ảnh nặng từ mạng: Sàn gỗ sồi xương cá, Đá Travertine Ý, Gạch nung Terracotta, Nan gỗ óc chó, Gỗ sồi xông khói, Đồng thau xước, Đồng gân sọc, Thép Obsidian, Da Cognac và Đá cẩm thạch Calacatta.
   - 4 shader GLSL tùy chỉnh có gắn nhãn `tvtCustomShader`: `AtmosphericSkyGLSL`, `InteriorParallaxGLSL` (mặt tiền phố Sài Gòn bên ngoài cửa kính), `VolumetricSteamGLSL` (hơi nước quầy espresso), và `SectionCutawayGLSL` (cắt mái góc nhìn mặt bằng).
3. **Phát Hiện 3 Tầng GPU & Giới Hạn Tốc Độ Chủ Động:**
   - **Discrete GPU (`high-gpu`):** `maxDpr = 1.5`, `shadowMapSize = 1024`, tùy chọn HDR `UnrealBloomPass` độ phân giải một nửa (`0.5x`), adaptive DPR giảm mềm `1.0 -> 0.85 -> 0.72` nếu khung hình chậm.
   - **Integrated Laptop GPU (`high-gpu`):** `maxDpr = 1.25`, `shadowMapSize = 1024`, tắt Bloom hậu kỳ để giữ vững 60 FPS.
   - **Software / SwiftShader (`balanced-swiftshader`):** `maxDpr = 0.85–0.9`, `shadowMapSize = 512`, `PCFShadowMap`, và nhịp vẽ có kiểm soát (`minFrameIntervalMs = 115–165ms`) để không bao giờ treo luồng chính UI.
4. **Cơ Chế Zero-Allocation & Tạm Dừng GPU Tuyệt Đối (`0% GPU`):**
   - **On-demand shadow baking (`shadowMap.autoUpdate = false`):** Chỉ nướng lại shadow map khi kéo bàn, đổi góc cắt mái, hoặc sau `180ms` debounce khi kéo thanh giờ ánh sáng — không bao giờ nướng lại 60 lần/giây khi xoay camera.
   - **Zero per-frame allocations:** Tái sử dụng toàn bộ `StageScratchPool` (`Vector3`, `Matrix4`, `Raycaster`), pool 4 cung vé Bezier cố định (`ARC_POOL_SIZE = 4`), và `InstancedMesh` cho toàn bộ bàn, ghế và bánh Croissant.
   - **WebGL2 Non-Blocking `fenceSync` & Scroll Yield:** Kiểm tra hàng đợi GPU bằng `clientWaitSync(..., 0, 0)` tránh dồn lệnh; tự động nhường băng thông GPU trong `220ms` khi người dùng cuộn trang.
   - **Tạm dừng 0% GPU khi đọc tài liệu / mở modal:** Lắng nghe `IntersectionObserver`, `document.visibilitychange`, và sự kiện tùy chỉnh **`window.dispatchEvent(new CustomEvent('tvt:pause-bg-webgl', { detail: { paused } }))`** từ mọi modal cũng như **`ProjectDocsDrawer`**.

---

## 5. Bảo Mật OWASP & Chính Sách CSP Nghiêm Ngặt / Security & Strict CSP

Cấu hình phòng thủ đồng nhất giữa thẻ meta trong `index.html` và tiêu đề HTTP trong `nginx.conf`:

```text
Content-Security-Policy:
  default-src 'self';
  script-src 'self';
  style-src 'self' 'unsafe-inline' https://fonts.googleapis.com;
  font-src 'self' https://fonts.gstatic.com;
  img-src 'self' data: blob: https://img.vietqr.io;
  connect-src 'self';
  object-src 'none';
  base-uri 'self';
  frame-ancestors 'none';
```

- **Zero DOM Injection / Zero XSS:** Tuyệt đối không dùng `dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`, hay `eval`. Kể cả trình đọc tài liệu **`ProjectDocsDrawer`** cũng phân tích Markdown thành cây **React JSX thuần** và chỉ cho phép liên kết an toàn (`https://`, `http://`, `#`).
- **Zero Blind Localhost Probing:** `apiClient.ts` không bao giờ gọi `fetch('http://localhost:...')` một cách mù quáng, đảm bảo `0` lỗi mạng và `0` vi phạm `connect-src 'self'` trên mọi môi trường triển khai tĩnh.
- **Hardened HTTP Headers (`nginx.conf`):** Bật đầy đủ `Referrer-Policy: strict-origin-when-cross-origin`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, và `Permissions-Policy: camera=(), microphone=(), geolocation=()`.
