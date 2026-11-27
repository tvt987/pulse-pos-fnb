import { describe, expect, it } from 'vitest';
import {
  buildRestockPurchaseOrder,
  calculateOrderIngredientUsage,
  deductInventoryForOrder,
  generatePurchaseOrderCsv,
  generatePurchaseOrderMarkdown,
  getLowStockAlerts,
  getShiftUsageAmount,
  getStockPercentage,
  getStockStatus,
  restockAllLowStockItems,
  restockInventoryItem,
} from '../inventoryEngine';
import { createOrderLine } from '../pricingEngine';
import { BRANCH_PROFILES } from '../../data/branches';
import { DRINK_ADDON_MODIFIERS, MENU_MAP } from '../../data/menu';
import type { InventoryItem } from '../../types/pos';

const sampleInventory: InventoryItem[] = [
  {
    id: 'ing-beans',
    sku: 'INV-CF01',
    name: { vi: 'Hạt Arabica', en: 'Arabica Beans' },
    category: 'coffee-bar',
    unit: 'g',
    openingStock: 1000,
    currentStock: 400,
    lowThreshold: 300,
    criticalThreshold: 100,
    restockStep: 500,
    unitCostVnd: 500,
  },
  {
    id: 'ing-oat-milk',
    sku: 'INV-ML02',
    name: { vi: 'Sữa Yến Mạch', en: 'Oat Milk' },
    category: 'dairy-alt',
    unit: 'ml',
    openingStock: 2000,
    currentStock: 600,
    lowThreshold: 500,
    criticalThreshold: 200,
    restockStep: 1000,
    unitCostVnd: 95,
  },
  {
    id: 'ing-croissant',
    sku: 'INV-BK05',
    name: { vi: 'Croissant', en: 'Croissant' },
    category: 'bakery',
    unit: 'pcs',
    openingStock: 20,
    currentStock: 4,
    lowThreshold: 8,
    criticalThreshold: 5,
    restockStep: 12,
    unitCostVnd: 20000,
  },
];

describe('inventoryEngine', () => {
  it('calculates combined recipe BOM plus modifier add-on ingredient consumption', () => {
    const oatMod = DRINK_ADDON_MODIFIERS.find((m) => m.id === 'addon-oat')!;
    const extraShotMod = DRINK_ADDON_MODIFIERS.find((m) => m.id === 'addon-shot')!;

    // Flat White base = 20g beans + 140ml oat milk; add-ons = +160ml oat milk + 18g beans
    const line = createOrderLine(MENU_MAP['item-flat-white'], 2, [oatMod, extraShotMod], '', 'inv-1');
    const usage = calculateOrderIngredientUsage([line], MENU_MAP);

    expect(usage['ing-beans']).toBe((20 + 18) * 2);
    expect(usage['ing-oat-milk']).toBe((140 + 160) * 2);
  });

  it('deducts inventory cleanly and triggers low/critical alerts when crossing thresholds', () => {
    const oatMod = DRINK_ADDON_MODIFIERS.find((m) => m.id === 'addon-oat')!;
    const line = createOrderLine(MENU_MAP['item-flat-white'], 1, [oatMod], '', 'inv-2');

    const result = deductInventoryForOrder(sampleInventory, [line], MENU_MAP);
    const updatedOat = result.updatedInventory.find((i) => i.id === 'ing-oat-milk')!;

    // 600 - (140 + 160) = 300ml -> below lowThreshold (500)
    expect(updatedOat.currentStock).toBe(300);
    expect(getStockStatus(updatedOat)).toBe('low');
    expect(result.lowStockAlerts.map((a) => a.id)).toContain('ing-oat-milk');
    expect(result.lowStockAlerts.map((a) => a.id)).toContain('ing-croissant');
  });

  it('clamps stock at zero without producing negative values on heavy orders', () => {
    const line = createOrderLine(MENU_MAP['item-croissant'], 10, [], '', 'inv-3');
    const result = deductInventoryForOrder(sampleInventory, [line], MENU_MAP);
    const updatedCroissant = result.updatedInventory.find((i) => i.id === 'ing-croissant')!;
    expect(updatedCroissant.currentStock).toBe(0);
    expect(getStockStatus(updatedCroissant)).toBe('critical');
  });

  it('restocks a low ingredient and clears its alert status', () => {
    const restocked = restockInventoryItem(sampleInventory, 'ing-croissant');
    const croissant = restocked.find((i) => i.id === 'ing-croissant')!;
    expect(croissant.currentStock).toBe(16);
    expect(getStockStatus(croissant)).toBe('ok');
    expect(getLowStockAlerts(restocked)).toHaveLength(0);
  });

  it('calculates shift consumption amount and stock health percentage accurately', () => {
    expect(getShiftUsageAmount(sampleInventory[0])).toBe(600);
    expect(getStockPercentage(sampleInventory[0])).toBe(40);
    expect(getStockPercentage(sampleInventory[2])).toBe(20);
  });

  it('builds a prioritized Auto-Purchase-Order for low/critical ingredients with 2x critical restock', () => {
    const branch = BRANCH_PROFILES['q1-nguyenhue'];
    const lowList: InventoryItem[] = [
      ...sampleInventory.slice(0, 1),
      { ...sampleInventory[1], currentStock: 420 }, // low (<= 500)
      sampleInventory[2], // critical (4 <= 5)
    ];

    const po = buildRestockPurchaseOrder(branch, lowList, Date.UTC(2026, 10, 27));
    expect(po.poNumber).toBe('PO-Q1-NH-20261127');
    expect(po.totalLines).toBe(2);
    expect(po.criticalCount).toBe(1);
    // Critical croissant comes first and gets 2x restockStep (24 pcs * 20,000 = 480,000)
    expect(po.lines[0].sku).toBe('INV-BK05');
    expect(po.lines[0].priority).toBe('URGENT');
    expect(po.lines[0].orderQuantity).toBe(24);
    expect(po.lines[1].sku).toBe('INV-ML02');
    expect(po.lines[1].orderQuantity).toBe(1000);
    expect(po.totalEstimatedCostVnd).toBe(24 * 20000 + 1000 * 95);
  });

  it('exports UTF-8 BOM Purchase Order in both CSV and Markdown formats', () => {
    const branch = BRANCH_PROFILES['q1-nguyenhue'];
    const po = buildRestockPurchaseOrder(branch, sampleInventory, Date.UTC(2026, 10, 27));

    const csv = generatePurchaseOrderCsv(po);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('PO-Q1-NH-20261127');
    expect(csv).toContain('INV-BK05');
    expect(csv).toContain('URGENT');

    const mdVi = generatePurchaseOrderMarkdown(po, 'vi');
    expect(mdVi.startsWith('\uFEFF')).toBe(true);
    expect(mdVi).toContain('Techcombank (970407)');
    expect(mdVi).toContain('19077742964012');
    expect(mdVi).toContain('TRUONG VAN TINH');
    expect(mdVi).toContain('INV-BK05');
  });

  it('restocks all low and critical ingredients to healthy status in one action', () => {
    const lowList: InventoryItem[] = [
      sampleInventory[0],
      { ...sampleInventory[1], currentStock: 350 },
      sampleInventory[2],
    ];
    expect(getLowStockAlerts(lowList)).toHaveLength(2);

    const healed = restockAllLowStockItems(lowList);
    expect(getLowStockAlerts(healed)).toHaveLength(0);
    expect(healed.find((i) => i.id === 'ing-croissant')?.currentStock).toBe(4 + 24);
  });
});
