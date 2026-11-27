namespace PulsePos.Domain.Models;

public enum BcgQuadrant
{
    Star,
    Plowhorse,
    Puzzle,
    Dog
}

public sealed record MenuEngineeringRequest(
    string BranchId = "q1-nguyenhue",
    double SupplierInflationPercent = 0.0,
    double TargetGrossMarginPercent = 68.0,
    bool ApplyDynamicRepricing = false,
    string? CategoryFilter = null,
    IReadOnlyDictionary<string, int>? AdditionalShiftUnits = null
);

public sealed record IngredientCostLine(
    string IngredientId,
    int Amount,
    long BaseUnitCostVnd,
    bool InflationAffected,
    long EffectiveLineCostVnd
);

public sealed record MenuItemBcgAnalysis(
    string MenuItemId,
    string Sku,
    string NameEn,
    string Category,
    string Station,
    long BasePriceVnd,
    long EffectivePriceVnd,
    long SuggestedPriceDeltaVnd,
    bool RepricingApplied,
    long BaseRecipeCogsVnd,
    long InflatedRecipeCogsVnd,
    long ContributionMarginVnd,
    double FoodCostPercent,
    double GrossMarginPercent,
    int UnitsSold,
    double MenuMixPercent,
    long TotalRevenueVnd,
    long TotalCogsVnd,
    long TotalProfitVnd,
    BcgQuadrant BaseQuadrant,
    BcgQuadrant Quadrant,
    string RecommendedAction,
    IReadOnlyList<IngredientCostLine> RecipeCostBreakdown
);

public sealed record BcgQuadrantCounts(
    int Stars,
    int Plowhorses,
    int Puzzles,
    int Dogs
);

public sealed record MenuEngineeringReport(
    string BranchId,
    double SupplierInflationPercent,
    double TargetGrossMarginPercent,
    bool DynamicRepricingApplied,
    int TotalUnitsSold,
    long TotalRevenueVnd,
    long TotalCogsVnd,
    long TotalContributionMarginVnd,
    double PortfolioFoodCostPercent,
    double PortfolioGrossMarginPercent,
    long WeightedAvgContributionMarginVnd,
    double PopularityThresholdPercent,
    bool TargetMarginMet,
    int RepricedItemCount,
    long EstimatedShiftProfitLiftVnd,
    BcgQuadrantCounts QuadrantCounts,
    IReadOnlyList<MenuItemBcgAnalysis> Items
);

public sealed record QueueSimulationRequest(
    int OrdersPerHour = 85,
    int BaristaCount = 2,
    int KitchenCookCount = 2,
    long AvgTicketVnd = 118_000,
    double SlaThresholdMinutes = 7.0,
    long BaristaShiftCostVnd = 300_000
);

public sealed record StationQueueMetrics(
    string Station,
    int ServerCount,
    double ArrivalRatePerHour,
    double ServiceRatePerServerPerHour,
    double UtilizationPercent,
    double DelayProbabilityPercent,
    double AvgQueueWaitMinutes,
    double AvgTotalTicketMinutes,
    double SlaBreachRatePercent,
    double AvgQueueLength
);

public sealed record StaffingScenarioPoint(
    int BaristaCount,
    double BaristaUtilizationPercent,
    double AvgTicketWaitMinutes,
    double SlaBreachRatePercent,
    long WalkAwayLostRevenueVndPerDay,
    long DailyBaristaLaborCostVnd,
    long NetDailyEconomicCostVnd
);

public sealed record RushHourSlotPoint(
    string SlotLabel,
    double DemandMultiplier,
    double OrdersPerHour,
    double CurrentBacklogTickets,
    double CurrentWaitMinutes,
    double PlusOneBaristaBacklogTickets,
    double PlusOneBaristaWaitMinutes
);

public sealed record MarginalBaristaRoi(
    int FromBaristas,
    int ToBaristas,
    double WaitTimeReductionMinutes,
    double SlaBreachReductionPoints,
    long RecoveredRevenueVndPerDay,
    long IncrementalShiftCostVnd,
    long NetDailyProfitGainVnd,
    double DailyRoiPercent,
    double PaybackRushMinutes,
    bool IsRecommended
);

public sealed record QueueSimulationReport(
    int OrdersPerHour,
    int BaristaCount,
    int KitchenCookCount,
    double SlaThresholdMinutes,
    StationQueueMetrics BaristaStation,
    StationQueueMetrics KitchenStation,
    double PeakUtilizationPercent,
    string BottleneckStation,
    double AvgTicketWaitMinutes,
    double SlaBreachRatePercent,
    double EstimatedWalkAwayRatePercent,
    long EstimatedWalkAwayLostRevenueVndPerDay,
    int OptimalBaristaCount,
    int OptimalKitchenCookCount,
    MarginalBaristaRoi? NextBaristaUpgrade,
    IReadOnlyList<StaffingScenarioPoint> StaffingCurve,
    IReadOnlyList<RushHourSlotPoint> RushHourTimeline
);
