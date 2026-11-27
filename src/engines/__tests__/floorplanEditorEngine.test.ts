import { describe, expect, it } from 'vitest';
import {
  addFloorplanTable,
  canDeleteTable,
  FLOORPLAN_ZONE_MAP,
  generateNextTableIdentity,
  isTableOccupied,
  MAX_TABLE_SEATS,
  MIN_TABLE_SEATS,
  removeFloorplanTable,
  reorderFloorplanTable,
  resolveZoneKeyFromTable,
  updateFloorplanTable,
} from '../floorplanEditorEngine';
import { createInitialBranchState } from '../../data/branches';

describe('floorplanEditorEngine — Interactive Floorplan Table Designer', () => {
  const getSeedTables = () => createInitialBranchState('q1-nguyenhue', 1_750_000_000_000).tables;

  it('auto-generates next sequential table code beyond highest dine-in table', () => {
    const tables = getSeedTables();
    const next = generateNextTableIdentity(tables);
    expect(next.code).toBe('T09');
    expect(next.label.en).toBe('Table 09');
    expect(next.label.vi).toBe('Bàn 09');
  });

  it('adds a new dine-in table with zone and capacity (2-10) before service channels', () => {
    const tables = getSeedTables();
    const res = addFloorplanTable(tables, {
      code: 'T09',
      zoneKey: 'vip',
      seats: 8,
    });

    expect(res.ok).toBe(true);
    expect(res.affectedTable?.code).toBe('T09');
    expect(res.affectedTable?.zone).toEqual(FLOORPLAN_ZONE_MAP.vip.label);
    expect(res.affectedTable?.seats).toBe(8);
    expect(res.affectedTable?.status).toBe('available');
    expect(res.tables.length).toBe(tables.length + 1);

    // Service channels remain anchored at the tail
    const lastTwo = res.tables.slice(-2).map((t) => t.id);
    expect(lastTwo).toEqual(['TAKEAWAY', 'DELIVERY']);
    expect(res.tables[res.tables.length - 3].id).toBe('T09');
  });

  it('rejects duplicate table codes and seating capacities outside 2..10', () => {
    const tables = getSeedTables();

    const dup = addFloorplanTable(tables, {
      code: 't01',
      zoneKey: 'window',
      seats: 4,
    });
    expect(dup.ok).toBe(false);
    expect(dup.error).toBe('DUPLICATE_CODE');

    const tooSmall = addFloorplanTable(tables, {
      code: 'T09',
      zoneKey: 'patio',
      seats: MIN_TABLE_SEATS - 1,
    });
    expect(tooSmall.ok).toBe(false);
    expect(tooSmall.error).toBe('INVALID_SEATS');

    const tooLarge = addFloorplanTable(tables, {
      code: 'T09',
      zoneKey: 'bar',
      seats: MAX_TABLE_SEATS + 1,
    });
    expect(tooLarge.ok).toBe(false);
    expect(tooLarge.error).toBe('INVALID_SEATS');
  });

  it('updates zone and seating capacity on an existing table without losing active order lines', () => {
    const tables = getSeedTables();
    const originalT01 = tables.find((t) => t.id === 'T01')!;
    expect(originalT01.lines.length).toBeGreaterThan(0);

    const res = updateFloorplanTable(tables, 'T01', {
      zoneKey: 'vip',
      seats: 6,
    });

    expect(res.ok).toBe(true);
    const updated = res.tables.find((t) => t.id === 'T01')!;
    expect(updated.zone.en).toBe('VIP');
    expect(updated.zone.vi).toBe('Phòng VIP');
    expect(updated.seats).toBe(6);
    expect(updated.lines.length).toBe(originalT01.lines.length);
    expect(updated.status).toBe(originalT01.status);
  });

  it('correctly identifies occupied tables across serving, awaiting-payment, lines, and KDS orders', () => {
    const tables = getSeedTables();
    const t01 = tables.find((t) => t.id === 'T01')!; // serving + lines
    const t05 = tables.find((t) => t.id === 'T05')!; // awaiting-payment + firedToKds
    const t03 = tables.find((t) => t.id === 'T03')!; // available + empty

    expect(isTableOccupied(t01)).toBe(true);
    expect(isTableOccupied(t05)).toBe(true);
    expect(isTableOccupied(t03)).toBe(false);
  });

  it('blocks deletion of occupied tables with TABLE_OCCUPIED error and leaves array untouched', () => {
    const tables = getSeedTables();
    const res = removeFloorplanTable(tables, 'T01');

    expect(res.ok).toBe(false);
    expect(res.error).toBe('TABLE_OCCUPIED');
    expect(res.tables).toBe(tables);
    expect(res.tables.some((t) => t.id === 'T01')).toBe(true);

    const t05Check = canDeleteTable(
      tables.find((t) => t.id === 'T05')!,
      tables
    );
    expect(t05Check.allowed).toBe(false);
    expect(t05Check.reason).toBe('TABLE_OCCUPIED');
  });

  it('blocks deletion of system service channels (TAKEAWAY / DELIVERY)', () => {
    const tables = getSeedTables();
    const takeawayRes = removeFloorplanTable(tables, 'TAKEAWAY');
    const deliveryRes = removeFloorplanTable(tables, 'DELIVERY');

    expect(takeawayRes.ok).toBe(false);
    expect(takeawayRes.error).toBe('SYSTEM_CHANNEL');
    expect(deliveryRes.ok).toBe(false);
    expect(deliveryRes.error).toBe('SYSTEM_CHANNEL');
  });

  it('blocks deletion of the final remaining dine-in table', () => {
    const tables = getSeedTables().filter(
      (t) => t.id === 'T03' || t.kind !== 'dine-in'
    );
    const res = removeFloorplanTable(tables, 'T03');

    expect(res.ok).toBe(false);
    expect(res.error).toBe('LAST_DINE_IN_TABLE');
    expect(res.tables.some((t) => t.id === 'T03')).toBe(true);
  });

  it('removes an idle available dine-in table cleanly', () => {
    const tables = getSeedTables();
    const res = removeFloorplanTable(tables, 'T08');

    expect(res.ok).toBe(true);
    expect(res.tables.length).toBe(tables.length - 1);
    expect(res.tables.some((t) => t.id === 'T08')).toBe(false);
  });

  it('reorders dine-in tables up/down while keeping service channels anchored at the end', () => {
    const tables = getSeedTables();
    const moveUp = reorderFloorplanTable(tables, 'T03', 'up');
    expect(moveUp.ok).toBe(true);
    expect(moveUp.tables[1].id).toBe('T03');
    expect(moveUp.tables[2].id).toBe('T02');
    expect(moveUp.tables.slice(-2).map((t) => t.id)).toEqual(['TAKEAWAY', 'DELIVERY']);

    const moveDown = reorderFloorplanTable(moveUp.tables, 'T03', 'down');
    expect(moveDown.ok).toBe(true);
    expect(moveDown.tables[2].id).toBe('T03');

    // Zone resolution helper maps seeded zones cleanly
    expect(resolveZoneKeyFromTable(tables.find((t) => t.id === 'T01')!)).toBe('window');
    expect(resolveZoneKeyFromTable(tables.find((t) => t.id === 'T03')!)).toBe('bar');
    expect(resolveZoneKeyFromTable(tables.find((t) => t.id === 'T07')!)).toBe('patio');
  });
});
