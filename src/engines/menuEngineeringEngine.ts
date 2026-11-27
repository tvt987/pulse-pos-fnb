import type { BranchId, Language, MenuItem, PaidOrderRecord } from '../types/pos';
import { MENU_ITEMS } from '../data/menu';

export type BcgQuadrant = 'star' | 'plowhorse' | 'puzzle' | 'dog';
export type MenuEngineeringScope = 'all' | 'bar' | 'food';

export const MIN_SUPPLIER_INFLATION_PCT = -10;
export const MAX_SUPPLIER_INFLATION_PCT = 35;
export const DEFAULT_TARGET_GROSS_MARGIN_PCT = 68;
export const REPRICING_STEP_VND = 1000;
export const MAX_REPRICING_DELTA_VND = 5000;

export const INFLATION_SENSITIVE_INGREDIENTS: ReadonlySet<string> = new Set([
  'ing-beans',
  'ing-oat-milk',
]);

/**
 * Standardized central roastery commissary portion costs (VND per gram/ml/piece)
 * matching PulsePos.Domain.Services.MenuEngineeringEngine.CommissaryIngredientCostsVnd.
 */
export const COMMISSARY_INGREDIENT_COSTS_VND: Readonly<Record<string, number>> = {
  'ing-beans': 360,
  'ing-oat-milk': 64,
  'ing-matcha': 2600,
  'ing-cream': 115,
  'ing-croissant': 17500,
  'ing-pistachio': 450,
  'ing-sourdough': 9000,
  'ing-salmon': 480,
  'ing-eggs': 4500,
};

export const INGREDIENT_LABELS: Readonly<
  Record<string, { vi: string; en: string; unit: string }>
> = {
  'ing-beans': { vi: 'Hạt Arabica Cầu Đất', en: 'Cau Dat Arabica Beans', unit: 'g' },
  'ing-oat-milk': { vi: 'Sữa Yến Mạch Barista', en: 'Barista Oat Milk', unit: 'ml' },
  'ing-matcha': { vi: 'Bột Matcha Uji Nhật', en: 'Ceremonial Uji Matcha', unit: 'g' },
  'ing-cream': { vi: 'Kem Whipping Anchor', en: 'Anchor Whipping Cream', unit: 'ml' },
  'ing-croissant': { vi: 'Phôi Bánh Ngàn Lớp Pháp', en: 'Laminated Butter Pastry', unit: 'pcs' },
  'ing-pistachio': { vi: 'Kem Hạt Dẻ Cười Sicily', en: 'Sicilian Pistachio Cream', unit: 'g' },
  'ing-sourdough': { vi: 'Lát Bánh Mì Sourdough', en: 'Artisan Sourdough Slice', unit: 'pcs' },
  'ing-salmon': { vi: 'Cá Hồi Xông Khói Na Uy', en: 'Norwegian Smoked Salmon', unit: 'g' },
  'ing-eggs': { vi: 'Trứng Gà Hữu Cơ', en: 'Organic Free-Range Egg', unit: 'pcs' },
};

/**
 * Branch-differentiated shift baseline sales volumes across the 3 HCMC branches.
 */
export const BRANCH_BASELINE_SALES_UNITS: Readonly<
  Record<BranchId, Readonly<Record<string, number>>>
> = {
  'q1-nguyenhue': {
    'item-flat-white': 78,
    'item-velvet-latte': 68,
    'item-salted-espresso': 44,
    'item-dirty-matcha': 62,
    'item-matcha-oat': 18,
    'item-citrus-coldbrew': 22,
    'item-croissant': 66,
    'item-pain-suisse': 42,
    'item-kouign-amann': 18,
    'item-salmon-tartine': 12,
    'item-avo-feta': 8,
    'item-bistro-platter': 6,
  },
  'q2-thaodien': {
    'item-flat-white': 64,
    'item-velvet-latte': 62,
    'item-salted-espresso': 32,
    'item-dirty-matcha': 72,
    'item-matcha-oat': 24,
    'item-citrus-coldbrew': 26,
    'item-croissant': 58,
    'item-pain-suisse': 44,
    'item-kouign-amann': 16,
    'item-salmon-tartine': 22,
    'item-avo-feta': 14,
    'item-bistro-platter': 10,
  },
  'q7-phumyhung': {
    'item-flat-white': 54,
    'item-velvet-latte': 60,
    'item-salted-espresso': 38,
    'item-dirty-matcha': 48,
    'item-matcha-oat': 16,
    'item-citrus-coldbrew': 18,
    'item-croissant': 74,
    'item-pain-suisse': 48,
    'item-kouign-amann': 24,
    'item-salmon-tartine': 10,
    'item-avo-feta': 8,
    'item-bistro-platter': 6,
  },
};

export interface RecipeCostLine {
  ingredientId: string;
  amount: number;
  unit: string;
  baseUnitCostVnd: number;
  inflationAffected: boolean;
  baseLineCostVnd: number;
  effectiveLineCostVnd: number;
}

export interface MenuItemBcgPoint {
  item: MenuItem;
  basePriceVnd: number;
  effectivePriceVnd: number;
  suggestedPriceDeltaVnd: number;
  repricingApplied: boolean;
  baseRecipeCogsVnd: number;
  inflatedRecipeCogsVnd: number;
  baseContributionMarginVnd: number;
  contributionMarginVnd: number;
  foodCostPercent: number;
  grossMarginPercent: number;
  unitsSold: number;
  menuMixPercent: number;
  totalRevenueVnd: number;
  totalCogsVnd: number;
  totalProfitVnd: number;
  baseQuadrant: BcgQuadrant;
  quadrant: BcgQuadrant;
  migratedQuadrant: boolean;
  recipeBreakdown: RecipeCostLine[];
}

export interface BcgQuadrantSummary {
  star: number;
  plowhorse: number;
  puzzle: number;
  dog: number;
}

export interface MenuEngineeringParams {
  branchId: BranchId;
  supplierInflationPercent: number;
  targetGrossMarginPercent?: number;
  applyDynamicRepricing?: boolean;
  scope?: MenuEngineeringScope;
  paidOrders?: PaidOrderRecord[];
  menuItems?: MenuItem[];
}

export interface MenuEngineeringReport {
  branchId: BranchId;
  supplierInflationPercent: number;
  targetGrossMarginPercent: number;
  dynamicRepricingApplied: boolean;
  scope: MenuEngineeringScope;
  totalUnitsSold: number;
  totalRevenueVnd: number;
  totalCogsVnd: number;
  totalContributionMarginVnd: number;
  portfolioFoodCostPercent: number;
  portfolioGrossMarginPercent: number;
  preRepricingGrossMarginPercent: number;
  weightedAvgContributionMarginVnd: number;
  popularityThresholdPercent: number;
  targetMarginMet: boolean;
  repricedItemCount: number;
  estimatedDailyProfitLiftVnd: number;
  migratedSkuCount: number;
  quadrantCounts: BcgQuadrantSummary;
  items: MenuItemBcgPoint[];
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function clampInflationPercent(pct: number): number {
  if (!Number.isFinite(pct)) return 0;
  return Math.max(MIN_SUPPLIER_INFLATION_PCT, Math.min(MAX_SUPPLIER_INFLATION_PCT, Math.round(pct)));
}

export function classifyBcgQuadrant(
  contributionMarginVnd: number,
  weightedAvgCmVnd: number,
  menuMixPercent: number,
  popularityThresholdPercent: number
): BcgQuadrant {
  const highProfit = contributionMarginVnd >= weightedAvgCmVnd;
  const highPopularity = menuMixPercent >= popularityThresholdPercent;

  if (highProfit && highPopularity) return 'star';
  if (!highProfit && highPopularity) return 'plowhorse';
  if (highProfit && !highPopularity) return 'puzzle';
  return 'dog';
}

interface WorkingItem {
  item: MenuItem;
  unitsSold: number;
  baseCogsVnd: number;
  inflatedCogsVnd: number;
  breakdown: RecipeCostLine[];
  suggestedDeltaVnd: number;
}

export function computeDynamicRepricingDeltas(
  items: Array<{ id: string; priceVnd: number; inflatedCogsVnd: number; unitsSold: number }>,
  targetGrossMarginPercent = DEFAULT_TARGET_GROSS_MARGIN_PCT
): Record<string, number> {
  const deltas: Record<string, number> = {};
  const targetFoodCostRatio = Math.max(0.1, 1 - targetGrossMarginPercent / 100);

  for (const row of items) {
    deltas[row.id] = 0;
    const gmPct = row.priceVnd > 0 ? ((row.priceVnd - row.inflatedCogsVnd) * 100) / row.priceVnd : 0;
    if (gmPct < targetGrossMarginPercent) {
      const neededPrice = row.inflatedCogsVnd / targetFoodCostRatio;
      const rawGap = Math.max(0, neededPrice - row.priceVnd);
      const roundedStep = Math.ceil(rawGap / REPRICING_STEP_VND) * REPRICING_STEP_VND;
      deltas[row.id] = Math.max(REPRICING_STEP_VND, Math.min(MAX_REPRICING_DELTA_VND, roundedStep));
    }
  }

  const calcPortfolioMargin = (): number => {
    let rev = 0;
    let cogs = 0;
    for (const row of items) {
      rev += (row.priceVnd + deltas[row.id]) * row.unitsSold;
      cogs += row.inflatedCogsVnd * row.unitsSold;
    }
    return rev > 0 ? ((rev - cogs) * 100) / rev : 0;
  };

  const sortedByVolume = [...items].sort((a, b) => b.unitsSold - a.unitsSold);
  for (let round = 0; round < 5; round++) {
    if (calcPortfolioMargin() >= targetGrossMarginPercent) break;
    for (const row of sortedByVolume) {
      if (calcPortfolioMargin() >= targetGrossMarginPercent) break;
      if (deltas[row.id] < MAX_REPRICING_DELTA_VND) {
        deltas[row.id] += REPRICING_STEP_VND;
      }
    }
  }

  return deltas;
}

/**
 * Pure Kasavana-Smith Hospitality Menu Engineering BCG Matrix & Recipe COGS Simulator.
 * Combines branch baseline demand + live settled POS orders, applies Arabica Bean / Oat Milk
 * supplier cost inflation (-10%..+35%), and calculates 1-click 1,000-5,000 VND repricing.
 */
export function calculateMenuEngineering(params: MenuEngineeringParams): MenuEngineeringReport {
  const inflationPct = clampInflationPercent(params.supplierInflationPercent);
  const targetMarginPct = params.targetGrossMarginPercent ?? DEFAULT_TARGET_GROSS_MARGIN_PCT;
  const applyRepricing = Boolean(params.applyDynamicRepricing);
  const scope: MenuEngineeringScope = params.scope ?? 'all';
  const catalog = params.menuItems ?? MENU_ITEMS;

  const filteredCatalog = catalog.filter((item) => {
    if (scope === 'bar') return item.station === 'barista';
    if (scope === 'food') return item.station === 'kitchen';
    return true;
  });

  // Aggregate live shift units sold from settled POS receipts
  const liveUnitsByItem: Record<string, number> = {};
  if (params.paidOrders) {
    for (const order of params.paidOrders) {
      for (const line of order.lines) {
        liveUnitsByItem[line.menuItemId] =
          (liveUnitsByItem[line.menuItemId] ?? 0) + Math.max(0, line.quantity);
      }
    }
  }

  const baselineMap = BRANCH_BASELINE_SALES_UNITS[params.branchId];
  const inflationMult = 1 + inflationPct / 100;

  const working: WorkingItem[] = filteredCatalog.map((item) => {
    const units = Math.max(1, (baselineMap[item.id] ?? 15) + (liveUnitsByItem[item.id] ?? 0));
    let baseCogs = 0;
    let inflatedCogsRaw = 0;

    const breakdown: RecipeCostLine[] = item.recipe.map((req) => {
      const unitCost = COMMISSARY_INGREDIENT_COSTS_VND[req.ingredientId] ?? 0;
      const meta = INGREDIENT_LABELS[req.ingredientId];
      const affected = INFLATION_SENSITIVE_INGREDIENTS.has(req.ingredientId);
      const baseLine = req.amount * unitCost;
      const effRaw = baseLine * (affected ? inflationMult : 1);
      baseCogs += baseLine;
      inflatedCogsRaw += effRaw;

      return {
        ingredientId: req.ingredientId,
        amount: req.amount,
        unit: meta?.unit ?? 'unit',
        baseUnitCostVnd: unitCost,
        inflationAffected: affected,
        baseLineCostVnd: Math.round(baseLine),
        effectiveLineCostVnd: Math.round(effRaw),
      };
    });

    return {
      item,
      unitsSold: units,
      baseCogsVnd: Math.round(baseCogs),
      inflatedCogsVnd: Math.round(inflatedCogsRaw),
      breakdown,
      suggestedDeltaVnd: 0,
    };
  });

  const deltaMap = computeDynamicRepricingDeltas(
    working.map((w) => ({
      id: w.item.id,
      priceVnd: w.item.priceVnd,
      inflatedCogsVnd: w.inflatedCogsVnd,
      unitsSold: w.unitsSold,
    })),
    targetMarginPct
  );

  for (const w of working) {
    w.suggestedDeltaVnd = deltaMap[w.item.id] ?? 0;
  }

  const totalUnitsSold = working.reduce((sum, w) => sum + w.unitsSold, 0);
  // Kasavana-Smith 70% popularity rule: (100% / N) * 0.70
  const popularityThresholdPercent = working.length > 0 ? (100 / working.length) * 0.7 : 0;

  // Baseline (0% inflation, un-repriced) weighted CM to detect migration cleanly
  const zeroInfTotalCm = working.reduce(
    (sum, w) => sum + (w.item.priceVnd - w.baseCogsVnd) * w.unitsSold,
    0
  );
  const zeroInfAvgCm = totalUnitsSold > 0 ? zeroInfTotalCm / totalUnitsSold : 0;

  // Pre-repricing portfolio margin at current inflation
  const preRev = working.reduce((sum, w) => sum + w.item.priceVnd * w.unitsSold, 0);
  const preCogs = working.reduce((sum, w) => sum + w.inflatedCogsVnd * w.unitsSold, 0);
  const preRepricingGrossMarginPercent =
    preRev > 0 ? round2(((preRev - preCogs) * 100) / preRev) : 0;

  let totalRevenueVnd = 0;
  let totalCogsVnd = 0;
  let totalContributionMarginVnd = 0;
  let estimatedDailyProfitLiftVnd = 0;

  for (const w of working) {
    const appliedDelta = applyRepricing ? w.suggestedDeltaVnd : 0;
    const effPrice = w.item.priceVnd + appliedDelta;
    totalRevenueVnd += effPrice * w.unitsSold;
    totalCogsVnd += w.inflatedCogsVnd * w.unitsSold;
    totalContributionMarginVnd += (effPrice - w.inflatedCogsVnd) * w.unitsSold;
    estimatedDailyProfitLiftVnd += w.suggestedDeltaVnd * w.unitsSold;
  }

  const weightedAvgCm = totalUnitsSold > 0 ? totalContributionMarginVnd / totalUnitsSold : 0;
  const quadrantCounts: BcgQuadrantSummary = { star: 0, plowhorse: 0, puzzle: 0, dog: 0 };

  const items: MenuItemBcgPoint[] = working.map((w) => {
    const appliedDelta = applyRepricing ? w.suggestedDeltaVnd : 0;
    const effectivePriceVnd = w.item.priceVnd + appliedDelta;
    const baseContributionMarginVnd = w.item.priceVnd - w.baseCogsVnd;
    const contributionMarginVnd = effectivePriceVnd - w.inflatedCogsVnd;
    const menuMixPercent = totalUnitsSold > 0 ? (w.unitsSold * 100) / totalUnitsSold : 0;
    const foodCostPercent =
      effectivePriceVnd > 0 ? (w.inflatedCogsVnd * 100) / effectivePriceVnd : 0;
    const grossMarginPercent =
      effectivePriceVnd > 0 ? (contributionMarginVnd * 100) / effectivePriceVnd : 0;

    const baseQuadrant = classifyBcgQuadrant(
      baseContributionMarginVnd,
      zeroInfAvgCm,
      menuMixPercent,
      popularityThresholdPercent
    );
    const quadrant = classifyBcgQuadrant(
      contributionMarginVnd,
      weightedAvgCm,
      menuMixPercent,
      popularityThresholdPercent
    );

    quadrantCounts[quadrant] += 1;

    return {
      item: w.item,
      basePriceVnd: w.item.priceVnd,
      effectivePriceVnd,
      suggestedPriceDeltaVnd: w.suggestedDeltaVnd,
      repricingApplied: applyRepricing && w.suggestedDeltaVnd > 0,
      baseRecipeCogsVnd: w.baseCogsVnd,
      inflatedRecipeCogsVnd: w.inflatedCogsVnd,
      baseContributionMarginVnd,
      contributionMarginVnd,
      foodCostPercent: round2(foodCostPercent),
      grossMarginPercent: round2(grossMarginPercent),
      unitsSold: w.unitsSold,
      menuMixPercent: round2(menuMixPercent),
      totalRevenueVnd: effectivePriceVnd * w.unitsSold,
      totalCogsVnd: w.inflatedCogsVnd * w.unitsSold,
      totalProfitVnd: contributionMarginVnd * w.unitsSold,
      baseQuadrant,
      quadrant,
      migratedQuadrant: quadrant !== baseQuadrant,
      recipeBreakdown: w.breakdown,
    };
  });

  const portfolioFoodCostPercent =
    totalRevenueVnd > 0 ? round2((totalCogsVnd * 100) / totalRevenueVnd) : 0;
  const portfolioGrossMarginPercent =
    totalRevenueVnd > 0 ? round2((totalContributionMarginVnd * 100) / totalRevenueVnd) : 0;

  return {
    branchId: params.branchId,
    supplierInflationPercent: round1(inflationPct),
    targetGrossMarginPercent: round1(targetMarginPct),
    dynamicRepricingApplied: applyRepricing,
    scope,
    totalUnitsSold,
    totalRevenueVnd,
    totalCogsVnd,
    totalContributionMarginVnd,
    portfolioFoodCostPercent,
    portfolioGrossMarginPercent,
    preRepricingGrossMarginPercent,
    weightedAvgContributionMarginVnd: Math.round(weightedAvgCm),
    popularityThresholdPercent: round2(popularityThresholdPercent),
    targetMarginMet: portfolioGrossMarginPercent >= targetMarginPct,
    repricedItemCount: working.filter((w) => w.suggestedDeltaVnd > 0).length,
    estimatedDailyProfitLiftVnd,
    migratedSkuCount: items.filter((i) => i.migratedQuadrant).length,
    quadrantCounts,
    items,
  };
}

/**
 * Generates a UTF-8 BOM CSV export of the Menu Engineering BCG Matrix & Repricing Plan.
 */
export function exportMenuEngineeringCsv(
  report: MenuEngineeringReport,
  language: Language
): string {
  const header = [
    'SKU',
    'Item Name',
    'Category',
    'Base Price (VND)',
    'Effective Price (VND)',
    'Suggested Delta (VND)',
    'Recipe COGS (VND)',
    'Contribution Margin (VND)',
    'Food Cost (%)',
    'Gross Margin (%)',
    'Units Sold',
    'Menu Mix (%)',
    'BCG Quadrant',
  ];

  const rows = report.items.map((p) => [
    p.item.sku,
    `"${p.item.name[language].replace(/"/g, '""')}"`,
    p.item.category,
    String(p.basePriceVnd),
    String(p.effectivePriceVnd),
    String(p.suggestedPriceDeltaVnd),
    String(p.inflatedRecipeCogsVnd),
    String(p.contributionMarginVnd),
    p.foodCostPercent.toFixed(2),
    p.grossMarginPercent.toFixed(2),
    String(p.unitsSold),
    p.menuMixPercent.toFixed(2),
    p.quadrant.toUpperCase(),
  ]);

  const lines = [
    `# PulsePOS v4.0 Menu Engineering BCG Matrix (${report.branchId})`,
    `# Bean/Oat Inflation: ${report.supplierInflationPercent}% | Repricing Applied: ${report.dynamicRepricingApplied} | Portfolio Gross Margin: ${report.portfolioGrossMarginPercent}%`,
    header.join(','),
    ...rows.map((r) => r.join(',')),
  ];

  return `\uFEFF${lines.join('\r\n')}\r\n`;
}
