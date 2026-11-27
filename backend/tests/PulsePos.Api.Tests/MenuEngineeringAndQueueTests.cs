using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Mvc.Testing;
using PulsePos.Api.Contracts;
using PulsePos.Domain.Models;
using PulsePos.Domain.Services;
using Xunit;

namespace PulsePos.Api.Tests;

public sealed class MenuEngineeringAndQueueTests
{
    private static readonly JsonSerializerOptions JsonOpts = new()
    {
        PropertyNameCaseInsensitive = true,
        Converters = { new JsonStringEnumConverter() }
    };

    private static HttpClient CreateIsolatedClient()
    {
        var factory = new WebApplicationFactory<Program>();
        return factory.CreateClient();
    }

    [Fact]
    public async Task MenuEngineeringEndpoint_BaselineReturnsAll12SkusAcrossAllFourBcgQuadrants()
    {
        using var client = CreateIsolatedClient();

        var response = await client.PostAsJsonAsync(
            "/api/v1/analytics/menu-engineering",
            new MenuEngineeringRequest(
                BranchId: "q1-nguyenhue",
                SupplierInflationPercent: 0.0,
                TargetGrossMarginPercent: 68.0,
                ApplyDynamicRepricing: false));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var report = await response.Content.ReadFromJsonAsync<MenuEngineeringReport>(JsonOpts);
        Assert.NotNull(report);
        Assert.Equal(12, report.Items.Count);
        Assert.Equal(5.83, report.PopularityThresholdPercent);
        Assert.True(report.PortfolioGrossMarginPercent >= 68.0);
        Assert.True(report.TargetMarginMet);
        Assert.True(report.QuadrantCounts.Stars >= 1);
        Assert.True(report.QuadrantCounts.Plowhorses >= 1);
        Assert.True(report.QuadrantCounts.Puzzles >= 1);
        Assert.True(report.QuadrantCounts.Dogs >= 1);
        Assert.Equal(12, report.QuadrantCounts.Stars + report.QuadrantCounts.Plowhorses + report.QuadrantCounts.Puzzles + report.QuadrantCounts.Dogs);
    }

    [Fact]
    public async Task MenuEngineeringEndpoint_SupplierInflationRaisesFoodCostAndErodesMarginBelowGuardrail()
    {
        using var client = CreateIsolatedClient();

        var baseResp = await client.PostAsJsonAsync(
            "/api/v1/analytics/menu-engineering",
            new MenuEngineeringRequest("q1-nguyenhue", 0.0, 68.0, false));
        var shockResp = await client.PostAsJsonAsync(
            "/api/v1/analytics/menu-engineering",
            new MenuEngineeringRequest("q1-nguyenhue", 35.0, 68.0, false));

        var baseReport = await baseResp.Content.ReadFromJsonAsync<MenuEngineeringReport>(JsonOpts);
        var shockReport = await shockResp.Content.ReadFromJsonAsync<MenuEngineeringReport>(JsonOpts);

        Assert.NotNull(baseReport);
        Assert.NotNull(shockReport);
        Assert.True(shockReport.PortfolioFoodCostPercent > baseReport.PortfolioFoodCostPercent + 3.0);
        Assert.True(shockReport.PortfolioGrossMarginPercent < 68.0);
        Assert.False(shockReport.TargetMarginMet);

        // Flat White & Rosetta Latte use Arabica beans + oat milk -> recipe COGS must strictly increase
        var baseLatte = baseReport.Items.Single(i => i.Sku == "CF-02");
        var shockLatte = shockReport.Items.Single(i => i.Sku == "CF-02");
        Assert.True(shockLatte.InflatedRecipeCogsVnd > baseLatte.InflatedRecipeCogsVnd);
        Assert.Equal(BcgQuadrant.Star, baseLatte.Quadrant);
        Assert.Equal(BcgQuadrant.Plowhorse, shockLatte.Quadrant);
    }

    [Fact]
    public async Task MenuEngineeringEndpoint_DynamicRepricingRestores68PercentGrossMarginWithBoundedSteps()
    {
        using var client = CreateIsolatedClient();

        var response = await client.PostAsJsonAsync(
            "/api/v1/analytics/menu-engineering",
            new MenuEngineeringRequest(
                BranchId: "q1-nguyenhue",
                SupplierInflationPercent: 35.0,
                TargetGrossMarginPercent: 68.0,
                ApplyDynamicRepricing: true));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var report = await response.Content.ReadFromJsonAsync<MenuEngineeringReport>(JsonOpts);
        Assert.NotNull(report);
        Assert.True(report.DynamicRepricingApplied);
        Assert.True(report.PortfolioGrossMarginPercent >= 68.0);
        Assert.True(report.TargetMarginMet);
        Assert.True(report.RepricedItemCount > 0);
        Assert.True(report.EstimatedShiftProfitLiftVnd > 0);

        // Every suggested delta must be 0 or an exact 1,000-5,000 VND step
        Assert.All(report.Items, item =>
        {
            Assert.InRange(item.SuggestedPriceDeltaVnd, 0, 5_000);
            Assert.Equal(0, item.SuggestedPriceDeltaVnd % 1_000);
            Assert.Equal(item.BasePriceVnd + item.SuggestedPriceDeltaVnd, item.EffectivePriceVnd);
        });
    }

    [Fact]
    public async Task MenuEngineeringEndpoint_NegativeSupplierInflationImprovesGrossMargin()
    {
        using var client = CreateIsolatedClient();

        var baseResp = await client.PostAsJsonAsync(
            "/api/v1/analytics/menu-engineering",
            new MenuEngineeringRequest("q1-nguyenhue", 0.0, 68.0, false));
        var surplusResp = await client.PostAsJsonAsync(
            "/api/v1/analytics/menu-engineering",
            new MenuEngineeringRequest("q1-nguyenhue", -10.0, 68.0, false));

        var baseReport = await baseResp.Content.ReadFromJsonAsync<MenuEngineeringReport>(JsonOpts);
        var surplusReport = await surplusResp.Content.ReadFromJsonAsync<MenuEngineeringReport>(JsonOpts);

        Assert.NotNull(baseReport);
        Assert.NotNull(surplusReport);
        Assert.True(surplusReport.PortfolioFoodCostPercent < baseReport.PortfolioFoodCostPercent);
        Assert.True(surplusReport.PortfolioGrossMarginPercent > baseReport.PortfolioGrossMarginPercent);
    }

    [Fact]
    public async Task MenuEngineeringEndpoint_CategoryFilterAndAdditionalShiftUnitsUpdateBenchmarks()
    {
        using var client = CreateIsolatedClient();

        var response = await client.PostAsJsonAsync(
            "/api/v1/analytics/menu-engineering",
            new MenuEngineeringRequest(
                BranchId: "q2-thaodien",
                SupplierInflationPercent: 10.0,
                TargetGrossMarginPercent: 68.0,
                ApplyDynamicRepricing: false,
                CategoryFilter: "bar",
                AdditionalShiftUnits: new Dictionary<string, int> { ["item-citrus-coldbrew"] = 80 }));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var report = await response.Content.ReadFromJsonAsync<MenuEngineeringReport>(JsonOpts);
        Assert.NotNull(report);
        Assert.Equal(6, report.Items.Count);
        Assert.All(report.Items, i => Assert.Equal("barista", i.Station));
        // Kasavana-Smith 70% rule for 6 items = (100 / 6) * 0.70 = 11.67%
        Assert.Equal(11.67, report.PopularityThresholdPercent);
        // Boosting Citrus Cold Brew by +80 shifts it into Star quadrant
        var coldBrew = report.Items.Single(i => i.Sku == "MC-03");
        Assert.Equal(BcgQuadrant.Star, coldBrew.Quadrant);
    }

    [Fact]
    public async Task MenuEngineeringEndpoint_BranchProfilesProduceDistinctVolumeMixes()
    {
        using var client = CreateIsolatedClient();

        var q1 = await (await client.PostAsJsonAsync(
            "/api/v1/analytics/menu-engineering",
            new MenuEngineeringRequest("q1-nguyenhue", 0.0))).Content.ReadFromJsonAsync<MenuEngineeringReport>(JsonOpts);
        var q2 = await (await client.PostAsJsonAsync(
            "/api/v1/analytics/menu-engineering",
            new MenuEngineeringRequest("q2-thaodien", 0.0))).Content.ReadFromJsonAsync<MenuEngineeringReport>(JsonOpts);

        Assert.NotNull(q1);
        Assert.NotNull(q2);
        Assert.NotEqual(q1.TotalRevenueVnd, q2.TotalRevenueVnd);
        Assert.True(q2.Items.Single(i => i.Sku == "BR-01").UnitsSold > q1.Items.Single(i => i.Sku == "BR-01").UnitsSold);
    }

    [Fact]
    public async Task MenuEngineeringEndpoint_RejectsOutOfRangeInflationWith400()
    {
        using var client = CreateIsolatedClient();

        var response = await client.PostAsJsonAsync(
            "/api/v1/analytics/menu-engineering",
            new MenuEngineeringRequest("q1-nguyenhue", SupplierInflationPercent: 50.0));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var err = await response.Content.ReadFromJsonAsync<ApiErrorDto>(JsonOpts);
        Assert.NotNull(err);
        Assert.Equal("INVALID_INFLATION_RANGE", err.ErrorCode);
    }

    [Fact]
    public async Task MenuEngineeringEndpoint_RejectsUnknownBranchWith404()
    {
        using var client = CreateIsolatedClient();

        var response = await client.PostAsJsonAsync(
            "/api/v1/analytics/menu-engineering",
            new MenuEngineeringRequest("unknown-branch", SupplierInflationPercent: 5.0));

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        var err = await response.Content.ReadFromJsonAsync<ApiErrorDto>(JsonOpts);
        Assert.NotNull(err);
        Assert.Equal("BRANCH_NOT_FOUND", err.ErrorCode);
    }

    [Fact]
    public async Task QueueSimulateEndpoint_BaselineMorningRushReturnsCompleteErlangCTelemetry()
    {
        using var client = CreateIsolatedClient();

        var response = await client.PostAsJsonAsync(
            "/api/v1/operations/queue-simulate",
            new QueueSimulationRequest(OrdersPerHour: 85, BaristaCount: 2, KitchenCookCount: 2));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var report = await response.Content.ReadFromJsonAsync<QueueSimulationReport>(JsonOpts);

        Assert.NotNull(report);
        Assert.Equal(85, report.OrdersPerHour);
        Assert.Equal("barista", report.BottleneckStation);
        Assert.True(report.BaristaStation.UtilizationPercent > 100.0);
        Assert.True(report.AvgTicketWaitMinutes > 7.0);
        Assert.True(report.SlaBreachRatePercent > 50.0);
        Assert.True(report.EstimatedWalkAwayLostRevenueVndPerDay > 0);
        Assert.Equal(4, report.StaffingCurve.Count);
        Assert.Equal(9, report.RushHourTimeline.Count);
        Assert.Equal("08:00", report.RushHourTimeline[0].SlotLabel);
        Assert.Equal("10:00", report.RushHourTimeline[^1].SlotLabel);
    }

    [Fact]
    public async Task QueueSimulateEndpoint_AddingBaristasStrictlyReducesWaitTimeSlaBreachAndLostRevenue()
    {
        using var client = CreateIsolatedClient();

        var reports = new List<QueueSimulationReport>();
        for (int b = 1; b <= 4; b++)
        {
            var resp = await client.PostAsJsonAsync(
                "/api/v1/operations/queue-simulate",
                new QueueSimulationRequest(OrdersPerHour: 85, BaristaCount: b, KitchenCookCount: 2));
            Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
            reports.Add((await resp.Content.ReadFromJsonAsync<QueueSimulationReport>(JsonOpts))!);
        }

        for (int i = 0; i < 3; i++)
        {
            Assert.True(reports[i + 1].BaristaStation.UtilizationPercent < reports[i].BaristaStation.UtilizationPercent);
            Assert.True(reports[i + 1].AvgTicketWaitMinutes < reports[i].AvgTicketWaitMinutes);
            Assert.True(reports[i + 1].SlaBreachRatePercent < reports[i].SlaBreachRatePercent);
            Assert.True(reports[i + 1].EstimatedWalkAwayLostRevenueVndPerDay < reports[i].EstimatedWalkAwayLostRevenueVndPerDay);
        }
    }

    [Fact]
    public async Task QueueSimulateEndpoint_HigherDemandIncreasesUtilizationAndOptimalStaffing()
    {
        using var client = CreateIsolatedClient();

        var lowResp = await client.PostAsJsonAsync(
            "/api/v1/operations/queue-simulate",
            new QueueSimulationRequest(OrdersPerHour: 30, BaristaCount: 2, KitchenCookCount: 2));
        var highResp = await client.PostAsJsonAsync(
            "/api/v1/operations/queue-simulate",
            new QueueSimulationRequest(OrdersPerHour: 120, BaristaCount: 2, KitchenCookCount: 2));

        var low = await lowResp.Content.ReadFromJsonAsync<QueueSimulationReport>(JsonOpts);
        var high = await highResp.Content.ReadFromJsonAsync<QueueSimulationReport>(JsonOpts);

        Assert.NotNull(low);
        Assert.NotNull(high);
        Assert.True(high.PeakUtilizationPercent > low.PeakUtilizationPercent);
        Assert.True(high.AvgTicketWaitMinutes > low.AvgTicketWaitMinutes);
        Assert.True(high.OptimalBaristaCount > low.OptimalBaristaCount);
    }

    [Fact]
    public async Task QueueSimulateEndpoint_KitchenBottleneckDetectedAndResolvedByAddingCooks()
    {
        using var client = CreateIsolatedClient();

        var oneCook = await (await client.PostAsJsonAsync(
            "/api/v1/operations/queue-simulate",
            new QueueSimulationRequest(OrdersPerHour: 70, BaristaCount: 4, KitchenCookCount: 1)))
            .Content.ReadFromJsonAsync<QueueSimulationReport>(JsonOpts);

        var threeCooks = await (await client.PostAsJsonAsync(
            "/api/v1/operations/queue-simulate",
            new QueueSimulationRequest(OrdersPerHour: 70, BaristaCount: 4, KitchenCookCount: 3)))
            .Content.ReadFromJsonAsync<QueueSimulationReport>(JsonOpts);

        Assert.NotNull(oneCook);
        Assert.NotNull(threeCooks);
        Assert.Equal("kitchen", oneCook.BottleneckStation);
        Assert.True(oneCook.KitchenStation.UtilizationPercent > 100.0);
        Assert.True(threeCooks.AvgTicketWaitMinutes < oneCook.AvgTicketWaitMinutes);
        Assert.True(threeCooks.SlaBreachRatePercent < oneCook.SlaBreachRatePercent);
    }

    [Fact]
    public async Task QueueSimulateEndpoint_ProvesPositivePaybackForAddingPlusOneBaristaDuringRush()
    {
        using var client = CreateIsolatedClient();

        var resp = await client.PostAsJsonAsync(
            "/api/v1/operations/queue-simulate",
            new QueueSimulationRequest(OrdersPerHour: 85, BaristaCount: 2, KitchenCookCount: 2));
        var report = await resp.Content.ReadFromJsonAsync<QueueSimulationReport>(JsonOpts);

        Assert.NotNull(report);
        Assert.NotNull(report.NextBaristaUpgrade);
        Assert.Equal(2, report.NextBaristaUpgrade!.FromBaristas);
        Assert.Equal(3, report.NextBaristaUpgrade.ToBaristas);
        Assert.True(report.NextBaristaUpgrade.IsRecommended);
        Assert.True(report.NextBaristaUpgrade.WaitTimeReductionMinutes > 8.0);
        Assert.True(report.NextBaristaUpgrade.NetDailyProfitGainVnd > 0);
        Assert.True(report.NextBaristaUpgrade.DailyRoiPercent > 100.0);
        Assert.InRange(report.NextBaristaUpgrade.PaybackRushMinutes, 0.5, 60.0);
    }

    [Fact]
    public async Task QueueSimulateEndpoint_IdentifiesOverstaffingAndNegativeMarginalRoiDuringLowDemand()
    {
        using var client = CreateIsolatedClient();

        var resp = await client.PostAsJsonAsync(
            "/api/v1/operations/queue-simulate",
            new QueueSimulationRequest(OrdersPerHour: 35, BaristaCount: 3, KitchenCookCount: 2));
        var report = await resp.Content.ReadFromJsonAsync<QueueSimulationReport>(JsonOpts);

        Assert.NotNull(report);
        Assert.Equal(2, report.OptimalBaristaCount);
        Assert.NotNull(report.NextBaristaUpgrade);
        Assert.False(report.NextBaristaUpgrade!.IsRecommended);
        Assert.True(report.NextBaristaUpgrade.NetDailyProfitGainVnd < 0);
    }

    [Fact]
    public async Task QueueSimulateEndpoint_MaxBaristasReturnsNullNextUpgradeAndValidOptimalCurve()
    {
        using var client = CreateIsolatedClient();

        var resp = await client.PostAsJsonAsync(
            "/api/v1/operations/queue-simulate",
            new QueueSimulationRequest(OrdersPerHour: 110, BaristaCount: 4, KitchenCookCount: 3));
        var report = await resp.Content.ReadFromJsonAsync<QueueSimulationReport>(JsonOpts);

        Assert.NotNull(report);
        Assert.Null(report.NextBaristaUpgrade);
        var minCostPoint = report.StaffingCurve.OrderBy(p => p.NetDailyEconomicCostVnd).First();
        Assert.Equal(minCostPoint.BaristaCount, report.OptimalBaristaCount);
    }

    [Theory]
    [InlineData(10, 2, 2, "INVALID_DEMAND_RANGE")]
    [InlineData(180, 2, 2, "INVALID_DEMAND_RANGE")]
    [InlineData(80, 0, 2, "INVALID_BARISTA_COUNT")]
    [InlineData(80, 5, 2, "INVALID_BARISTA_COUNT")]
    [InlineData(80, 2, 0, "INVALID_COOK_COUNT")]
    [InlineData(80, 2, 4, "INVALID_COOK_COUNT")]
    public async Task QueueSimulateEndpoint_RejectsOutOfBoundsInputsWith400(
        int demand, int baristas, int cooks, string expectedErrorCode)
    {
        using var client = CreateIsolatedClient();

        var response = await client.PostAsJsonAsync(
            "/api/v1/operations/queue-simulate",
            new QueueSimulationRequest(demand, baristas, cooks));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var err = await response.Content.ReadFromJsonAsync<ApiErrorDto>(JsonOpts);
        Assert.NotNull(err);
        Assert.Equal(expectedErrorCode, err.ErrorCode);
    }
}
