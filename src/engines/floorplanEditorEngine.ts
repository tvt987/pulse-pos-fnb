import type { BilingualText, TableSlot } from '../types/pos';

export type FloorplanZoneKey = 'window' | 'patio' | 'bar' | 'vip';

export interface FloorplanZoneOption {
  key: FloorplanZoneKey;
  label: BilingualText;
}

export const FLOORPLAN_ZONES: FloorplanZoneOption[] = [
  { key: 'window', label: { vi: 'Cửa Kính', en: 'Window' } },
  { key: 'patio', label: { vi: 'Sân Vườn', en: 'Patio' } },
  { key: 'bar', label: { vi: 'Quầy Bar', en: 'Bar' } },
  { key: 'vip', label: { vi: 'Phòng VIP', en: 'VIP' } },
];

export const FLOORPLAN_ZONE_MAP: Record<FloorplanZoneKey, FloorplanZoneOption> = {
  window: FLOORPLAN_ZONES[0],
  patio: FLOORPLAN_ZONES[1],
  bar: FLOORPLAN_ZONES[2],
  vip: FLOORPLAN_ZONES[3],
};

export const MIN_TABLE_SEATS = 2;
export const MAX_TABLE_SEATS = 10;
export const FIRE_CODE_MAX_SEATS = 60;
export const FLOOR_MIN_X = -5.6;
export const FLOOR_MAX_X = 5.1;
export const FLOOR_MIN_Z = -1.25;
export const FLOOR_MAX_Z = 4.15;

export interface FireCodeCapacitySummary {
  readonly dineInTableCount: number;
  readonly totalSeats: number;
  readonly maxFireCodeSeats: number;
  readonly utilizationPercent: number;
  readonly compliant: boolean;
}

export function computeFireCodeCapacity(tables: readonly TableSlot[]): FireCodeCapacitySummary {
  const dineIn = tables.filter((t) => t.kind === 'dine-in');
  const totalSeats = dineIn.reduce((sum, t) => sum + Math.max(0, t.seats), 0);
  const utilizationPercent = Math.round((totalSeats / FIRE_CODE_MAX_SEATS) * 1000) / 10;
  return {
    dineInTableCount: dineIn.length,
    totalSeats,
    maxFireCodeSeats: FIRE_CODE_MAX_SEATS,
    utilizationPercent,
    compliant: totalSeats <= FIRE_CODE_MAX_SEATS,
  };
}

export function clampFloorCoordinates(x: number, z: number): { floorX: number; floorZ: number } {
  const safeX = Number.isFinite(x) ? Math.max(FLOOR_MIN_X, Math.min(FLOOR_MAX_X, x)) : 0;
  const safeZ = Number.isFinite(z) ? Math.max(FLOOR_MIN_Z, Math.min(FLOOR_MAX_Z, z)) : 1.5;
  return {
    floorX: Math.round(safeX * 100) / 100,
    floorZ: Math.round(safeZ * 100) / 100,
  };
}

export function moveFloorplanTable(
  tables: TableSlot[],
  tableId: string,
  x: number,
  z: number
): FloorplanMutationResult {
  const target = tables.find((t) => t.id === tableId);
  if (!target) {
    return { ok: false, tables, error: 'TABLE_NOT_FOUND' };
  }
  if (isServiceChannelTable(target)) {
    return { ok: false, tables, error: 'SYSTEM_CHANNEL' };
  }
  const { floorX, floorZ } = clampFloorCoordinates(x, z);
  let moved: TableSlot = target;
  const nextTables = tables.map((table) => {
    if (table.id !== tableId) return table;
    moved = { ...table, floorX, floorZ };
    return moved;
  });
  return { ok: true, tables: nextTables, affectedTable: moved };
}

export type FloorplanErrorCode =
  | 'INVALID_CODE'
  | 'DUPLICATE_CODE'
  | 'INVALID_SEATS'
  | 'INVALID_ZONE'
  | 'TABLE_NOT_FOUND'
  | 'TABLE_OCCUPIED'
  | 'SYSTEM_CHANNEL'
  | 'LAST_DINE_IN_TABLE';

export interface NewTableDraft {
  code?: string;
  labelVi?: string;
  labelEn?: string;
  zoneKey: FloorplanZoneKey;
  seats: number;
}

export interface TableUpdatePatch {
  zoneKey?: FloorplanZoneKey;
  seats?: number;
  labelVi?: string;
  labelEn?: string;
}

export interface FloorplanMutationResult {
  ok: boolean;
  tables: TableSlot[];
  error?: FloorplanErrorCode;
  affectedTable?: TableSlot;
}

export function isServiceChannelTable(table: TableSlot): boolean {
  return table.kind !== 'dine-in';
}

export function isTableOccupied(table: TableSlot): boolean {
  return (
    table.status !== 'available' ||
    table.lines.length > 0 ||
    Boolean(table.firedToKdsOrderCode)
  );
}

export function canDeleteTable(
  table: TableSlot,
  allTables: TableSlot[]
): { allowed: boolean; reason?: FloorplanErrorCode } {
  if (isServiceChannelTable(table)) {
    return { allowed: false, reason: 'SYSTEM_CHANNEL' };
  }
  if (isTableOccupied(table)) {
    return { allowed: false, reason: 'TABLE_OCCUPIED' };
  }
  const dineInCount = allTables.filter((t) => t.kind === 'dine-in').length;
  if (dineInCount <= 1) {
    return { allowed: false, reason: 'LAST_DINE_IN_TABLE' };
  }
  return { allowed: true };
}

export function resolveZoneKeyFromTable(table: TableSlot): FloorplanZoneKey {
  const combined = `${table.zone.en} ${table.zone.vi}`.toLowerCase();
  if (combined.includes('vip')) return 'vip';
  if (combined.includes('bar') || combined.includes('quầy')) return 'bar';
  if (combined.includes('patio') || combined.includes('terrace') || combined.includes('vườn')) {
    return 'patio';
  }
  return 'window';
}

export function normalizeTableCode(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '')
    .slice(0, 8);
}

export function generateNextTableIdentity(tables: TableSlot[]): {
  code: string;
  label: BilingualText;
} {
  let maxNum = 0;
  for (const t of tables) {
    if (t.kind !== 'dine-in') continue;
    const match = /^T0*(\d+)$/i.exec(t.code);
    if (match) {
      const n = Number.parseInt(match[1], 10);
      if (Number.isFinite(n) && n > maxNum) {
        maxNum = n;
      }
    }
  }

  let candidateNum = maxNum + 1;
  const existingCodes = new Set(tables.map((t) => t.code.toUpperCase()));
  while (existingCodes.has(`T${String(candidateNum).padStart(2, '0')}`)) {
    candidateNum += 1;
  }

  const padded = String(candidateNum).padStart(2, '0');
  return {
    code: `T${padded}`,
    label: {
      vi: `Bàn ${padded}`,
      en: `Table ${padded}`,
    },
  };
}

export function isValidSeatCount(seats: number): boolean {
  return (
    Number.isInteger(seats) &&
    seats >= MIN_TABLE_SEATS &&
    seats <= MAX_TABLE_SEATS
  );
}

export function addFloorplanTable(
  tables: TableSlot[],
  draft: NewTableDraft
): FloorplanMutationResult {
  const zoneOption = FLOORPLAN_ZONE_MAP[draft.zoneKey];
  if (!zoneOption) {
    return { ok: false, tables, error: 'INVALID_ZONE' };
  }

  if (!isValidSeatCount(draft.seats)) {
    return { ok: false, tables, error: 'INVALID_SEATS' };
  }

  const suggested = generateNextTableIdentity(tables);
  const code = draft.code && draft.code.trim().length > 0
    ? normalizeTableCode(draft.code)
    : suggested.code;

  if (code.length < 2) {
    return { ok: false, tables, error: 'INVALID_CODE' };
  }

  const duplicate = tables.some(
    (t) => t.code.toUpperCase() === code || t.id.toUpperCase() === code
  );
  if (duplicate) {
    return { ok: false, tables, error: 'DUPLICATE_CODE' };
  }

  const labelVi =
    draft.labelVi && draft.labelVi.trim().length > 0
      ? draft.labelVi.trim().slice(0, 28)
      : code === suggested.code
        ? suggested.label.vi
        : `Bàn ${code}`;
  const labelEn =
    draft.labelEn && draft.labelEn.trim().length > 0
      ? draft.labelEn.trim().slice(0, 28)
      : code === suggested.code
        ? suggested.label.en
        : `Table ${code}`;

  const createdTable: TableSlot = {
    id: code,
    code,
    label: { vi: labelVi, en: labelEn },
    zone: { ...zoneOption.label },
    kind: 'dine-in',
    seats: draft.seats,
    status: 'available',
    seatedAtMs: null,
    guestCount: 0,
    lines: [],
    promoCode: '',
    vatEnabled: true,
    firedToKdsOrderCode: null,
  };

  // Insert dine-in table before service channels (TAKEAWAY / DELIVERY)
  const firstChannelIdx = tables.findIndex((t) => isServiceChannelTable(t));
  const nextTables =
    firstChannelIdx === -1
      ? [...tables, createdTable]
      : [
          ...tables.slice(0, firstChannelIdx),
          createdTable,
          ...tables.slice(firstChannelIdx),
        ];

  return {
    ok: true,
    tables: nextTables,
    affectedTable: createdTable,
  };
}

export function updateFloorplanTable(
  tables: TableSlot[],
  tableId: string,
  patch: TableUpdatePatch
): FloorplanMutationResult {
  const target = tables.find((t) => t.id === tableId);
  if (!target) {
    return { ok: false, tables, error: 'TABLE_NOT_FOUND' };
  }
  if (isServiceChannelTable(target)) {
    return { ok: false, tables, error: 'SYSTEM_CHANNEL' };
  }
  if (patch.seats !== undefined && !isValidSeatCount(patch.seats)) {
    return { ok: false, tables, error: 'INVALID_SEATS' };
  }
  if (patch.zoneKey !== undefined && !FLOORPLAN_ZONE_MAP[patch.zoneKey]) {
    return { ok: false, tables, error: 'INVALID_ZONE' };
  }

  let updatedTable: TableSlot = target;
  const nextTables = tables.map((table) => {
    if (table.id !== tableId) return table;
    updatedTable = {
      ...table,
      seats: patch.seats ?? table.seats,
      zone: patch.zoneKey ? { ...FLOORPLAN_ZONE_MAP[patch.zoneKey].label } : table.zone,
      label: {
        vi:
          patch.labelVi && patch.labelVi.trim().length > 0
            ? patch.labelVi.trim().slice(0, 28)
            : table.label.vi,
        en:
          patch.labelEn && patch.labelEn.trim().length > 0
            ? patch.labelEn.trim().slice(0, 28)
            : table.label.en,
      },
    };
    return updatedTable;
  });

  return {
    ok: true,
    tables: nextTables,
    affectedTable: updatedTable,
  };
}

export function reorderFloorplanTable(
  tables: TableSlot[],
  tableId: string,
  direction: 'up' | 'down'
): FloorplanMutationResult {
  const dineInTables = tables.filter((t) => !isServiceChannelTable(t));
  const channelTables = tables.filter((t) => isServiceChannelTable(t));

  const idx = dineInTables.findIndex((t) => t.id === tableId);
  if (idx === -1) {
    const isChannel = channelTables.some((t) => t.id === tableId);
    return {
      ok: false,
      tables,
      error: isChannel ? 'SYSTEM_CHANNEL' : 'TABLE_NOT_FOUND',
    };
  }

  const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (swapIdx < 0 || swapIdx >= dineInTables.length) {
    return { ok: true, tables, affectedTable: dineInTables[idx] };
  }

  const reordered = [...dineInTables];
  const temp = reordered[idx];
  reordered[idx] = reordered[swapIdx];
  reordered[swapIdx] = temp;

  return {
    ok: true,
    tables: [...reordered, ...channelTables],
    affectedTable: temp,
  };
}

export function removeFloorplanTable(
  tables: TableSlot[],
  tableId: string
): FloorplanMutationResult {
  const target = tables.find((t) => t.id === tableId);
  if (!target) {
    return { ok: false, tables, error: 'TABLE_NOT_FOUND' };
  }

  const check = canDeleteTable(target, tables);
  if (!check.allowed) {
    return {
      ok: false,
      tables,
      error: check.reason,
      affectedTable: target,
    };
  }

  return {
    ok: true,
    tables: tables.filter((t) => t.id !== tableId),
    affectedTable: target,
  };
}
