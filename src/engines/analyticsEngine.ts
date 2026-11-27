import type {
  BilingualText,
  BranchProfile,
  InventoryItem,
  KdsTicket,
  PaidOrderRecord,
  PaymentMethod,
} from '../types/pos';
import { MENU_ITEMS } from '../data/menu';
import { getShiftUsageAmount, getStockStatus } from './inventoryEngine';

export interface HourlyPoint {
  hour: number;
  label: string;
  revenueVnd: number;
  orders: number;
  isPeak: boolean;
}

export interface TopSkuEntry {
  menuItemId: string;
  sku: string;
  name: BilingualText;
  category: string;
  unitsSold: number;
  revenueVnd: number;
  sharePercent: number;
}

export interface PaymentMixEntry {
  method: PaymentMethod;
  amountVnd: number;
  count: number;
  sharePercent: number;
}

export interface ShiftAnalyticsSnapshot {
  totalRevenueVnd: number;
  totalOrders: number;
  avgTicketVnd: number;
  slaAttainmentPercent: number;
  hourlySeries: HourlyPoint[];
  peakHour: HourlyPoint | null;
  topSkus: TopSkuEntry[];
  paymentMix: PaymentMixEntry[];
  lowStockCount: number;
}

const BASE_SKU_VOLUMES: Record<string, number> = {
  'item-dirty-matcha': 44,
  'item-flat-white': 41,
  'item-salmon-tartine': 26,
  'item-pain-suisse': 33,
  'item-velvet-latte': 31,
  'item-croissant': 38,
  'item-bistro-platter': 16,
  'item-matcha-oat': 24,
  'item-salted-espresso': 28,
  'item-citrus-coldbrew': 21,
  'item-avo-feta': 15,
  'item-kouign-amann': 19,
};

export function computeShiftAnalytics(
  branch: BranchProfile,
  paidOrders: PaidOrderRecord[],
  kdsTickets: KdsTicket[],
  inventory: InventoryItem[]
): ShiftAnalyticsSnapshot {
  // Build hourly buckets starting from branch's shift baseline + live paidOrders
  const hourMap = new Map<number, { revenueVnd: number; orders: number }>();

  for (const seed of branch.hourlySeed) {
    hourMap.set(seed.hour, { revenueVnd: seed.revenueVnd, orders: seed.orders });
  }

  for (const order of paidOrders) {
    const existing = hourMap.get(order.hourBucket) ?? { revenueVnd: 0, orders: 0 };
    hourMap.set(order.hourBucket, {
      revenueVnd: existing.revenueVnd + order.pricing.grandTotalVnd,
      orders: existing.orders + 1,
    });
  }

  const sortedHours = Array.from(hourMap.entries()).sort((a, b) => a[0] - b[0]);
  const maxRevenue = sortedHours.reduce((max, [, v]) => Math.max(max, v.revenueVnd), 0);

  const hourlySeries: HourlyPoint[] = sortedHours.map(([hour, data]) => ({
    hour,
    label: `${hour.toString().padStart(2, '0')}:00`,
    revenueVnd: data.revenueVnd,
    orders: data.orders,
    isPeak: maxRevenue > 0 && data.revenueVnd === maxRevenue,
  }));

  const peakHour = hourlySeries.find((h) => h.isPeak) ?? null;

  const totalRevenueVnd = hourlySeries.reduce((sum, h) => sum + h.revenueVnd, 0);
  const totalOrders = hourlySeries.reduce((sum, h) => sum + h.orders, 0);
  const avgTicketVnd = totalOrders > 0 ? Math.round(totalRevenueVnd / totalOrders) : 0;

  // SLA attainment combines historical shift baseline + live orders & completed KDS tickets
  const baseSlaTotal = 140;
  const baseSlaMet = 132;
  const liveOrderSlaTotal = paidOrders.length;
  const liveOrderSlaMet = paidOrders.filter((o) => o.slaMet).length;
  const completedKds = kdsTickets.filter((t) => t.readyAtMs !== null);
  const completedKdsMet = completedKds.filter(
    (t) => ((t.readyAtMs ?? t.createdAtMs) - t.createdAtMs) / 1000 <= 360
  ).length;

  const totalSlaSamples = baseSlaTotal + liveOrderSlaTotal + completedKds.length;
  const metSlaSamples = baseSlaMet + liveOrderSlaMet + completedKdsMet;
  const slaAttainmentPercent = Number(((metSlaSamples / Math.max(1, totalSlaSamples)) * 100).toFixed(1));

  // Top-selling SKU mix (branch baseline scaled + exact live paid orders)
  const branchScale =
    branch.id === 'q1-nguyenhue' ? 1 : branch.id === 'q2-thaodien' ? 0.94 : 0.82;
  const skuMap = new Map<string, { units: number; revenue: number }>();

  for (const item of MENU_ITEMS) {
    const baseUnits = Math.round((BASE_SKU_VOLUMES[item.id] ?? 12) * branchScale);
    skuMap.set(item.id, {
      units: baseUnits,
      revenue: baseUnits * item.priceVnd,
    });
  }

  for (const order of paidOrders) {
    for (const line of order.lines) {
      const current = skuMap.get(line.menuItemId) ?? { units: 0, revenue: 0 };
      skuMap.set(line.menuItemId, {
        units: current.units + line.quantity,
        revenue: current.revenue + line.lineTotalVnd,
      });
    }
  }

  const allSkus = MENU_ITEMS.map((item) => {
    const stats = skuMap.get(item.id) ?? { units: 0, revenue: 0 };
    return {
      menuItemId: item.id,
      sku: item.sku,
      name: item.name,
      category: item.category,
      unitsSold: stats.units,
      revenueVnd: stats.revenue,
    };
  }).sort((a, b) => b.revenueVnd - a.revenueVnd);

  const topRevenuePool = allSkus.reduce((sum, s) => sum + s.revenueVnd, 0);
  const topSkus: TopSkuEntry[] = allSkus.slice(0, 6).map((s) => ({
    ...s,
    sharePercent: topRevenuePool > 0 ? Number(((s.revenueVnd / topRevenuePool) * 100).toFixed(1)) : 0,
  }));

  // Payment method mix (seed baseline + live paidOrders)
  const seedRevenue = branch.hourlySeed.reduce((sum, h) => sum + h.revenueVnd, 0);
  const seedOrders = branch.hourlySeed.reduce((sum, h) => sum + h.orders, 0);

  const methodTotals: Record<PaymentMethod, { amountVnd: number; count: number }> = {
    vietqr: {
      amountVnd: Math.round(seedRevenue * 0.54),
      count: Math.round(seedOrders * 0.52),
    },
    card: {
      amountVnd: Math.round(seedRevenue * 0.27),
      count: Math.round(seedOrders * 0.26),
    },
    cash: {
      amountVnd: seedRevenue - Math.round(seedRevenue * 0.54) - Math.round(seedRevenue * 0.27),
      count: Math.max(0, seedOrders - Math.round(seedOrders * 0.52) - Math.round(seedOrders * 0.26)),
    },
  };

  for (const order of paidOrders) {
    methodTotals[order.paymentMethod].amountVnd += order.pricing.grandTotalVnd;
    methodTotals[order.paymentMethod].count += 1;
  }

  const grandMixPool =
    methodTotals.vietqr.amountVnd + methodTotals.card.amountVnd + methodTotals.cash.amountVnd;

  const paymentMix: PaymentMixEntry[] = (['vietqr', 'card', 'cash'] as PaymentMethod[]).map(
    (method) => ({
      method,
      amountVnd: methodTotals[method].amountVnd,
      count: methodTotals[method].count,
      sharePercent:
        grandMixPool > 0
          ? Number(((methodTotals[method].amountVnd / grandMixPool) * 100).toFixed(1))
          : 0,
    })
  );

  const lowStockCount = inventory.filter((item) => getStockStatus(item) !== 'ok').length;

  return {
    totalRevenueVnd,
    totalOrders,
    avgTicketVnd,
    slaAttainmentPercent,
    hourlySeries,
    peakHour,
    topSkus,
    paymentMix,
    lowStockCount,
  };
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  const safe = /^[=+@]/.test(str) ? `'${str}` : str;
  if (safe.includes(',') || safe.includes('"') || safe.includes('\n')) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function generateZReportCsv(
  branch: BranchProfile,
  analytics: ShiftAnalyticsSnapshot,
  paidOrders: PaidOrderRecord[],
  inventory: InventoryItem[]
): string {
  const rows: string[] = [];

  rows.push(['Section', 'Metric / Code', 'Label', 'Quantity / Value', 'Amount (VND)', 'Status'].join(','));
  rows.push(
    [
      'SHIFT_SUMMARY',
      branch.shortCode,
      escapeCsvCell(branch.name.vi),
      analytics.totalOrders,
      analytics.totalRevenueVnd,
      `SLA_${analytics.slaAttainmentPercent}%`,
    ].join(',')
  );
  rows.push(
    [
      'SHIFT_SUMMARY',
      'AVG_TICKET',
      'Average Ticket Value',
      analytics.totalOrders,
      analytics.avgTicketVnd,
      'OK',
    ].join(',')
  );

  for (const pm of analytics.paymentMix) {
    rows.push(
      [
        'PAYMENT_MIX',
        pm.method.toUpperCase(),
        `${pm.sharePercent}%`,
        pm.count,
        pm.amountVnd,
        'SETTLED',
      ].join(',')
    );
  }

  for (const order of paidOrders) {
    rows.push(
      [
        'PAID_ORDER',
        order.orderCode,
        escapeCsvCell(order.tableLabel.vi),
        order.pricing.itemCount,
        order.pricing.grandTotalVnd,
        order.paymentMethod.toUpperCase(),
      ].join(',')
    );
  }

  for (const item of inventory) {
    rows.push(
      [
        'INVENTORY',
        item.sku,
        escapeCsvCell(item.name.vi),
        `${item.currentStock}${item.unit} (Used ${getShiftUsageAmount(item)}${item.unit})`,
        item.currentStock * item.unitCostVnd,
        getStockStatus(item).toUpperCase(),
      ].join(',')
    );
  }

  // UTF-8 BOM for clean Vietnamese rendering in Excel
  return `\uFEFF${rows.join('\n')}\n`;
}

export function generateZReportJson(
  branch: BranchProfile,
  analytics: ShiftAnalyticsSnapshot,
  paidOrders: PaidOrderRecord[],
  inventory: InventoryItem[]
): string {
  const payload = {
    generatedAt: new Date().toISOString(),
    branch: {
      id: branch.id,
      code: branch.shortCode,
      name: branch.name,
      address: branch.address,
      cashier: branch.cashierName,
    },
    kpis: {
      totalRevenueVnd: analytics.totalRevenueVnd,
      totalOrders: analytics.totalOrders,
      avgTicketVnd: analytics.avgTicketVnd,
      slaAttainmentPercent: analytics.slaAttainmentPercent,
    },
    hourlySeries: analytics.hourlySeries,
    topSkus: analytics.topSkus,
    paymentMix: analytics.paymentMix,
    inventory: inventory.map((item) => ({
      sku: item.sku,
      name: item.name,
      currentStock: item.currentStock,
      openingStock: item.openingStock,
      unit: item.unit,
      status: getStockStatus(item),
    })),
    settledOrders: paidOrders.map((o) => ({
      orderCode: o.orderCode,
      table: o.tableLabel,
      method: o.paymentMethod,
      grandTotalVnd: o.pricing.grandTotalVnd,
      paidAt: new Date(o.paidAtMs).toISOString(),
    })),
  };

  return `\uFEFF${JSON.stringify(payload, null, 2)}\n`;
}
