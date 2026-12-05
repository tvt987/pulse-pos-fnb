import { describe, expect, it } from 'vitest';
import {
  advanceTicketArcs,
  BAKERY_PASS_POS,
  buildArcTrailPoints,
  buildRushSurgeBurstPlan,
  checkAtomicItemAvailability,
  computeRoasteryTelemetry,
  createOrderTicketArc,
  DEFAULT_ROASTERY_BARISTAS,
  deriveRoasteryTables,
  ESPRESSO_BAR_PASS_POS,
  ESPRESSO_MACHINE_POS,
  getCameraPreset,
  getLimitedPastryStock,
  getQuickFireMenuItemId,
  getTableLayoutById,
  LIMITED_PASTRY_INGREDIENT_ID,
  MAX_ROASTERY_BARISTAS,
  MIN_ROASTERY_BARISTAS,
  NOMINAL_ESPRESSO_BAR,
  ROASTERY_FLOOR_LAYOUTS,
  sampleQuadraticBezier3D,
  sampleQuadraticBezierTangent3D,
  sampleSteamWispState,
  selectNextBumpableKdsTicket,
  TABLE_STATE_COLORS,
} from '../roastery3dEngine';
import { createInitialBranchState } from '../../data/branches';
import { MENU_MAP } from '../../data/menu';
import type { KdsTicket } from '../../types/pos';

const FIXED_NOW = 1_760_000_000_000;

function makeFreshBranch() {
  return createInitialBranchState('q1-nguyenhue', FIXED_NOW);
}

describe('roastery3dEngine (3D Specialty Roastery Floor & KDS Twin)', () => {
  it('1. defines exactly 12 clickable 3D tables T01-T12 with unique coordinates', () => {
    expect(ROASTERY_FLOOR_LAYOUTS).toHaveLength(12);
    const ids = ROASTERY_FLOOR_LAYOUTS.map((l) => l.id);
    expect(ids).toEqual([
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
    ]);

    const uniqueCoords = new Set(
      ROASTERY_FLOOR_LAYOUTS.map((l) => `${l.position.x},${l.position.z}`)
    );
    expect(uniqueCoords.size).toBe(12);
  });

  it('2. spans all three architectural table archetypes (window-booth, tasting-bar, oak-table)', () => {
    const archetypes = new Set(ROASTERY_FLOOR_LAYOUTS.map((l) => l.archetype));
    expect(archetypes.has('window-booth')).toBe(true);
    expect(archetypes.has('tasting-bar')).toBe(true);
    expect(archetypes.has('oak-table')).toBe(true);
  });

  it('3. resolves unknown table IDs safely to T01 fallback layout', () => {
    expect(getTableLayoutById('T06').id).toBe('T06');
    expect(getTableLayoutById('NON_EXISTENT').id).toBe('T01');
  });

  it('4. maps quick-fire actions (coldbrew, matcha, croissant) to valid catalog SKUs', () => {
    expect(MENU_MAP[getQuickFireMenuItemId('coldbrew')].sku).toBe('MC-03');
    expect(MENU_MAP[getQuickFireMenuItemId('matcha')].sku).toBe('MC-01');
    expect(MENU_MAP[getQuickFireMenuItemId('croissant')].sku).toBe('BK-01');
  });

  it('5. derives OPEN, SEATED, BREWING, and OVERLOADED table states accurately from baseline shift', () => {
    const branch = makeFreshBranch();
    const nodes = deriveRoasteryTables(branch.tables, branch.kdsTickets, FIXED_NOW, false, 58);

    expect(nodes).toHaveLength(12);
    const t01 = nodes.find((n) => n.id === 'T01')!;
    const t02 = nodes.find((n) => n.id === 'T02')!;
    const t03 = nodes.find((n) => n.id === 'T03')!;
    const t05 = nodes.find((n) => n.id === 'T05')!;

    expect(t01.state).toBe('SEATED');
    expect(t01.revenueVnd).toBeGreaterThan(0);
    expect(t02.state).toBe('BREWING');
    expect(t02.activeTicketCount).toBe(1);
    expect(t03.state).toBe('OPEN');
    // T05 is seeded at 392s elapsed (>360s SLA critical)
    expect(t05.state).toBe('OVERLOADED');
    expect(t05.glowColorHex).toBe(TABLE_STATE_COLORS.OVERLOADED);
  });

  it('6. transitions a table cleanly to READY when its KDS ticket is bumped to ready', () => {
    const branch = makeFreshBranch();
    const bumpedTickets: KdsTicket[] = branch.kdsTickets.map((t) =>
      t.tableId === 'T02' ? { ...t, status: 'ready', readyAtMs: FIXED_NOW } : t
    );

    const nodes = deriveRoasteryTables(branch.tables, bumpedTickets, FIXED_NOW, false, 52);
    const t02 = nodes.find((n) => n.id === 'T02')!;
    expect(t02.state).toBe('READY');
    expect(t02.glowColorHex).toBe(TABLE_STATE_COLORS.READY);
  });

  it('7. marks brewing tables OVERLOADED when Rush Hour Surge spikes utilization >= 90%', () => {
    const branch = makeFreshBranch();
    const nodes = deriveRoasteryTables(branch.tables, branch.kdsTickets, FIXED_NOW, true, 96.4);
    const t02 = nodes.find((n) => n.id === 'T02')!;
    expect(t02.state).toBe('OVERLOADED');
  });

  it('8. recovers OVERLOADED rush tables back to BREWING once utilization drops below 90%', () => {
    const branch = makeFreshBranch();
    const nodes = deriveRoasteryTables(branch.tables, branch.kdsTickets, FIXED_NOW, true, 64.2);
    const t02 = nodes.find((n) => n.id === 'T02')!;
    expect(t02.state).toBe('BREWING');
  });

  it('9. marks a table OVERLOADED if it holds 2 or more simultaneous active KDS tickets', () => {
    const branch = makeFreshBranch();
    const extraTicket: KdsTicket = {
      ...branch.kdsTickets[1],
      id: 'kds-extra-t02',
      orderCode: 'POS-9991',
      tableId: 'T02',
      createdAtMs: FIXED_NOW - 30_000,
    };

    const nodes = deriveRoasteryTables(
      branch.tables,
      [extraTicket, ...branch.kdsTickets],
      FIXED_NOW,
      false,
      55
    );
    expect(nodes.find((n) => n.id === 'T02')!.state).toBe('OVERLOADED');
  });

  it('10. routes drink order ticket arcs into the Copper Espresso Bar KDS pass', () => {
    const arc = createOrderTicketArc({
      id: 'arc-1',
      orderCode: 'POS-1050',
      tableId: 'T05',
      sku: 'MC-01',
      itemLabel: 'Dirty Matcha',
      category: 'matcha',
      createdAtSec: 1.0,
    });

    expect(arc.end).toEqual(ESPRESSO_BAR_PASS_POS);
    expect(arc.control.y).toBeGreaterThan(2.5);
    expect(arc.progress).toBe(0);
  });

  it('11. routes bakery croissant ticket arcs into the Bakery Display pass', () => {
    const arc = createOrderTicketArc({
      id: 'arc-2',
      orderCode: 'POS-1051',
      tableId: 'T01',
      sku: 'BK-01',
      itemLabel: 'Butter Croissant',
      category: 'croissant',
      createdAtSec: 2.0,
    });

    expect(arc.end).toEqual(BAKERY_PASS_POS);
    expect(arc.start.x).toBe(getTableLayoutById('T01').position.x);
  });

  it('12. evaluates quadratic Bezier endpoints and elevated midpoint exactly', () => {
    const p0 = { x: -4, y: 1, z: 2 };
    const p1 = { x: 0, y: 4, z: 0 };
    const p2 = { x: 2, y: 1.4, z: -3 };

    expect(sampleQuadraticBezier3D(p0, p1, p2, 0)).toEqual(p0);
    expect(sampleQuadraticBezier3D(p0, p1, p2, 1)).toEqual(p2);

    const mid = sampleQuadraticBezier3D(p0, p1, p2, 0.5);
    expect(mid.x).toBeCloseTo(0.25 * -4 + 0.5 * 0 + 0.25 * 2, 5);
    expect(mid.y).toBeCloseTo(0.25 * 1 + 0.5 * 4 + 0.25 * 1.4, 5);
    expect(mid.y).toBeGreaterThan(2.4);
  });

  it('13. clamps out-of-range Bezier t values safely to [0, 1]', () => {
    const p0 = { x: 1, y: 2, z: 3 };
    const p1 = { x: 2, y: 5, z: 0 };
    const p2 = { x: 4, y: 1, z: -2 };

    expect(sampleQuadraticBezier3D(p0, p1, p2, -0.5)).toEqual(p0);
    expect(sampleQuadraticBezier3D(p0, p1, p2, 1.8)).toEqual(p2);
    expect(sampleQuadraticBezier3D(p0, p1, p2, Number.NaN)).toEqual(p0);
  });

  it('14. produces unit-length tangent vectors along the flying ticket curve', () => {
    const arc = createOrderTicketArc({
      id: 'arc-tan',
      orderCode: 'POS-1052',
      tableId: 'T08',
      sku: 'MC-03',
      itemLabel: 'Cold Brew',
      category: 'coldbrew',
      createdAtSec: 0,
    });

    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      const tan = sampleQuadraticBezierTangent3D(arc.start, arc.control, arc.end, t);
      const len = Math.hypot(tan.x, tan.y, tan.z);
      expect(len).toBeCloseTo(1, 5);
    }
  });

  it('15. generates smooth Bezier trail polylines with exact segment+1 point count', () => {
    const arc = createOrderTicketArc({
      id: 'arc-trail',
      orderCode: 'POS-1053',
      tableId: 'T02',
      sku: 'MC-01',
      itemLabel: 'Matcha',
      category: 'matcha',
      createdAtSec: 0,
    });

    const trail = buildArcTrailPoints(arc, 20);
    expect(trail).toHaveLength(21);
    expect(trail[0]).toEqual(arc.start);
    expect(trail[20]).toEqual(arc.end);
  });

  it('16. advances flying ticket arcs over deltaSec and reports arrived tickets cleanly', () => {
    const arcFast = createOrderTicketArc({
      id: 'a-fast',
      orderCode: 'POS-1060',
      tableId: 'T03',
      sku: 'MC-03',
      itemLabel: 'Cold Brew',
      category: 'coldbrew',
      createdAtSec: 0,
      durationSec: 1.0,
    });
    const arcSlow = createOrderTicketArc({
      id: 'a-slow',
      orderCode: 'POS-1061',
      tableId: 'T08',
      sku: 'MC-01',
      itemLabel: 'Matcha',
      category: 'matcha',
      createdAtSec: 0,
      durationSec: 2.0,
    });

    const step1 = advanceTicketArcs([arcFast, arcSlow], 0.5);
    expect(step1.arcs).toHaveLength(2);
    expect(step1.arrived).toHaveLength(0);
    expect(step1.arcs[0].progress).toBeCloseTo(0.5, 4);

    const step2 = advanceTicketArcs(step1.arcs, 0.5);
    expect(step2.arcs).toHaveLength(1);
    expect(step2.arrived).toHaveLength(1);
    expect(step2.arrived[0].id).toBe('a-fast');
  });

  it('17. computes calm baseline telemetry under normal shift with 2 baristas', () => {
    const branch = makeFreshBranch();
    const tel = computeRoasteryTelemetry({
      baristaCount: DEFAULT_ROASTERY_BARISTAS,
      rushActive: false,
      kdsTickets: branch.kdsTickets,
      tables: branch.tables,
      nowMs: FIXED_NOW,
      phaseSec: 0,
    });

    expect(tel.baristaCount).toBe(2);
    expect(tel.rushMultiplier).toBe(1.0);
    expect(tel.baristaUtilizationPercent).toBeGreaterThan(35);
    expect(tel.baristaUtilizationPercent).toBeLessThan(80);
    expect(tel.espressoShotPressureBar).toBeCloseTo(NOMINAL_ESPRESSO_BAR, 1);
    expect(tel.statusTone).toBe('optimal');
  });

  it('18. spikes Barista Utilization to >= 94% and wait time under RUSH HOUR SURGE (+3x)', () => {
    const branch = makeFreshBranch();
    const surgeTickets: KdsTicket[] = Array.from({ length: 8 }, (_, idx) => ({
      ...branch.kdsTickets[0],
      id: `surge-${idx}`,
      orderCode: `POS-20${idx}`,
      tableId: `T0${idx + 1}`,
      status: idx % 2 === 0 ? 'queued' : 'preparing',
      createdAtMs: FIXED_NOW - 90_000,
    }));

    const calm = computeRoasteryTelemetry({
      baristaCount: 2,
      rushActive: false,
      kdsTickets: branch.kdsTickets,
      tables: branch.tables,
      nowMs: FIXED_NOW,
    });

    const rush = computeRoasteryTelemetry({
      baristaCount: 2,
      rushActive: true,
      kdsTickets: surgeTickets,
      tables: branch.tables,
      nowMs: FIXED_NOW,
    });

    expect(rush.rushMultiplier).toBe(3.0);
    expect(rush.baristaUtilizationPercent).toBeGreaterThanOrEqual(94);
    expect(rush.queueWaitSeconds).toBeGreaterThan(calm.queueWaitSeconds + 120);
    expect(rush.steamOutputIntensity).toBeGreaterThan(calm.steamOutputIntensity);
    expect(rush.statusTone).toBe('surge-critical');
  });

  it('19. collapses utilization and Erlang-C queue wait immediately when adding +1 Barista', () => {
    const branch = makeFreshBranch();
    const surgeTickets: KdsTicket[] = Array.from({ length: 8 }, (_, idx) => ({
      ...branch.kdsTickets[0],
      id: `surge-${idx}`,
      orderCode: `POS-30${idx}`,
      tableId: `T0${idx + 1}`,
      status: 'preparing',
      createdAtMs: FIXED_NOW - 100_000,
    }));

    const twoBaristas = computeRoasteryTelemetry({
      baristaCount: 2,
      rushActive: true,
      kdsTickets: surgeTickets,
      tables: branch.tables,
      nowMs: FIXED_NOW,
    });
    const threeBaristas = computeRoasteryTelemetry({
      baristaCount: 3,
      rushActive: true,
      kdsTickets: surgeTickets,
      tables: branch.tables,
      nowMs: FIXED_NOW,
    });
    const fourBaristas = computeRoasteryTelemetry({
      baristaCount: 4,
      rushActive: true,
      kdsTickets: surgeTickets,
      tables: branch.tables,
      nowMs: FIXED_NOW,
    });

    expect(threeBaristas.baristaUtilizationPercent).toBeLessThan(
      twoBaristas.baristaUtilizationPercent - 20
    );
    expect(threeBaristas.queueWaitSeconds).toBeLessThan(twoBaristas.queueWaitSeconds * 0.4);
    expect(fourBaristas.queueWaitSeconds).toBeLessThan(threeBaristas.queueWaitSeconds);
  });

  it('20. lowers utilization and queue wait monotonically as KDS tickets are bumped', () => {
    const branch = makeFreshBranch();
    const fullRush: KdsTicket[] = Array.from({ length: 8 }, (_, idx) => ({
      ...branch.kdsTickets[0],
      id: `bump-${idx}`,
      orderCode: `POS-40${idx}`,
      tableId: `T0${idx + 1}`,
      status: 'preparing',
      createdAtMs: FIXED_NOW - 60_000,
    }));

    const beforeBump = computeRoasteryTelemetry({
      baristaCount: 2,
      rushActive: true,
      kdsTickets: fullRush,
      tables: branch.tables,
      nowMs: FIXED_NOW,
    });

    const halfBumped = fullRush.map((t, i) =>
      i < 4 ? { ...t, status: 'ready' as const, readyAtMs: FIXED_NOW } : t
    );

    const afterBump = computeRoasteryTelemetry({
      baristaCount: 2,
      rushActive: true,
      kdsTickets: halfBumped,
      tables: branch.tables,
      nowMs: FIXED_NOW,
    });

    expect(afterBump.activeKdsTickets).toBe(4);
    expect(afterBump.readyKdsTickets).toBe(4);
    expect(afterBump.baristaUtilizationPercent).toBeLessThan(beforeBump.baristaUtilizationPercent);
    expect(afterBump.queueWaitSeconds).toBeLessThan(beforeBump.queueWaitSeconds);
  });

  it('21. clamps barista count strictly between MIN_ROASTERY_BARISTAS (1) and MAX_ROASTERY_BARISTAS (5)', () => {
    const branch = makeFreshBranch();
    const low = computeRoasteryTelemetry({
      baristaCount: 0,
      rushActive: false,
      kdsTickets: branch.kdsTickets,
      tables: branch.tables,
      nowMs: FIXED_NOW,
    });
    const high = computeRoasteryTelemetry({
      baristaCount: 99,
      rushActive: false,
      kdsTickets: branch.kdsTickets,
      tables: branch.tables,
      nowMs: FIXED_NOW,
    });

    expect(low.baristaCount).toBe(MIN_ROASTERY_BARISTAS);
    expect(high.baristaCount).toBe(MAX_ROASTERY_BARISTAS);
  });

  it('22. drops espresso rotary pump to standby pre-infusion (~2.4 bar) when zero tickets are active', () => {
    const branch = makeFreshBranch();
    const tel = computeRoasteryTelemetry({
      baristaCount: 2,
      rushActive: false,
      kdsTickets: [],
      tables: branch.tables,
      nowMs: FIXED_NOW,
    });

    expect(tel.activeKdsTickets).toBe(0);
    expect(tel.espressoShotPressureBar).toBeCloseTo(2.4, 1);
  });

  it('23. enforces HTTP 200 OK for atomic stock when croissant batch is available', () => {
    const branch = makeFreshBranch();
    const check = checkAtomicItemAvailability(branch.inventory, 'item-croissant', 1, MENU_MAP);

    expect(check.allowed).toBe(true);
    expect(check.httpStatus).toBe(200);
    expect(check.code).toBe('OK');
    expect(check.blockingIngredientId).toBeNull();
    expect(check.remainingStock).toBeGreaterThanOrEqual(8);
  });

  it('24. triggers HTTP 409 OUT_OF_STOCK_LOCK when limited croissant batch hits 0', () => {
    const branch = makeFreshBranch();
    const depleted = branch.inventory.map((ing) =>
      ing.id === LIMITED_PASTRY_INGREDIENT_ID ? { ...ing, currentStock: 0 } : ing
    );

    const check = checkAtomicItemAvailability(depleted, 'item-croissant', 1, MENU_MAP);
    expect(check.allowed).toBe(false);
    expect(check.httpStatus).toBe(409);
    expect(check.code).toBe('OUT_OF_STOCK_LOCK');
    expect(check.blockingIngredientId).toBe(LIMITED_PASTRY_INGREDIENT_ID);
    expect(check.remainingStock).toBe(0);
  });

  it('25. blocks multi-quantity pastry request with 409 when request exceeds remaining stock', () => {
    const branch = makeFreshBranch();
    const lowBatch = branch.inventory.map((ing) =>
      ing.id === LIMITED_PASTRY_INGREDIENT_ID ? { ...ing, currentStock: 2 } : ing
    );

    const check = checkAtomicItemAvailability(lowBatch, 'item-croissant', 3, MENU_MAP);
    expect(check.allowed).toBe(false);
    expect(check.httpStatus).toBe(409);
    expect(check.remainingStock).toBe(2);
    expect(check.requiredAmount).toBe(3);
  });

  it('26. summarizes limited pastry stock status across ok, low, and locked-409 thresholds', () => {
    const branch = makeFreshBranch();
    const seeded = getLimitedPastryStock(branch.inventory);
    expect(seeded.status).toBe('low'); // seeded at 9 <= lowThreshold 12
    expect(seeded.isLocked409).toBe(false);

    const locked = getLimitedPastryStock(
      branch.inventory.map((i) =>
        i.id === LIMITED_PASTRY_INGREDIENT_ID ? { ...i, currentStock: 0 } : i
      )
    );
    expect(locked.status).toBe('locked-409');
    expect(locked.isLocked409).toBe(true);

    const restocked = getLimitedPastryStock(
      branch.inventory.map((i) =>
        i.id === LIMITED_PASTRY_INGREDIENT_ID ? { ...i, currentStock: 30 } : i
      )
    );
    expect(restocked.status).toBe('ok');
  });

  it('27. rejects unknown menuItemId with HTTP 409 atomic lock safely', () => {
    const branch = makeFreshBranch();
    const check = checkAtomicItemAvailability(branch.inventory, 'item-ghost', 1, MENU_MAP);
    expect(check.allowed).toBe(false);
    expect(check.httpStatus).toBe(409);
  });

  it('28. plans deterministic 12-table rush burst while respecting limited croissant inventory', () => {
    const branch = makeFreshBranch();
    const planFull = buildRushSurgeBurstPlan(branch.inventory, MENU_MAP);
    expect(planFull).toHaveLength(12);
    expect(planFull.map((p) => p.tableId)).toEqual([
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
    ]);
    expect(planFull.filter((p) => p.quickKey === 'croissant')).toHaveLength(2);

    const depleted = branch.inventory.map((i) =>
      i.id === LIMITED_PASTRY_INGREDIENT_ID ? { ...i, currentStock: 0 } : i
    );
    const planNoPastry = buildRushSurgeBurstPlan(depleted, MENU_MAP);
    expect(planNoPastry.filter((p) => p.quickKey === 'croissant')).toHaveLength(0);
  });

  it('29. computes deterministic rising 3D steam wisps anchored above the 3 copper group heads', () => {
    const w0 = sampleSteamWispState(0, 24, 1.25, 0.85);
    const w1 = sampleSteamWispState(1, 24, 1.25, 0.85);
    const w2 = sampleSteamWispState(2, 24, 1.25, 0.85);

    expect(w0.position.y).toBeGreaterThan(ESPRESSO_MACHINE_POS.y);
    expect(w1.position.y).toBeGreaterThan(ESPRESSO_MACHINE_POS.y);
    expect(w2.position.y).toBeGreaterThan(ESPRESSO_MACHINE_POS.y);
    expect(w0.opacity).toBeGreaterThanOrEqual(0);
    expect(w0.opacity).toBeLessThanOrEqual(0.85);
    // Group heads spread along X axis
    expect(w0.position.x).toBeLessThan(w2.position.x);
  });

  it('30. provides distinct spatial presets for OVERVIEW, BARISTA POV, and TOP FLOORPLAN', () => {
    const overview = getCameraPreset('overview');
    const barista = getCameraPreset('barista-pov');
    const floorplan = getCameraPreset('floorplan');

    // Barista POV stands behind the espresso bar (negative Z behind machine) looking out (+Z)
    expect(barista.position.z).toBeLessThan(ESPRESSO_MACHINE_POS.z);
    expect(barista.target.z).toBeGreaterThan(0);
    expect(barista.position.y).toBeCloseTo(2.52, 1);

    // Top Floorplan looks cleanly down from high Y
    expect(floorplan.position.y).toBeGreaterThan(overview.position.y);
    expect(overview.position.z).toBeGreaterThan(5);
  });

  it('31. prioritizes oldest preparing ticket first when bumping next KDS ticket on pass', () => {
    const branch = makeFreshBranch();
    const pick = selectNextBumpableKdsTicket(branch.kdsTickets);
    expect(pick).not.toBeNull();
    // T05 is oldest preparing ticket (392s ago)
    expect(pick!.ticket.tableId).toBe('T05');
    expect(pick!.nextStatus).toBe('ready');
  });

  it('32. advances queued -> ready and then ready -> served cleanly until KDS queue drains', () => {
    const branch = makeFreshBranch();
    let tickets = [...branch.kdsTickets];
    let steps = 0;

    while (steps < 12) {
      const next = selectNextBumpableKdsTicket(tickets);
      if (!next) break;
      tickets = tickets.map((t) =>
        t.id === next.ticket.id ? { ...t, status: next.nextStatus } : t
      );
      steps += 1;
    }

    expect(steps).toBeGreaterThanOrEqual(4);
    expect(tickets.every((t) => t.status === 'served')).toBe(true);
    expect(selectNextBumpableKdsTicket(tickets)).toBeNull();
  });
});
