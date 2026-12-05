import type { InventoryItem, KdsTicket, MenuItem, TableSlot } from '../types/pos';
import {
  BARISTA_ORDER_SHARE,
  BARISTA_SERVICE_RATE_PER_HOUR,
  calculateErlangCStation,
} from './kitchenQueueEngine';
import { calculateTicketPricing } from './pricingEngine';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export type RoasteryTableState = 'OPEN' | 'SEATED' | 'BREWING' | 'READY' | 'OVERLOADED';
export type TableArchetype = 'window-booth' | 'tasting-bar' | 'oak-table';
export type CameraMode = 'overview' | 'barista-pov' | 'roaster-alcove' | 'floorplan';
export type QuickFireSkuKey = 'coldbrew' | 'matcha' | 'croissant';
export type TicketArcCategory = 'coldbrew' | 'matcha' | 'croissant' | 'coffee' | 'brunch';

export interface RoasteryTableLayout {
  id: string;
  code: string;
  archetype: TableArchetype;
  seats: number;
  position: Vec3;
  rotationY: number;
  zoneEn: string;
  zoneVi: string;
}

export interface RoasteryTableNode {
  id: string;
  code: string;
  labelEn: string;
  labelVi: string;
  zoneEn: string;
  zoneVi: string;
  archetype: TableArchetype;
  seats: number;
  position: Vec3;
  rotationY: number;
  state: RoasteryTableState;
  activeItemCount: number;
  activeTicketCount: number;
  waitSeconds: number;
  revenueVnd: number;
  primaryOrderCode: string | null;
  glowColorHex: string;
}

export interface OrderTicketArc {
  id: string;
  orderCode: string;
  tableId: string;
  sku: string;
  itemLabel: string;
  category: TicketArcCategory;
  start: Vec3;
  control: Vec3;
  end: Vec3;
  progress: number;
  durationSec: number;
  colorHex: string;
  createdAtSec: number;
}

export interface AtomicStockCheckResult {
  allowed: boolean;
  httpStatus: 200 | 409;
  code: 'OK' | 'OUT_OF_STOCK_LOCK';
  menuItemId: string;
  blockingIngredientId: string | null;
  blockingIngredientNameEn: string | null;
  blockingIngredientNameVi: string | null;
  remainingStock: number;
  requiredAmount: number;
}

export interface LimitedPastryStockSummary {
  ingredientId: string;
  remaining: number;
  opening: number;
  lowThreshold: number;
  isLocked409: boolean;
  status: 'ok' | 'low' | 'locked-409';
}

export interface RoasteryTelemetrySnapshot {
  baristaCount: number;
  rushActive: boolean;
  rushMultiplier: number;
  effectiveOrdersPerHour: number;
  baristaUtilizationPercent: number;
  queueWaitSeconds: number;
  totalTicketSeconds: number;
  delayProbabilityPercent: number;
  slaBreachRatePercent: number;
  espressoShotPressureBar: number;
  boilerTempC: number;
  steamOutputIntensity: number;
  activeKdsTickets: number;
  readyKdsTickets: number;
  overloadedTableCount: number;
  statusTone: 'optimal' | 'busy' | 'surge-critical';
}

export interface SteamWispSample {
  position: Vec3;
  scale: number;
  opacity: number;
  life: number;
}

export interface CameraRigPreset {
  mode: CameraMode;
  position: Vec3;
  target: Vec3;
  fov: number;
}

export interface RushBurstOrderSpec {
  tableId: string;
  menuItemId: string;
  quickKey: QuickFireSkuKey;
  quantity: number;
}

export const MIN_ROASTERY_BARISTAS = 1;
export const MAX_ROASTERY_BARISTAS = 5;
export const DEFAULT_ROASTERY_BARISTAS = 2;
export const NOMINAL_ESPRESSO_BAR = 9.0;
export const LIMITED_PASTRY_INGREDIENT_ID = 'ing-croissant';

/** 3D coordinates inside the Sunlit Specialty Roastery Hall (meters, Y-up) */
export const ESPRESSO_MACHINE_POS: Vec3 = { x: -0.15, y: 1.32, z: -3.2 };
export const ESPRESSO_BAR_PASS_POS: Vec3 = { x: 1.65, y: 1.36, z: -2.95 };
export const BAKERY_PASS_POS: Vec3 = { x: -2.05, y: 1.24, z: -2.95 };

export const TABLE_STATE_COLORS: Record<RoasteryTableState, string> = {
  OPEN: '#A89684',
  SEATED: '#25638A',
  BREWING: '#D97706',
  READY: '#2D6A4F',
  OVERLOADED: '#D93829',
};

export const ARC_CATEGORY_COLORS: Record<TicketArcCategory, string> = {
  coldbrew: '#D4943A',
  matcha: '#3A8F6B',
  croissant: '#E89B3C',
  coffee: '#D97A3E',
  brunch: '#C85A32',
};

export const QUICK_FIRE_MENU_MAP: Record<QuickFireSkuKey, string> = {
  coldbrew: 'item-citrus-coldbrew',
  matcha: 'item-dirty-matcha',
  croissant: 'item-croissant',
};

/** 12 sculpted clickable 3D tables (T01-T12) across Sunlit Crittall Window, Tasting Bar, Oak Hall & Roaster Lounge */
export const ROASTERY_FLOOR_LAYOUTS: readonly RoasteryTableLayout[] = [
  {
    id: 'T01',
    code: 'T01',
    archetype: 'window-booth',
    seats: 2,
    position: { x: -5.45, y: 0, z: -1.15 },
    rotationY: Math.PI / 2,
    zoneEn: 'Sunlit Window',
    zoneVi: 'Cửa Kính Nắng',
  },
  {
    id: 'T02',
    code: 'T02',
    archetype: 'window-booth',
    seats: 4,
    position: { x: -5.45, y: 0, z: 1.25 },
    rotationY: Math.PI / 2,
    zoneEn: 'Sunlit Window',
    zoneVi: 'Cửa Kính Nắng',
  },
  {
    id: 'T03',
    code: 'T03',
    archetype: 'window-booth',
    seats: 2,
    position: { x: -5.45, y: 0, z: 3.55 },
    rotationY: Math.PI / 2,
    zoneEn: 'Sunlit Window',
    zoneVi: 'Cửa Kính Nắng',
  },
  {
    id: 'T04',
    code: 'T04',
    archetype: 'tasting-bar',
    seats: 2,
    position: { x: -2.45, y: 0, z: -0.95 },
    rotationY: 0,
    zoneEn: 'Tasting Bar',
    zoneVi: 'Quầy Thử Vị',
  },
  {
    id: 'T05',
    code: 'T05',
    archetype: 'tasting-bar',
    seats: 4,
    position: { x: 0.15, y: 0, z: -0.95 },
    rotationY: 0,
    zoneEn: 'Tasting Bar',
    zoneVi: 'Quầy Thử Vị',
  },
  {
    id: 'T06',
    code: 'T06',
    archetype: 'tasting-bar',
    seats: 2,
    position: { x: 2.75, y: 0, z: -0.95 },
    rotationY: 0,
    zoneEn: 'Tasting Bar',
    zoneVi: 'Quầy Thử Vị',
  },
  {
    id: 'T07',
    code: 'T07',
    archetype: 'oak-table',
    seats: 4,
    position: { x: -2.35, y: 0, z: 1.55 },
    rotationY: 0,
    zoneEn: 'Oak Main Hall',
    zoneVi: 'Sảnh Gỗ Sồi',
  },
  {
    id: 'T08',
    code: 'T08',
    archetype: 'oak-table',
    seats: 4,
    position: { x: 0.45, y: 0, z: 1.55 },
    rotationY: 0,
    zoneEn: 'Oak Main Hall',
    zoneVi: 'Sảnh Gỗ Sồi',
  },
  {
    id: 'T09',
    code: 'T09',
    archetype: 'oak-table',
    seats: 4,
    position: { x: -2.35, y: 0, z: 3.75 },
    rotationY: 0,
    zoneEn: 'Oak Main Hall',
    zoneVi: 'Sảnh Gỗ Sồi',
  },
  {
    id: 'T10',
    code: 'T10',
    archetype: 'oak-table',
    seats: 2,
    position: { x: 0.45, y: 0, z: 3.75 },
    rotationY: 0,
    zoneEn: 'Roaster Lounge',
    zoneVi: 'Góc Xưởng Rang',
  },
  {
    id: 'T11',
    code: 'T11',
    archetype: 'oak-table',
    seats: 4,
    position: { x: 3.55, y: 0, z: 1.75 },
    rotationY: -Math.PI / 2,
    zoneEn: 'Roaster Lounge',
    zoneVi: 'Góc Xưởng Rang',
  },
  {
    id: 'T12',
    code: 'T12',
    archetype: 'window-booth',
    seats: 4,
    position: { x: 3.55, y: 0, z: 3.85 },
    rotationY: -Math.PI / 2,
    zoneEn: 'Roaster VIP',
    zoneVi: 'VIP Xưởng Rang',
  },
];

const LAYOUT_BY_ID: Record<string, RoasteryTableLayout> = Object.fromEntries(
  ROASTERY_FLOOR_LAYOUTS.map((layout) => [layout.id, layout])
);

function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, val));
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

export function getTableLayoutById(tableId: string): RoasteryTableLayout {
  return LAYOUT_BY_ID[tableId] ?? ROASTERY_FLOOR_LAYOUTS[0];
}

export function getQuickFireMenuItemId(key: QuickFireSkuKey): string {
  return QUICK_FIRE_MENU_MAP[key];
}

export function getCameraPreset(mode: CameraMode): CameraRigPreset {
  if (mode === 'barista-pov') {
    return {
      mode: 'barista-pov',
      // Authentic Barista POV standing behind the 3-group La Marzocco brass/obsidian espresso bar looking through rising steam over the sunlit dining hall
      position: { x: -0.25, y: 2.52, z: -4.65 },
      target: { x: 0.15, y: 1.15, z: 1.2 },
      fov: 54,
    };
  }
  if (mode === 'roaster-alcove') {
    return {
      mode: 'roaster-alcove',
      // Dramatic architectural close-up of the glass-walled rotating copper drum roaster & cooling tray
      position: { x: 2.45, y: 2.25, z: 1.95 },
      target: { x: 6.1, y: 1.35, z: -1.95 },
      fov: 44,
    };
  }
  if (mode === 'floorplan') {
    return {
      mode: 'floorplan',
      // Roof-lift SectionCutawayGLSL architectural floorplan top-down perspective
      position: { x: 0.0, y: 14.8, z: 2.65 },
      target: { x: -0.2, y: 0.25, z: 0.15 },
      fov: 44,
    };
  }
  return {
    mode: 'overview',
    // Architectural Digest 3/4 flagship framing: Crittall windows + sunlit Saigon street left, 3-group espresso bar center-back, copper drum roaster right, herringbone oak floor & banquettes foreground
    position: { x: 3.4, y: 3.7, z: 9.2 },
    target: { x: 0.35, y: 1.42, z: -1.9 },
    fov: 48,
  };
}

/**
 * Evaluates quadratic Bezier curve B(t) = (1-t)^2 P0 + 2(1-t)t P1 + t^2 P2
 */
export function sampleQuadraticBezier3D(
  start: Vec3,
  control: Vec3,
  end: Vec3,
  t: number
): Vec3 {
  const u = clamp(t, 0, 1);
  const inv = 1 - u;
  const inv2 = inv * inv;
  const twoInvU = 2 * inv * u;
  const u2 = u * u;
  return {
    x: inv2 * start.x + twoInvU * control.x + u2 * end.x,
    y: inv2 * start.y + twoInvU * control.y + u2 * end.y,
    z: inv2 * start.z + twoInvU * control.z + u2 * end.z,
  };
}

/**
 * Normalized tangent direction along the quadratic Bezier curve B'(t)
 */
export function sampleQuadraticBezierTangent3D(
  start: Vec3,
  control: Vec3,
  end: Vec3,
  t: number
): Vec3 {
  const u = clamp(t, 0, 1);
  const dx = 2 * (1 - u) * (control.x - start.x) + 2 * u * (end.x - control.x);
  const dy = 2 * (1 - u) * (control.y - start.y) + 2 * u * (end.y - control.y);
  const dz = 2 * (1 - u) * (control.z - start.z) + 2 * u * (end.z - control.z);
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-6) {
    return { x: 0, y: 0, z: -1 };
  }
  return { x: dx / len, y: dy / len, z: dz / len };
}

export function createOrderTicketArc(params: {
  id: string;
  orderCode: string;
  tableId: string;
  sku: string;
  itemLabel: string;
  category: TicketArcCategory;
  createdAtSec: number;
  durationSec?: number;
  arcLiftOffset?: number;
}): OrderTicketArc {
  const layout = getTableLayoutById(params.tableId);
  const start: Vec3 = {
    x: layout.position.x,
    y: layout.archetype === 'tasting-bar' ? 1.16 : 0.96,
    z: layout.position.z,
  };

  const end: Vec3 =
    params.category === 'croissant' || params.category === 'brunch'
      ? { ...BAKERY_PASS_POS }
      : { ...ESPRESSO_BAR_PASS_POS };

  const dx = end.x - start.x;
  const dz = end.z - start.z;
  const dist = Math.hypot(dx, dz);
  const apexY = clamp(2.65 + dist * 0.22 + (params.arcLiftOffset ?? 0), 2.5, 4.6);

  // Subtle lateral bow outward so simultaneous multi-table arcs fan gracefully
  const lateralSign = start.x === 0 ? 0.35 : Math.sign(start.x);
  const control: Vec3 = {
    x: (start.x + end.x) * 0.5 + lateralSign * 0.45,
    y: apexY,
    z: (start.z + end.z) * 0.5 + 0.35,
  };

  return {
    id: params.id,
    orderCode: params.orderCode,
    tableId: layout.id,
    sku: params.sku,
    itemLabel: params.itemLabel,
    category: params.category,
    start,
    control,
    end,
    progress: 0,
    durationSec: clamp(params.durationSec ?? 1.45 + dist * 0.04, 0.85, 2.8),
    colorHex: ARC_CATEGORY_COLORS[params.category],
    createdAtSec: params.createdAtSec,
  };
}

export function buildArcTrailPoints(arc: OrderTicketArc, segments = 24): Vec3[] {
  const safeSegments = Math.max(4, Math.min(64, Math.round(segments)));
  const points: Vec3[] = [];
  for (let i = 0; i <= safeSegments; i++) {
    const t = i / safeSegments;
    points.push(sampleQuadraticBezier3D(arc.start, arc.control, arc.end, t));
  }
  return points;
}

export function advanceTicketArcs(
  arcs: readonly OrderTicketArc[],
  deltaSec: number
): { arcs: OrderTicketArc[]; arrived: OrderTicketArc[] } {
  const safeDt = Math.max(0, Math.min(0.5, Number.isFinite(deltaSec) ? deltaSec : 0));
  const active: OrderTicketArc[] = [];
  const arrived: OrderTicketArc[] = [];

  for (const arc of arcs) {
    const nextProgress = arc.progress + safeDt / Math.max(0.25, arc.durationSec);
    if (nextProgress >= 1) {
      arrived.push({ ...arc, progress: 1 });
    } else {
      active.push({ ...arc, progress: nextProgress });
    }
  }

  return { arcs: active, arrived };
}

/**
 * Atomic inventory guard simulating backend HTTP 409 Conflict when a limited SKU hits 0 stock.
 */
export function checkAtomicItemAvailability(
  inventory: readonly InventoryItem[],
  menuItemId: string,
  quantity: number,
  menuMap: Record<string, MenuItem>
): AtomicStockCheckResult {
  const item = menuMap[menuItemId];
  const safeQty = Math.max(1, Math.round(quantity));
  if (!item) {
    return {
      allowed: false,
      httpStatus: 409,
      code: 'OUT_OF_STOCK_LOCK',
      menuItemId,
      blockingIngredientId: null,
      blockingIngredientNameEn: 'Unknown SKU',
      blockingIngredientNameVi: 'Mã món không tồn tại',
      remainingStock: 0,
      requiredAmount: safeQty,
    };
  }

  const invMap = new Map(inventory.map((ing) => [ing.id, ing]));
  let tightestRemaining = Number.POSITIVE_INFINITY;

  for (const req of item.recipe) {
    const needed = req.amount * safeQty;
    const stockItem = invMap.get(req.ingredientId);
    const available = stockItem ? stockItem.currentStock : 0;
    if (available < needed) {
      return {
        allowed: false,
        httpStatus: 409,
        code: 'OUT_OF_STOCK_LOCK',
        menuItemId,
        blockingIngredientId: req.ingredientId,
        blockingIngredientNameEn: stockItem?.name.en ?? req.ingredientId,
        blockingIngredientNameVi: stockItem?.name.vi ?? req.ingredientId,
        remainingStock: available,
        requiredAmount: needed,
      };
    }
    tightestRemaining = Math.min(tightestRemaining, available - needed);
  }

  return {
    allowed: true,
    httpStatus: 200,
    code: 'OK',
    menuItemId,
    blockingIngredientId: null,
    blockingIngredientNameEn: null,
    blockingIngredientNameVi: null,
    remainingStock: Number.isFinite(tightestRemaining) ? Math.round(tightestRemaining) : 0,
    requiredAmount: safeQty,
  };
}

export function getLimitedPastryStock(
  inventory: readonly InventoryItem[]
): LimitedPastryStockSummary {
  const croissant = inventory.find((item) => item.id === LIMITED_PASTRY_INGREDIENT_ID);
  const remaining = croissant ? Math.max(0, Math.round(croissant.currentStock)) : 0;
  const opening = croissant ? Math.max(1, Math.round(croissant.openingStock)) : 48;
  const lowThreshold = croissant ? croissant.lowThreshold : 12;
  const isLocked409 = remaining <= 0;

  return {
    ingredientId: LIMITED_PASTRY_INGREDIENT_ID,
    remaining,
    opening,
    lowThreshold,
    isLocked409,
    status: isLocked409 ? 'locked-409' : remaining <= lowThreshold ? 'low' : 'ok',
  };
}

/**
 * Computes real-time Erlang-C queue wait (sec), barista utilization (%),
 * La Marzocco 9.0-bar shot pressure, and steam output intensity for the 3D Twin.
 */
export function computeRoasteryTelemetry(params: {
  baristaCount: number;
  rushActive: boolean;
  kdsTickets: readonly KdsTicket[];
  tables: readonly TableSlot[];
  nowMs: number;
  phaseSec?: number;
}): RoasteryTelemetrySnapshot {
  const baristaCount = Math.round(
    clamp(params.baristaCount, MIN_ROASTERY_BARISTAS, MAX_ROASTERY_BARISTAS)
  );
  const activeTickets = params.kdsTickets.filter(
    (t) => t.status === 'queued' || t.status === 'preparing'
  );
  const readyTickets = params.kdsTickets.filter((t) => t.status === 'ready');

  const dineInIds = new Set(ROASTERY_FLOOR_LAYOUTS.map((l) => l.id));
  const activeTablesCount = params.tables.filter(
    (t) => dineInIds.has(t.id) && (t.lines.length > 0 || t.status !== 'available')
  ).length;

  // Base morning shift arrival rate + live active KDS backlog pressure
  const baseOrdersPerHour = 24 + activeTickets.length * 4.2 + activeTablesCount * 1.5;
  const rushMultiplier = params.rushActive ? 3.0 : 1.0;

  // Under RUSH HOUR SURGE (+3x), demand spikes realistically into 96%–106% 2-barista saturation (~75–83 ord/hr),
  // so adding +1 Barista (2 -> 3) immediately collapses utilization into healthy ~64–70% and slashes Erlang-C wait!
  const effectiveOrdersPerHour = params.rushActive
    ? clamp(round1(66 + Math.min(12, activeTickets.length) * 1.15 + activeTablesCount * 0.45), 74, 86)
    : clamp(round1(baseOrdersPerHour), 18, 72);

  const station = calculateErlangCStation(
    'barista',
    effectiveOrdersPerHour * BARISTA_ORDER_SHARE,
    baristaCount,
    BARISTA_SERVICE_RATE_PER_HOUR,
    7
  );

  const queueWaitSeconds = Math.round(station.avgQueueWaitMinutes * 60);
  const totalTicketSeconds = Math.round(station.avgTotalTicketMinutes * 60);

  // Espresso 3-group rotary pump telemetry centered at 9.0 bar under load
  const phase = params.phaseSec ?? 0;
  const hasExtractionLoad = activeTickets.length > 0 || params.rushActive;
  const rawPressure = hasExtractionLoad
    ? NOMINAL_ESPRESSO_BAR + Math.sin(phase * 1.65) * (params.rushActive ? 0.18 : 0.06)
    : 2.4;
  const espressoShotPressureBar = round1(clamp(rawPressure, 2.0, 9.4));

  const boilerTempC = round1(
    93.4 - (params.rushActive ? 0.3 : 0) + Math.cos(phase * 0.9) * 0.1
  );

  const steamOutputIntensity = round1(
    clamp(
      0.28 +
        (station.utilizationPercent / 100) * 0.48 +
        Math.min(0.22, activeTickets.length * 0.03) +
        (params.rushActive ? 0.14 : 0),
      0.25,
      1.0
    )
  );

  const derivedTables = deriveRoasteryTables(
    params.tables,
    params.kdsTickets,
    params.nowMs,
    params.rushActive,
    station.utilizationPercent
  );
  const overloadedTableCount = derivedTables.filter((t) => t.state === 'OVERLOADED').length;

  const statusTone: RoasteryTelemetrySnapshot['statusTone'] =
    station.utilizationPercent >= 90 || overloadedTableCount >= 2
      ? 'surge-critical'
      : station.utilizationPercent >= 72
        ? 'busy'
        : 'optimal';

  return {
    baristaCount,
    rushActive: params.rushActive,
    rushMultiplier,
    effectiveOrdersPerHour,
    baristaUtilizationPercent: station.utilizationPercent,
    queueWaitSeconds,
    totalTicketSeconds,
    delayProbabilityPercent: station.delayProbabilityPercent,
    slaBreachRatePercent: station.slaBreachRatePercent,
    espressoShotPressureBar,
    boilerTempC,
    steamOutputIntensity,
    activeKdsTickets: activeTickets.length,
    readyKdsTickets: readyTickets.length,
    overloadedTableCount,
    statusTone,
  };
}

/**
 * Projects live POS TableSlot + KDS Tickets onto the clickable 3D tables (T01-T12 + dynamic Floorplan Designer tables).
 */
export function deriveRoasteryTables(
  tables: readonly TableSlot[],
  kdsTickets: readonly KdsTicket[],
  nowMs: number,
  rushActive: boolean,
  baristaUtilizationPercent: number
): RoasteryTableNode[] {
  const dineInSlots = tables.filter((t) => t.kind === 'dine-in');
  const slotMap = new Map(dineInSlots.map((t) => [t.id, t]));

  // Preserve layout order for existing tables + include any user-added Floorplan Designer tables dynamically
  const layoutEntries: Array<{ layout: RoasteryTableLayout; slot?: TableSlot }> = [];
  const seen = new Set<string>();

  for (const layout of ROASTERY_FLOOR_LAYOUTS) {
    const slot = slotMap.get(layout.id);
    if (slot || dineInSlots.length === 0) {
      layoutEntries.push({ layout, slot });
      seen.add(layout.id);
    }
  }

  const extraSpawns: Array<[number, number]> = [
    [1.85, 3.85],
    [1.85, 1.55],
    [-0.15, 3.85],
    [-0.15, 1.55],
    [3.65, 0.45],
  ];
  let extraIndex = 0;
  for (const slot of dineInSlots) {
    if (seen.has(slot.id)) continue;
    const [defaultX, defaultZ] = extraSpawns[extraIndex % extraSpawns.length];
    const zoneLower = `${slot.zone.en} ${slot.zone.vi}`.toLowerCase();
    const archetype: TableArchetype = zoneLower.includes('window')
      ? 'window-booth'
      : zoneLower.includes('bar')
        ? 'tasting-bar'
        : 'oak-table';
    layoutEntries.push({
      layout: {
        id: slot.id,
        code: slot.code,
        archetype,
        seats: slot.seats,
        position: {
          x: slot.floorX ?? defaultX,
          y: 0,
          z: slot.floorZ ?? defaultZ,
        },
        rotationY: slot.rotationY ?? 0,
        zoneEn: slot.zone.en,
        zoneVi: slot.zone.vi,
      },
      slot,
    });
    extraIndex += 1;
  }

  return layoutEntries.map(({ layout, slot }) => {
    const position: Vec3 = {
      x: slot?.floorX ?? layout.position.x,
      y: 0,
      z: slot?.floorZ ?? layout.position.z,
    };
    const rotationY = slot?.rotationY ?? layout.rotationY;

    const tableTickets = kdsTickets.filter(
      (ticket) => ticket.tableId === layout.id && ticket.status !== 'served'
    );
    const brewingTickets = tableTickets.filter(
      (ticket) => ticket.status === 'queued' || ticket.status === 'preparing'
    );
    const readyTickets = tableTickets.filter((ticket) => ticket.status === 'ready');

    const oldestActive = brewingTickets.reduce<KdsTicket | null>((oldest, cur) => {
      if (!oldest) return cur;
      return cur.createdAtMs < oldest.createdAtMs ? cur : oldest;
    }, null);

    const waitSeconds = oldestActive
      ? Math.max(0, Math.floor((nowMs - oldestActive.createdAtMs) / 1000))
      : slot?.seatedAtMs
        ? Math.max(0, Math.floor((nowMs - slot.seatedAtMs) / 1000))
        : 0;

    const lineItemCount = slot
      ? slot.lines.reduce((sum, l) => sum + l.quantity, 0)
      : 0;
    const kdsItemCount = tableTickets.reduce(
      (sum, ticket) => sum + ticket.items.reduce((s, item) => s + item.quantity, 0),
      0
    );
    const activeItemCount = Math.max(lineItemCount, kdsItemCount);

    const revenueVnd =
      slot && slot.lines.length > 0
        ? calculateTicketPricing(slot.lines, slot.promoCode, slot.vatEnabled).grandTotalVnd
        : 0;

    let state: RoasteryTableState = 'OPEN';
    const isOverloadPressure =
      (rushActive && baristaUtilizationPercent >= 90 && brewingTickets.length > 0) ||
      (brewingTickets.length > 0 && waitSeconds >= 360) ||
      brewingTickets.length >= 2;

    if (isOverloadPressure) {
      state = 'OVERLOADED';
    } else if (brewingTickets.length > 0) {
      state = 'BREWING';
    } else if (readyTickets.length > 0) {
      state = 'READY';
    } else if (slot && (slot.lines.length > 0 || slot.status !== 'available')) {
      state = 'SEATED';
    }

    const primaryOrderCode =
      oldestActive?.orderCode ?? readyTickets[0]?.orderCode ?? slot?.firedToKdsOrderCode ?? null;

    return {
      id: layout.id,
      code: layout.code,
      labelEn: slot?.label.en ?? `Table ${layout.code.slice(1)}`,
      labelVi: slot?.label.vi ?? `Bàn ${layout.code.slice(1)}`,
      zoneEn: slot?.zone.en ?? layout.zoneEn,
      zoneVi: slot?.zone.vi ?? layout.zoneVi,
      archetype: layout.archetype,
      seats: slot?.seats ?? layout.seats,
      position,
      rotationY,
      state,
      activeItemCount,
      activeTicketCount: tableTickets.length,
      waitSeconds,
      revenueVnd,
      primaryOrderCode,
      glowColorHex: TABLE_STATE_COLORS[state],
    };
  });
}

/**
 * Deterministic parametric rising steam wisp motion from the copper 3-group espresso bar.
 */
export function sampleSteamWispState(
  index: number,
  totalWisps: number,
  timeSec: number,
  intensity: number
): SteamWispSample {
  const safeTotal = Math.max(1, totalWisps);
  const clampedIntensity = clamp(intensity, 0.2, 1.0);
  const groupIdx = index % 3;
  // 3 copper espresso group heads along the machine face
  const groupOffsetX = (groupIdx - 1) * 0.46;
  const speed = 0.34 + clampedIntensity * 0.48;
  const rawPhase = ((index / safeTotal) + timeSec * speed) % 1;
  const life = rawPhase < 0 ? rawPhase + 1 : rawPhase;

  const swirlAngle = timeSec * 1.4 + index * 1.15;
  const driftRadius = 0.04 + life * 0.24;

  const position: Vec3 = {
    x: ESPRESSO_MACHINE_POS.x + groupOffsetX + Math.cos(swirlAngle) * driftRadius,
    y: ESPRESSO_MACHINE_POS.y + 0.44 + life * (1.15 + clampedIntensity * 0.72),
    z: ESPRESSO_MACHINE_POS.z + 0.04 + Math.sin(swirlAngle) * driftRadius * 0.65,
  };

  const scale = 0.14 + life * (0.38 + clampedIntensity * 0.22);
  const fadeIn = Math.min(1, life * 4.5);
  const fadeOut = Math.max(0, 1 - life);
  const opacity = round1(fadeIn * fadeOut * (0.42 + clampedIntensity * 0.44) * 10) / 10;

  return { position, scale, opacity: clamp(opacity, 0, 0.85), life };
}

/**
 * Builds a deterministic 12-table Rush Hour Surge order burst plan.
 */
export function buildRushSurgeBurstPlan(
  inventory: readonly InventoryItem[],
  menuMap: Record<string, MenuItem>
): RushBurstOrderSpec[] {
  const croissantLeft = getLimitedPastryStock(inventory).remaining;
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
  return ROASTERY_FLOOR_LAYOUTS.map((layout, idx) => {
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
      tableId: layout.id,
      menuItemId: resolvedId,
      quickKey: key,
      quantity: 1,
    };
  });
}

/**
 * Selects the highest-priority active KDS ticket to bump on the espresso pass.
 * Advances preparing/queued -> ready first to relieve rush backlog immediately,
 * then ready -> served to clear the pass.
 */
export function selectNextBumpableKdsTicket(
  tickets: readonly KdsTicket[]
): { ticket: KdsTicket; nextStatus: 'ready' | 'served' } | null {
  const preparing = tickets
    .filter((t) => t.status === 'preparing')
    .sort((a, b) => a.createdAtMs - b.createdAtMs);
  if (preparing.length > 0) {
    return { ticket: preparing[0], nextStatus: 'ready' };
  }

  const queued = tickets
    .filter((t) => t.status === 'queued')
    .sort((a, b) => a.createdAtMs - b.createdAtMs);
  if (queued.length > 0) {
    return { ticket: queued[0], nextStatus: 'ready' };
  }

  const ready = tickets
    .filter((t) => t.status === 'ready')
    .sort((a, b) => a.createdAtMs - b.createdAtMs);
  if (ready.length > 0) {
    return { ticket: ready[0], nextStatus: 'served' };
  }

  return null;
}
