# 02. Hướng Dẫn Sử Dụng / Interactive User Guide — PulsePOS & Cloud F&B

> **Hướng dẫn thao tác từng bước toàn bộ Sàn Xưởng Rang 3D Sống Động, 4 Pha Điều Phối Nhân Vật, Khóa Bàn 409, Hàng Đợi KDS và Các Phòng Thí Nghiệm Vận Hành**
>
> *Step-by-step operational walkthrough covering the 3D Living Roastery Stage, 4 Choreography Phases, Camera & Diurnal Lighting Controls, Optimistic 409 Table Locks, Multi-Tab KDS Queue, and Quantitative F&B Labs.*

---

## 1. Cấu Trúc Giao Diện Tổng Thể / Workspace Layout Overview

Giao diện PulsePOS được tổ chức theo 3 tầng tác nghiệp không che khuất nhau:

1. **Thanh Điều Hướng Trên Cùng (`TopBar`, cao `50px`):**
   - **Trái:** Thương hiệu `PulsePOS v6.0` và bộ chọn chi nhánh (`Q1 Nguyễn Huệ`, `Q2 Thảo Điền`, `Q7 Phú Mỹ Hưng`). Đổi chi nhánh sẽ tải riêng sơ đồ bàn, tồn kho BOM, vé KDS và sổ đơn đã thanh toán của chi nhánh đó.
   - **Giữa:** 5 tab phân hệ nghiệp vụ chuyên sâu: `POS`, `Bếp KDS / KDS`, `Thực đơn / Menu BCG`, `Hàng đợi / Erlang-C`, `Báo cáo / Shift P&L` (có huy hiệu đếm bàn đang phục vụ, vé KDS đang mở, và nguyên liệu sắp hết).
   - **Phải:** Nhãn chế độ kết nối (`DETERMINISTIC TWIN` hoặc `LIVE API`), nút mở tài liệu **`Docs` / `Tài Liệu`**, nút giả lập **`QR`** gọi món tại bàn, đổi tiền tệ **`VNĐ / USD`**, đổi ngôn ngữ **`VI / EN`**, chuyển giao diện **Sáng / Tối**, và nút đóng/mở **Thanh Kiểm Tra Phải (Inspector Rail)**.
2. **Khung Sân Khấu 3D & Thanh Kiểm Tra Phải (Above-the-Fold Hero Stage):**
   - Bên trái là **Sàn Xưởng Rang 3D (`RoasteryFloor3DStage`)** luôn hiển thị bền bỉ không bị khởi tạo lại khi đổi tab.
   - Bên phải là **Thanh Kiểm Tra 6 Tab (`RoasteryInspectorRail`)** gọn `336px`: `POS`, `Bếp / KDS`, `Sơ đồ / Plan`, `M/M/c`, `Chiết / Brew`, `P&L`.
3. **Khu Vực Nghiệp Vụ Chuyên Sâu (Below-the-Fold Workbench Suite):**
   - Cuộn xuống dưới sân khấu 3D để sử dụng màn hình tác nghiệp đầy đủ của phân hệ đang chọn trên `TopBar`.

---

## 2. Điều Khiển Sàn Sống Động 3D (4 Pha Hoạt Cảnh) / Living World Choreography Phases

Ngay phía trên thanh công cụ đáy của sân khấu 3D là thanh **`Sàn Sống Động / Living Floor`** (`roastery-living-floor-bar`). Bạn có thể để hệ thống tự động luân chuyển (`Tự động / Auto`) qua chu kỳ `39 giây` hoặc nhấn chọn trực tiếp từng pha để khóa và quan sát chi tiết:

| Pha Hoạt Cảnh | Tên VI / EN | Thời Lượng | Diễn Biến Trực Quan Trong Sàn 3D |
| :--- | :--- | :--- | :--- |
| **Phase 1** | **Rang Mẻ Sáng** / *Morning Roast* | `9.5s` | Lồng rang đồng góc phải tăng tốc quay (`1.68x`) và phát sáng hổ phách mạnh; Head Barista nén và khóa portafilter vào họng máy espresso; vị khách từ sảnh bước tới quầy thu ngân; khách tại bàn `T08` làm việc trên laptop phát sáng. |
| **Phase 2** | **Chiết Xuất & Latte** / *Espresso Pull* | `9.5s` | Head Barista kéo shot 9-bar và nghiêng ca đánh sữa inox rót dòng sữa mịn tạo hình latte art vào ly gốm trên mặt đá Calacatta; làn hơi nước thể tích (`VolumetricSteamGLSL`) bốc mạnh từ quầy bar; vòng Pickup Pass nhấp nháy sẵn sàng và bắn cung vé đơn từ bàn `T08` về quầy bar. |
| **Phase 3** | **Thanh Toán NFC** / *NFC Rush* | `9.5s` | Khách tại quầy đưa thẻ contactless chạm vào đầu đọc NFC; 3 vòng tròn xanh ngọc lục bảo lan tỏa đồng tâm; màn hình POS chuyển sang `NFC PAID · OK (0.2s)`; máy in nhiệt đẩy dần cuộn hóa đơn giấy lên; KDS nháy xác nhận đơn mới. |
| **Phase 4** | **Phục Vụ Tận Bàn** / *Table Service* | `10.5s` | Nhân viên phục vụ bưng khay gỗ óc chó-đồng chở 2 ly latte bốc khói lướt êm dọc hành lang sảnh gỗ sồi (không che khuất tầm nhìn Head Barista) tới cạnh bàn `T08`, nghiêng khay trình bày món; khách ngồi tại `T08` nâng ly gốm thưởng thức. |

- **Khóa pha thủ công:** Khi bạn nhấn vào bất kỳ nút pha nào trong 4 pha trên, chế độ `Auto` tự động tắt để bạn thoải mái xoay camera quan sát cận cảnh pha đó vô thời hạn. Nhấn lại nút **`Tự động / Auto`** để tiếp tục chu kỳ tự động.

---

## 3. Thao Tác Camera, Ánh Sáng Ca Làm & Đơn Hàng Trực Tiếp Trên Sàn 3D

### 3.1 Điều Khiển Góc Nhìn & Tương Tác Chuột
- **Xoay & Dịch chuyển:** Kéo chuột trái trên nền 3D để xoay quỹ đạo (`OrbitControls` có giảm chấn mượt); giữ chuột phải để trượt khung nhìn; giữ **`Ctrl / Alt / Meta` + Cuộn chuột** để phóng to / thu nhỏ khoảng cách (`3.8m – 19.5m`) mà không cản trở thao tác cuộn trang web.
- **4 Góc Camera Cài Đặt Sẵn (Bottom Dock):**
  - **`Tổng quan / Hero`** (`overview`): Góc kiến trúc 3/4 nhìn bao quát cửa kính Crittall, phố Sài Gòn nắng vàng, quầy espresso, máy rang đồng và bàn gỗ sồi.
  - **`Quầy Bar / Espresso`** (`barista-pov`): Góc nhìn chân thực từ phía sau máy espresso 3-group nhìn xuyên qua làn hơi nước ra toàn bộ sảnh khách.
  - **`Máy Rang / Roaster`** (`roaster-alcove`): Cận cảnh lồng rang cà phê đồng quay và khay làm nguội hạt trong buồng kính.
  - **`Mặt cắt / Cutaway`** (`floorplan`): Kích hoạt shader **`SectionCutawayGLSL`** nhấc bỏ trần nhà ở độ cao `2.65m`, chuyển sang góc nhìn mặt bằng kiến trúc từ trên xuống để quan sát tổng thể 12 bàn.
- **Nhấn trực tiếp vào bàn 3D (`T01–T12`):** Di chuột qua bất kỳ bàn nào sẽ hiện thẻ gọi thông minh (*Hover Callout Pin*) không chồng chéo; nhấn chuột trái vào bàn để chọn bàn đó trong POS và phóng cung vé thử nghiệm màu đồng-hổ phách về quầy bar.

### 3.2 Ánh Sáng Ca Làm & Bộ Đếm Barista
- **Ánh sáng theo giờ (`Diurnal Lighting`):** Nhấn nhanh 3 mốc **`09:30`** (*Cao điểm sáng*), **`16:30`** (*Nắng chiều vàng*), **`20:30`** (*Bar tối xưởng rang*), hoặc kéo thanh trượt mượt từ `06:30` đến `22:30`. Hệ thống tự động tái tạo bản đồ phản chiếu bầu trời (`SkyDiurnalPMREM`), góc nắng xiên qua cửa kính Crittall, và bật ấm hệ thống đèn thả đồng vào buổi tối.
- **Bộ chọn số lượng Barista (`1–5`, góc trên bên phải sân khấu 3D):** Nhấn **`-`** hoặc **`+`** để thay đổi trực tiếp số nhân sự pha chế. Số nhân vật Barista đứng sau quầy 3D thay đổi ngay lập tức đồng thời cập nhật lại tỷ lệ sử dụng `rho%` và thời gian chờ `Wq` của mô hình Erlang-C.
- **Hành động nhanh trên thanh đáy 3D:**
  - **`Gửi Txx / Fire Txx`:** Gọi nhanh món Cold Brew cho bàn đang chọn và phóng cung vé 3D về quầy bar.
  - **`+3x` (Rush Burst):** Bật chế độ cao điểm và bắn đồng loạt 3 đơn hàng từ `T01`, `T05`, `T09` để thử nghiệm tình trạng quá tải hàng đợi.
  - **`Ra món / Bump`:** Chuyển nhanh vé KDS tiếp theo sang bước hoàn thành kế tiếp và nháy cập nhật màn hình KDS gắn trên quầy bar 3D.
  - **`Matcha`:** Gửi nhanh một ly Dirty Matcha cho bàn đang chọn kèm cung bay màu xanh ngọc.

---

## 4. Quy Trình Nghiệp Vụ Cốt Lõi / Core Operational Workflows

### 4.1 POS Thu Ngân, Khóa Bàn Lạc Quan 409 & Thanh Toán VietQR
1. **Chọn bàn & Kiểm tra Khóa Bàn Lạc Quan (`Optimistic 409 Seat Lock`):**
   - Trong tab **`POS`** của Thanh Kiểm Tra Phải, chọn một bàn trong lưới `T01–T12`.
   - Nhấn **`Giữ khóa / Hold Lock`** để máy POS hiện tại (`POS-COUNTER-01`) chiếm khóa đặt chỗ với hiệu lực `15 phút` (`900s`) và phiên bản `v1`.
   - Nhấn **`Thử 409 / Test 409`** để giả lập một thiết bị Host/POS thứ hai cố tình chiếm cùng bàn đó — hệ thống lập tức trả về cảnh báo đỏ **`HTTP 409 TABLE_SEAT_LOCKED`** kèm tên terminal đang giữ khóa và số phiên bản, chặn đứng xung đột xếp trùng bàn.
   - Nhấn **`Mở / Free`** để giải phóng khóa khi bàn trống.
2. **Tạo phiếu gọi món & Tùy chọn Modifier:**
   - Nhấn nhanh vào 6 món chủ lực trên Inspector Rail, hoặc cuộn xuống phân hệ **`POS`** đầy đủ để lọc theo danh mục (Cà phê, Matcha & Cold Brew, Bánh nướng, Brunch), bấm tùy chỉnh Size M/L, Ít đá/Đường, Sữa yến mạch, Extra Shot, áp mã giảm giá (`PULSE10`, `MORNING20K`), và bật/tắt VAT `8%`.
3. **Tách Bill, Gửi Bếp & Thu Tiền:**
   - Nhấn **`Tách / Split`** để chia hóa đơn đều theo số khách hoặc theo từng món.
   - Nhấn **`Gửi KDS / Fire KDS`** để bắn phiếu xuống quầy pha chế mà chưa thu tiền (phù hợp ăn tại bàn trả sau).
   - Nhấn **`Thu tiền / Pay`** để vừa gửi KDS vừa mở hộp thoại thanh toán **Tiền mặt**, **Thẻ**, hoặc **NAPAS 247 VietQR** (hiển thị mã QR chuẩn EMVCo có nội dung Tag `62-08` tự động và CRC-16 xác thực). Sau khi xác nhận, hóa đơn nhiệt **80mm** xuất hiện sẵn sàng in qua `window.print()`.

### 4.2 Hàng Đợi Bếp KDS & Ghép Nối Đa Tab Thời Gian Thực
1. Chuyển sang tab **`Bếp / KDS`** ở Inspector Rail hoặc phân hệ **`Bếp KDS`** đầy đủ.
2. Theo dõi 3 cột trạng thái **`Đang chờ (Queued)`**, **`Đang làm (Preparing)`**, **`Sẵn sàng (Ready)`**. Tích chọn từng món lẻ hoàn thành hoặc nhấn nút chuyển trạng thái tuần tự **`Bắt đầu pha chế -> Xong món (Ready) -> Trả khách (Serve)`**.
3. Nhấn **`+ Đơn GrabFood`** để giả lập đơn giao hàng ưu tiên (`rush`) đổ trực tiếp vào hàng đợi, hoặc theo dõi màu đồng hồ SLA: Xanh (`< 3m`), Vàng cam (`3–6m`), Đỏ nhấp nháy (`>= 6m`).
4. **Thử nghiệm đồng bộ đa tab thực tế (`< 50ms`):** Mở thêm một tab trình duyệt cùng địa chỉ kèm tham số **`?workspace=kds`**. Hai tab tự khám phá qua `BroadcastChannel('pulsepos_fnb_live_v3')` bằng gói tin `HELLO / HEARTBEAT`; khi bạn gửi đơn từ tab POS, phiếu sẽ bật lên ngay lập tức ở tab KDS thứ hai và ngược lại khi bếp báo `Ready`.

### 4.3 Thiết Kế Sơ Đồ Bàn 2D–3D & Phòng Cháy 60 Chỗ
1. Mở tab **`Sơ đồ / Plan`** trên Inspector Rail (hoặc nút mở hộp thoại `Floorplan Designer` đầy đủ).
2. Kéo trực tiếp biểu tượng bàn trên bản đồ 2D để đổi vị trí `(floorX, floorZ)` — bàn 3D tương ứng dịch chuyển tức thì trên sàn gỗ sồi (kể cả hai vị khách đang ngồi ở `T08` cũng di chuyển theo!).
3. Thêm bàn mới (`2–10` ghế, khu vực `Window / Patio / Bar / VIP`), điều chỉnh số ghế, và quan sát thanh cảnh báo **giới hạn an toàn phòng cháy `60` chỗ**. Hệ thống tự động chặn xóa bàn đang có khách/vé KDS hoặc các kênh hệ thống (`TAKEAWAY`, `DELIVERY`).

### 4.4 Phòng Thí Nghiệm Hàng Đợi `M/M/c`, Chiết Xuất Darcy, Newsvendor & Menu BCG
- **Tab `M/M/c` & Phân hệ `Erlang-C`:** Kéo thanh trượt tốc độ đơn đến **`lambda` (`10–115` / `20–140` đơn/giờ)** và số Barista **`c` (`1–5`)**. Khi `rho >= 100%`, huy hiệu chuyển đỏ **`OVERLOADED`** (`Wq = INF`). Nhấn **`Áp dụng c* / Apply c*`** để hệ thống tự chỉnh số Barista tối ưu đạt SLA. Tại phân hệ `Erlang-C` bên dưới, so sánh biểu đồ tồn đọng 15 phút (`08:00–10:00`) giữa đội hình hiện tại và `+1 Barista` cùng đường cong chi phí kinh tế ròng.
- **Tab `Chiết / Brew` (Darcy & Newsvendor):**
  - Điều chỉnh **Áp suất bơm (`6.0–11.0 bar`)**, **Cỡ xay hạt (`220–520 um`)**, và **Thời gian chiết (`18–40 s`)** để đưa chấm mục tiêu `(EY%, TDS%)` rơi vào vùng xanh **SCA Sweet Spot `18–22%`** (tránh chua `< 18%` hoặc đắng `> 22%`).
  - Điều chỉnh **Nhu cầu trung bình/ngày (`20–120` bánh)** trong khung **Newsvendor Pastry Par** để tính ngay sản lượng bánh nướng tối ưu **`Q*`**, xác suất hết hàng và lợi nhuận kỳ vọng mỗi ngày.
- **Phân hệ `Thực đơn / Menu BCG`:** Kéo thanh trượt **Lạm phát giá hạt Arabica & sữa yến mạch (`-10%..+35%`)** để quan sát các món dịch chuyển trên đồ thị 4 góc phần tư BCG (`Stars`, `Plowhorses`, `Puzzles`, `Dogs`), sau đó nhấn **1-Click Dynamic Repricing Optimizer** để tự động khôi phục biên gộp toàn thực đơn `>= 68.0%`.
- **Tab `P&L` & Chốt Ca:** Xem doanh thu ca, tỷ lệ đạt SLA, nhấn **`Nhập kho / Restock`** cho nguyên liệu dưới ngưỡng cảnh báo, hoặc xuất **`In Báo Cáo P&L A4 (PDF)`**, **`UTF-8 CSV`** (có BOM chuẩn tiếng Việt Excel), và **`Shift JSON`**.

---

## 5. Bảng Phím Tắt Nhanh / Keyboard Shortcuts Reference

| Phím Tắt | Chức Năng (VI) | Function (EN) |
| :--- | :--- | :--- |
| **`1` – `5`** | Chuyển nhanh 5 phân hệ (`POS`, `KDS`, `Menu BCG`, `Erlang-C`, `Shift P&L`) | Switch between the 5 operational workspaces |
| **`Space`** | Chạy / Tạm dừng mô phỏng Sàn 3D | Play / Pause 3D Roastery Floor simulation |
| **`R`** | Đặt lại góc nhìn camera 3D mặc định (`overview`) | Reset 3D camera to flagship hero framing |
| **`L`** | Chuyển nhanh ngôn ngữ Tiếng Việt / English | Toggle bilingual `VI / EN` mode |
| **`Ctrl + K`** | Mở bảng tìm kiếm nhanh lệnh, bàn và món ăn (`CommandPalette`) | Open quick Command Palette |
| **`?`** | Bật / Tắt bảng chú giải phím tắt | Toggle Studio Shortcut Legend |
| **`Esc`** | Đóng hộp thoại, bảng phím tắt hoặc ngăn Tài liệu đang mở | Close active modal, shortcut legend, or Docs Drawer |
