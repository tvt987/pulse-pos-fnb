import { describe, expect, it } from 'vitest';
import {
  computeShiftAnalytics,
  generateZReportCsv,
  generateZReportJson,
} from '../analyticsEngine';
import { BRANCH_PROFILES, createInitialBranchState } from '../../data/branches';
import { calculateTicketPricing, createOrderLine } from '../pricingEngine';
import { MENU_MAP } from '../../data/menu';
import type { PaidOrderRecord } from '../../types/pos';

describe('analyticsEngine', () => {
  const nowMs = 1_760_000_000_000;

  it('updates shift revenue, order count, and hourly bar dynamically when a POS order is settled', () => {
    const branch = BRANCH_PROFILES['q1-nguyenhue'];
    const initial = createInitialBranchState(branch.id, nowMs);

    const before = computeShiftAnalytics(
      branch,
      initial.paidOrders,
      initial.kdsTickets,
      initial.inventory
    );

    const newLines = [createOrderLine(MENU_MAP['item-bistro-platter'], 2, [], '', 'new-1')];
    const pricing = calculateTicketPricing(newLines, '', true);
    const newOrder: PaidOrderRecord = {
      orderCode: 'POS-1090',
      branchId: branch.id,
      tableId: 'T07',
      tableLabel: { vi: 'Bàn 07', en: 'Table 07' },
      channel: 'dine-in',
      cashierName: branch.cashierName,
      paidAtMs: nowMs,
      hourBucket: 15,
      lines: newLines,
      pricing,
      paymentMethod: 'vietqr',
      amountTenderedVnd: pricing.grandTotalVnd,
      changeDueVnd: 0,
      prepDurationSeconds: 180,
      slaMet: true,
    };

    const after = computeShiftAnalytics(
      branch,
      [newOrder, ...initial.paidOrders],
      initial.kdsTickets,
      initial.inventory
    );

    expect(after.totalOrders).toBe(before.totalOrders + 1);
    expect(after.totalRevenueVnd).toBe(before.totalRevenueVnd + pricing.grandTotalVnd);
    expect(after.hourlySeries.find((h) => h.hour === 15)?.revenueVnd).toBe(pricing.grandTotalVnd);
  });

  it('identifies the exact peak hour across the hourly revenue series', () => {
    const branch = BRANCH_PROFILES['q2-thaodien'];
    const initial = createInitialBranchState(branch.id, nowMs);
    const snapshot = computeShiftAnalytics(
      branch,
      initial.paidOrders,
      initial.kdsTickets,
      initial.inventory
    );

    expect(snapshot.peakHour).not.toBeNull();
    const maxRev = Math.max(...snapshot.hourlySeries.map((h) => h.revenueVnd));
    expect(snapshot.peakHour?.revenueVnd).toBe(maxRev);
  });

  it('tracks top-selling SKU mix sorted by descending revenue', () => {
    const branch = BRANCH_PROFILES['q1-nguyenhue'];
    const initial = createInitialBranchState(branch.id, nowMs);
    const snapshot = computeShiftAnalytics(
      branch,
      initial.paidOrders,
      initial.kdsTickets,
      initial.inventory
    );

    expect(snapshot.topSkus).toHaveLength(6);
    for (let i = 1; i < snapshot.topSkus.length; i++) {
      expect(snapshot.topSkus[i - 1].revenueVnd).toBeGreaterThanOrEqual(
        snapshot.topSkus[i].revenueVnd
      );
    }
  });

  it('computes payment method mix shares summing cleanly near 100%', () => {
    const branch = BRANCH_PROFILES['q7-phumyhung'];
    const initial = createInitialBranchState(branch.id, nowMs);
    const snapshot = computeShiftAnalytics(
      branch,
      initial.paidOrders,
      initial.kdsTickets,
      initial.inventory
    );

    const shareTotal = snapshot.paymentMix.reduce((sum, p) => sum + p.sharePercent, 0);
    expect(shareTotal).toBeGreaterThanOrEqual(99.8);
    expect(shareTotal).toBeLessThanOrEqual(100.2);
  });

  it('generates UTF-8 BOM Shift Z-Report CSV and valid JSON containing KPIs, orders, and stock', () => {
    const branch = BRANCH_PROFILES['q1-nguyenhue'];
    const initial = createInitialBranchState(branch.id, nowMs);
    const snapshot = computeShiftAnalytics(
      branch,
      initial.paidOrders,
      initial.kdsTickets,
      initial.inventory
    );

    const csv = generateZReportCsv(branch, snapshot, initial.paidOrders, initial.inventory);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('SHIFT_SUMMARY');
    expect(csv).toContain('PAYMENT_MIX');
    expect(csv).toContain('PAID_ORDER');
    expect(csv).toContain('INVENTORY');
    expect(csv).toContain(branch.shortCode);

    const jsonStr = generateZReportJson(branch, snapshot, initial.paidOrders, initial.inventory);
    expect(jsonStr.startsWith('\uFEFF')).toBe(true);
    const parsed = JSON.parse(jsonStr.replace(/^\uFEFF/, ''));
    expect(parsed.branch.code).toBe('Q1-NH');
    expect(parsed.kpis.totalRevenueVnd).toBe(snapshot.totalRevenueVnd);
    expect(parsed.inventory.length).toBeGreaterThan(5);
  });
});
