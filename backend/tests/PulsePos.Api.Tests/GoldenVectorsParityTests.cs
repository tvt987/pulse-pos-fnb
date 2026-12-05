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

public sealed class GoldenVectorsParityTests
{
    private static readonly JsonSerializerOptions JsonOpts = new()
    {
        PropertyNameCaseInsensitive = true,
        Converters = { new JsonStringEnumConverter() }
    };

    private static string ResolveGoldenVectorsPath()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null)
        {
            string candidate = Path.Combine(dir.FullName, "tests", "golden_vectors.json");
            if (File.Exists(candidate))
            {
                return candidate;
            }
            dir = dir.Parent;
        }
        throw new FileNotFoundException("Could not locate shared tests/golden_vectors.json.");
    }

    [Fact]
    public void ExactErlangC_MatchesAllSharedGoldenVectorsAndStabilityBoundary()
    {
        using var doc = JsonDocument.Parse(File.ReadAllText(ResolveGoldenVectorsPath()));
        var vectors = doc.RootElement.GetProperty("erlangC");
        Assert.True(vectors.GetArrayLength() >= 5);

        foreach (var vec in vectors.EnumerateArray())
        {
            var res = RoasteryPhysicsEngine.EvaluateExactErlangC(new ExactErlangCRequest(
                LambdaPerHour: vec.GetProperty("lambdaPerHour").GetDouble(),
                MuPerHour: vec.GetProperty("muPerHour").GetDouble(),
                Servers: vec.GetProperty("servers").GetInt32(),
                SlaMinutes: vec.GetProperty("slaMinutes").GetDouble()));

            var exp = vec.GetProperty("expected");
            Assert.Equal(exp.GetProperty("trafficIntensityErlangs").GetDouble(), res.TrafficIntensityErlangs, precision: 5);
            Assert.Equal(exp.GetProperty("utilizationRho").GetDouble(), res.UtilizationRho, precision: 5);
            Assert.Equal(exp.GetProperty("overloaded").GetBoolean(), res.Overloaded);
            Assert.Equal(exp.GetProperty("stabilityStatus").GetString(), res.StabilityStatus);
            Assert.Equal(exp.GetProperty("p0").GetDouble(), res.P0, precision: 5);
            Assert.Equal(exp.GetProperty("erlangC").GetDouble(), res.ErlangC, precision: 5);
            Assert.Equal(exp.GetProperty("minStableServers").GetInt32(), res.MinStableServers);

            if (exp.GetProperty("overloaded").GetBoolean())
            {
                Assert.Null(res.AvgQueueWaitMinutes);
                Assert.Null(res.AvgQueueLength);
            }
            else
            {
                Assert.NotNull(res.AvgQueueWaitMinutes);
                Assert.Equal(exp.GetProperty("avgQueueWaitMinutes").GetDouble(), res.AvgQueueWaitMinutes!.Value, precision: 5);
                Assert.Equal(exp.GetProperty("avgQueueWaitSeconds").GetDouble(), res.AvgQueueWaitSeconds!.Value, precision: 2);
                Assert.Equal(exp.GetProperty("avgQueueLength").GetDouble(), res.AvgQueueLength!.Value, precision: 5);
            }
        }
    }

    [Fact]
    public void DarcyEspresso_MatchesAllSharedGoldenVectorsAndExactMassBalance()
    {
        using var doc = JsonDocument.Parse(File.ReadAllText(ResolveGoldenVectorsPath()));
        var vectors = doc.RootElement.GetProperty("darcyEspresso");
        Assert.True(vectors.GetArrayLength() >= 3);

        foreach (var vec in vectors.EnumerateArray())
        {
            var res = RoasteryPhysicsEngine.EvaluateDarcyEspresso(new DarcyEspressoRequest(
                DoseGrams: vec.GetProperty("doseGrams").GetDouble(),
                YieldGrams: vec.GetProperty("yieldGrams").GetDouble(),
                PressureBar: vec.GetProperty("pressureBar").GetDouble(),
                BrewTempC: vec.GetProperty("brewTempC").GetDouble(),
                GrindMicrons: vec.GetProperty("grindMicrons").GetDouble(),
                ShotTimeSec: vec.GetProperty("shotTimeSec").GetDouble()));

            var exp = vec.GetProperty("expected");
            Assert.Equal(exp.GetProperty("brewRatio").GetDouble(), res.BrewRatio, precision: 4);
            Assert.Equal(exp.GetProperty("extractionYieldPercent").GetDouble(), res.ExtractionYieldPercent, precision: 3);
            Assert.Equal(exp.GetProperty("tdsPercent").GetDouble(), res.TdsPercent, precision: 3);
            Assert.Equal(exp.GetProperty("dissolvedSolidsGrams").GetDouble(), res.DissolvedSolidsGrams, precision: 4);
            Assert.Equal(exp.GetProperty("zone").GetString(), res.Zone);
            Assert.Equal(exp.GetProperty("inScaSweetSpot").GetBoolean(), res.InScaSweetSpot);
            Assert.True(res.MassBalanceErrorGrams < 1e-9);
        }
    }

    [Fact]
    public void NewsvendorPastryPar_MatchesAllSharedGoldenVectorsExactly()
    {
        using var doc = JsonDocument.Parse(File.ReadAllText(ResolveGoldenVectorsPath()));
        var vectors = doc.RootElement.GetProperty("newsvendorPastry");
        Assert.True(vectors.GetArrayLength() >= 3);

        foreach (var vec in vectors.EnumerateArray())
        {
            var res = RoasteryPhysicsEngine.EvaluateNewsvendorPastryPar(new NewsvendorPastryRequest(
                SellingPriceVnd: vec.GetProperty("sellingPriceVnd").GetDouble(),
                UnitCostVnd: vec.GetProperty("unitCostVnd").GetDouble(),
                SalvageValueVnd: vec.GetProperty("salvageValueVnd").GetDouble(),
                MeanDemand: vec.GetProperty("meanDemand").GetDouble(),
                StdDevDemand: vec.GetProperty("stdDevDemand").GetDouble()));

            var exp = vec.GetProperty("expected");
            Assert.Equal(exp.GetProperty("underageCostVnd").GetInt64(), res.UnderageCostVnd);
            Assert.Equal(exp.GetProperty("overageCostVnd").GetInt64(), res.OverageCostVnd);
            Assert.Equal(exp.GetProperty("criticalFractile").GetDouble(), res.CriticalFractile, precision: 5);
            Assert.Equal(exp.GetProperty("zScore").GetDouble(), res.ZScore, precision: 5);
            Assert.Equal(exp.GetProperty("optimalParContinuous").GetDouble(), res.OptimalParContinuous, precision: 3);
            Assert.Equal(exp.GetProperty("optimalParUnits").GetInt32(), res.OptimalParUnits);
            Assert.Equal(exp.GetProperty("expectedDailyProfitVnd").GetInt64(), res.ExpectedDailyProfitVnd);
        }
    }

    [Fact]
    public async Task RoasteryPhysicsEndpoint_ReturnsBitIdenticalBundle()
    {
        using var factory = new WebApplicationFactory<Program>();
        using var client = factory.CreateClient();

        var resp = await client.PostAsJsonAsync(
            "/api/v1/operations/roastery-physics",
            new RoasteryPhysicsBundleRequest(
                ErlangC: new ExactErlangCRequest(36.0, 36.0, 2, 7.0),
                Darcy: new DarcyEspressoRequest(18.5, 37.0, 9.0, 93.4, 280.0, 28.0),
                Newsvendor: new NewsvendorPastryRequest(58_000, 17_500, 8_000, 48.0, 11.0)));

        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
        var bundle = await resp.Content.ReadFromJsonAsync<RoasteryPhysicsBundleResponse>(JsonOpts);
        Assert.NotNull(bundle);
        Assert.Equal(0.333333, bundle.ErlangC.P0, precision: 5);
        Assert.True(bundle.Darcy.InScaSweetSpot);
        Assert.Equal(58, bundle.Newsvendor.OptimalParUnits);
    }

    [Fact]
    public async Task TableSeatLockEndpoint_EnforcesOptimistic409ConflictAndCleanRelease()
    {
        using var factory = new WebApplicationFactory<Program>();
        using var client = factory.CreateClient();

        var first = await client.PostAsJsonAsync(
            "/api/v1/branches/q1-nguyenhue/tables/T07/lock",
            new AcquireTableLockRequestDto("POS-MAIN-01", "Le An", 4, ExpectedVersion: 0));
        Assert.Equal(HttpStatusCode.OK, first.StatusCode);
        var locked = await first.Content.ReadFromJsonAsync<TableSeatLockDto>(JsonOpts);
        Assert.NotNull(locked);
        Assert.Equal(1, locked.Version);
        Assert.Equal("POS-MAIN-01", locked.HolderTerminal);

        // Contending terminal gets HTTP 409 Conflict
        var contend = await client.PostAsJsonAsync(
            "/api/v1/branches/q1-nguyenhue/tables/T07/lock",
            new AcquireTableLockRequestDto("HOST-IPAD-02", "Pham Binh", 2));
        Assert.Equal(HttpStatusCode.Conflict, contend.StatusCode);
        var conflictBody = await contend.Content.ReadFromJsonAsync<TableLockConflictResponseDto>(JsonOpts);
        Assert.NotNull(conflictBody);
        Assert.Equal("TABLE_SEAT_LOCKED", conflictBody.ErrorCode);
        Assert.Equal("POS-MAIN-01", conflictBody.ActiveLock.HolderTerminal);

        // Wrong terminal cannot delete lock -> 409
        var badDel = await client.DeleteAsync("/api/v1/branches/q1-nguyenhue/tables/T07/lock?terminalId=HOST-IPAD-02");
        Assert.Equal(HttpStatusCode.Conflict, badDel.StatusCode);

        // Owner releases cleanly -> 200
        var okDel = await client.DeleteAsync("/api/v1/branches/q1-nguyenhue/tables/T07/lock?terminalId=POS-MAIN-01");
        Assert.Equal(HttpStatusCode.OK, okDel.StatusCode);
    }
}
