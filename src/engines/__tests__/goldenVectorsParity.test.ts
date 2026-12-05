import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  evaluateDarcyEspresso,
  evaluateExactErlangC,
  evaluateNewsvendorPastryPar,
  findOptimalBaristaStaffing,
} from '../roasteryPhysicsEngine';
import {
  acquireTableSeatLock,
  pruneExpiredTableLocks,
  releaseTableSeatLock,
  type TableSeatLock,
} from '../tableLockEngine';
import { executeRoasteryPhysics, resolveApiTransportMode } from '../apiClient';

interface GoldenVectorsDoc {
  schemaVersion: string;
  erlangC: Array<{
    id: string;
    lambdaPerHour: number;
    muPerHour: number;
    servers: number;
    slaMinutes: number;
    expected: {
      trafficIntensityErlangs: number;
      utilizationRho: number;
      overloaded: boolean;
      stabilityStatus: 'STABLE' | 'OVERLOADED';
      p0: number;
      erlangC: number;
      avgQueueWaitMinutes: number | null;
      avgQueueWaitSeconds?: number;
      avgQueueLength?: number;
      minStableServers: number;
    };
  }>;
  darcyEspresso: Array<{
    id: string;
    doseGrams: number;
    yieldGrams: number;
    pressureBar: number;
    brewTempC: number;
    grindMicrons: number;
    shotTimeSec: number;
    expected: {
      brewRatio: number;
      extractionYieldPercent: number;
      tdsPercent: number;
      dissolvedSolidsGrams: number;
      zone: 'UNDER_EXTRACTED' | 'SCA_SWEET_SPOT' | 'OVER_EXTRACTED';
      inScaSweetSpot: boolean;
    };
  }>;
  newsvendorPastry: Array<{
    id: string;
    sellingPriceVnd: number;
    unitCostVnd: number;
    salvageValueVnd: number;
    meanDemand: number;
    stdDevDemand: number;
    expected: {
      underageCostVnd: number;
      overageCostVnd: number;
      criticalFractile: number;
      zScore: number;
      optimalParContinuous: number;
      optimalParUnits: number;
      expectedDailyProfitVnd: number;
    };
  }>;
}

const goldenPath = resolve(process.cwd(), 'tests', 'golden_vectors.json');
const GOLDEN: GoldenVectorsDoc = JSON.parse(readFileSync(goldenPath, 'utf-8'));

describe('Wave 11 Cross-Language Parity (tests/golden_vectors.json)', () => {
  it('loads shared golden_vectors.json schema cleanly', () => {
    expect(GOLDEN.schemaVersion).toBe('pulse-pos-fnb-w11-v1');
    expect(GOLDEN.erlangC.length).toBeGreaterThanOrEqual(5);
    expect(GOLDEN.darcyEspresso.length).toBeGreaterThanOrEqual(3);
    expect(GOLDEN.newsvendorPastry.length).toBeGreaterThanOrEqual(3);
  });

  for (const vec of GOLDEN.erlangC) {
    it(`Erlang-C M/M/c parity [${vec.id}]`, () => {
      const res = evaluateExactErlangC({
        lambdaPerHour: vec.lambdaPerHour,
        muPerHour: vec.muPerHour,
        servers: vec.servers,
        slaMinutes: vec.slaMinutes,
      });

      expect(res.trafficIntensityErlangs).toBeCloseTo(vec.expected.trafficIntensityErlangs, 5);
      expect(res.utilizationRho).toBeCloseTo(vec.expected.utilizationRho, 5);
      expect(res.overloaded).toBe(vec.expected.overloaded);
      expect(res.stabilityStatus).toBe(vec.expected.stabilityStatus);
      expect(res.p0).toBeCloseTo(vec.expected.p0, 5);
      expect(res.erlangC).toBeCloseTo(vec.expected.erlangC, 5);
      expect(res.minStableServers).toBe(vec.expected.minStableServers);

      if (vec.expected.overloaded) {
        expect(res.avgQueueWaitMinutes).toBeNull();
        expect(res.avgQueueLength).toBeNull();
      } else {
        expect(res.avgQueueWaitMinutes).not.toBeNull();
        expect(res.avgQueueWaitMinutes!).toBeCloseTo(vec.expected.avgQueueWaitMinutes!, 5);
        expect(res.avgQueueWaitSeconds!).toBeCloseTo(vec.expected.avgQueueWaitSeconds!, 2);
        expect(res.avgQueueLength!).toBeCloseTo(vec.expected.avgQueueLength!, 5);
      }
    });
  }

  it('Erlang-C staffing optimizer always selects strictly stable c* with rho < 1', () => {
    const cStar = findOptimalBaristaStaffing(96, 36, 7.0);
    expect(cStar).toBeGreaterThanOrEqual(4);
    const check = evaluateExactErlangC({ lambdaPerHour: 96, muPerHour: 36, servers: cStar });
    expect(check.overloaded).toBe(false);
    expect(check.utilizationRho).toBeLessThan(1);
    expect(check.avgTotalTicketMinutes!).toBeLessThanOrEqual(7.0);
  });

  for (const vec of GOLDEN.darcyEspresso) {
    it(`Darcy Espresso extraction & mass-balance parity [${vec.id}]`, () => {
      const res = evaluateDarcyEspresso(vec);

      expect(res.brewRatio).toBeCloseTo(vec.expected.brewRatio, 4);
      expect(res.extractionYieldPercent).toBeCloseTo(vec.expected.extractionYieldPercent, 3);
      expect(res.tdsPercent).toBeCloseTo(vec.expected.tdsPercent, 3);
      expect(res.dissolvedSolidsGrams).toBeCloseTo(vec.expected.dissolvedSolidsGrams, 4);
      expect(res.zone).toBe(vec.expected.zone);
      expect(res.inScaSweetSpot).toBe(vec.expected.inScaSweetSpot);

      // Strict mass balance: (TDS / 100) * yield == dose * (EY / 100)
      const lhs = (res.tdsPercent / 100) * res.yieldGrams;
      const rhs = res.doseGrams * (res.extractionYieldPercent / 100);
      expect(Math.abs(lhs - rhs)).toBeLessThan(1e-3);
      expect(res.massBalanceErrorGrams).toBeLessThan(1e-9);
    });
  }

  it('Darcy Espresso EY% increases monotonically with finer grind and hotter brew water', () => {
    const coarse = evaluateDarcyEspresso({
      doseGrams: 18.5,
      yieldGrams: 37,
      pressureBar: 9,
      brewTempC: 90,
      grindMicrons: 340,
      shotTimeSec: 26,
    });
    const fineHot = evaluateDarcyEspresso({
      doseGrams: 18.5,
      yieldGrams: 37,
      pressureBar: 9,
      brewTempC: 95,
      grindMicrons: 240,
      shotTimeSec: 26,
    });
    expect(fineHot.extractionYieldPercent).toBeGreaterThan(coarse.extractionYieldPercent);
    expect(fineHot.darcyFlowRateMlPerSec).toBeLessThan(coarse.darcyFlowRateMlPerSec);
  });

  for (const vec of GOLDEN.newsvendorPastry) {
    it(`Newsvendor Pastry Par Q* parity [${vec.id}]`, () => {
      const res = evaluateNewsvendorPastryPar(vec);
      expect(res.underageCostVnd).toBe(vec.expected.underageCostVnd);
      expect(res.overageCostVnd).toBe(vec.expected.overageCostVnd);
      expect(res.criticalFractile).toBeCloseTo(vec.expected.criticalFractile, 5);
      expect(res.zScore).toBeCloseTo(vec.expected.zScore, 5);
      expect(res.optimalParContinuous).toBeCloseTo(vec.expected.optimalParContinuous, 3);
      expect(res.optimalParUnits).toBe(vec.expected.optimalParUnits);
      expect(res.expectedDailyProfitVnd).toBe(vec.expected.expectedDailyProfitVnd);
    });
  }

  it('Optimistic 409 Conflict Table-Seat Lock guards concurrent terminal contention cleanly', () => {
    const t0 = 1_760_000_000_000;
    let locks: Record<string, TableSeatLock> = {};

    const first = acquireTableSeatLock(locks, {
      branchId: 'q1-nguyenhue',
      tableId: 'T04',
      terminalId: 'POS-BAR-01',
      guestName: 'Nguyen Minh',
      partySize: 2,
      expectedVersion: 0,
      nowMs: t0,
    });
    expect(first.ok).toBe(true);
    expect(first.httpStatus).toBe(200);
    expect(first.lock.version).toBe(1);
    locks = first.locksByTable;

    // Contending terminal MUST hit HTTP 409 TABLE_SEAT_LOCKED without mutating active lock
    const conflict = acquireTableSeatLock(locks, {
      branchId: 'q1-nguyenhue',
      tableId: 'T04',
      terminalId: 'HOST-IPAD-02',
      guestName: 'Tran Lan',
      partySize: 4,
      nowMs: t0 + 5_000,
    });
    expect(conflict.ok).toBe(false);
    expect(conflict.httpStatus).toBe(409);
    expect(conflict.code).toBe('TABLE_SEAT_LOCKED');
    expect(conflict.lock.holderTerminal).toBe('POS-BAR-01');

    // Wrong terminal cannot release another terminal's lock
    const badRelease = releaseTableSeatLock(locks, 'T04', 'HOST-IPAD-02');
    expect(badRelease.released).toBe(false);
    expect(badRelease.httpStatus).toBe(409);

    // Expired lock auto-prunes cleanly
    const pruned = pruneExpiredTableLocks(locks, t0 + 950_000);
    expect(pruned['T04']).toBeUndefined();

    // Holder can release cleanly
    const released = releaseTableSeatLock(locks, 'T04', 'POS-BAR-01');
    expect(released.released).toBe(true);
    expect(released.httpStatus).toBe(200);
    expect(released.locksByTable['T04']).toBeUndefined();
  });

  it('Zero-error apiClient defaults cleanly to deterministic-twin without network fetches', async () => {
    expect(resolveApiTransportMode()).toBe('deterministic-twin');
    const bundle = await executeRoasteryPhysics(
      { lambdaPerHour: 36, muPerHour: 36, servers: 2, slaMinutes: 7 },
      { doseGrams: 18.5, yieldGrams: 37, pressureBar: 9, brewTempC: 93.4, grindMicrons: 280, shotTimeSec: 28 },
      { sellingPriceVnd: 58000, unitCostVnd: 17500, salvageValueVnd: 8000, meanDemand: 48, stdDevDemand: 11 },
    );
    expect(bundle.mode).toBe('deterministic-twin');
    expect(bundle.erlangC.p0).toBeCloseTo(0.333333, 5);
    expect(bundle.darcy.inScaSweetSpot).toBe(true);
    expect(bundle.newsvendor.optimalParUnits).toBe(58);
  });
});
