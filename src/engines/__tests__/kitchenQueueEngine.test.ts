import { describe, expect, it } from 'vitest';
import {
  BARISTA_SERVICE_RATE_PER_HOUR,
  calculateErlangCStation,
  simulateKitchenQueue,
} from '../kitchenQueueEngine';

describe('kitchenQueueEngine (Erlang-C M/M/c Rush-Hour Simulator)', () => {
  it('computes exact steady-state Erlang-C metrics under low-utilization demand', () => {
    const station = calculateErlangCStation('barista', 36, 2, BARISTA_SERVICE_RATE_PER_HOUR, 7);
    // rho = 36 / (2 * 36) = 50%
    expect(station.utilizationPercent).toBe(50);
    // For M/M/2 with rho=0.5 (a=1): P(wait) = C(2,1) = (1/1)/(1 + 1 + 1) = 1/3 = 33.3%
    expect(station.delayProbabilityPercent).toBeCloseTo(33.3, 1);
    expect(station.avgQueueWaitMinutes).toBeGreaterThan(0);
    expect(station.avgTotalTicketMinutes).toBeGreaterThan(station.avgQueueWaitMinutes);
    expect(station.slaBreachRatePercent).toBeGreaterThan(0);
    expect(station.slaBreachRatePercent).toBeLessThan(15);
  });

  it('handles zero arrival rate gracefully with zero wait and service time only', () => {
    const station = calculateErlangCStation('barista', 0, 2, 36, 7);
    expect(station.utilizationPercent).toBe(0);
    expect(station.avgQueueWaitMinutes).toBe(0);
    expect(station.avgTotalTicketMinutes).toBeCloseTo(1.67, 2);
    expect(station.slaBreachRatePercent).toBe(0);
  });

  it('remains finite and smooth across overloaded utilization rho > 100%', () => {
    const s1 = calculateErlangCStation('barista', 80, 2, 36, 7); // 111.1%
    const s2 = calculateErlangCStation('barista', 110, 2, 36, 7); // 152.8%

    expect(Number.isFinite(s1.avgTotalTicketMinutes)).toBe(true);
    expect(Number.isFinite(s2.avgTotalTicketMinutes)).toBe(true);
    expect(s1.utilizationPercent).toBeGreaterThan(100);
    expect(s2.avgTotalTicketMinutes).toBeGreaterThan(s1.avgTotalTicketMinutes);
    expect(s2.slaBreachRatePercent).toBeGreaterThanOrEqual(s1.slaBreachRatePercent);
    expect(s2.slaBreachRatePercent).toBeLessThanOrEqual(99.5);
  });

  it('simulates baseline Morning Rush (85 orders/hr, 2 baristas, 2 cooks) with complete telemetry', () => {
    const sim = simulateKitchenQueue({
      ordersPerHour: 85,
      baristaCount: 2,
      kitchenCookCount: 2,
    });

    expect(sim.bottleneckStation).toBe('barista');
    expect(sim.baristaStation.utilizationPercent).toBeGreaterThan(100);
    expect(sim.avgTicketWaitMinutes).toBeGreaterThan(7);
    expect(sim.slaBreachRatePercent).toBeGreaterThan(50);
    expect(sim.estimatedWalkAwayLostRevenueVndPerDay).toBeGreaterThan(0);
    expect(sim.staffingCurve).toHaveLength(4);
    expect(sim.rushHourTimeline).toHaveLength(9);
    expect(sim.rushHourTimeline[0].slotLabel).toBe('08:00');
    expect(sim.rushHourTimeline[8].slotLabel).toBe('10:00');
  });

  it('strictly reduces utilization, wait time, SLA breach, and lost revenue as baristas increase 1->4', () => {
    const runs = [1, 2, 3, 4].map((baristaCount) =>
      simulateKitchenQueue({ ordersPerHour: 85, baristaCount, kitchenCookCount: 2 })
    );

    for (let i = 0; i < 3; i++) {
      expect(runs[i + 1].baristaStation.utilizationPercent).toBeLessThan(
        runs[i].baristaStation.utilizationPercent
      );
      expect(runs[i + 1].avgTicketWaitMinutes).toBeLessThan(runs[i].avgTicketWaitMinutes);
      expect(runs[i + 1].slaBreachRatePercent).toBeLessThan(runs[i].slaBreachRatePercent);
      expect(runs[i + 1].estimatedWalkAwayLostRevenueVndPerDay).toBeLessThan(
        runs[i].estimatedWalkAwayLostRevenueVndPerDay
      );
    }
  });

  it('strictly increases wait time and optimal barista count as demand grows 30->85->130', () => {
    const quiet = simulateKitchenQueue({ ordersPerHour: 30, baristaCount: 2, kitchenCookCount: 2 });
    const busy = simulateKitchenQueue({ ordersPerHour: 85, baristaCount: 2, kitchenCookCount: 2 });
    const extreme = simulateKitchenQueue({ ordersPerHour: 130, baristaCount: 2, kitchenCookCount: 2 });

    expect(busy.avgTicketWaitMinutes).toBeGreaterThan(quiet.avgTicketWaitMinutes);
    expect(extreme.avgTicketWaitMinutes).toBeGreaterThan(busy.avgTicketWaitMinutes);
    expect(extreme.optimalBaristaCount).toBeGreaterThan(quiet.optimalBaristaCount);
  });

  it('detects kitchen bottleneck when 1 cook is paired with 4 baristas and resolves it with more cooks', () => {
    const oneCook = simulateKitchenQueue({
      ordersPerHour: 75,
      baristaCount: 4,
      kitchenCookCount: 1,
    });
    const threeCooks = simulateKitchenQueue({
      ordersPerHour: 75,
      baristaCount: 4,
      kitchenCookCount: 3,
    });

    expect(oneCook.bottleneckStation).toBe('kitchen');
    expect(oneCook.kitchenStation.utilizationPercent).toBeGreaterThan(100);
    expect(threeCooks.avgTicketWaitMinutes).toBeLessThan(oneCook.avgTicketWaitMinutes);
    expect(threeCooks.slaBreachRatePercent).toBeLessThan(oneCook.slaBreachRatePercent);
  });

  it('proves strong positive daily ROI and sub-hour rush payback for +1 peak barista at 85 orders/hr', () => {
    const sim = simulateKitchenQueue({
      ordersPerHour: 85,
      baristaCount: 2,
      kitchenCookCount: 2,
    });

    expect(sim.nextBaristaUpgrade).not.toBeNull();
    const roi = sim.nextBaristaUpgrade!;
    expect(roi.fromBaristas).toBe(2);
    expect(roi.toBaristas).toBe(3);
    expect(roi.isRecommended).toBe(true);
    expect(roi.waitTimeReductionMinutes).toBeGreaterThan(8);
    expect(roi.recoveredRevenueVndPerDay).toBeGreaterThan(roi.incrementalShiftCostVnd);
    expect(roi.netDailyProfitGainVnd).toBeGreaterThan(0);
    expect(roi.dailyRoiPercent).toBeGreaterThan(100);
    expect(roi.paybackRushMinutes).toBeLessThan(60);
  });

  it('flags overstaffing with negative marginal ROI during quiet 35 orders/hr shift', () => {
    const sim = simulateKitchenQueue({
      ordersPerHour: 35,
      baristaCount: 3,
      kitchenCookCount: 2,
    });

    expect(sim.optimalBaristaCount).toBe(2);
    expect(sim.nextBaristaUpgrade).not.toBeNull();
    expect(sim.nextBaristaUpgrade!.isRecommended).toBe(false);
    expect(sim.nextBaristaUpgrade!.netDailyProfitGainVnd).toBeLessThan(0);
  });

  it('returns null nextBaristaUpgrade at max 4 baristas and matches optimal point on U-shaped curve', () => {
    const sim = simulateKitchenQueue({
      ordersPerHour: 95,
      baristaCount: 4,
      kitchenCookCount: 3,
    });

    expect(sim.nextBaristaUpgrade).toBeNull();
    const minCost = [...sim.staffingCurve].sort(
      (a, b) => a.netDailyEconomicCostVnd - b.netDailyEconomicCostVnd
    )[0];
    expect(sim.optimalBaristaCount).toBe(minCost.baristaCount);
  });

  it('models 08:45 peak wave higher than 08:00 and 10:00 shoulders on Rush-Hour timeline', () => {
    const sim = simulateKitchenQueue({
      ordersPerHour: 80,
      baristaCount: 2,
      kitchenCookCount: 2,
    });

    const openSlot = sim.rushHourTimeline[0]; // 08:00
    const peakSlot = sim.rushHourTimeline[3]; // 08:45 (1.24x)
    const closeSlot = sim.rushHourTimeline[8]; // 10:00

    expect(peakSlot.slotLabel).toBe('08:45');
    expect(peakSlot.currentWaitMinutes).toBeGreaterThan(openSlot.currentWaitMinutes);
    expect(peakSlot.currentWaitMinutes).toBeGreaterThan(closeSlot.currentWaitMinutes);
    expect(peakSlot.plusOneBaristaWaitMinutes).toBeLessThan(peakSlot.currentWaitMinutes);
  });

  it('clamps extreme out-of-bounds slider values safely to documented domain limits', () => {
    const low = simulateKitchenQueue({
      ordersPerHour: 5,
      baristaCount: 0,
      kitchenCookCount: -2,
    });
    const high = simulateKitchenQueue({
      ordersPerHour: 999,
      baristaCount: 12,
      kitchenCookCount: 9,
    });

    expect(low.ordersPerHour).toBe(20);
    expect(low.baristaCount).toBe(1);
    expect(low.kitchenCookCount).toBe(1);

    expect(high.ordersPerHour).toBe(140);
    expect(high.baristaCount).toBe(4);
    expect(high.kitchenCookCount).toBe(3);
  });

  it('scales walk-away lost revenue proportionally with average ticket value', () => {
    const standard = simulateKitchenQueue({
      ordersPerHour: 85,
      baristaCount: 2,
      kitchenCookCount: 2,
      avgTicketVnd: 100000,
    });
    const premium = simulateKitchenQueue({
      ordersPerHour: 85,
      baristaCount: 2,
      kitchenCookCount: 2,
      avgTicketVnd: 200000,
    });

    expect(premium.estimatedWalkAwayLostRevenueVndPerDay).toBeCloseTo(
      standard.estimatedWalkAwayLostRevenueVndPerDay * 2,
      -4
    );
  });
});
