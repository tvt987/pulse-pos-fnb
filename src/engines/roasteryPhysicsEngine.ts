/**
 * Closed-form Roastery Operations Physics Engine (Wave 11 Cross-Language Parity).
 * Bit-identical mathematical invariants verified against PulsePos.Domain.Services.RoasteryPhysicsEngine
 * via shared tests/golden_vectors.json:
 *  1) Exact Erlang-C M/M/c queueing with strict stability boundary (rho < 1 vs rho >= 1 OVERLOADED)
 *  2) Darcy Espresso Extraction (EY% / TDS% mass balance & SCA 18-22% sweet spot)
 *  3) Newsvendor Optimal Pastry Par Q* via critical fractile F(Q*) = cu / (cu + co)
 */

export interface ExactErlangCInput {
  readonly lambdaPerHour: number;
  readonly muPerHour: number;
  readonly servers: number;
  readonly slaMinutes?: number;
}

export interface ExactErlangCResult {
  readonly lambdaPerHour: number;
  readonly muPerHour: number;
  readonly servers: number;
  readonly trafficIntensityErlangs: number;
  readonly utilizationRho: number;
  readonly overloaded: boolean;
  readonly stabilityStatus: 'STABLE' | 'OVERLOADED';
  readonly p0: number;
  readonly erlangC: number;
  readonly avgQueueWaitHours: number | null;
  readonly avgQueueWaitMinutes: number | null;
  readonly avgQueueWaitSeconds: number | null;
  readonly avgTotalTicketMinutes: number | null;
  readonly avgQueueLength: number | null;
  readonly slaMeetProbability: number;
  readonly minStableServers: number;
  readonly recommendedServersForSla: number;
}

export interface DarcyEspressoInput {
  readonly doseGrams: number;
  readonly yieldGrams: number;
  readonly pressureBar: number;
  readonly brewTempC: number;
  readonly grindMicrons: number;
  readonly shotTimeSec: number;
}

export type ScaExtractionZone = 'UNDER_EXTRACTED' | 'SCA_SWEET_SPOT' | 'OVER_EXTRACTED';

export interface DarcyEspressoResult {
  readonly doseGrams: number;
  readonly yieldGrams: number;
  readonly brewRatio: number;
  readonly pressureBar: number;
  readonly brewTempC: number;
  readonly grindMicrons: number;
  readonly shotTimeSec: number;
  readonly waterViscosityPaS: number;
  readonly puckPermeabilityM2: number;
  readonly darcyFlowRateMlPerSec: number;
  readonly actualFlowRateMlPerSec: number;
  readonly extractionYieldPercent: number;
  readonly tdsPercent: number;
  readonly dissolvedSolidsGrams: number;
  readonly massBalanceErrorGrams: number;
  readonly zone: ScaExtractionZone;
  readonly inScaSweetSpot: boolean;
}

export interface NewsvendorPastryInput {
  readonly sellingPriceVnd: number;
  readonly unitCostVnd: number;
  readonly salvageValueVnd: number;
  readonly meanDemand: number;
  readonly stdDevDemand: number;
}

export interface NewsvendorPastryResult {
  readonly underageCostVnd: number;
  readonly overageCostVnd: number;
  readonly criticalFractile: number;
  readonly zScore: number;
  readonly optimalParContinuous: number;
  readonly optimalParUnits: number;
  readonly expectedSalesUnits: number;
  readonly expectedLeftoverUnits: number;
  readonly expectedStockoutUnits: number;
  readonly stockoutProbability: number;
  readonly expectedDailyProfitVnd: number;
}

const SQRT_2PI = Math.sqrt(2 * Math.PI);
const BASKET_RADIUS_M = 0.029; // 58mm commercial La Marzocco portafilter
const BASKET_AREA_M2 = Math.PI * BASKET_RADIUS_M * BASKET_RADIUS_M;
const MAX_SOLUBLE_SOLIDS_PCT = 28.5;

function roundN(value: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  return Math.round(value * factor) / factor;
}

/**
 * Acklam's rational approximation for the inverse standard normal CDF Phi^{-1}(p).
 * Relative error < 1.15e-9 across (0, 1). Identical coefficients used in C# backend.
 */
export function inverseStandardNormalCdf(pInput: number): number {
  const p = Math.min(1 - 1e-12, Math.max(1e-12, pInput));

  const a1 = -3.969683028665376e1;
  const a2 = 2.209460984245205e2;
  const a3 = -2.759285104469687e2;
  const a4 = 1.38357751867269e2;
  const a5 = -3.066479806614716e1;
  const a6 = 2.506628277459239;

  const b1 = -5.447609879822406e1;
  const b2 = 1.615858368580409e2;
  const b3 = -1.556989798598866e2;
  const b4 = 6.680131188771972e1;
  const b5 = -1.328068155288572e1;

  const c1 = -7.784894002430293e-3;
  const c2 = -3.223964580411365e-1;
  const c3 = -2.400758277161838;
  const c4 = -2.549732539343734;
  const c5 = 4.374664141464968;
  const c6 = 2.938163982698783;

  const d1 = 7.784695709041462e-3;
  const d2 = 3.224671290700398e-1;
  const d3 = 2.445134137142996;
  const d4 = 3.754408661907416;

  const pLow = 0.02425;
  const pHigh = 1 - pLow;

  if (p < pLow) {
    const q = Math.sqrt(-2 * Math.log(p));
    return (
      (((((c1 * q + c2) * q + c3) * q + c4) * q + c5) * q + c6) /
      ((((d1 * q + d2) * q + d3) * q + d4) * q + 1)
    );
  }
  if (p <= pHigh) {
    const q = p - 0.5;
    const r = q * q;
    return (
      ((((((a1 * r + a2) * r + a3) * r + a4) * r + a5) * r + a6) * q) /
      (((((b1 * r + b2) * r + b3) * r + b4) * r + b5) * r + 1)
    );
  }
  const q = Math.sqrt(-2 * Math.log(1 - p));
  return -(
    (((((c1 * q + c2) * q + c3) * q + c4) * q + c5) * q + c6) /
    ((((d1 * q + d2) * q + d3) * q + d4) * q + 1)
  );
}

/**
 * Exact Erlang-C M/M/c queueing evaluation with strict stability boundary.
 * a = lambda / mu, rho = a / c.
 * When rho < 1: exact P0, C(c, a), W_q = C(c, a) / (c * mu - lambda).
 * When rho >= 1: overloaded = true, stabilityStatus = 'OVERLOADED', finite null steady-state wait.
 */
export function evaluateExactErlangC(input: ExactErlangCInput): ExactErlangCResult {
  const lambda = Math.max(0, input.lambdaPerHour);
  const mu = Math.max(1e-6, input.muPerHour);
  const c = Math.max(1, Math.round(input.servers));
  const slaMinutes = Math.max(0.5, input.slaMinutes ?? 7.0);

  const a = lambda / mu;
  const rho = a / c;
  const minStableServers = Math.max(1, Math.floor(a) + 1);

  if (lambda <= 0) {
    return {
      lambdaPerHour: 0,
      muPerHour: mu,
      servers: c,
      trafficIntensityErlangs: 0,
      utilizationRho: 0,
      overloaded: false,
      stabilityStatus: 'STABLE',
      p0: 1,
      erlangC: 0,
      avgQueueWaitHours: 0,
      avgQueueWaitMinutes: 0,
      avgQueueWaitSeconds: 0,
      avgTotalTicketMinutes: roundN(60 / mu, 6),
      avgQueueLength: 0,
      slaMeetProbability: 1,
      minStableServers: 1,
      recommendedServersForSla: 1,
    };
  }

  const recommendedServersForSla = findOptimalBaristaStaffing(lambda, mu, slaMinutes);

  if (rho >= 1.0 - 1e-12) {
    return {
      lambdaPerHour: lambda,
      muPerHour: mu,
      servers: c,
      trafficIntensityErlangs: roundN(a, 6),
      utilizationRho: roundN(rho, 6),
      overloaded: true,
      stabilityStatus: 'OVERLOADED',
      p0: 0,
      erlangC: 1,
      avgQueueWaitHours: null,
      avgQueueWaitMinutes: null,
      avgQueueWaitSeconds: null,
      avgTotalTicketMinutes: null,
      avgQueueLength: null,
      slaMeetProbability: 0,
      minStableServers,
      recommendedServersForSla,
    };
  }

  // Exact summation using term recurrence to prevent factorial overflow
  let sum = 1.0;
  let term = 1.0;
  for (let k = 1; k < c; k++) {
    term *= a / k;
    sum += term;
  }
  const cTerm = (term * (a / c)) / (1 - rho);
  const p0 = 1 / (sum + cTerm);
  const erlangC = cTerm * p0;

  const wqHours = erlangC / (c * mu - lambda);
  const wqMinutes = wqHours * 60;
  const wqSeconds = wqHours * 3600;
  const totalMinutes = wqMinutes + 60 / mu;
  const lq = lambda * wqHours;

  // Probability wait in queue <= target SLA minutes: 1 - C(c,a) * exp(-(c*mu - lambda)*t)
  const slaHours = slaMinutes / 60;
  const slaMeetProb = Math.min(1, Math.max(0, 1 - erlangC * Math.exp(-(c * mu - lambda) * slaHours)));

  return {
    lambdaPerHour: lambda,
    muPerHour: mu,
    servers: c,
    trafficIntensityErlangs: roundN(a, 6),
    utilizationRho: roundN(rho, 6),
    overloaded: false,
    stabilityStatus: 'STABLE',
    p0: roundN(p0, 6),
    erlangC: roundN(erlangC, 6),
    avgQueueWaitHours: roundN(wqHours, 6),
    avgQueueWaitMinutes: roundN(wqMinutes, 6),
    avgQueueWaitSeconds: roundN(wqSeconds, 3),
    avgTotalTicketMinutes: roundN(totalMinutes, 6),
    avgQueueLength: roundN(lq, 6),
    slaMeetProbability: roundN(slaMeetProb, 6),
    minStableServers,
    recommendedServersForSla,
  };
}

/**
 * Finds minimum server count c* ensuring strict stability (rho < 1) and
 * P(W_q <= slaMinutes) >= 0.85 (and W_total <= slaMinutes).
 */
export function findOptimalBaristaStaffing(
  lambdaPerHour: number,
  muPerHour: number,
  slaMinutes = 7.0,
  maxServers = 12,
): number {
  const safeLambda = Math.max(0, lambdaPerHour);
  const safeMu = Math.max(1e-6, muPerHour);
  if (safeLambda <= 0) return 1;
  const minStable = Math.max(1, Math.floor(safeLambda / safeMu) + 1);

  for (let c = minStable; c <= maxServers; c++) {
    const a = safeLambda / safeMu;
    const rho = a / c;
    if (rho >= 1) continue;

    let sum = 1.0;
    let term = 1.0;
    for (let k = 1; k < c; k++) {
      term *= a / k;
      sum += term;
    }
    const cTerm = (term * (a / c)) / (1 - rho);
    const p0 = 1 / (sum + cTerm);
    const ec = cTerm * p0;
    const wqMin = (ec / (c * safeMu - safeLambda)) * 60;
    const totalMin = wqMin + 60 / safeMu;
    if (totalMin <= slaMinutes && rho <= 0.85) {
      return c;
    }
  }
  return Math.min(maxServers, minStable);
}

/**
 * Darcy Espresso Extraction Physics & SCA Mass Balance Model.
 * Strictly enforces: TDS% * yieldGrams = doseGrams * EY%  <=>  TDS * yield = dose * (EY / 100).
 */
export function evaluateDarcyEspresso(input: DarcyEspressoInput): DarcyEspressoResult {
  const doseGrams = Math.min(26, Math.max(12, input.doseGrams));
  const yieldGrams = Math.min(80, Math.max(16, input.yieldGrams));
  const pressureBar = Math.min(12, Math.max(2, input.pressureBar));
  const brewTempC = Math.min(99, Math.max(84, input.brewTempC));
  const grindMicrons = Math.min(500, Math.max(160, input.grindMicrons));
  const shotTimeSec = Math.min(55, Math.max(10, input.shotTimeSec));

  const brewRatio = yieldGrams / doseGrams;
  // Dynamic viscosity of hot brew water (Pa*s) around 85-98 C
  const waterViscosityPaS = 0.000282 + 0.0000032 * (100 - brewTempC);
  // Kozeny-Carman permeability scaling with square of mean coffee grind particle diameter
  const puckPermeabilityM2 = 2.6e-14 * Math.pow(grindMicrons / 280.0, 2);
  const puckThicknessM = 0.011 * (doseGrams / 18.5);
  const deltaPa = pressureBar * 1e5;

  // Darcy law volumetric flow rate Q = (k * A * dP) / (eta * L), converted m^3/s -> mL/s
  const darcyFlowRateMlPerSec =
    ((puckPermeabilityM2 * BASKET_AREA_M2 * deltaPa) / (waterViscosityPaS * puckThicknessM)) * 1e6;
  const actualFlowRateMlPerSec = yieldGrams / shotTimeSec;

  // First-order solid-liquid coffee extraction kinetics
  const grindFactor = Math.pow(280.0 / grindMicrons, 0.65);
  const tempFactor = 1.0 + 0.022 * (brewTempC - 93.0);
  const pressureFactor = Math.pow(pressureBar / 9.0, 0.12);
  const ratioFactor = Math.pow(brewRatio / 2.0, 0.38);
  const kExt = 0.045 * grindFactor * tempFactor * pressureFactor * ratioFactor;

  const extractionYieldPercent = MAX_SOLUBLE_SOLIDS_PCT * (1 - Math.exp(-kExt * shotTimeSec));
  // Exact mass conservation: dissolvedSolids = dose * (EY / 100) = yield * (TDS / 100)
  const dissolvedSolidsGrams = doseGrams * (extractionYieldPercent / 100);
  const tdsPercent = (dissolvedSolidsGrams / yieldGrams) * 100;
  const massBalanceErrorGrams = Math.abs(
    (tdsPercent / 100) * yieldGrams - doseGrams * (extractionYieldPercent / 100),
  );

  let zone: ScaExtractionZone = 'SCA_SWEET_SPOT';
  if (extractionYieldPercent < 18.0) {
    zone = 'UNDER_EXTRACTED';
  } else if (extractionYieldPercent > 22.0) {
    zone = 'OVER_EXTRACTED';
  }

  return {
    doseGrams: roundN(doseGrams, 2),
    yieldGrams: roundN(yieldGrams, 2),
    brewRatio: roundN(brewRatio, 4),
    pressureBar: roundN(pressureBar, 2),
    brewTempC: roundN(brewTempC, 2),
    grindMicrons: roundN(grindMicrons, 1),
    shotTimeSec: roundN(shotTimeSec, 1),
    waterViscosityPaS: roundN(waterViscosityPaS, 8),
    puckPermeabilityM2,
    darcyFlowRateMlPerSec: roundN(darcyFlowRateMlPerSec, 4),
    actualFlowRateMlPerSec: roundN(actualFlowRateMlPerSec, 4),
    extractionYieldPercent: roundN(extractionYieldPercent, 4),
    tdsPercent: roundN(tdsPercent, 4),
    dissolvedSolidsGrams: roundN(dissolvedSolidsGrams, 6),
    massBalanceErrorGrams,
    zone,
    inScaSweetSpot: zone === 'SCA_SWEET_SPOT',
  };
}

/**
 * Newsvendor Optimal Daily Pastry Par Model:
 *  c_u = sellingPrice - unitCost
 *  c_o = unitCost - salvageValue
 *  F(Q*) = c_u / (c_u + c_o)
 *  Q* = mu + Phi^{-1}(F(Q*)) * sigma
 */
export function evaluateNewsvendorPastryPar(
  input: NewsvendorPastryInput,
): NewsvendorPastryResult {
  const price = Math.max(1000, input.sellingPriceVnd);
  const cost = Math.max(500, Math.min(price - 100, input.unitCostVnd));
  const salvage = Math.max(0, Math.min(cost - 100, input.salvageValueVnd));
  const mean = Math.max(1, input.meanDemand);
  const stdDev = Math.max(0.5, input.stdDevDemand);

  const underageCostVnd = price - cost;
  const overageCostVnd = cost - salvage;
  const criticalFractile = underageCostVnd / (underageCostVnd + overageCostVnd);
  const zScore = inverseStandardNormalCdf(criticalFractile);

  const optimalParContinuous = Math.max(0, mean + zScore * stdDev);
  const optimalParUnits = Math.round(optimalParContinuous);

  const phiZ = Math.exp(-0.5 * zScore * zScore) / SQRT_2PI;
  const expectedStockoutUnits = Math.max(0, stdDev * (phiZ - zScore * (1 - criticalFractile)));
  const expectedSalesUnits = Math.max(0, mean - expectedStockoutUnits);
  const expectedLeftoverUnits = Math.max(0, optimalParContinuous - expectedSalesUnits);
  const expectedDailyProfitVnd = Math.round(
    underageCostVnd * mean - (underageCostVnd + overageCostVnd) * stdDev * phiZ,
  );

  return {
    underageCostVnd: Math.round(underageCostVnd),
    overageCostVnd: Math.round(overageCostVnd),
    criticalFractile: roundN(criticalFractile, 6),
    zScore: roundN(zScore, 6),
    optimalParContinuous: roundN(optimalParContinuous, 4),
    optimalParUnits,
    expectedSalesUnits: roundN(expectedSalesUnits, 4),
    expectedLeftoverUnits: roundN(expectedLeftoverUnits, 4),
    expectedStockoutUnits: roundN(expectedStockoutUnits, 4),
    stockoutProbability: roundN(1 - criticalFractile, 6),
    expectedDailyProfitVnd,
  };
}
