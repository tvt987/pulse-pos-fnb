# 01. Tổng Quan Dự Án / Project Overview — PulsePOS & Cloud F&B (v6.0)

> **Hệ thống Vận hành Bản sao Số 3D Xưởng Rang Cà phê Đặc sản Ý-Sài Gòn, POS Đa Chi Nhánh, KDS Thời Gian Thực, Mô Hình Toán Học Vận Hành & API `.NET 10`**
>
> *Enclosed Italian-Saigon 3D Specialty Coffee Roastery Operations Twin, Multi-Branch Touch POS, Real-Time Kitchen Display System (KDS), Closed-Form Operations Physics & Clean Architecture `.NET 10` Parity.*

---

## 1. Tóm Tắt Điều Hành / Executive Summary

**Tiếng Việt:**
**PulsePOS & Cloud F&B (v6.0)** là nền tảng quản trị vận hành F&B cấp doanh nghiệp cho chuỗi xưởng rang cà phê đặc sản gồm 3 chi nhánh tại TP. Hồ Chí Minh (**Q1 Nguyễn Huệ**, **Q2 Thảo Điền**, **Q7 Phú Mỹ Hưng**). Dự án kết hợp trực quan một **Sàn Xưởng Rang 3D Sống Động (Living World 3D Roastery Twin)** chạy mượt 60 FPS với thanh kiểm tra tác nghiệp 6 tab (`POS`, `KDS`, `Plan`, `M/M/c`, `Brew`, `P&L`) và 5 phân hệ nghiệp vụ chuyên sâu bên dưới (`POS`, `Bếp KDS`, `Thực đơn BCG`, `Hàng đợi Erlang-C`, `Báo cáo Shift P&L`). Toàn bộ các mô hình toán học cốt lõi được đảm bảo **đồng nhất kết quả giữa TypeScript và `.NET 10` (`PulsePos.Domain`)** qua bộ dữ liệu chuẩn chung `tests/golden_vectors.json`.

**English:**
**PulsePOS & Cloud F&B (v6.0)** is an enterprise hospitality operations platform engineered for a 3-branch specialty coffee roastery chain in Ho Chi Minh City (**D1 Nguyen Hue**, **D2 Thao Dien**, **D7 Phu My Hung**). It unifies a persistent 60 FPS **Living World 3D Roastery Twin** with a 6-tab right-hand operations inspector (`POS`, `KDS`, `Plan`, `M/M/c`, `Brew`, `P&L`) and 5 code-split deep hospitality workspaces (`POS`, `KDS`, `Menu BCG`, `Erlang-C Queue Lab`, `Shift P&L`). Every quantitative operations model achieves **bit-identical cross-language mathematical parity** between the browser TypeScript deterministic twin and the Clean Architecture `.NET 10` backend (`PulsePos.Domain`), verified by shared `tests/golden_vectors.json`.

---

## 2. Bài Toán Nghiệp Vụ Thực Tế / Real-World F&B Domain Problems Solved

Các chuỗi cà phê đặc sản và bistro doanh thu cao thường đối mặt với 6 điểm nghẽn chí mạng trong giờ cao điểm sáng (`08:00–10:00`):

| # | Điểm Nghẽn Thực Tế (VI) | Real-World Bottleneck (EN) | Giải Pháp Kiến Trúc Trong PulsePOS |
| :--- | :--- | :--- | :--- |
| 1 | **Tắc nghẽn quầy pha chế giờ cao điểm** dẫn đến vượt SLA và khách bỏ đi (*walk-away churn*). | **Peak-hour espresso bar saturation** causing SLA breaches (`> 7 min`) and silent walk-away revenue loss. | Mô phỏng hàng đợi đa kênh **Exact Erlang-C `M/M/c`** (`roasteryPhysicsEngine.ts` + `kitchenQueueEngine.ts`), cảnh báo ranh giới quá tải (`rho >= 1`), tính nhân sự tối ưu `c*` và số phút hoàn vốn khi thêm `+1 Barista`. |
| 2 | **Xung đột xếp bàn & bán âm kho bánh giới hạn** khi nhiều thu ngân/host cùng thao tác đồng thời. | **Concurrent table double-seating & overselling limited bakery batches** across multiple POS/host terminals. | Cơ chế **Optimistic Concurrency HTTP 409 Table-Seat Lock** (`tableLockEngine.ts`, TTL `900s`, version guard) và **Atomic Inventory Guard HTTP 409 `OUT_OF_STOCK_LOCK`** (`roastery3dEngine.ts`, `InventoryDeductionEngine.cs`) chống trừ kho dở dang. |
| 3 | **Bào mòn biên lợi nhuận gộp ngầm** khi giá hạt Arabica Cầu Đất và sữa yến mạch biến động. | **Silent gross margin erosion** when Cau Dat Arabica beans and barista oat milk supplier costs spike. | **Kasavana-Smith BCG Menu Engineering Matrix** (`menuEngineeringEngine.ts`) với thanh trượt lạm phát `-10%..+35%` và bộ **Dynamic Repricing Optimizer** tự động đề xuất tăng giá có chặn (`+1,000–5,000 VND`) để khôi phục biên gộp `>= 68.0%`. |
| 4 | **Chiết xuất Espresso thiếu nhất quán & hủy bánh nướng cuối ngày** làm thất thoát COGS. | **Inconsistent espresso extraction & daily laminated pastry spoilage vs. stockouts**. | Mô hình vật lý dòng chảy **Darcy-Kozeny Espresso** kiểm soát bảo toàn khối lượng `TDS% * yield = dose * EY%` theo vùng chuẩn **SCA 18–22%**, kết hợp mô hình **Newsvendor Pastry Par `Q*`** tìm mức nướng tối ưu theo phân vị tới hạn `c_u / (c_u + c_o)`. |
| 5 | **Độ trễ truyền phiếu POS xuống Bếp/Bar và rủi ro rớt mạng LAN/WAN**. | **POS-to-Kitchen ticket latency and cloud outage fragility** during peak service. | Kiến trúc **Offline-First Dual Local Ledger** (`localStorage` + `IndexedDB`, schema v3) kết hợp đồng bộ đa tab **sub-50ms `BroadcastChannel('pulsepos_fnb_live_v3')`** giữa Thu ngân POS và Màn hình Bếp `?workspace=kds`. |
| 6 | **Sai sót nhập liệu chuyển khoản và tách hóa đơn nhóm phức tạp**. | **Manual bank transfer errors and slow table check splitting**. | Sinh mã **NAPAS 247 EMVCo VietQR** (`970407` Techcombank) có kiểm tổng **CRC-16/CCITT-FALSE** và nội dung Tag `62-08` tự động, vẽ QR chuẩn ISO/IEC 18004 bằng SVG thuần offline, kèm máy tính **Smart Split-Bill** và in hóa đơn nhiệt **80mm** / báo cáo chốt ca **A4 Z-Report**. |

---

## 3. Mục Tiêu Hệ Thống / System Goals

1. **Persistent Archetype A1 3D Operations Twin:** Giữ cố định sân khấu WebGL 3D xưởng rang (`RoasteryFloor3DStage`) ở vùng hiển thị trung tâm — không bao giờ bị unmount khi chuyển tab nghiệp vụ, đồng bộ hai chiều tức thì với sơ đồ bàn 2D, vé KDS, tồn kho bánh Croissant và số lượng Barista (`1–5`).
2. **Zero-Error Dual Transport (`DETERMINISTIC TWIN` / `LIVE API`):** Vận hành hoàn hảo không lỗi mạng trên static hosting (GitHub Pages) ở chế độ `DETERMINISTIC TWIN`, và tự động kết nối cùng nguồn `/api/v1/*` tới dịch vụ `.NET 10` khi triển khai sau Nginx Docker Compose (`?api=live`).
3. **Bilingual & Multi-Currency Hospitality Standard:** Hỗ trợ chuyển đổi tức thì **Tiếng Việt / English** (`VI / EN`), tiền tệ **VND / USD** (tỷ giá quy đổi cố định `25,000 VND/USD`, VAT `8%`), và chế độ ánh sáng **Sunlit Daylight Roastery** (`#F7F3EC`) / **Evening Roastery Dark Mode** (`#181311`).
4. **Enterprise Data Integrity & Security:** Bảo vệ bằng `Idempotency-Key` chống tạo trùng đơn hàng (`X-Idempotency-Replay`), Strict Content Security Policy (CSP), không sử dụng `dangerouslySetInnerHTML`, không `eval`, và không emoji UI.

---

## 4. Các Năng Lực Chủ Lực / Flagship Capabilities

### 4.1 Vận Hành Sàn 3D & Sơ Đồ Bàn Hai Chiều (Bidirectional 2D–3D Floorplan & 3D Stage)
- 12 bàn ăn tại chỗ (`T01–T12`) phân bổ trên 4 khu vực (**Sunlit Window**, **Tasting Bar**, **Oak Main Hall**, **Roaster Lounge / VIP**) cùng 2 kênh hệ thống (**Takeaway `MĐ`**, **GrabFood / Delivery `GRAB`**).
- Kéo thả tọa độ bàn `(floorX, floorZ)` trên sơ đồ 2D (`FloorplanInteractive2D`) cập nhật ngay lập tức `InstancedMesh` trên sàn 3D và kiểm tra tuân thủ **giới hạn phòng cháy 60 chỗ ngồi** (`FIRE_CODE_MAX_SEATS = 60`).
- Phóng cung đường vé gọi món Parabolic Quadratic Bezier 3D từ mặt bàn bay thẳng về quầy Espresso Bar Pass (`ESPRESSO_BAR_PASS_POS`) hoặc Bakery Pass (`BAKERY_PASS_POS`).

### 4.2 Điểm Bán Hàng Touch POS, Tách Bill & Thanh Toán VietQR
- Thực đơn 12 SKU cà phê đặc sản, matcha, bánh ngàn lớp và brunch kèm 4 nhóm modifier (Size M/L, Đá/Đường, Add-on sữa yến mạch / extra shot / kem muối, Chuẩn bị bếp) và mã khuyến mãi (`PULSE10`, `MORNING20K`).
- Thanh toán Tiền mặt (tính tiền thừa tự động), Thẻ/NFC, và **NAPAS 247 EMVCo VietQR** (SVG offline ISO/IEC 18004 + ảnh VietQR trực tiếp từ `img.vietqr.io`).
- Trình giả lập **Table QR Self-Order** cho phép khách tự quét mã tại bàn, thanh toán trước VietQR và bắn thẳng phiếu xuống KDS.

### 4.3 Màn Hình Bếp KDS & Đồng Bộ Đa Tab Thời Gian Thực
- Máy trạng thái đơn chiều `queued -> preparing -> ready -> served` kèm đồng hồ SLA 3 cấp: Bình thường (`< 3 phút`), Cảnh báo (`3–6 phút`), Tới hạn (`>= 6 phút`).
- Màn hình KDS vật lý gắn ngay trên quầy bar 3D (`drawLiveKdsScreen`) hiển thị trực tiếp tỷ lệ sử dụng `rho%`, thời gian chờ `Wq`, áp suất bơm `bar`, và 3 phiếu ưu tiên hàng đầu.

### 4.4 Bộ 4 Phòng Thí Nghiệm Toán Học & Tài Chính F&B
- **Exact Erlang-C `M/M/c` Queueing:** Tính chính xác `a = lambda/mu`, `rho = a/c`, `P0`, `C(c,a)`, thời gian chờ trung bình `Wq`, xác suất đạt SLA `P(Wq <= t)` và nhân sự tối ưu `c*`.
- **Darcy-Kozeny Espresso Extraction:** Tính độ nhớt nước nóng `eta(T)`, độ thấm bánh cà phê `k`, lưu lượng Darcy `Q`, tỷ lệ chiết xuất `EY%` và tổng chất rắn hòa tan `TDS%` trên biểu đồ vùng ngọt **SCA 18–22%**.
- **Newsvendor Pastry Par `Q*`:** Tối ưu sản lượng bánh Croissant hàng ngày bằng hàm nghịch đảo phân phối chuẩn `Phi^-1` (xấp xỉ hữu tỷ Acklam sai số `< 1.15e-9`).
- **Menu Engineering BCG & Shift P&L:** Phân loại 4 góc phần tư **Stars / Plowhorses / Puzzles / Dogs**, tự động lập đơn đặt hàng nguyên liệu (**Auto-PO**), xuất **PDF A4 Shift Z-Report**, **UTF-8 BOM CSV**, và **Shift JSON**.

---

## 5. Hệ Sinh Thái Nhân Vật Sống Động 3D / Living World 3D Actors Ensemble

Được xây dựng thuần thủ tục trong `src/engines/livingRoasteryActors.ts` và điều phối định danh bởi `src/engines/roasteryActivityDirector.ts` (hoàn toàn **0 PointLight** và **0 cấp phát bộ nhớ trên mỗi khung hình**):

1. **Hero Head Specialty Barista & Dynamic Assistant Baristas (`1–5` người):** Đứng sau quầy đá cẩm thạch Calacatta và máy espresso 3-group La Marzocco; tay trái thao tác tay cầm portafilter đồng thau-gỗ óc chó, tay phải rót ca đánh sữa inox tạo dòng sữa mịn và làn hơi bốc lên trên ly latte art. Số lượng Barista phụ (`#2..#5`) tự động xuất hiện và vận hành đồng bộ theo bộ chọn số lượng Barista.
2. **NFC Counter Guest & POS Terminal Station:** Khách tại góc phải quầy thu ngân chạm thẻ contactless xanh ngọc lục bảo lên đầu đọc NFC; kích hoạt 3 vòng sóng xác nhận xanh đồng tâm, đổi màn hình cảm ứng POS sang trạng thái `NFC PAID · OK (0.2s)` và đẩy tờ hóa đơn nhiệt trượt ra khỏi máy in.
3. **Animated Tray-Carrying Floor Server:** Nhân viên phục vụ mặc tạp dề bistro bưng khay gỗ óc chó viền đồng chở 2 ly latte nóng bốc khói, di chuyển mượt mà theo lộ trình tránh va chạm từ quầy Pickup Pass dọc hành lang sảnh gỗ sồi đến bàn `T08` và nghiêng khay trình bày đồ uống.
4. **Two Seated Cafe Guests at Sunlit Oak Table `T08`:** Hai vị khách ngồi tại bàn gỗ sồi `T08` (tự động bám theo tọa độ bàn khi người dùng kéo bàn trên sơ đồ 2D!) — Khách A (kiến trúc sư đeo kính gọng đồi mồi) gõ phím trên laptop nhôm phát sáng hiển thị biểu đồ, Khách B nâng ly gốm latte nóng thưởng thức trong pha phục vụ bàn.
5. **Animated Copper Roaster Drum & Pickup Pass Pulse Ring:** Lồng rang cà phê bằng đồng quay liên tục cùng trục đảo hạt làm nguội, vòng cổ phát sáng nhiệt đối lưu màu hổ phách và vòng tín hiệu `Order Ready` tại quầy trả món.

---

## 6. Giá Trị Kinh Doanh & Hiệu Quả Kỹ Thuật / Business & Engineering ROI

| Chỉ Số Đo Lường | Tác Động Kinh Doanh & Vận Hành | Cơ Sở Kỹ Thuật Kiểm Chứng |
| :--- | :--- | :--- |
| **Giảm tỷ lệ khách bỏ đi giờ cao điểm** | Thêm `+1 Barista` tại ngưỡng bão hòa (`2 -> 3` nhân sự ở ~80 đơn/giờ) hạ độ sử dụng từ `~100%` xuống `~68%`, cắt giảm mạnh thời gian chờ `Wq` và hoàn vốn ca làm việc ngay trong khung cao điểm sáng. | `kitchenQueueEngine.ts` (`MarginalBaristaRoi`, `paybackRushMinutes`) & `KitchenQueueSimulator.cs`. |
| **Bảo vệ biên lợi nhuận gộp `>= 68.0%`** | Chủ động bù đắp cú sốc giá hạt Arabica & sữa yến mạch (`+15%..+35%`) bằng điều chỉnh giá vi mô `+1,000–5,000 VND` trên từng SKU thay vì tăng giá đại trà làm mất khách. | `menuEngineeringEngine.ts` & `MenuEngineeringEngine.cs` (Kasavana-Smith BCG). |
| **Loại bỏ 100% xung đột đặt bàn & bán âm kho** | Chặn triệt để việc hai thu ngân xếp trùng khách cùng 1 bàn hoặc bán vượt tồn kho mẻ bánh Croissant trong giờ cao điểm. | `tableLockEngine.ts` (`HTTP 409 TABLE_SEAT_LOCKED`) & `checkAtomicItemAvailability` (`HTTP 409 OUT_OF_STOCK_LOCK`). |
| **Đồng bộ Thu ngân – Bếp `< 50ms`, 0 chi phí máy chủ nội bộ** | Cho phép ghép nối nhiều iPad/màn hình POS và KDS tại chi nhánh ngay trên trình duyệt mà không phụ thuộc kết nối Internet liên tục. | `posSyncEngine.ts` (`BroadcastChannel`) + `storageEngine.ts` (`localStorage` + `IndexedDB`). |
| **Độ tin cậy đa nền tảng 100% xác thực toán học** | Đảm bảo kết quả dự báo ở trình duyệt offline khớp chính xác với API đám mây `.NET 10`, loại bỏ sai lệch báo cáo giữa chi nhánh và trụ sở chính. | `tests/golden_vectors.json` kiểm chứng đồng thời bởi Vitest (TS) và xUnit (C# `.NET 10`). |
