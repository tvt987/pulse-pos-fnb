import { describe, expect, it } from 'vitest';
import {
  computeKdsTelemetry,
  createKdsTicketFromOrder,
  formatElapsedTimer,
  getElapsedSeconds,
  getSlaTier,
  toggleKdsItemComplete,
  transitionKdsTicket,
} from '../kdsEngine';
import { createOrderLine } from '../pricingEngine';
import { MENU_MAP } from '../../data/menu';

describe('kdsEngine', () => {
  const baseNow = 1_760_000_000_000;

  it('creates a queued KDS ticket from a POS order with delivery rush auto-flagging', () => {
    const lines = [
      createOrderLine(MENU_MAP['item-dirty-matcha'], 2, [], 'Ít đá', 'k1'),
      createOrderLine(MENU_MAP['item-croissant'], 1, [], '', 'k2'),
    ];

    const ticket = createKdsTicketFromOrder({
      orderCode: 'POS-1055',
      branchId: 'q1-nguyenhue',
      tableId: 'DELIVERY',
      tableLabel: { vi: 'GrabFood', en: 'GrabFood' },
      channel: 'delivery',
      lines,
      nowMs: baseNow,
      isPaid: true,
    });

    expect(ticket.status).toBe('queued');
    expect(ticket.priority).toBe('rush');
    expect(ticket.items).toHaveLength(2);
    expect(ticket.items.every((i) => !i.completed)).toBe(true);
  });

  it('classifies elapsed seconds cleanly across <3m normal, 3-6m warning, >6m critical SLA tiers', () => {
    expect(getSlaTier(0)).toBe('normal');
    expect(getSlaTier(179)).toBe('normal');
    expect(getSlaTier(180)).toBe('warning');
    expect(getSlaTier(359)).toBe('warning');
    expect(getSlaTier(360)).toBe('critical');
    expect(getSlaTier(510)).toBe('critical');
  });

  it('formats elapsed cook timer as zero-padded MM:SS', () => {
    expect(formatElapsedTimer(0)).toBe('00:00');
    expect(formatElapsedTimer(65)).toBe('01:05');
    expect(formatElapsedTimer(422)).toBe('07:02');
    expect(getElapsedSeconds(baseNow - 95_000, baseNow)).toBe(95);
  });

  it('transitions ticket queued -> preparing -> ready -> served and marks items complete on bump', () => {
    const line = createOrderLine(MENU_MAP['item-flat-white'], 1, [], '', 't1');
    const created = createKdsTicketFromOrder({
      orderCode: 'POS-1060',
      branchId: 'q1-nguyenhue',
      tableId: 'T03',
      tableLabel: { vi: 'Bàn 03', en: 'Table 03' },
      channel: 'dine-in',
      lines: [line],
      nowMs: baseNow,
      isPaid: false,
    });

    const preparing = transitionKdsTicket(created, 'preparing', baseNow + 30_000);
    expect(preparing.status).toBe('preparing');
    expect(preparing.startedAtMs).toBe(baseNow + 30_000);
    expect(preparing.readyAtMs).toBeNull();

    const ready = transitionKdsTicket(preparing, 'ready', baseNow + 190_000);
    expect(ready.status).toBe('ready');
    expect(ready.readyAtMs).toBe(baseNow + 190_000);
    expect(ready.items.every((i) => i.completed)).toBe(true);

    const served = transitionKdsTicket(ready, 'served', baseNow + 230_000);
    expect(served.status).toBe('served');
    expect(served.servedAtMs).toBe(baseNow + 230_000);
  });

  it('toggles individual item checklist strike-through without affecting sibling items', () => {
    const l1 = createOrderLine(MENU_MAP['item-flat-white'], 1, [], '', 'a');
    const l2 = createOrderLine(MENU_MAP['item-pain-suisse'], 1, [], '', 'b');
    const ticket = createKdsTicketFromOrder({
      orderCode: 'POS-1061',
      branchId: 'q2-thaodien',
      tableId: 'T04',
      tableLabel: { vi: 'Bàn 04', en: 'Table 04' },
      channel: 'dine-in',
      lines: [l1, l2],
      nowMs: baseNow,
      isPaid: true,
    });

    const toggled = toggleKdsItemComplete(ticket, 'a');
    expect(toggled.items[0].completed).toBe(true);
    expect(toggled.items[1].completed).toBe(false);

    const toggledBack = toggleKdsItemComplete(toggled, 'a');
    expect(toggledBack.items[0].completed).toBe(false);
  });

  it('computes live KDS queue counts, average prep time, and orders/hour telemetry', () => {
    const l1 = createOrderLine(MENU_MAP['item-flat-white'], 1, [], '', 'm1');
    const t1 = createKdsTicketFromOrder({
      orderCode: 'POS-1070',
      branchId: 'q1-nguyenhue',
      tableId: 'T01',
      tableLabel: { vi: 'Bàn 01', en: 'Table 01' },
      channel: 'dine-in',
      lines: [l1],
      nowMs: baseNow,
      isPaid: true,
    });
    const t2 = transitionKdsTicket(t1, 'ready', baseNow + 200_000);

    const telemetry = computeKdsTelemetry([t1, t2], [], 5);
    expect(telemetry.queuedCount).toBe(1);
    expect(telemetry.readyCount).toBe(1);
    expect(telemetry.avgPrepSeconds).toBe(200);
    expect(telemetry.ordersPerHour).toBe(30);
  });
});
