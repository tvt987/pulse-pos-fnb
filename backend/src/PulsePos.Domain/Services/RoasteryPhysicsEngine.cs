using PulsePos.Domain.Models;

namespace PulsePos.Domain.Services;

/// <summary>
/// Closed-form Roastery Operations Physics Engine (Wave 11 Cross-Language Parity).
/// Matches src/engines/roasteryPhysicsEngine.ts bit-for-bit against tests/golden_vectors.json:
///  1) Exact Erlang-C M/M/c with strict stability boundary (rho &lt; 1 vs rho &gt;= 1 OVERLOADED)
///  2) Darcy Espresso Extraction (EY% / TDS% mass balance &amp; SCA 18-22% zone)
///  3) Newsvendor Optimal Pastry Par Q* via critical fractile F(Q*) = cu / (cu + co)
/// </summary>
public static class RoasteryPhysicsEngine
{
    private static readonly double Sqrt2Pi = Math.Sqrt(2.0 * Math.PI);
    private const double BasketRadiusM = 0.029;
    private static readonly double BasketAreaM2 = Math.PI * BasketRadiusM * BasketRadiusM;
    private const double MaxSolubleSolidsPct = 28.5;

    private static double RoundN(double value, int decimals)
    {
        double factor = Math.Pow(10.0, decimals);
        return Math.Round(value * factor, MidpointRounding.AwayFromZero) / factor;
    }

    public static double InverseStandardNormalCdf(double pInput)
    {
        double p = Math.Min(1.0 - 1e-12, Math.Max(1e-12, pInput));

        const double a1 = -3.969683028665376e1;
        const double a2 = 2.209460984245205e2;
        const double a3 = -2.759285104469687e2;
        const double a4 = 1.38357751867269e2;
        const double a5 = -3.066479806614716e1;
        const double a6 = 2.506628277459239;

        const double b1 = -5.447609879822406e1;
        const double b2 = 1.615858368580409e2;
        const double b3 = -1.556989798598866e2;
        const double b4 = 6.680131188771972e1;
        const double b5 = -1.328068155288572e1;

        const double c1 = -7.784894002430293e-3;
        const double c2 = -3.223964580411365e-1;
        const double c3 = -2.400758277161838;
        const double c4 = -2.549732539343734;
        const double c5 = 4.374664141464968;
        const double c6 = 2.938163982698783;

        const double d1 = 7.784695709041462e-3;
        const double d2 = 3.224671290700398e-1;
        const double d3 = 2.445134137142996;
        const double d4 = 3.754408661907416;

        const double pLow = 0.02425;
        const double pHigh = 1.0 - pLow;

        if (p < pLow)
        {
            double q = Math.Sqrt(-2.0 * Math.Log(p));
            return (((((c1 * q + c2) * q + c3) * q + c4) * q + c5) * q + c6) /
                   ((((d1 * q + d2) * q + d3) * q + d4) * q + 1.0);
        }

        if (p <= pHigh)
        {
            double q = p - 0.5;
            double r = q * q;
            return (((((a1 * r + a2) * r + a3) * r + a4) * r + a5) * r + a6) * q /
                   (((((b1 * r + b2) * r + b3) * r + b4) * r + b5) * r + 1.0);
        }

        double qh = Math.Sqrt(-2.0 * Math.Log(1.0 - p));
        return -(((((c1 * qh + c2) * qh + c3) * qh + c4) * qh + c5) * qh + c6) /
               ((((d1 * qh + d2) * qh + d3) * qh + d4) * qh + 1.0);
    }

    public static ExactErlangCResult EvaluateExactErlangC(ExactErlangCRequest request)
    {
        double lambda = Math.Max(0.0, request.LambdaPerHour);
        double mu = Math.Max(1e-6, request.MuPerHour);
        int c = Math.Max(1, request.Servers);
        double slaMinutes = Math.Max(0.5, request.SlaMinutes > 0 ? request.SlaMinutes : 7.0);

        double a = lambda / mu;
        double rho = a / c;
        int minStableServers = Math.Max(1, (int)Math.Floor(a) + 1);

        if (lambda <= 0.0)
        {
            return new ExactErlangCResult(
                LambdaPerHour: 0.0,
                MuPerHour: mu,
                Servers: c,
                TrafficIntensityErlangs: 0.0,
                UtilizationRho: 0.0,
                Overloaded: false,
                StabilityStatus: "STABLE",
                P0: 1.0,
                ErlangC: 0.0,
                AvgQueueWaitHours: 0.0,
                AvgQueueWaitMinutes: 0.0,
                AvgQueueWaitSeconds: 0.0,
                AvgTotalTicketMinutes: RoundN(60.0 / mu, 6),
                AvgQueueLength: 0.0,
                SlaMeetProbability: 1.0,
                MinStableServers: 1,
                RecommendedServersForSla: 1);
        }

        int recommended = FindOptimalBaristaStaffing(lambda, mu, slaMinutes);

        if (rho >= 1.0 - 1e-12)
        {
            return new ExactErlangCResult(
                LambdaPerHour: lambda,
                MuPerHour: mu,
                Servers: c,
                TrafficIntensityErlangs: RoundN(a, 6),
                UtilizationRho: RoundN(rho, 6),
                Overloaded: true,
                StabilityStatus: "OVERLOADED",
                P0: 0.0,
                ErlangC: 1.0,
                AvgQueueWaitHours: null,
                AvgQueueWaitMinutes: null,
                AvgQueueWaitSeconds: null,
                AvgTotalTicketMinutes: null,
                AvgQueueLength: null,
                SlaMeetProbability: 0.0,
                MinStableServers: minStableServers,
                RecommendedServersForSla: recommended);
        }

        double sum = 1.0;
        double term = 1.0;
        for (int k = 1; k < c; k++)
        {
            term *= a / k;
            sum += term;
        }

        double cTerm = (term * (a / c)) / (1.0 - rho);
        double p0 = 1.0 / (sum + cTerm);
        double erlangC = cTerm * p0;

        double wqHours = erlangC / ((c * mu) - lambda);
        double wqMinutes = wqHours * 60.0;
        double wqSeconds = wqHours * 3600.0;
        double totalMinutes = wqMinutes + (60.0 / mu);
        double lq = lambda * wqHours;

        double slaHours = slaMinutes / 60.0;
        double slaMeetProb = Math.Clamp(1.0 - (erlangC * Math.Exp(-((c * mu) - lambda) * slaHours)), 0.0, 1.0);

        return new ExactErlangCResult(
            LambdaPerHour: lambda,
            MuPerHour: mu,
            Servers: c,
            TrafficIntensityErlangs: RoundN(a, 6),
            UtilizationRho: RoundN(rho, 6),
            Overloaded: false,
            StabilityStatus: "STABLE",
            P0: RoundN(p0, 6),
            ErlangC: RoundN(erlangC, 6),
            AvgQueueWaitHours: RoundN(wqHours, 6),
            AvgQueueWaitMinutes: RoundN(wqMinutes, 6),
            AvgQueueWaitSeconds: RoundN(wqSeconds, 3),
            AvgTotalTicketMinutes: RoundN(totalMinutes, 6),
            AvgQueueLength: RoundN(lq, 6),
            SlaMeetProbability: RoundN(slaMeetProb, 6),
            MinStableServers: minStableServers,
            RecommendedServersForSla: recommended);
    }

    public static int FindOptimalBaristaStaffing(
        double lambdaPerHour,
        double muPerHour,
        double slaMinutes = 7.0,
        int maxServers = 12)
    {
        double safeLambda = Math.Max(0.0, lambdaPerHour);
        double safeMu = Math.Max(1e-6, muPerHour);
        if (safeLambda <= 0.0) return 1;

        int minStable = Math.Max(1, (int)Math.Floor(safeLambda / safeMu) + 1);
        for (int c = minStable; c <= maxServers; c++)
        {
            double a = safeLambda / safeMu;
            double rho = a / c;
            if (rho >= 1.0) continue;

            double sum = 1.0;
            double term = 1.0;
            for (int k = 1; k < c; k++)
            {
                term *= a / k;
                sum += term;
            }
            double cTerm = (term * (a / c)) / (1.0 - rho);
            double p0 = 1.0 / (sum + cTerm);
            double ec = cTerm * p0;
            double wqMin = (ec / ((c * safeMu) - safeLambda)) * 60.0;
            double totalMin = wqMin + (60.0 / safeMu);
            if (totalMin <= slaMinutes && rho <= 0.85)
            {
                return c;
            }
        }

        return Math.Min(maxServers, minStable);
    }

    public static DarcyEspressoResult EvaluateDarcyEspresso(DarcyEspressoRequest request)
    {
        double doseGrams = Math.Clamp(request.DoseGrams, 12.0, 26.0);
        double yieldGrams = Math.Clamp(request.YieldGrams, 16.0, 80.0);
        double pressureBar = Math.Clamp(request.PressureBar, 2.0, 12.0);
        double brewTempC = Math.Clamp(request.BrewTempC, 84.0, 99.0);
        double grindMicrons = Math.Clamp(request.GrindMicrons, 160.0, 500.0);
        double shotTimeSec = Math.Clamp(request.ShotTimeSec, 10.0, 55.0);

        double brewRatio = yieldGrams / doseGrams;
        double waterViscosityPaS = 0.000282 + (0.0000032 * (100.0 - brewTempC));
        double puckPermeabilityM2 = 2.6e-14 * Math.Pow(grindMicrons / 280.0, 2.0);
        double puckThicknessM = 0.011 * (doseGrams / 18.5);
        double deltaPa = pressureBar * 1e5;

        double darcyFlowRateMlPerSec =
            ((puckPermeabilityM2 * BasketAreaM2 * deltaPa) / (waterViscosityPaS * puckThicknessM)) * 1e6;
        double actualFlowRateMlPerSec = yieldGrams / shotTimeSec;

        double grindFactor = Math.Pow(280.0 / grindMicrons, 0.65);
        double tempFactor = 1.0 + (0.022 * (brewTempC - 93.0));
        double pressureFactor = Math.Pow(pressureBar / 9.0, 0.12);
        double ratioFactor = Math.Pow(brewRatio / 2.0, 0.38);
        double kExt = 0.045 * grindFactor * tempFactor * pressureFactor * ratioFactor;

        double extractionYieldPercent = MaxSolubleSolidsPct * (1.0 - Math.Exp(-kExt * shotTimeSec));
        double dissolvedSolidsGrams = doseGrams * (extractionYieldPercent / 100.0);
        double tdsPercent = (dissolvedSolidsGrams / yieldGrams) * 100.0;
        double massBalanceErrorGrams = Math.Abs(
            ((tdsPercent / 100.0) * yieldGrams) - (doseGrams * (extractionYieldPercent / 100.0)));

        string zone = extractionYieldPercent < 18.0
            ? "UNDER_EXTRACTED"
            : extractionYieldPercent > 22.0
                ? "OVER_EXTRACTED"
                : "SCA_SWEET_SPOT";

        return new DarcyEspressoResult(
            DoseGrams: RoundN(doseGrams, 2),
            YieldGrams: RoundN(yieldGrams, 2),
            BrewRatio: RoundN(brewRatio, 4),
            PressureBar: RoundN(pressureBar, 2),
            BrewTempC: RoundN(brewTempC, 2),
            GrindMicrons: RoundN(grindMicrons, 1),
            ShotTimeSec: RoundN(shotTimeSec, 1),
            WaterViscosityPaS: RoundN(waterViscosityPaS, 8),
            PuckPermeabilityM2: puckPermeabilityM2,
            DarcyFlowRateMlPerSec: RoundN(darcyFlowRateMlPerSec, 4),
            ActualFlowRateMlPerSec: RoundN(actualFlowRateMlPerSec, 4),
            ExtractionYieldPercent: RoundN(extractionYieldPercent, 4),
            TdsPercent: RoundN(tdsPercent, 4),
            DissolvedSolidsGrams: RoundN(dissolvedSolidsGrams, 6),
            MassBalanceErrorGrams: massBalanceErrorGrams,
            Zone: zone,
            InScaSweetSpot: zone == "SCA_SWEET_SPOT");
    }

    public static NewsvendorPastryResult EvaluateNewsvendorPastryPar(NewsvendorPastryRequest request)
    {
        double price = Math.Max(1000.0, request.SellingPriceVnd);
        double cost = Math.Clamp(request.UnitCostVnd, 500.0, price - 100.0);
        double salvage = Math.Clamp(request.SalvageValueVnd, 0.0, cost - 100.0);
        double mean = Math.Max(1.0, request.MeanDemand);
        double stdDev = Math.Max(0.5, request.StdDevDemand);

        double underage = price - cost;
        double overage = cost - salvage;
        double criticalFractile = underage / (underage + overage);
        double zScore = InverseStandardNormalCdf(criticalFractile);

        double optimalParContinuous = Math.Max(0.0, mean + (zScore * stdDev));
        int optimalParUnits = (int)Math.Round(optimalParContinuous, MidpointRounding.AwayFromZero);

        double phiZ = Math.Exp(-0.5 * zScore * zScore) / Sqrt2Pi;
        double expectedStockout = Math.Max(0.0, stdDev * (phiZ - (zScore * (1.0 - criticalFractile))));
        double expectedSales = Math.Max(0.0, mean - expectedStockout);
        double expectedLeftover = Math.Max(0.0, optimalParContinuous - expectedSales);
        long expectedProfit = (long)Math.Round(
            (underage * mean) - ((underage + overage) * stdDev * phiZ),
            MidpointRounding.AwayFromZero);

        return new NewsvendorPastryResult(
            UnderageCostVnd: (long)Math.Round(underage, MidpointRounding.AwayFromZero),
            OverageCostVnd: (long)Math.Round(overage, MidpointRounding.AwayFromZero),
            CriticalFractile: RoundN(criticalFractile, 6),
            ZScore: RoundN(zScore, 6),
            OptimalParContinuous: RoundN(optimalParContinuous, 4),
            OptimalParUnits: optimalParUnits,
            ExpectedSalesUnits: RoundN(expectedSales, 4),
            ExpectedLeftoverUnits: RoundN(expectedLeftover, 4),
            ExpectedStockoutUnits: RoundN(expectedStockout, 4),
            StockoutProbability: RoundN(1.0 - criticalFractile, 6),
            ExpectedDailyProfitVnd: expectedProfit);
    }
}
