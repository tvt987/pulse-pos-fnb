# ADR-001: Offline-First POS Persistence & Sub-50ms Multi-Tab POS ↔ Kitchen KDS Sync

- **Status:** Accepted & Implemented (`v3.0.0`)
- **Date:** 2026-11-28
- **Author:** TVT Studio · Solution Architecture
- **Components:** `src/engines/posSyncEngine.ts`, `src/engines/storageEngine.ts`, `src/state/usePulseStore.ts`, `backend/src/PulsePos.Api/Program.cs`

---

## 1. Context & Business Drivers

High-volume specialty coffee roasteries and artisan bistros routinely experience 500–1,200 transactions per shift across dual-screen counter setups (Cashier POS facing front-of-house, Kitchen Display System / Barista KDS facing the espresso bar and pastry oven).

Three real-world hospitality failure modes routinely break naive cloud-only POS web apps:
1. **LAN / Wi-Fi Micro-Outages:** Even a 4-second WAN blip during 08:30 AM rush hour stalls cashier ticket firing if the UI blocks on round-trip cloud writes.
2. **Polling Latency Between Counter & Barista Displays:** `setInterval` polling every 3–5 seconds creates noticeable lag between firing a ticket at the register and seeing it on the KDS screen — and delays cashier alerts when the kitchen bumps an order to `READY`.
3. **Browser Refresh / Tab Crash Data Loss:** Losing active dine-in checks (`T01`–`T08`) or mid-shift BOM stock balances when a tablet reloads directly causes revenue leakage.

---

## 2. Architecture Decision

We adopt a **Three-Tier Offline-First & Event-Driven Sync Topology**:

### Tier 1 — Dual Durable Local Shift Ledger (`storageEngine.ts`)
- Every state commit synchronously writes a schema-versioned (`LEDGER_SCHEMA_VERSION = 2`) snapshot to `localStorage` for instant `<5ms` zero-flicker hydration on boot, paired with an asynchronous write-behind mirror into **IndexedDB (`PulsePOS_ShiftLedger_DB`)** for higher storage quota resilience.
- Corrupt or downgraded payloads are isolated per branch via strict schema guards (`parsePersistedLedger`), guaranteeing the POS never boots into a broken screen.

### Tier 2 — Real-Time `<50ms` Multi-Tab `BroadcastChannel` Bus (`posSyncEngine.ts`)
- All same-origin tabs attach to a single named browser IPC bus: `BroadcastChannel('pulsepos_fnb_live_v3')`.
- **Presence Handshake Protocol:**
  - Opening a tab broadcasts `HELLO` (`tabId`, `workspace`, `branchId`, `sentAtMs`).
  - Existing peers immediately record the new tab and reply with `HEARTBEAT`, allowing every tab's TopBar `"Live Sync · N Tabs"` indicator to converge in `<15ms`.
  - Unloading a tab sends `GOODBYE`; a 4-second periodic heartbeat with a 12-second TTL (`pruneStalePeersMap`) handles hard tab crashes cleanly.
- **Role-Aware Event Routing (Zero Echo Loops):**
  - `STATE_SYNC` envelopes carry `senderTabId`, monotonic `seq`, `sentAtMs`, `branchId`, `branchState`, `reason` (`ORDER_FIRED`, `KDS_READY`, `FLOORPLAN_UPDATED`, etc.), and compact UI `summary`.
  - Self-originated events (`senderTabId === selfTabId`) are discarded; out-of-order snapshots (`incoming.sentAtMs < lastAppliedByBranch[branchId]`) are rejected (`shouldApplyRemoteState`).
  - Crucially, **`activeWorkspace` is never overwritten by remote sync** — allowing Tab 1 to stay locked on `POS & Tables` while Tab 2 stays locked on `Kitchen KDS` (opened directly via `?workspace=kds`).
  - Firing an order in Tab 1 pushes the ticket live into Tab 2 KDS in `<50ms`; bumping `Ready` in Tab 2 immediately triggers a Cashier pickup toast in Tab 1.

### Tier 3 — Multi-Device Cloud Reconciliation (`.NET 10` API + Redis Backplane)
- Across physically separate iPads or branch locations, the frontend reconciles mutations against `POST /api/v1/branches/{branchId}/orders` using deterministic `Idempotency-Key` headers so offline retry queues never create duplicate tickets or double-deduct stock.
- In multi-node production deployments (`docker-compose.yml`), Redis (`redis:7-alpine`) acts as the pub/sub backplane for ASP.NET Core SignalR hubs while PostgreSQL (`postgres:16-alpine`) provides durable multi-branch persistence.

---

## 3. Alternatives Considered

| Option | Pros | Cons / Why Rejected |
| :--- | :--- | :--- |
| **`window.onstorage` Event Only** | Universal legacy support | Only fires on stringified `localStorage` writes; high serialization cost, no structured presence (`HELLO`/`GOODBYE`), and no semantic event reasons (`KDS_READY` vs `ORDER_FIRED`). |
| **WebSocket-Only Sync** | Cross-device out of the box | Breaks completely during static GitHub Pages demo or local WAN outages; adds server latency for dual-monitor single-terminal POS+KDS setups. |
| **SharedWorker** | Centralized tab coordinator | Inconsistent lifecycle across Safari/iOS WebKit tablets compared to standard `BroadcastChannel`. |

---

## 4. Consequences & Verification

- **Positive:** Verified `<15ms` multi-tab propagation in Playwright 2-tab E2E tests; works 100% offline on static hosting (GitHub Pages) AND scales cleanly into the containerized `.NET 10` + Redis stack.
- **Trade-off:** Same-origin `BroadcastChannel` syncs browser contexts on the same machine; cross-device sync requires pairing with the `.NET 10` API layer (implemented in `backend/src/PulsePos.Api`).
- **Automated Test Proof:** 10 deterministic unit tests in `src/engines/__tests__/posSyncEngine.test.ts` + live 2-tab Chromium Playwright E2E test verifying POS `Fire to KDS` -> KDS live arrival -> KDS `Bump Ready` -> Cashier notification.
