using PulsePos.Domain.Catalog;
using PulsePos.Domain.Models;

namespace PulsePos.Domain.Services;

public sealed class MenuEngineeringValidationException : Exception
{
    public string ErrorCode { get; }

    public MenuEngineeringValidationException(string errorCode, string message) : base(message)
    {
        ErrorCode = errorCode;
    }
}

public static class MenuEngineeringEngine
{
    public const double MinInflationPercent = -10.0;
    public const double MaxInflationPercent = 35.0;
    public const double MinTargetMarginPercent = 40.0;
    public const double MaxTargetMarginPercent = 85.0;
    public const long RepricingStepVnd = 1_000;
    public const long MaxRepricingDeltaVnd = 5_000;

    /// <summary>
    /// Standardized central roastery commissary portion costs (VND per gram/ml/piece)
    /// used for recipe-level food-cost and Kasavana-Smith contribution margin modeling.
    /// </summary>
    public static readonly IReadOnlyDictionary<string, long> CommissaryIngredientCostsVnd =
        new Dictionary<string, long>(StringComparer.OrdinalIgnoreCase)
        {
            ["ing-beans"] = 360,
            ["ing-oat-milk"] = 64,
            ["ing-matcha"] = 2_600,
            ["ing-cream"] = 115,
            ["ing-croissant"] = 17_500,
            ["ing-pistachio"] = 450,
            ["ing-sourdough"] = 9_000,
            ["ing-salmon"] = 480,
            ["ing-eggs"] = 4_500,
        };

    private static readonly HashSet<string> InflationSensitiveIngredients =
        new(StringComparer.OrdinalIgnoreCase) { "ing-beans", "ing-oat-milk" };

    /// <summary>
    /// Realistic branch-differentiated shift/day baseline SKU sales mix across the 3 HCMC roasteries.
    /// </summary>
    private static readonly IReadOnlyDictionary<string, IReadOnlyDictionary<string, int>> BranchBaselineUnits =
        new Dictionary<string, IReadOnlyDictionary<string, int>>(StringComparer.OrdinalIgnoreCase)
        {
            ["q1-nguyenhue"] = new Dictionary<string, int>(StringComparer.OrdinalIgnoreCase)
            {
                ["item-flat-white"] = 78,
                ["item-velvet-latte"] = 68,
                ["item-salted-espresso"] = 44,
                ["item-dirty-matcha"] = 62,
                ["item-matcha-oat"] = 18,
                ["item-citrus-coldbrew"] = 22,
                ["item-croissant"] = 66,
                ["item-pain-suisse"] = 42,
                ["item-kouign-amann"] = 18,
                ["item-salmon-tartine"] = 12,
                ["item-avo-feta"] = 8,
                ["item-bistro-platter"] = 6,
            },
            ["q2-thaodien"] = new Dictionary<string, int>(StringComparer.OrdinalIgnoreCase)
            {
                ["item-flat-white"] = 64,
                ["item-velvet-latte"] = 62,
                ["item-salted-espresso"] = 32,
                ["item-dirty-matcha"] = 72,
                ["item-matcha-oat"] = 24,
                ["item-citrus-coldbrew"] = 26,
                ["item-croissant"] = 58,
                ["item-pain-suisse"] = 44,
                ["item-kouign-amann"] = 16,
                ["item-salmon-tartine"] = 22,
                ["item-avo-feta"] = 14,
                ["item-bistro-platter"] = 10,
            },
            ["q7-phumyhung"] = new Dictionary<string, int>(StringComparer.OrdinalIgnoreCase)
            {
                ["item-flat-white"] = 54,
                ["item-velvet-latte"] = 60,
                ["item-salted-espresso"] = 38,
                ["item-dirty-matcha"] = 48,
                ["item-matcha-oat"] = 16,
                ["item-citrus-coldbrew"] = 18,
                ["item-croissant"] = 74,
                ["item-pain-suisse"] = 48,
                ["item-kouign-amann"] = 24,
                ["item-salmon-tartine"] = 10,
                ["item-avo-feta"] = 8,
                ["item-bistro-platter"] = 6,
            },
        };

    public static MenuEngineeringReport Analyze(MenuEngineeringRequest request)
    {
        if (request is null)
        {
            throw new MenuEngineeringValidationException("INVALID_REQUEST", "Menu engineering request body is required.");
        }

        string branchId = string.IsNullOrWhiteSpace(request.BranchId)
            ? "q1-nguyenhue"
            : request.BranchId.Trim().ToLowerInvariant();

        if (!RoasteryCatalog.Branches.ContainsKey(branchId))
        {
            throw new MenuEngineeringValidationException("BRANCH_NOT_FOUND", $"Branch '{request.BranchId}' does not exist.");
        }

        if (double.IsNaN(request.SupplierInflationPercent) ||
            request.SupplierInflationPercent < MinInflationPercent ||
            request.SupplierInflationPercent > MaxInflationPercent)
        {
            throw new MenuEngineeringValidationException(
                "INVALID_INFLATION_RANGE",
                $"SupplierInflationPercent must be between {MinInflationPercent}% and {MaxInflationPercent}%.");
        }

        if (double.IsNaN(request.TargetGrossMarginPercent) ||
            request.TargetGrossMarginPercent < MinTargetMarginPercent ||
            request.TargetGrossMarginPercent > MaxTargetMarginPercent)
        {
            throw new MenuEngineeringValidationException(
                "INVALID_TARGET_MARGIN",
                $"TargetGrossMarginPercent must be between {MinTargetMarginPercent}% and {MaxTargetMarginPercent}%.");
        }

        var baselineMap = BranchBaselineUnits[branchId];
        var filteredMenu = FilterMenuItems(request.CategoryFilter);

        if (filteredMenu.Count == 0)
        {
            throw new MenuEngineeringValidationException(
                "INVALID_CATEGORY_FILTER",
                $"CategoryFilter '{request.CategoryFilter}' matched zero menu items.");
        }

        double inflationMult = 1.0 + (request.SupplierInflationPercent / 100.0);

        // Step 1: Compute base and inflation-adjusted BOM recipe COGS + units sold per SKU
        var working = new List<WorkingSku>(filteredMenu.Count);
        foreach (var item in filteredMenu)
        {
            int units = baselineMap.GetValueOrDefault(item.Id, 15);
            if (request.AdditionalShiftUnits is not null &&
                request.AdditionalShiftUnits.TryGetValue(item.Id, out int extra) &&
                extra > 0)
            {
                units += extra;
            }

            long baseCogs = 0;
            double inflatedCogsRaw = 0.0;
            var breakdown = new List<IngredientCostLine>(item.Recipe.Count);

            foreach (var req in item.Recipe)
            {
                long unitCost = CommissaryIngredientCostsVnd.GetValueOrDefault(req.IngredientId, 0);
                bool affected = InflationSensitiveIngredients.Contains(req.IngredientId);
                long baseLine = req.Amount * unitCost;
                double effLineRaw = baseLine * (affected ? inflationMult : 1.0);
                long effLine = (long)Math.Round(effLineRaw, 0, MidpointRounding.AwayFromZero);

                baseCogs += baseLine;
                inflatedCogsRaw += effLineRaw;
                breakdown.Add(new IngredientCostLine(
                    req.IngredientId,
                    req.Amount,
                    unitCost,
                    affected,
                    effLine));
            }

            long inflatedCogs = (long)Math.Round(inflatedCogsRaw, 0, MidpointRounding.AwayFromZero);

            working.Add(new WorkingSku
            {
                Item = item,
                UnitsSold = Math.Max(1, units),
                BaseCogsVnd = baseCogs,
                InflatedCogsVnd = inflatedCogs,
                Breakdown = breakdown,
                SuggestedDeltaVnd = 0
            });
        }

        // Step 2: Compute 1-Click Dynamic Repricing Plan (exact 1,000-5,000 VND increments protecting target gross margin)
        ComputeSuggestedRepricingDeltas(working, request.TargetGrossMarginPercent);

        // Step 3: Baseline (pre-repricing) Kasavana-Smith weighted CM benchmark so quadrant migration is visible
        int totalUnits = working.Sum(w => w.UnitsSold);
        double popThresholdPct = (100.0 / working.Count) * 0.70;

        long baseTotalCm = working.Sum(w => (w.Item.PriceVnd - w.InflatedCogsVnd) * w.UnitsSold);
        double baseWeightedAvgCm = totalUnits > 0 ? (double)baseTotalCm / totalUnits : 0.0;

        long effectiveTotalRev = 0;
        long effectiveTotalCogs = 0;
        long effectiveTotalCm = 0;

        foreach (var w in working)
        {
            long appliedDelta = request.ApplyDynamicRepricing ? w.SuggestedDeltaVnd : 0;
            long effPrice = w.Item.PriceVnd + appliedDelta;
            effectiveTotalRev += effPrice * w.UnitsSold;
            effectiveTotalCogs += w.InflatedCogsVnd * w.UnitsSold;
            effectiveTotalCm += (effPrice - w.InflatedCogsVnd) * w.UnitsSold;
        }

        double effectiveWeightedAvgCm = totalUnits > 0 ? (double)effectiveTotalCm / totalUnits : 0.0;
        long roundedAvgCm = (long)Math.Round(effectiveWeightedAvgCm, 0, MidpointRounding.AwayFromZero);

        long profitLiftVnd = working.Sum(w => w.SuggestedDeltaVnd * w.UnitsSold);

        // Step 4: Classify every SKU into Kasavana-Smith BCG quadrants
        var results = new List<MenuItemBcgAnalysis>(working.Count);
        int stars = 0, plowhorses = 0, puzzles = 0, dogs = 0;

        foreach (var w in working)
        {
            long appliedDelta = request.ApplyDynamicRepricing ? w.SuggestedDeltaVnd : 0;
            long effPrice = w.Item.PriceVnd + appliedDelta;
            long baseCm = w.Item.PriceVnd - w.InflatedCogsVnd;
            long effCm = effPrice - w.InflatedCogsVnd;
            double mixPct = totalUnits > 0 ? (w.UnitsSold * 100.0) / totalUnits : 0.0;
            double foodCostPct = effPrice > 0 ? (w.InflatedCogsVnd * 100.0) / effPrice : 0.0;
            double grossMarginPct = effPrice > 0 ? (effCm * 100.0) / effPrice : 0.0;

            var baseQuad = ClassifyQuadrant(baseCm, baseWeightedAvgCm, mixPct, popThresholdPct);
            var effQuad = ClassifyQuadrant(effCm, effectiveWeightedAvgCm, mixPct, popThresholdPct);

            switch (effQuad)
            {
                case BcgQuadrant.Star: stars++; break;
                case BcgQuadrant.Plowhorse: plowhorses++; break;
                case BcgQuadrant.Puzzle: puzzles++; break;
                default: dogs++; break;
            }

            results.Add(new MenuItemBcgAnalysis(
                MenuItemId: w.Item.Id,
                Sku: w.Item.Sku,
                NameEn: w.Item.NameEn,
                Category: w.Item.Category,
                Station: w.Item.Station,
                BasePriceVnd: w.Item.PriceVnd,
                EffectivePriceVnd: effPrice,
                SuggestedPriceDeltaVnd: w.SuggestedDeltaVnd,
                RepricingApplied: request.ApplyDynamicRepricing && w.SuggestedDeltaVnd > 0,
                BaseRecipeCogsVnd: w.BaseCogsVnd,
                InflatedRecipeCogsVnd: w.InflatedCogsVnd,
                ContributionMarginVnd: effCm,
                FoodCostPercent: Math.Round(foodCostPct, 2),
                GrossMarginPercent: Math.Round(grossMarginPct, 2),
                UnitsSold: w.UnitsSold,
                MenuMixPercent: Math.Round(mixPct, 2),
                TotalRevenueVnd: effPrice * w.UnitsSold,
                TotalCogsVnd: w.InflatedCogsVnd * w.UnitsSold,
                TotalProfitVnd: effCm * w.UnitsSold,
                BaseQuadrant: baseQuad,
                Quadrant: effQuad,
                RecommendedAction: GetStrategicAction(effQuad, w.SuggestedDeltaVnd),
                RecipeCostBreakdown: w.Breakdown));
        }

        double portfolioFoodCostPct = effectiveTotalRev > 0
            ? Math.Round((effectiveTotalCogs * 100.0) / effectiveTotalRev, 2)
            : 0.0;
        double portfolioGrossMarginPct = effectiveTotalRev > 0
            ? Math.Round((effectiveTotalCm * 100.0) / effectiveTotalRev, 2)
            : 0.0;

        int repricedCount = working.Count(w => w.SuggestedDeltaVnd > 0);

        return new MenuEngineeringReport(
            BranchId: branchId,
            SupplierInflationPercent: Math.Round(request.SupplierInflationPercent, 1),
            TargetGrossMarginPercent: Math.Round(request.TargetGrossMarginPercent, 1),
            DynamicRepricingApplied: request.ApplyDynamicRepricing,
            TotalUnitsSold: totalUnits,
            TotalRevenueVnd: effectiveTotalRev,
            TotalCogsVnd: effectiveTotalCogs,
            TotalContributionMarginVnd: effectiveTotalCm,
            PortfolioFoodCostPercent: portfolioFoodCostPct,
            PortfolioGrossMarginPercent: portfolioGrossMarginPct,
            WeightedAvgContributionMarginVnd: roundedAvgCm,
            PopularityThresholdPercent: Math.Round(popThresholdPct, 2),
            TargetMarginMet: portfolioGrossMarginPct >= request.TargetGrossMarginPercent,
            RepricedItemCount: repricedCount,
            EstimatedShiftProfitLiftVnd: profitLiftVnd,
            QuadrantCounts: new BcgQuadrantCounts(stars, plowhorses, puzzles, dogs),
            Items: results);
    }

    private static List<MenuItemDefinition> FilterMenuItems(string? categoryFilter)
    {
        var all = RoasteryCatalog.MenuItems.Values.ToList();
        if (string.IsNullOrWhiteSpace(categoryFilter) ||
            categoryFilter.Equals("all", StringComparison.OrdinalIgnoreCase))
        {
            return all;
        }

        string norm = categoryFilter.Trim().ToLowerInvariant();
        if (norm == "bar" || norm == "beverages")
        {
            return all.Where(m => m.Station == "barista").ToList();
        }
        if (norm == "food" || norm == "kitchen")
        {
            return all.Where(m => m.Station == "kitchen").ToList();
        }
        return all.Where(m => m.Category.Equals(norm, StringComparison.OrdinalIgnoreCase)).ToList();
    }

    private static void ComputeSuggestedRepricingDeltas(List<WorkingSku> working, double targetMarginPct)
    {
        double targetFoodCostRatio = 1.0 - (targetMarginPct / 100.0);

        // Pass 1: Any SKU whose unit gross margin falls under the target gets a 1,000-5,000 VND adjustment
        foreach (var w in working)
        {
            double gmPct = w.Item.PriceVnd > 0
                ? ((w.Item.PriceVnd - w.InflatedCogsVnd) * 100.0) / w.Item.PriceVnd
                : 0.0;

            if (gmPct < targetMarginPct && targetFoodCostRatio > 0)
            {
                double neededPrice = w.InflatedCogsVnd / targetFoodCostRatio;
                double rawGap = Math.Max(0.0, neededPrice - w.Item.PriceVnd);
                long roundedStep = (long)Math.Ceiling(rawGap / RepricingStepVnd) * RepricingStepVnd;
                w.SuggestedDeltaVnd = Math.Clamp(roundedStep, RepricingStepVnd, MaxRepricingDeltaVnd);
            }
        }

        // Pass 2: If portfolio gross margin is still below target, allocate incremental +1,000 VND steps
        // starting with highest-volume coffee/pastry items (capped strictly at 5,000 VND per SKU)
        double PortfolioMargin()
        {
            long rev = working.Sum(w => (w.Item.PriceVnd + w.SuggestedDeltaVnd) * w.UnitsSold);
            long cogs = working.Sum(w => w.InflatedCogsVnd * w.UnitsSold);
            return rev > 0 ? ((rev - cogs) * 100.0) / rev : 0.0;
        }

        var byVolumeDesc = working.OrderByDescending(w => w.UnitsSold).ToList();
        for (int round = 0; round < 5; round++)
        {
            if (PortfolioMargin() >= targetMarginPct) break;
            foreach (var w in byVolumeDesc)
            {
                if (PortfolioMargin() >= targetMarginPct) break;
                if (w.SuggestedDeltaVnd < MaxRepricingDeltaVnd)
                {
                    w.SuggestedDeltaVnd += RepricingStepVnd;
                }
            }
        }
    }

    private static BcgQuadrant ClassifyQuadrant(
        long contributionMarginVnd,
        double avgContributionMarginVnd,
        double menuMixPct,
        double popThresholdPct)
    {
        bool highProfit = contributionMarginVnd >= avgContributionMarginVnd;
        bool highPop = menuMixPct >= popThresholdPct;

        return (highProfit, highPop) switch
        {
            (true, true) => BcgQuadrant.Star,
            (false, true) => BcgQuadrant.Plowhorse,
            (true, false) => BcgQuadrant.Puzzle,
            _ => BcgQuadrant.Dog
        };
    }

    private static string GetStrategicAction(BcgQuadrant quadrant, long suggestedDeltaVnd) =>
        quadrant switch
        {
            BcgQuadrant.Star => suggestedDeltaVnd > 0
                ? $"Protect signature hero: hold recipe quality & apply +{suggestedDeltaVnd:N0} VND margin guard."
                : "Maintain flagship visibility, recipe consistency & barista pairing spotlight.",
            BcgQuadrant.Plowhorse => suggestedDeltaVnd > 0
                ? $"High-traffic driver: raise price +{suggestedDeltaVnd:N0} VND or trim milk/garnish waste."
                : "High-traffic anchor: bundle with high-margin Puzzles to lift check contribution.",
            BcgQuadrant.Puzzle => "High-margin gem: feature on counter board & train baristas on upsell scripts.",
            _ => suggestedDeltaVnd > 0
                ? $"Underperformer: test +{suggestedDeltaVnd:N0} VND reprice, re-engineer BOM, or rotate seasonally."
                : "Low mix & low margin: simplify prep BOM or replace with seasonal specialty limited release."
        };

    private sealed class WorkingSku
    {
        public required MenuItemDefinition Item { get; init; }
        public required int UnitsSold { get; init; }
        public required long BaseCogsVnd { get; init; }
        public required long InflatedCogsVnd { get; init; }
        public required IReadOnlyList<IngredientCostLine> Breakdown { get; init; }
        public long SuggestedDeltaVnd { get; set; }
    }
}
