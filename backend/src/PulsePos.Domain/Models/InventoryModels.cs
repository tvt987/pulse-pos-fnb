namespace PulsePos.Domain.Models;

public enum StockStatus
{
    Healthy,
    Low,
    Critical
}

public sealed record InventoryItem(
    string Id,
    string Sku,
    string NameEn,
    string Category,
    string Unit,
    int OpeningStock,
    int CurrentStock,
    int LowThreshold,
    int CriticalThreshold,
    int RestockStep,
    long UnitCostVnd
);

public sealed record StockShortage(
    string IngredientId,
    string Sku,
    string NameEn,
    string Unit,
    int RequiredAmount,
    int AvailableStock,
    int DeficitAmount
);

public sealed record AutoPoLine(
    string IngredientId,
    string Sku,
    string NameEn,
    string Unit,
    int CurrentStock,
    int LowThreshold,
    int CriticalThreshold,
    StockStatus Status,
    string Priority,
    int RecommendedOrderQuantity,
    long UnitCostVnd,
    long EstimatedCostVnd
);

public sealed record AutoPoDocument(
    string PoNumber,
    string BranchId,
    string BranchShortCode,
    string BranchNameEn,
    DateTimeOffset GeneratedAtUtc,
    IReadOnlyList<AutoPoLine> Lines,
    int TotalLines,
    int CriticalCount,
    long TotalEstimatedCostVnd
);

public sealed record InventoryDeductionOutcome(
    bool Succeeded,
    IReadOnlyList<InventoryItem> UpdatedInventory,
    IReadOnlyDictionary<string, int> RequiredAmounts,
    IReadOnlyList<StockShortage> Shortages,
    IReadOnlyList<AutoPoLine> TriggeredRestockAlerts
);
