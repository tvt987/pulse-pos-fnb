import type { InventoryItem, MenuItem } from '../types/pos';

export type CameraMode = 'overview' | 'barista-pov' | 'roaster-alcove' | 'floorplan';
export type QuickFireSkuKey = 'coldbrew' | 'matcha' | 'croissant';

export interface RushBurstOrderSpec {
  tableId: string;
  menuItemId: string;
  quickKey: QuickFireSkuKey;
  quantity: number;
}

export const MIN_ROASTERY_BARISTAS = 1;
export const MAX_ROASTERY_BARISTAS = 5;
export const DEFAULT_ROASTERY_BARISTAS = 2;
export const LIMITED_PASTRY_INGREDIENT_ID = 'ing-croissant';

export const BARISTA_SERVICE_RATE_PER_HOUR = 36;
export const BARISTA_ORDER_SHARE = 0.92;

export const QUICK_FIRE_MENU_MAP: Record<QuickFireSkuKey, string> = {
  coldbrew: 'item-citrus-coldbrew',
  matcha: 'item-dirty-matcha',
  croissant: 'item-croissant',
};

const RUSH_TABLE_IDS = [
  'T01',
  'T02',
  'T03',
  'T04',
  'T05',
  'T06',
  'T07',
  'T08',
  'T09',
  'T10',
  'T11',
  'T12',
] as const;

export function getQuickFireMenuItemId(key: QuickFireSkuKey): string {
  return QUICK_FIRE_MENU_MAP[key];
}

export function buildRushSurgeBurstPlan(
  inventory: readonly InventoryItem[],
  menuMap: Record<string, MenuItem>,
): RushBurstOrderSpec[] {
  const croissant = inventory.find((item) => item.id === LIMITED_PASTRY_INGREDIENT_ID);
  const croissantLeft = croissant ? Math.max(0, Math.round(croissant.currentStock)) : 0;
  const pattern: QuickFireSkuKey[] = [
    'coldbrew',
    'matcha',
    'coldbrew',
    'croissant',
    'matcha',
    'coldbrew',
    'matcha',
    'croissant',
    'coldbrew',
    'matcha',
    'coldbrew',
    'matcha',
  ];

  let plannedCroissants = 0;
  return RUSH_TABLE_IDS.map((tableId, idx) => {
    let key = pattern[idx % pattern.length];
    if (key === 'croissant') {
      if (plannedCroissants + 1 <= croissantLeft) {
        plannedCroissants += 1;
      } else {
        key = idx % 2 === 0 ? 'coldbrew' : 'matcha';
      }
    }
    const menuItemId = getQuickFireMenuItemId(key);
    const resolvedId = menuMap[menuItemId] ? menuItemId : 'item-citrus-coldbrew';
    return {
      tableId,
      menuItemId: resolvedId,
      quickKey: key,
      quantity: 1,
    };
  });
}
