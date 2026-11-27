using PulsePos.Domain.Catalog;
using PulsePos.Domain.Models;

namespace PulsePos.Domain.Services;

public static class InventoryDeductionEngine
{
    public static StockStatus GetStockStatus(InventoryItem item)
    {
        if (item.CurrentStock <= item.CriticalThreshold) return StockStatus.Critical;
        if (item.CurrentStock <= item.LowThreshold) return StockStatus.Low;
        return StockStatus.Healthy;
    }

    public static Dictionary<string, int> ComputeRecipeRequirements(IReadOnlyList<PricedOrderLine> lines)
    {
        var required = new Dictionary<string, int>(StringComparer.OrdinalIgnoreCase);

        foreach (var line in lines)
        {
            if (RoasteryCatalog.MenuItems.TryGetValue(line.MenuItemId, out var menuItem))
            {
                foreach (var req in menuItem.Recipe)
                {
                    required[req.IngredientId] =
                        required.GetValueOrDefault(req.IngredientId) + (req.Amount * line.Quantity);
                }
            }

            foreach (var modId in line.ModifierIds)
            {
                if (RoasteryCatalog.Modifiers.TryGetValue(modId, out var mod) &&
                    mod.IngredientDeduction is not null)
                {
                    var d = mod.IngredientDeduction;
                    required[d.IngredientId] =
                        required.GetValueOrDefault(d.IngredientId) + (d.Amount * line.Quantity);
                }
            }
        }

        return required;
    }

    /// <summary>
    /// Atomic all-or-nothing recipe ingredient deduction.
    /// Rejects the entire order if ANY ingredient lacks sufficient stock (zero partial mutations)
    /// and computes Auto-PO restock alert lines for every affected or below-threshold ingredient.
    /// </summary>
    public static InventoryDeductionOutcome TryDeductAtomically(
        IReadOnlyList<InventoryItem> currentInventory,
        IReadOnlyList<PricedOrderLine> lines)
    {
        var required = ComputeRecipeRequirements(lines);
        var byId = currentInventory.ToDictionary(i => i.Id, StringComparer.OrdinalIgnoreCase);
        var shortages = new List<StockShortage>();

        foreach (var (ingredientId, needed) in required)
        {
            if (!byId.TryGetValue(ingredientId, out var stockItem))
            {
                shortages.Add(new StockShortage(
                    ingredientId, "UNKNOWN", ingredientId, "unit", needed, 0, needed));
                continue;
            }

            if (stockItem.CurrentStock < needed)
            {
                shortages.Add(new StockShortage(
                    stockItem.Id,
                    stockItem.Sku,
                    stockItem.NameEn,
                    stockItem.Unit,
                    needed,
                    stockItem.CurrentStock,
                    needed - stockItem.CurrentStock));
            }
        }

        if (shortages.Count > 0)
        {
            // Trigger immediate URGENT restock alerts for every shortage ingredient without mutating stock
            var shortageAlerts = shortages
                .Select(s =>
                {
                    if (byId.TryGetValue(s.IngredientId, out var item))
                    {
                        int orderQty = Math.Max(item.RestockStep * 2, s.DeficitAmount);
                        return new AutoPoLine(
                            item.Id,
                            item.Sku,
                            item.NameEn,
                            item.Unit,
                            item.CurrentStock,
                            item.LowThreshold,
                            item.CriticalThreshold,
                            StockStatus.Critical,
                            "URGENT",
                            orderQty,
                            item.UnitCostVnd,
                            orderQty * item.UnitCostVnd);
                    }
                    return new AutoPoLine(
                        s.IngredientId, s.Sku, s.NameEn, s.Unit, 0, 1, 0,
                        StockStatus.Critical, "URGENT", s.DeficitAmount, 0, 0);
                })
                .ToList();

            return new InventoryDeductionOutcome(
                Succeeded: false,
                UpdatedInventory: currentInventory,
                RequiredAmounts: required,
                Shortages: shortages,
                TriggeredRestockAlerts: shortageAlerts);
        }

        // Sufficient stock across all BOM items -> apply atomic deduction
        var updated = new List<InventoryItem>(currentInventory.Count);
        var triggeredAlerts = new List<AutoPoLine>();

        foreach (var item in currentInventory)
        {
            int delta = required.GetValueOrDefault(item.Id);
            var nextItem = delta > 0
                ? item with { CurrentStock = item.CurrentStock - delta }
                : item;
            updated.Add(nextItem);

            if (delta > 0)
            {
                var status = GetStockStatus(nextItem);
                if (status != StockStatus.Healthy)
                {
                    triggeredAlerts.Add(BuildAutoPoLine(nextItem, status));
                }
            }
        }

        return new InventoryDeductionOutcome(
            Succeeded: true,
            UpdatedInventory: updated,
            RequiredAmounts: required,
            Shortages: [],
            TriggeredRestockAlerts: triggeredAlerts);
    }

    public static AutoPoLine BuildAutoPoLine(InventoryItem item, StockStatus status)
    {
        int multiplier = status == StockStatus.Critical ? 2 : 1;
        int orderQty = item.RestockStep * multiplier;
        return new AutoPoLine(
            IngredientId: item.Id,
            Sku: item.Sku,
            NameEn: item.NameEn,
            Unit: item.Unit,
            CurrentStock: item.CurrentStock,
            LowThreshold: item.LowThreshold,
            CriticalThreshold: item.CriticalThreshold,
            Status: status,
            Priority: status == StockStatus.Critical ? "URGENT" : "REORDER",
            RecommendedOrderQuantity: orderQty,
            UnitCostVnd: item.UnitCostVnd,
            EstimatedCostVnd: orderQty * item.UnitCostVnd);
    }

    public static AutoPoDocument BuildAutoPurchaseOrder(
        BranchProfile branch,
        IReadOnlyList<InventoryItem> inventory,
        DateTimeOffset utcNow)
    {
        var lines = inventory
            .Select(item => (Item: item, Status: GetStockStatus(item)))
            .Where(x => x.Status != StockStatus.Healthy)
            .Select(x => BuildAutoPoLine(x.Item, x.Status))
            .OrderByDescending(l => l.Status == StockStatus.Critical)
            .ThenByDescending(l => l.EstimatedCostVnd)
            .ToList();

        string stamp = utcNow.ToString("yyyyMMdd");
        return new AutoPoDocument(
            PoNumber: $"PO-{branch.ShortCode}-{stamp}",
            BranchId: branch.BranchId,
            BranchShortCode: branch.ShortCode,
            BranchNameEn: branch.NameEn,
            GeneratedAtUtc: utcNow,
            Lines: lines,
            TotalLines: lines.Count,
            CriticalCount: lines.Count(l => l.Status == StockStatus.Critical),
            TotalEstimatedCostVnd: lines.Sum(l => l.EstimatedCostVnd));
    }
}
