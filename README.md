# PulsePOS & Cloud F&B (v4.0) — Multi-Branch Cafe & Roastery POS, Menu Engineering BCG Matrix, Erlang-C Queue Simulator & `.NET 10` Cloud API

Production-grade **Sunlit Specialty Coffee Roastery Touch POS**, **Kasavana-Smith Menu Engineering BCG Profitability Matrix & Recipe COGS Lab**, **Erlang-C M/M/c Peak-Hour Espresso Bar & Kitchen Queueing Bottleneck Simulator**, **Real-Time Multi-Tab `BroadcastChannel` POS ↔ Kitchen Display System (KDS)**, **Interactive Floorplan Table Designer**, **NAPAS 247 EMVCo VietQR**, and **Clean Architecture `.NET 10` Hospitality API**.

- **Live Demo (Frontend SPA):** https://tvt987.github.io/pulse-pos-fnb/
- **OpenAPI 3.1 Specification:** [docs/openapi.yaml](./docs/openapi.yaml)
- **Architecture Decision Records:**
  - [ADR-001: Offline-First POS Persistence & Sub-50ms Multi-Tab POS ↔ KDS Sync](./docs/ADR-001-OfflineFirst-POS-KDS-Sync.md)
  - [ADR-002: Atomic Recipe & Modifier Inventory Deduction with Zero Partial Mutation](./docs/ADR-002-Atomic-Recipe-Inventory-Deduction.md)
- **Author:** TVT Studio · Custom POS & Retail Architecture

---

## System Architecture

```mermaid
flowchart LR
  subgraph Counter["Front-of-House, Kitchen & Executive Labs (React 19 + Vite 6)"]
    Tab1["Tab 1: Cashier POS & Floorplan Designer\n(Daylight Roastery #F7F3EC / #231915)"]
    Tab2["Tab 2: Kitchen Display System (KDS)\n(?workspace=kds)"]
    Labs["Lazy v4.0 Executive Labs\nMenu BCG Matrix · Erlang-C Queue Sim"]
    Ledger[("Dual Local Ledger\nlocalStorage + IndexedDB")]
    Tab1 <-->|"BroadcastChannel('pulsepos_fnb_live_v3')\n<50ms HELLO / HEARTBEAT / STATE_SYNC"| Tab2
    Tab1 --> Ledger
    Tab2 --> Ledger
    Tab1 --> Labs
  end

  subgraph Edge["Edge Reverse Proxy (Nginx 1.27)"]
    Nginx["Strict CSP + Referrer-Policy\nGzip + Immutable Assets + /api/* Proxy"]
  end

  subgraph Backend["Clean Architecture .NET 10 Backend (PulsePos.sln)"]
    Api["PulsePos.Api (v4.0)\nMinimal API + Idempotency-Key Guard"]
    Domain["PulsePos.Domain\nPricing · KDS SLA · Atomic BOM · EMVCo\nKasavana-Smith BCG · Erlang-C M/M/c"]
    Api --> Domain
  end

  subgraph Data["Stateful Infrastructure (Docker Compose)"]
    PG[("PostgreSQL 16\nBranch Orders & BOM Stock")]
    Redis[("Redis 7\nIdempotency & SignalR Backplane")]
  end

  Tab1 -->|"HTTPS REST + Idempotency-Key"| Nginx
  Labs -->|"POST /analytics/menu-engineering\nPOST /operations/queue-simulate"| Nginx
  Nginx --> Api
  Api --> PG
  Api --> Redis
```

---

## Core v4.0 Capabilities

### 1. New v4.0 Executive Hospitality Labs (Lazy-Loaded Async Chunks)
- **Menu Engineering BCG Profitability Matrix & Recipe Food-Cost Lab (`src/engines/menuEngineeringEngine.ts` + `src/components/MenuEngineeringLab.tsx`):**
  - Classifies all 12 café, pastry, and brunch SKUs using **Kasavana-Smith Hospitality Menu Engineering** (`Unit Contribution Margin = Price − Recipe COGS` vs `Menu Popularity Mix %`, 70% popularity rule `5.83%` across 12 SKUs) into **Stars**, **Plowhorses**, **Puzzles**, and **Dogs**.
  - Interactive **Arabica Bean / Oat Milk Supplier Cost Inflation Slider (`-10%..+35%`)** visibly shifts commissary recipe food cost `%`, erodes gross margin below the `68%` guardrail, and migrates margin-sensitive espresso drinks (`CF-02`) across BCG quadrants live on an interactive **SVG 4-Quadrant BCG Scatter Plot**.
  - **1-Click Dynamic Repricing Optimizer** calculates bounded `+1,000–5,000 VND` adjustments to restore portfolio gross margin cleanly to **`>= 68.0%`** with upward SVG lift trails, itemized recipe BOM inspection, and UTF-8 BOM `.CSV` export.
- **Peak-Hour Espresso Bar & Kitchen Queueing Bottleneck Simulator (`src/engines/kitchenQueueEngine.ts` + `src/components/KitchenQueueLab.tsx`):**
  - Models **Erlang-C M/M/c multi-server queueing physics** across Morning Rush (`08:00–10:00`) for `1–4` Baristas (`36 drink tickets/hr` per 2-group commercial espresso barista) and `1–3` Kitchen Cooks (`30 food tickets/hr` per cook) under `20–140 orders/hour` demand.
  - Quantifies **Peak Utilization ($\rho\%$)**, **Average Ticket Wait Time (min)**, **SLA Breach Rate (`> 7 min`)**, **Estimated Walk-Away Lost Revenue (VND/day)**, and renders dual interactive SVG charts: **Morning Rush 15-Minute Backlog Curve (`Current` vs `+1 Barista`)** and the **Staff-Shift Economic Cost & ROI Curve** proving exact payback minutes of adding +1 peak-hour barista.

### 2. Multi-Branch Roastery POS, Live KDS & Floorplan Operations (`src/`)
- **Sunlit Specialty Coffee Roastery Daylight POS UI:** Warm oat cream (`#F7F3EC`), deep espresso counter bar (`#231915`), botanical matcha emerald (`#2D6A4F`), roasted terracotta (`#C85A32`), and paper-receipt perforation dockets — with optional Evening Roastery dark mode, bilingual `VI / EN`, and `VND / USD` switching.
- **Real Multi-Tab Live POS ↔ Kitchen KDS Sync (`src/engines/posSyncEngine.ts`):** `BroadcastChannel('pulsepos_fnb_live_v3')` peer discovery with `<50ms` ticket firing and kitchen `Ready` notifications across paired `?workspace=kds` tabs.
- **Interactive Floorplan Table Designer (`src/engines/floorplanEditorEngine.ts`):** Add/edit/reorder dine-in tables (`2–10` seats, `Window / Patio / Bar / VIP`), strictly protecting occupied tables and system channels.
- **EMVCo VietQR, Table QR Self-Order & 80mm Thermal Receipts:** Offline ISO-18004 SVG QR + Live Techcombank VietQR (`970407`) with verified CRC-16/CCITT-FALSE checksums, Auto-Fill Tag 62-08 memo, Smart Split-Bill calculator, and printable `@media print` 80mm receipts & A4 Shift Z-Reports.

### 3. Compiled & Tested `.NET 10` Multi-Branch Cloud API (`backend/PulsePos.sln`)
- **`PulsePos.Domain` (Zero External Dependencies, `TreatWarningsAsErrors=true`):**
  - `OrderPricingEngine`, `KdsStateMachine`, `InventoryDeductionEngine`, `VietQrEmvCoBuilder`
  - **v4.0 `MenuEngineeringEngine`:** Kasavana-Smith BCG matrix, Arabica/oat milk inflation sensitivity, and `1,000–5,000 VND` dynamic repricing optimizer.
  - **v4.0 `KitchenQueueSimulator`:** Erlang-C M/M/c station solver, finite-horizon rush-hour backlog model, optimal staffing solver, and marginal `+1 Barista` ROI payback.
- **`PulsePos.Api` Minimal API Endpoints:**
  - `GET /health`
  - `POST /api/v1/branches/{branchId}/orders` (requires `Idempotency-Key` header)
  - `PATCH /api/v1/kds/tickets/{ticketId}/advance`
  - `GET /api/v1/branches/{branchId}/inventory/auto-po`
  - `POST /api/v1/payments/vietqr`
  - **`POST /api/v1/analytics/menu-engineering`** *(v4.0)*
  - **`POST /api/v1/operations/queue-simulate`** *(v4.0)*

---

## Running Locally

### Option A — Full-Stack Docker Compose (`web` + `api` + `postgres` + `redis`)

```bash
docker compose up --build -d
# Web POS Terminal (Nginx + API proxy): http://localhost:8080
# .NET 10 API Health:                   http://localhost:5080/health
```

### Option B — Local Development (Frontend + `.NET 10` Backend)

```bash
# 1. Frontend (Node 22+)
npm ci
npm test                        # 89 Vitest unit tests across 11 pure engines
npm run build                   # Strict TypeScript check + code-split Vite bundle (< 130 kB entry)
npm run dev                     # http://localhost:5173

# 2. Backend (.NET 10 SDK)
dotnet test backend/PulsePos.sln
dotnet run --project backend/src/PulsePos.Api/PulsePos.Api.csproj
```

---

## Verification & Bundle Benchmark Matrix (v4.0)

| Verification Gate | Tool / Scope | Result |
| :--- | :--- | :--- |
| **Gate 1 — Frontend Unit Tests** | `npm test` (Vitest 3.x — 11 pure engines) | **89 / 89 Passed** (`+26` new BCG & Erlang-C tests) |
| **Gate 2 — Production Bundle & Split** | `npm run build` (`tsc -b && vite build`) | **0 errors · Entry `index-*.js` = `125.71 kB`** (`38.01 kB` gzip, `< 130 kB` budget!) |
| **Lazy v4.0 Lab Chunks** | `MenuEngineeringLab` / `KitchenQueueLab` | **`41.86 kB`** (`11.02 kB` gzip) / **`34.88 kB`** (`8.77 kB` gzip) |
| **Vendor & Modal Chunks** | `react-vendor` / `icons-vendor` / `qrcode-vendor` / 9 lazy workspaces & modals | `223.19 kB` / `28.37 kB` / `25.40 kB` / `5.26–22.34 kB` each |
| **Gate 3 — `.NET 10` Backend Tests** | `dotnet test backend/PulsePos.sln` (xUnit + `WebApplicationFactory<Program>`) | **45 / 45 Passed** (`+21` new v4.0 tests, `0` warnings, `0` errors) |
| **Gate 4 — Playwright Headless E2E** | Desktop `1440×900` + Mobile `390×844` + 2-Tab POS↔KDS Sync + BCG Inflation/Repricing + Erlang-C Barista Simulator | **`0` console errors, `0` page errors, `0` failed requests, `0px` horizontal overflow** |
| **Security & UI Hygiene** | Strict CSP, `Referrer-Policy`, zero `dangerouslySetInnerHTML`/`innerHTML`/`eval`, zero UI emojis, zero custom cursors | **Verified Clean** |
