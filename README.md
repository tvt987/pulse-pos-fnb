# PulsePOS & Cloud F&B (v2.0 VIP PRO)

Multi-branch **Specialty Coffee & Artisan Bistro POS Terminal**, **Real-Time Kitchen Display System (KDS)**, **Table QR Self-Order Simulator**, and **Persistent Shift Analytics & BOM Inventory SaaS**.

- **Live Demo:** https://tvt987.github.io/pulse-pos-fnb/
- **Architecture:** React 19 + TypeScript Strict + Vite 6 + Tailwind CSS v4 + Offline ISO-18004 EMVCo VietQR + IndexedDB/localStorage Shift Ledger + Vitest
- **Author:** TVT Studio · Custom POS & Retail Architecture

## Key Modules (v2.0 VIP PRO)

1. **Cashier POS Terminal, Floorplan & Real Offline EMVCo + Live Techcombank VietQR**
   - 8 dining tables (`T01`–`T08`) + `Mang Đi / Takeaway` + `GrabFood / Delivery` with live occupancy and active bill totals.
   - 12 curated Specialty Coffee, Matcha/Cold Brew, Viennoiserie, and All-Day Brunch items with custom modifier configuration (`Size M/L`, Ice/Sugar, Oat Milk `+12K`, Extra Shot `+15K`, Sea Salt Cream `+10K`).
   - **Real Offline EMVCo NAPAS 247 + Live Techcombank VietQR (`970407` / `19077742964012` / `TRUONG VAN TINH`)** with verified CRC-16/CCITT-FALSE checksums, editable **Auto-Fill Order Memo** (Tag 62-08), offline scannable SVG QR + Live VietQR.io mode toggle, Smart Split-Bill Calculator, promo vouchers (`PULSE10`, `MORNING20K`), VAT 8% toggle, cash change calculator, and **printable 80mm Thermal Receipt (`@media print`)** with embedded EMVCo VietQR.
2. **Interactive Table QR Self-Order Simulator**
   - Pick any dine-in table (`T01`–`T08`) to render its real scannable tabletop QR standee, click **Simulate Guest QR Scan**, build an order inside the interactive mobile web menu (with optional Techcombank VietQR pre-pay), and **push straight to the live Kitchen KDS queue** with automatic BOM stock deduction.
3. **Real-Time Kitchen Display System (KDS)**
   - Synchronized 3-stage Kanban board (`New Queue` -> `In Progress` -> `Ready for Pickup`) receiving POS, GrabFood, and `TABLE QR` self-orders in real time.
   - Live ticking `MM:SS` SLA timers (`<3m` emerald, `3–6m` amber, `>6m` rose), item-level checklist strike-throughs, station filter (`Barista` / `Kitchen`), and persisted KDS bump times synced into Shift Analytics.
4. **Persistent IndexedDB / `localStorage` Shift Ledger & Low-Stock Auto-Purchase-Order Generator**
   - All closed orders, KDS bump times, and BOM inventory deductions persist cleanly across browser reloads via dual `localStorage` + `IndexedDB` storage with schema validation and 1-click shift demo reset.
   - Real-time **1-Click Restock Auto-Purchase-Order Generator (`.csv` UTF-8 BOM + `.md`)** highlights automatically whenever any ingredient drops below its reorder threshold, alongside **printable A4 Shift Z-Report (`@media print`)** and `.csv`/`.json` Z-Report exports.

## Scripts

```bash
npm install
npm test       # 43 Vitest unit tests across 7 pure engines
npm run build  # TypeScript strict check + Vite production build
npm run preview
```
