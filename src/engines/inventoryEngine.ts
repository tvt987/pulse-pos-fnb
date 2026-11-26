import type { InventoryItem, MenuItem, OrderLine } from '../types/pos';

export type StockStatus = 'ok' | 'low' | 'critical';

export function getStockStatus(item: InventoryItem): StockStatus {
  if (item.currentStock <= item.criticalThreshold) return 'critical';
  if (item.currentStock <= item.lowThreshold) return 'low';
  return 'ok';
}

export function calculateOrderIngredientUsage(
  lines: OrderLine[],
  menuMap: Record<string, MenuItem>
): Record<string, number> {
  const usage: Record<string, number> = {};

  for (const line of lines) {
    const item = menuMap[line.menuItemId];
    if (item) {
      for (const req of item.recipe) {
        usage[req.ingredientId] = (usage[req.ingredientId] ?? 0) + req.amount * line.quantity;
      }
    }

    for (const mod of line.modifiers) {
      if (mod.ingredientDeduction) {
        const { ingredientId, amount } = mod.ingredientDeduction;
        usage[ingredientId] = (usage[ingredientId] ?? 0) + amount * line.quantity;
      }
    }
  }

  return usage;
}

export interface InventoryDeductionResult {
  updatedInventory: InventoryItem[];
  deductedMap: Record<string, number>;
  lowStockAlerts: InventoryItem[];
}

export function deductInventoryForOrder(
  inventory: InventoryItem[],
  lines: OrderLine[],
  menuMap: Record<string, MenuItem>
): InventoryDeductionResult {
  const deductedMap = calculateOrderIngredientUsage(lines, menuMap);

  const updatedInventory = inventory.map((item) => {
    const delta = deductedMap[item.id] ?? 0;
    if (delta <= 0) return item;
    return {
      ...item,
      currentStock: Math.max(0, Math.round(item.currentStock - delta)),
    };
  });

  const lowStockAlerts = getLowStockAlerts(updatedInventory);

  return {
    updatedInventory,
    deductedMap,
    lowStockAlerts,
  };
}

export function restockInventoryItem(
  inventory: InventoryItem[],
  ingredientId: string,
  customAmount?: number
): InventoryItem[] {
  return inventory.map((item) => {
    if (item.id !== ingredientId) return item;
    const add = customAmount ?? item.restockStep;
    const nextStock = item.currentStock + Math.max(0, Math.round(add));
    return {
      ...item,
      currentStock: nextStock,
      openingStock: Math.max(item.openingStock, nextStock),
    };
  });
}

export function getLowStockAlerts(inventory: InventoryItem[]): InventoryItem[] {
  return inventory.filter((item) => getStockStatus(item) !== 'ok');
}

export function getShiftUsageAmount(item: InventoryItem): number {
  return Math.max(0, item.openingStock - item.currentStock);
}

export function getStockPercentage(item: InventoryItem): number {
  if (item.openingStock <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((item.currentStock / item.openingStock) * 100)));
}
