namespace PulsePos.Domain.Models;

public sealed record ExactErlangCRequest(
    double LambdaPerHour,
    double MuPerHour,
    int Servers,
    double SlaMinutes = 7.0
);

public sealed record ExactErlangCResult(
    double LambdaPerHour,
    double MuPerHour,
    int Servers,
    double TrafficIntensityErlangs,
    double UtilizationRho,
    bool Overloaded,
    string StabilityStatus,
    double P0,
    double ErlangC,
    double? AvgQueueWaitHours,
    double? AvgQueueWaitMinutes,
    double? AvgQueueWaitSeconds,
    double? AvgTotalTicketMinutes,
    double? AvgQueueLength,
    double SlaMeetProbability,
    int MinStableServers,
    int RecommendedServersForSla
);

public sealed record DarcyEspressoRequest(
    double DoseGrams = 18.5,
    double YieldGrams = 37.0,
    double PressureBar = 9.0,
    double BrewTempC = 93.4,
    double GrindMicrons = 280.0,
    double ShotTimeSec = 28.0
);

public sealed record DarcyEspressoResult(
    double DoseGrams,
    double YieldGrams,
    double BrewRatio,
    double PressureBar,
    double BrewTempC,
    double GrindMicrons,
    double ShotTimeSec,
    double WaterViscosityPaS,
    double PuckPermeabilityM2,
    double DarcyFlowRateMlPerSec,
    double ActualFlowRateMlPerSec,
    double ExtractionYieldPercent,
    double TdsPercent,
    double DissolvedSolidsGrams,
    double MassBalanceErrorGrams,
    string Zone,
    bool InScaSweetSpot
);

public sealed record NewsvendorPastryRequest(
    double SellingPriceVnd = 58_000,
    double UnitCostVnd = 17_500,
    double SalvageValueVnd = 8_000,
    double MeanDemand = 48.0,
    double StdDevDemand = 11.0
);

public sealed record NewsvendorPastryResult(
    long UnderageCostVnd,
    long OverageCostVnd,
    double CriticalFractile,
    double ZScore,
    double OptimalParContinuous,
    int OptimalParUnits,
    double ExpectedSalesUnits,
    double ExpectedLeftoverUnits,
    double ExpectedStockoutUnits,
    double StockoutProbability,
    long ExpectedDailyProfitVnd
);

public sealed record RoasteryPhysicsBundleRequest(
    ExactErlangCRequest? ErlangC = null,
    DarcyEspressoRequest? Darcy = null,
    NewsvendorPastryRequest? Newsvendor = null
);

public sealed record RoasteryPhysicsBundleResponse(
    ExactErlangCResult ErlangC,
    DarcyEspressoResult Darcy,
    NewsvendorPastryResult Newsvendor
);
