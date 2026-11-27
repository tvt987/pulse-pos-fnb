export const MIN_DEMAND_ORDERS_PER_HOUR = 20;
export const MAX_DEMAND_ORDERS_PER_HOUR = 140;
export const MIN_BARISTA_COUNT = 1;
export const MAX_BARISTA_COUNT = 4;
export const MIN_KITCHEN_COOK_COUNT = 1;
export const MAX_KITCHEN_COOK_COUNT = 3;

export const BARISTA_SERVICE_RATE_PER_HOUR = 36; // La Marzocco 2-group throughput per barista
export const KITCHEN_SERVICE_RATE_PER_HOUR = 30; // Oven + brunch plating throughput per cook
export const BARISTA_ORDER_SHARE = 0.92;
export const KITCHEN_ORDER_SHARE = 0.55;
export const DEFAULT_SLA_THRESHOLD_MINUTES = 7;
export const DEFAULT_AVG_TICKET_VND = 118000;
export const DEFAULT_BARISTA_SHIFT_COST_VND = 300000;
export const DEFAULT_COOK_SHIFT_COST_VND = 280000;
export const PEAK_EQUIVALENT_HOURS_PER_DAY = 2.4;

export interface MorningRushWaveSlot {
  label: string;
  multiplier: number;
}

export const MORNING_RUSH_WAVE: readonly MorningRushWaveSlot[] = [
  { label: '08:00', multiplier: 0.72 },
  { label: '08:15', multiplier: 0.92 },
  { label: '08:30', multiplier: 1.12 },
  { label: '08:45', multiplier: 1.24 },
  { label: '09:00', multiplier: 1.18 },
  { label: '09:15', multiplier: 1.06 },
  { label: '09:30', multiplier: 0.96 },
  { label: '09:45', multiplier: 0.88 },
  { label: '10:00', multiplier: 0.78 },
];

export interface StationQueueMetrics {
  station: 'barista' | 'kitchen';
  serverCount: number;
  arrivalRatePerHour: number;
  serviceRatePerServerPerHour: number;
  utilizationPercent: number;
  delayProbabilityPercent: number;
  avgQueueWaitMinutes: number;
  avgTotalTicketMinutes: number;
  slaBreachRatePercent: number;
  avgQueueLength: number;
}

export interface StaffingScenarioPoint {
  baristaCount: number;
  baristaUtilizationPercent: number;
  avgTicketWaitMinutes: number;
  slaBreachRatePercent: number;
  walkAwayLostRevenueVndPerDay: number;
  dailyBaristaLaborCostVnd: number;
  netDailyEconomicCostVnd: number;
}

export interface RushHourSlotPoint {
  slotLabel: string;
  demandMultiplier: number;
  ordersPerHour: number;
  currentBacklogTickets: number;
  currentWaitMinutes: number;
  plusOneBaristaBacklogTickets: number;
  plusOneBaristaWaitMinutes: number;
}

export interface MarginalBaristaRoi {
  fromBaristas: number;
  toBaristas: number;
  waitTimeReductionMinutes: number;
  slaBreachReductionPoints: number;
  recoveredRevenueVndPerDay: number;
  incrementalShiftCostVnd: number;
  netDailyProfitGainVnd: number;
  dailyRoiPercent: number;
  paybackRushMinutes: number;
  isRecommended: boolean;
}

export interface QueueSimulationInput {
  ordersPerHour: number;
  baristaCount: number;
  kitchenCookCount: number;
  avgTicketVnd?: number;
  slaThresholdMinutes?: number;
  baristaShiftCostVnd?: number;
}

export interface QueueSimulationReport {
  ordersPerHour: number;
  baristaCount: number;
  kitchenCookCount: number;
  slaThresholdMinutes: number;
  baristaStation: StationQueueMetrics;
  kitchenStation: StationQueueMetrics;
  peakUtilizationPercent: number;
  bottleneckStation: 'barista' | 'kitchen';
  avgTicketWaitMinutes: number;
  slaBreachRatePercent: number;
  estimatedWalkAwayRatePercent: number;
  estimatedWalkAwayLostRevenueVndPerDay: number;
  optimalBaristaCount: number;
  optimalKitchenCookCount: number;
  nextBaristaUpgrade: MarginalBaristaRoi | null;
  staffingCurve: StaffingScenarioPoint[];
  rushHourTimeline: RushHourSlotPoint[];
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function clampInt(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, Math.round(val)));
}

function computeSteadyStateErlangC(
  rho: number,
  c: number,
  mu: number,
  slaMinutes: number
): { ec: number; wqMinutes: number; slaBreachProb: number } {
  const a = rho * c;
  let sum = 0;
  let fact = 1;

  for (let k = 0; k < c; k++) {
    if (k > 1) fact *= k;
    sum += Math.pow(a, k) / fact;
  }

  const cFact = fact * c;
  const lastTerm = Math.pow(a, c) / (cFact * (1 - rho));
  const p0 = 1 / (sum + lastTerm);
  const ec = lastTerm * p0;

  const wqMinutes = (ec / (c * mu * (1 - rho))) * 60;
  const tHours = slaMinutes / 60;
  const diff = c - 1 - a;

  const rawExceed =
    Math.abs(diff) < 1e-6
      ? Math.exp(-mu * tHours) * (1 + ec * mu * tHours)
      : Math.exp(-mu * tHours) * (1 + (ec * (1 - Math.exp(-mu * tHours * diff))) / diff);

  return {
    ec,
    wqMinutes,
    slaBreachProb: Math.max(0, Math.min(0.995, rawExceed)),
  };
}

/**
 * Exact M/M/c Erlang-C station queueing model with smooth finite-horizon 2-hour rush
 * transient backlog extension beyond 92% utilization (strictly monotonic, zero NaN/Infinity).
 */
export function calculateErlangCStation(
  station: 'barista' | 'kitchen',
  arrivalRatePerHour: number,
  serverCount: number,
  serviceRatePerServerPerHour: number,
  slaThresholdMinutes = DEFAULT_SLA_THRESHOLD_MINUTES
): StationQueueMetrics {
  const safeServers = Math.max(1, Math.round(serverCount));
  const capacity = safeServers * serviceRatePerServerPerHour;
  const serviceMinutes = 60 / serviceRatePerServerPerHour;

  if (arrivalRatePerHour <= 0) {
    return {
      station,
      serverCount: safeServers,
      arrivalRatePerHour: 0,
      serviceRatePerServerPerHour,
      utilizationPercent: 0,
      delayProbabilityPercent: 0,
      avgQueueWaitMinutes: 0,
      avgTotalTicketMinutes: round2(serviceMinutes),
      slaBreachRatePercent: 0,
      avgQueueLength: 0,
    };
  }

  const rho = arrivalRatePerHour / capacity;
  let ec: number;
  let wqMin: number;
  let pExceed: number;

  if (rho < 0.92) {
    const steady = computeSteadyStateErlangC(
      rho,
      safeServers,
      serviceRatePerServerPerHour,
      slaThresholdMinutes
    );
    ec = steady.ec;
    wqMin = steady.wqMinutes;
    pExceed = steady.slaBreachProb;
  } else {
    const edge = computeSteadyStateErlangC(
      0.92,
      safeServers,
      serviceRatePerServerPerHour,
      slaThresholdMinutes
    );
    const over = rho - 0.92;
    wqMin = edge.wqMinutes + 14 * Math.log(1 + over * 3.8) + over * 4.5;
    ec = Math.min(0.999, edge.ec + (1 - edge.ec) * (1 - Math.exp(-over * 6)));

    const wEdge = edge.wqMinutes + serviceMinutes;
    const wCur = wqMin + serviceMinutes;
    pExceed = 1 - (1 - edge.slaBreachProb) * Math.exp(-(wCur - wEdge) / 6.5);
    pExceed = Math.max(edge.slaBreachProb, Math.min(0.995, pExceed));
  }

  const totalWaitMin = wqMin + serviceMinutes;
  const queueLength = (arrivalRatePerHour / 60) * wqMin;

  return {
    station,
    serverCount: safeServers,
    arrivalRatePerHour: round1(arrivalRatePerHour),
    serviceRatePerServerPerHour,
    utilizationPercent: round1(rho * 100),
    delayProbabilityPercent: round1(ec * 100),
    avgQueueWaitMinutes: round2(wqMin),
    avgTotalTicketMinutes: round2(totalWaitMin),
    slaBreachRatePercent: round1(pExceed * 100),
    avgQueueLength: round1(queueLength),
  };
}

interface ComboEval {
  barista: StationQueueMetrics;
  kitchen: StationQueueMetrics;
  avgTicketWaitMinutes: number;
  slaBreachRatePercent: number;
  walkAwayRatePercent: number;
  lostRevenueVndPerDay: number;
}

function evaluateStationCombo(
  ordersPerHour: number,
  baristas: number,
  cooks: number,
  slaMinutes: number,
  avgTicketVnd: number
): ComboEval {
  const barista = calculateErlangCStation(
    'barista',
    ordersPerHour * BARISTA_ORDER_SHARE,
    baristas,
    BARISTA_SERVICE_RATE_PER_HOUR,
    slaMinutes
  );
  const kitchen = calculateErlangCStation(
    'kitchen',
    ordersPerHour * KITCHEN_ORDER_SHARE,
    cooks,
    KITCHEN_SERVICE_RATE_PER_HOUR,
    slaMinutes
  );

  // 45% drink-only, 8% food-only, 47% drink + bakery/brunch combo orders
  const comboWait =
    Math.max(barista.avgTotalTicketMinutes, kitchen.avgTotalTicketMinutes) +
    0.12 * Math.min(barista.avgTotalTicketMinutes, kitchen.avgTotalTicketMinutes);

  const avgWait =
    0.45 * barista.avgTotalTicketMinutes +
    0.08 * kitchen.avgTotalTicketMinutes +
    0.47 * comboWait;

  const pb = barista.slaBreachRatePercent / 100;
  const pk = kitchen.slaBreachRatePercent / 100;
  const comboBreach = 1 - (1 - pb) * (1 - pk);
  const slaBreachPct = (0.45 * pb + 0.08 * pk + 0.47 * comboBreach) * 100;

  const rawWalkPressure =
    (slaBreachPct / 100) * 0.36 + Math.max(0, avgWait - 5.5) * 0.016;
  const walkAwayRate = 0.55 * (1 - Math.exp(-rawWalkPressure / 0.38));

  const peakOrdersPerDay = ordersPerHour * PEAK_EQUIVALENT_HOURS_PER_DAY;
  const lostRevenueVndPerDay =
    Math.round((peakOrdersPerDay * walkAwayRate * avgTicketVnd) / 1000) * 1000;

  return {
    barista,
    kitchen,
    avgTicketWaitMinutes: round2(avgWait),
    slaBreachRatePercent: round1(slaBreachPct),
    walkAwayRatePercent: round1(walkAwayRate * 100),
    lostRevenueVndPerDay,
  };
}

/**
 * Simulates Morning Rush (08:00-10:00) Espresso Bar + Kitchen M/M/c queueing bottlenecks,
 * walk-away revenue loss, optimal staffing headcount, and marginal +1 Barista ROI payback.
 */
export function simulateKitchenQueue(input: QueueSimulationInput): QueueSimulationReport {
  const ordersPerHour = clampInt(
    input.ordersPerHour,
    MIN_DEMAND_ORDERS_PER_HOUR,
    MAX_DEMAND_ORDERS_PER_HOUR
  );
  const baristaCount = clampInt(input.baristaCount, MIN_BARISTA_COUNT, MAX_BARISTA_COUNT);
  const kitchenCookCount = clampInt(
    input.kitchenCookCount,
    MIN_KITCHEN_COOK_COUNT,
    MAX_KITCHEN_COOK_COUNT
  );
  const slaMinutes = input.slaThresholdMinutes ?? DEFAULT_SLA_THRESHOLD_MINUTES;
  const avgTicketVnd = input.avgTicketVnd ?? DEFAULT_AVG_TICKET_VND;
  const shiftCostVnd = input.baristaShiftCostVnd ?? DEFAULT_BARISTA_SHIFT_COST_VND;

  const current = evaluateStationCombo(
    ordersPerHour,
    baristaCount,
    kitchenCookCount,
    slaMinutes,
    avgTicketVnd
  );

  // Staff-Shift ROI Curve across 1..4 Baristas
  const staffingCurve: StaffingScenarioPoint[] = [];
  for (let b = MIN_BARISTA_COUNT; b <= MAX_BARISTA_COUNT; b++) {
    const ev = evaluateStationCombo(
      ordersPerHour,
      b,
      kitchenCookCount,
      slaMinutes,
      avgTicketVnd
    );
    const labor = b * shiftCostVnd;
    staffingCurve.push({
      baristaCount: b,
      baristaUtilizationPercent: ev.barista.utilizationPercent,
      avgTicketWaitMinutes: ev.avgTicketWaitMinutes,
      slaBreachRatePercent: ev.slaBreachRatePercent,
      walkAwayLostRevenueVndPerDay: ev.lostRevenueVndPerDay,
      dailyBaristaLaborCostVnd: labor,
      netDailyEconomicCostVnd: ev.lostRevenueVndPerDay + labor,
    });
  }

  const optimalBaristaPoint = [...staffingCurve].sort(
    (a, b) =>
      a.netDailyEconomicCostVnd - b.netDailyEconomicCostVnd ||
      a.baristaCount - b.baristaCount
  )[0];
  const optimalBaristaCount = optimalBaristaPoint.baristaCount;

  // Optimal kitchen cooks minimizing combined loss + cook shift cost
  let optimalKitchenCookCount = MIN_KITCHEN_COOK_COUNT;
  let bestCookEconomicCost = Number.POSITIVE_INFINITY;
  for (let c = MIN_KITCHEN_COOK_COUNT; c <= MAX_KITCHEN_COOK_COUNT; c++) {
    const ev = evaluateStationCombo(
      ordersPerHour,
      optimalBaristaCount,
      c,
      slaMinutes,
      avgTicketVnd
    );
    const economicCost = ev.lostRevenueVndPerDay + c * DEFAULT_COOK_SHIFT_COST_VND;
    if (economicCost < bestCookEconomicCost) {
      bestCookEconomicCost = economicCost;
      optimalKitchenCookCount = c;
    }
  }

  // Marginal +1 Peak-Hour Barista ROI
  let nextBaristaUpgrade: MarginalBaristaRoi | null = null;
  if (baristaCount < MAX_BARISTA_COUNT) {
    const curPt = staffingCurve[baristaCount - 1];
    const nextPt = staffingCurve[baristaCount];
    const recovered = Math.max(
      0,
      curPt.walkAwayLostRevenueVndPerDay - nextPt.walkAwayLostRevenueVndPerDay
    );
    const netGain = recovered - shiftCostVnd;
    const dailyRoiPercent = shiftCostVnd > 0 ? round1((netGain * 100) / shiftCostVnd) : 0;
    const paybackRushMinutes =
      recovered > 0 ? round1(Math.min(120, (shiftCostVnd / recovered) * 120)) : 120;

    nextBaristaUpgrade = {
      fromBaristas: baristaCount,
      toBaristas: baristaCount + 1,
      waitTimeReductionMinutes: round2(
        Math.max(0, curPt.avgTicketWaitMinutes - nextPt.avgTicketWaitMinutes)
      ),
      slaBreachReductionPoints: round1(
        Math.max(0, curPt.slaBreachRatePercent - nextPt.slaBreachRatePercent)
      ),
      recoveredRevenueVndPerDay: recovered,
      incrementalShiftCostVnd: shiftCostVnd,
      netDailyProfitGainVnd: netGain,
      dailyRoiPercent,
      paybackRushMinutes,
      isRecommended: netGain > 0,
    };
  }

  // 08:00-10:00 Morning Rush 15-minute Backlog Curve (Current vs +1 Barista)
  const plusOneBaristas = Math.min(MAX_BARISTA_COUNT, baristaCount + 1);
  const rushHourTimeline: RushHourSlotPoint[] = MORNING_RUSH_WAVE.map((slot) => {
    const slotDemand = ordersPerHour * slot.multiplier;
    const curSlot = evaluateStationCombo(
      slotDemand,
      baristaCount,
      kitchenCookCount,
      slaMinutes,
      avgTicketVnd
    );
    const plusSlot = evaluateStationCombo(
      slotDemand,
      plusOneBaristas,
      kitchenCookCount,
      slaMinutes,
      avgTicketVnd
    );

    return {
      slotLabel: slot.label,
      demandMultiplier: slot.multiplier,
      ordersPerHour: round1(slotDemand),
      currentBacklogTickets: round1(
        curSlot.barista.avgQueueLength + curSlot.kitchen.avgQueueLength
      ),
      currentWaitMinutes: curSlot.avgTicketWaitMinutes,
      plusOneBaristaBacklogTickets: round1(
        plusSlot.barista.avgQueueLength + plusSlot.kitchen.avgQueueLength
      ),
      plusOneBaristaWaitMinutes: plusSlot.avgTicketWaitMinutes,
    };
  });

  const bottleneckStation: 'barista' | 'kitchen' =
    current.barista.utilizationPercent >= current.kitchen.utilizationPercent
      ? 'barista'
      : 'kitchen';

  return {
    ordersPerHour,
    baristaCount,
    kitchenCookCount,
    slaThresholdMinutes: slaMinutes,
    baristaStation: current.barista,
    kitchenStation: current.kitchen,
    peakUtilizationPercent: Math.max(
      current.barista.utilizationPercent,
      current.kitchen.utilizationPercent
    ),
    bottleneckStation,
    avgTicketWaitMinutes: current.avgTicketWaitMinutes,
    slaBreachRatePercent: current.slaBreachRatePercent,
    estimatedWalkAwayRatePercent: current.walkAwayRatePercent,
    estimatedWalkAwayLostRevenueVndPerDay: current.lostRevenueVndPerDay,
    optimalBaristaCount,
    optimalKitchenCookCount,
    nextBaristaUpgrade,
    staffingCurve,
    rushHourTimeline,
  };
}
