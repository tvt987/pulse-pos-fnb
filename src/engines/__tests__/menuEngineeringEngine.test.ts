import { describe, expect, it } from 'vitest';
import {
  calculateMenuEngineering,
  clampInflationPercent,
  classifyBcgQuadrant,
  computeDynamicRepricingDeltas,
  exportMenuEngineeringCsv,
} from '../menuEngineeringEngine';
import { MENU_MAP } from '../../data/menu';
import { createOrderLine, calculateTicketPricing } from '../pricingEngine';
import type { PaidOrderRecord } from '../../types/pos';

describe('menuEngineeringEngine (Kasavana-Smith BCG Matrix)', () => {
  it('computes baseline 0% inflation with all 12 SKUs across all 4 BCG quadrants', () => {
    const report = calculateMenuEngineering({
      branchId: 'q1-nguyenhue',
      supplierInflationPercent: 0,
      applyDynamicRepricing: false,
    });

    expect(report.items).toHaveLength(12);
    // Kasavana-Smith 70% popularity rule: (100 / 12) * 0.70 = 5.83%
    expect(report.popularityThresholdPercent).toBe(5.83);
    expect(report.portfolioGrossMarginPercent).toBeGreaterThanOrEqual(68);
    expect(report.targetMarginMet).toBe(true);

    expect(report.quadrantCounts.star).toBeGreaterThanOrEqual(1);
    expect(report.quadrantCounts.plowhorse).toBeGreaterThanOrEqual(1);
    expect(report.quadrantCounts.puzzle).toBeGreaterThanOrEqual(1);
    expect(report.quadrantCounts.dog).toBeGreaterThanOrEqual(1);
    expect(
      report.quadrantCounts.star +
        report.quadrantCounts.plowhorse +
        report.quadrantCounts.puzzle +
        report.quadrantCounts.dog
    ).toBe(12);
  });

  it('classifies Kasavana-Smith quadrants accurately on boundary conditions', () => {
    expect(classifyBcgQuadrant(60000, 55000, 10, 5.83)).toBe('star');
    expect(classifyBcgQuadrant(45000, 55000, 10, 5.83)).toBe('plowhorse');
    expect(classifyBcgQuadrant(60000, 55000, 4, 5.83)).toBe('puzzle');
    expect(classifyBcgQuadrant(45000, 55000, 4, 5.83)).toBe('dog');
    // Exact boundary hits high threshold (>=)
    expect(classifyBcgQuadrant(55000, 55000, 5.83, 5.83)).toBe('star');
  });

  it('raises recipe food-cost % and erodes gross margin under +35% Arabica bean & oat milk inflation', () => {
    const base = calculateMenuEngineering({
      branchId: 'q1-nguyenhue',
      supplierInflationPercent: 0,
    });
    const shocked = calculateMenuEngineering({
      branchId: 'q1-nguyenhue',
      supplierInflationPercent: 35,
    });

    expect(shocked.portfolioFoodCostPercent).toBeGreaterThan(base.portfolioFoodCostPercent + 3);
    expect(shocked.portfolioGrossMarginPercent).toBeLessThan(68);
    expect(shocked.targetMarginMet).toBe(false);

    const baseLatte = base.items.find((i) => i.item.sku === 'CF-02')!;
    const shockedLatte = shocked.items.find((i) => i.item.sku === 'CF-02')!;
    expect(shockedLatte.inflatedRecipeCogsVnd).toBeGreaterThan(baseLatte.inflatedRecipeCogsVnd);
    expect(baseLatte.quadrant).toBe('star');
    expect(shockedLatte.quadrant).toBe('plowhorse');
    expect(shockedLatte.migratedQuadrant).toBe(true);
  });

  it('does not inflate non-coffee/non-oat bakery or brunch ingredients', () => {
    const base = calculateMenuEngineering({
      branchId: 'q1-nguyenhue',
      supplierInflationPercent: 0,
    });
    const shocked = calculateMenuEngineering({
      branchId: 'q1-nguyenhue',
      supplierInflationPercent: 35,
    });

    const baseCroissant = base.items.find((i) => i.item.sku === 'BK-01')!;
    const shockedCroissant = shocked.items.find((i) => i.item.sku === 'BK-01')!;
    expect(shockedCroissant.inflatedRecipeCogsVnd).toBe(baseCroissant.inflatedRecipeCogsVnd);

    const baseSalmon = base.items.find((i) => i.item.sku === 'BR-01')!;
    const shockedSalmon = shocked.items.find((i) => i.item.sku === 'BR-01')!;
    expect(shockedSalmon.inflatedRecipeCogsVnd).toBe(baseSalmon.inflatedRecipeCogsVnd);
  });

  it('reduces food-cost % and lifts gross margin under -10% harvest surplus deflation', () => {
    const base = calculateMenuEngineering({
      branchId: 'q1-nguyenhue',
      supplierInflationPercent: 0,
    });
    const surplus = calculateMenuEngineering({
      branchId: 'q1-nguyenhue',
      supplierInflationPercent: -10,
    });

    expect(surplus.portfolioFoodCostPercent).toBeLessThan(base.portfolioFoodCostPercent);
    expect(surplus.portfolioGrossMarginPercent).toBeGreaterThan(base.portfolioGrossMarginPercent);
  });

  it('1-click dynamic repricing suggests exact 1,000-5,000 VND steps and restores >= 68% gross margin at +35% inflation', () => {
    const before = calculateMenuEngineering({
      branchId: 'q1-nguyenhue',
      supplierInflationPercent: 35,
      applyDynamicRepricing: false,
    });
    const after = calculateMenuEngineering({
      branchId: 'q1-nguyenhue',
      supplierInflationPercent: 35,
      applyDynamicRepricing: true,
    });

    expect(before.portfolioGrossMarginPercent).toBeLessThan(68);
    expect(after.dynamicRepricingApplied).toBe(true);
    expect(after.portfolioGrossMarginPercent).toBeGreaterThanOrEqual(68);
    expect(after.targetMarginMet).toBe(true);
    expect(after.estimatedDailyProfitLiftVnd).toBeGreaterThan(0);

    for (const point of after.items) {
      expect(point.suggestedPriceDeltaVnd).toBeGreaterThanOrEqual(0);
      expect(point.suggestedPriceDeltaVnd).toBeLessThanOrEqual(5000);
      expect(point.suggestedPriceDeltaVnd % 1000).toBe(0);
      expect(point.effectivePriceVnd).toBe(point.basePriceVnd + point.suggestedPriceDeltaVnd);
    }
  });

  it('computes bounded 1,000-5,000 VND deltas in standalone computeDynamicRepricingDeltas', () => {
    const deltas = computeDynamicRepricingDeltas(
      [
        { id: 'a', priceVnd: 68000, inflatedCogsVnd: 23000, unitsSold: 80 }, // 66.2% GM -> needs +4k
        { id: 'b', priceVnd: 70000, inflatedCogsVnd: 10000, unitsSold: 20 }, // 85.7% GM -> 0
        { id: 'c', priceVnd: 75000, inflatedCogsVnd: 35000, unitsSold: 40 }, // 53.3% GM -> capped at +5k
      ],
      68
    );

    expect(deltas.a).toBeGreaterThanOrEqual(1000);
    expect(deltas.a).toBeLessThanOrEqual(5000);
    expect(deltas.c).toBe(5000);
    expect(deltas.a % 1000).toBe(0);
  });

  it('incorporates live settled POS paidOrders into SKU popularity units', () => {
    const lines = [createOrderLine(MENU_MAP['item-citrus-coldbrew'], 90, [], '', 'bcg-live')];
    const mockOrder: PaidOrderRecord = {
      orderCode: 'POS-9001',
      branchId: 'q1-nguyenhue',
      tableId: 'T01',
      tableLabel: { vi: 'Bàn 01', en: 'Table 01' },
      channel: 'dine-in',
      cashierName: 'Test',
      paidAtMs: Date.now(),
      hourBucket: 9,
      lines,
      pricing: calculateTicketPricing(lines, '', true),
      paymentMethod: 'vietqr',
      amountTenderedVnd: 6804000,
      changeDueVnd: 0,
      prepDurationSeconds: 150,
      slaMet: true,
    };

    const baseline = calculateMenuEngineering({
      branchId: 'q1-nguyenhue',
      supplierInflationPercent: 0,
    });
    const withLive = calculateMenuEngineering({
      branchId: 'q1-nguyenhue',
      supplierInflationPercent: 0,
      paidOrders: [mockOrder],
    });

    const baseColdBrew = baseline.items.find((i) => i.item.sku === 'MC-03')!;
    const liveColdBrew = withLive.items.find((i) => i.item.sku === 'MC-03')!;
    expect(baseColdBrew.quadrant).toBe('puzzle');
    expect(liveColdBrew.unitsSold).toBe(baseColdBrew.unitsSold + 90);
    expect(liveColdBrew.quadrant).toBe('star');
  });

  it('supports bar-only and food-only scope filters with recalculated popularity benchmarks', () => {
    const barOnly = calculateMenuEngineering({
      branchId: 'q1-nguyenhue',
      supplierInflationPercent: 0,
      scope: 'bar',
    });
    const foodOnly = calculateMenuEngineering({
      branchId: 'q1-nguyenhue',
      supplierInflationPercent: 0,
      scope: 'food',
    });

    expect(barOnly.items).toHaveLength(6);
    expect(barOnly.items.every((p) => p.item.station === 'barista')).toBe(true);
    // (100 / 6) * 0.70 = 11.67%
    expect(barOnly.popularityThresholdPercent).toBe(11.67);

    expect(foodOnly.items).toHaveLength(6);
    expect(foodOnly.items.every((p) => p.item.station === 'kitchen')).toBe(true);
    expect(foodOnly.popularityThresholdPercent).toBe(11.67);
  });

  it('produces distinct sales mixes across branches Q1, Q2, and Q7', () => {
    const q1 = calculateMenuEngineering({ branchId: 'q1-nguyenhue', supplierInflationPercent: 0 });
    const q2 = calculateMenuEngineering({ branchId: 'q2-thaodien', supplierInflationPercent: 0 });
    const q7 = calculateMenuEngineering({ branchId: 'q7-phumyhung', supplierInflationPercent: 0 });

    expect(q1.totalRevenueVnd).not.toBe(q2.totalRevenueVnd);
    expect(q2.totalRevenueVnd).not.toBe(q7.totalRevenueVnd);
    // Q2 Thao Dien sells more brunch; Q7 Phu My Hung sells more croissants
    expect(q2.items.find((i) => i.item.sku === 'BR-01')!.unitsSold).toBeGreaterThan(
      q1.items.find((i) => i.item.sku === 'BR-01')!.unitsSold
    );
    expect(q7.items.find((i) => i.item.sku === 'BK-01')!.unitsSold).toBeGreaterThan(
      q1.items.find((i) => i.item.sku === 'BK-01')!.unitsSold
    );
  });

  it('clamps out-of-range inflation inputs safely within [-10%, +35%]', () => {
    expect(clampInflationPercent(-40)).toBe(-10);
    expect(clampInflationPercent(95)).toBe(35);
    expect(clampInflationPercent(Number.NaN)).toBe(0);
    expect(clampInflationPercent(18.6)).toBe(19);
  });

  it('provides itemized BOM recipe breakdown matching inflated recipe COGS', () => {
    const report = calculateMenuEngineering({
      branchId: 'q1-nguyenhue',
      supplierInflationPercent: 25,
    });
    const dirtyMatcha = report.items.find((i) => i.item.sku === 'MC-01')!;
    expect(dirtyMatcha.recipeBreakdown).toHaveLength(3);
    const beansLine = dirtyMatcha.recipeBreakdown.find((r) => r.ingredientId === 'ing-beans')!;
    const matchaLine = dirtyMatcha.recipeBreakdown.find((r) => r.ingredientId === 'ing-matcha')!;
    expect(beansLine.inflationAffected).toBe(true);
    expect(beansLine.effectiveLineCostVnd).toBeGreaterThan(beansLine.baseLineCostVnd);
    expect(matchaLine.inflationAffected).toBe(false);
    expect(matchaLine.effectiveLineCostVnd).toBe(matchaLine.baseLineCostVnd);
  });

  it('exports UTF-8 BOM CSV containing all SKUs, food cost %, and BCG quadrants', () => {
    const report = calculateMenuEngineering({
      branchId: 'q1-nguyenhue',
      supplierInflationPercent: 20,
      applyDynamicRepricing: true,
    });

    const csv = exportMenuEngineeringCsv(report, 'en');
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('CF-01');
    expect(csv).toContain('MC-01');
    expect(csv).toContain('BR-03');
    expect(csv).toContain('Bean/Oat Inflation: 20%');
    expect(csv).toContain('BCG Quadrant');
  });
});
