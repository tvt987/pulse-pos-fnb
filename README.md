# PulsePOS & Cloud F&B

Multi-branch **Specialty Coffee & Artisan Bistro POS Terminal**, **Real-Time Kitchen Display System (KDS)**, and **Live Shift Analytics & BOM Inventory SaaS**.

- **Live Demo:** https://tvt987.github.io/pulse-pos-fnb/
- **Architecture:** React 19 + TypeScript + Vite 6 + Tailwind CSS v4 + Pure Deterministic Engines + Vitest
- **Author:** TVT Studio · Custom POS & Retail Architecture

## Key Modules

1. **Cashier POS Terminal & Floorplan Table Map**
   - 8 dining tables (`T01`–`T08`) + `Mang Đi / Takeaway` + `GrabFood / Delivery` with live occupancy and active bill totals.
   - 12 curated Specialty Coffee, Matcha/Cold Brew, Viennoiserie, and All-Day Brunch items with custom modifier configuration (`Size M/L`, Ice/Sugar, Oat Milk `+12K`, Extra Shot `+15K`, Sea Salt Cream `+10K`).
   - Smart Split-Bill Calculator (equal 2–6 way split with exact rounding reconciliation, or split-by-item into Checks A/B/C), promo vouchers (`PULSE10`, `MORNING20K`), VAT 8% toggle, VietQR dynamic SVG matrix, automatic cash change calculator, and 80mm thermal receipt preview with print/download.
2. **Real-Time Kitchen Display System (KDS)**
   - Synchronized 3-stage Kanban board (`New Queue` → `In Progress` → `Ready for Pickup`) receiving orders fired from POS in real time.
   - Live ticking `MM:SS` SLA timers (`<3m` emerald, `3–6m` amber, `>6m` rose), item-level checklist strike-throughs, station filter (`Barista` / `Kitchen`), and live Avg Prep Time & Orders/Hour telemetry.
3. **Live Shift Analytics & BOM Inventory Control**
   - Dynamic shift KPIs (`Shift Revenue`, `Completed Orders`, `Avg Ticket`, `SLA Attainment`), custom SVG Hourly Revenue Bar Chart, Top-Selling SKU Mix, Payment Tender Mix, automatic Recipe BOM + modifier stock deduction with low-stock alerts, and 1-click Shift Z-Report export (`.csv` / `.json`).
4. **Multi-Branch & Omnichannel Counter Ergonomics**
   - Instant Branch Switcher (`Q1 Nguyễn Huệ`, `Q2 Thảo Điền`, `Q7 Phú Mỹ Hưng`), `⌘K` Quick Search palette, Carbon Dark + Clean Daylight Counter Mode, Bilingual `VI / EN`, and `VNĐ / USD` currency switcher.

## Scripts

```bash
npm install
npm test       # 30 Vitest unit tests across 5 pure engines
npm run build  # TypeScript strict check + Vite production build
npm run preview
```
