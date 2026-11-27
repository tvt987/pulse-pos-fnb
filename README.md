# PulsePOS & Cloud F&B (v3.0) — Full-Stack `.NET 10` Multi-Branch POS & Live KDS Monorepo

Production-grade **Sunlit Specialty Coffee Roastery Touch POS**, **Real-Time Multi-Tab `BroadcastChannel` POS ↔ Kitchen Display System (KDS)**, **Interactive Floorplan Table Designer**, **NAPAS 247 EMVCo VietQR**, and **Clean Architecture `.NET 10` Hospitality API**.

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
  subgraph Counter["Front-of-House & Kitchen Terminals (React 19 + Vite 6)"]
    Tab1["Tab 1: Cashier POS & Floorplan Designer\n(Daylight Roastery #F7F3EC / #231915)"]
    Tab2["Tab 2: Kitchen Display System (KDS)\n(?workspace=kds)"]
    Ledger[("Dual Local Ledger\nlocalStorage + IndexedDB")]
    Tab1 <-->|"BroadcastChannel('pulsepos_fnb_live_v3')\n<50ms HELLO / HEARTBEAT / STATE_SYNC"| Tab2
    Tab1 --> Ledger
    Tab2 --> Ledger
  end

  subgraph Edge["Edge Reverse Proxy (Nginx 1.27)"]
    Nginx["Strict CSP + Referrer-Policy\nGzip + Immutable Assets + /api/* Proxy"]
  end

  subgraph Backend["Clean Architecture .NET 10 Backend (PulsePos.sln)"]
    Api["PulsePos.Api\nMinimal API + Idempotency-Key Guard"]
    Domain["PulsePos.Domain\nPricing · Split-Bill · KDS SLA · Atomic BOM · EMVCo CRC-16"]
    Api --> Domain
  end

  subgraph Data["Stateful Infrastructure (Docker Compose)"]
    PG[("PostgreSQL 16\nBranch Orders & BOM Stock")]
    Redis[("Redis 7\nIdempotency & SignalR Backplane")]
  end

  Tab1 -->|"HTTPS REST + Idempotency-Key"| Nginx
  Nginx --> Api
  Api --> PG
  Api --> Redis
```

---

## Core v3.0 Capabilities

### 1. Frontend Craft (`src/`)
- **Sunlit Specialty Coffee Roastery Daylight POS UI:** Warm oat cream (`#F7F3EC`), deep espresso counter bar (`#231915`), botanical matcha emerald (`#2D6A4F`), roasted terracotta (`#C85A32`), and paper-receipt perforation dockets — with optional Evening Roastery dark mode, bilingual `VI / EN`, and `VND / USD` switching.
- **Real Multi-Tab Live POS ↔ Kitchen KDS Sync (`src/engines/posSyncEngine.ts`):**
  - Powered by `BroadcastChannel('pulsepos_fnb_live_v3')` with automatic `HELLO` / `HEARTBEAT` / `GOODBYE` peer discovery and `"Live Sync · N Tabs"` TopBar telemetry pill.
  - Clicking the pill opens a paired `?workspace=kds` tab; firing a ticket in Tab 1 pushes it live to Tab 2 KDS in `<50ms`, and bumping `Ready` in Tab 2 notifies Tab 1 Cashier instantaneously.
- **Interactive Floorplan Table Designer (`src/engines/floorplanEditorEngine.ts` + lazy `FloorplanDesignerModal.tsx`):**
  - Add new dine-in tables (`T09`, `T10`...), assign zones (`Window / Patio / Bar / VIP`), adjust seating capacity (`2–10`), reorder tables, and remove idle tables.
  - Strictly protects occupied tables (active items / KDS tickets) and system fulfillment channels (`TAKEAWAY`, `DELIVERY`) from accidental deletion, persisted across reloads via `localStorage` + `IndexedDB` and synced across tabs.
- **EMVCo VietQR, Table QR Self-Order & 80mm Thermal Receipts:**
  - Offline ISO-18004 scannable SVG QR + Live Techcombank VietQR (`970407`) with CRC-16/CCITT-FALSE verification, editable Tag 62-08 Auto-Fill Order Memo, Smart Split-Bill calculator, and printable `@media print` 80mm receipts & A4 Shift Z-Reports.
- **Route & Modal Code-Splitting (`React.lazy` + Vite `manualChunks`):**
  - `KdsWorkspace`, `AnalyticsWorkspace`, `PaymentModal`, `FloorplanDesignerModal`, `ThermalReceiptModal`, `TableQrSimulatorModal`, and `qrcode-vendor` are split into dedicated on-demand async chunks.

### 2. Compiled & Tested `.NET 10` Multi-Branch Backend (`backend/PulsePos.sln`)
- **`PulsePos.Domain` (Zero External Dependencies):**
  - `OrderPricingEngine`: Multi-branch modifier deltas, vouchers (`PULSE10`, `MORNING20K`, `VIP15`), Vietnam VAT `8%` / `10%`, and exact zero-drift equal split-bill rounding.
  - `KdsStateMachine`: Strict forward SLA lifecycle (`QUEUED -> PREPARING -> READY -> SERVED`) with elapsed SLA seconds and tier classification (`<3m` Normal, `3–6m` Warning, `>6m` Critical).
  - `InventoryDeductionEngine`: All-or-nothing atomic recipe + modifier BOM deduction rejecting out-of-stock orders with `409 Conflict` (zero partial stock mutation) and immediate `URGENT` / `REORDER` Auto-PO triggers.
  - `VietQrEmvCoBuilder`: Byte-for-byte parity NAPAS 247 EMVCo TLV encoder with verified CRC-16/CCITT-FALSE checksums.
- **`PulsePos.Api` Minimal API Endpoints:**
  - `GET /health`
  - `POST /api/v1/branches/{branchId}/orders` (requires `Idempotency-Key` header)
  - `PATCH /api/v1/kds/tickets/{ticketId}/advance`
  - `GET /api/v1/branches/{branchId}/inventory/auto-po`
  - `POST /api/v1/payments/vietqr`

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
npm test                        # 63 Vitest unit tests across 9 pure engines
npm run build                   # Strict TypeScript check + code-split Vite bundle
npm run dev                     # http://localhost:5173

# 2. Backend (.NET 10 SDK)
dotnet test backend/PulsePos.sln
dotnet run --project backend/src/PulsePos.Api/PulsePos.Api.csproj
```

---

## Verification & Bundle Benchmark Matrix

| Verification Gate | Tool / Scope | Result |
| :--- | :--- | :--- |
| **Frontend Unit Tests** | `npm test` (Vitest 3.x — 9 pure engines) | **63 / 63 Passed** (`+20` new sync & floorplan tests) |
| **Backend Unit & API Integration Tests** | `dotnet test backend/PulsePos.sln` (xUnit + `WebApplicationFactory<Program>`) | **24 / 24 Passed** (`0` warnings, `0` errors on `.NET 10.0.401`) |
| **Frontend Entry JS Chunk** | `vite build` (`dist/assets/index-*.js`) | **143.31 kB** (`40.62 kB` gzip) |
| **Vendor Chunks (Split)** | `react-vendor` / `icons-vendor` / `qrcode-vendor` | `223.19 kB` / `24.91 kB` / `25.40 kB` (QR deferred on demand) |
| **Lazy Workspace & Modal Chunks** | `KdsWorkspace`, `AnalyticsWorkspace`, `FloorplanDesignerModal`, `PaymentModal`, `TableQrSimulatorModal`, `ThermalReceiptModal` | `8.15 kB – 22.34 kB` each (gzip `2.35 kB – 4.89 kB`) |
| **Playwright Headless E2E** | Desktop `1440×900` + Mobile `390×844` + Live 2-Tab POS↔KDS `BroadcastChannel` Sync | **`0` console errors, `0` page errors, `0` failed requests, `0px` horizontal overflow** |
| **Security Hygiene** | Strict CSP, `Referrer-Policy`, zero `dangerouslySetInnerHTML`/`innerHTML`/`eval` | **Verified Clean** |
