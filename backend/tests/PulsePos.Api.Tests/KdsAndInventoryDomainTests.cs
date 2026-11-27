using PulsePos.Domain.Catalog;
using PulsePos.Domain.Models;
using PulsePos.Domain.Services;
using Xunit;

namespace PulsePos.Api.Tests;

public sealed class KdsAndInventoryDomainTests
{
    [Fact]
    public void KdsStateMachine_EnforcesStrictForwardSlaProgression()
    {
        var t0 = new DateTimeOffset(2026, 11, 27, 9, 0, 0, TimeSpan.Zero);
        var (lines, _) = OrderPricingEngine.CalculateOrderPricing([new("item-flat-white", 1)]);
        var ticket = KdsStateMachine.CreateTicket("kds-1", "POS-1049", "q1-nguyenhue", "T01", "dine-in", lines, t0);

        var prep = KdsStateMachine.Advance(ticket, t0.AddSeconds(45));
        Assert.Equal(KdsStatus.PREPARING, prep.CurrentStatus);
        Assert.Equal(45, prep.SlaElapsedSeconds);
        Assert.Equal(KdsSlaTier.Normal, prep.SlaTier);

        var ready = KdsStateMachine.Advance(prep.Ticket, t0.AddSeconds(210));
        Assert.Equal(KdsStatus.READY, ready.CurrentStatus);
        Assert.Equal(210, ready.SlaElapsedSeconds);
        Assert.Equal(KdsSlaTier.Warning, ready.SlaTier);
        Assert.All(ready.Ticket.Items, i => Assert.True(i.Completed));

        var served = KdsStateMachine.Advance(ready.Ticket, t0.AddSeconds(390));
        Assert.Equal(KdsStatus.SERVED, served.CurrentStatus);
        // SLA elapsed stops at ReadyAtUtc (210s)
        Assert.Equal(210, served.SlaElapsedSeconds);
        Assert.True(served.SlaMet);
    }

    [Fact]
    public void KdsStateMachine_RejectsSkippingStagesOrAdvancingPastServed()
    {
        var t0 = DateTimeOffset.UtcNow;
        var (lines, _) = OrderPricingEngine.CalculateOrderPricing([new("item-croissant", 1)]);
        var ticket = KdsStateMachine.CreateTicket("kds-2", "POS-1050", "q1-nguyenhue", "T02", "dine-in", lines, t0);

        var skipEx = Assert.Throws<KdsTransitionException>(() =>
            KdsStateMachine.Advance(ticket, t0.AddSeconds(30), KdsStatus.READY));
        Assert.Equal("INVALID_KDS_TRANSITION", skipEx.ErrorCode);

        var t1 = KdsStateMachine.Advance(ticket, t0.AddSeconds(20)).Ticket;
        var t2 = KdsStateMachine.Advance(t1, t0.AddSeconds(60)).Ticket;
        var t3 = KdsStateMachine.Advance(t2, t0.AddSeconds(90)).Ticket;

        var terminalEx = Assert.Throws<KdsTransitionException>(() =>
            KdsStateMachine.Advance(t3, t0.AddSeconds(120)));
        Assert.Equal("TICKET_ALREADY_SERVED", terminalEx.ErrorCode);
    }

    [Fact]
    public void InventoryDeductionEngine_RejectsOrderAtomicallyWithZeroPartialMutation()
    {
        var inventory = RoasteryCatalog.CreateInitialBranchInventory("q1-nguyenhue");
        int beansBefore = inventory.Single(i => i.Id == "ing-beans").CurrentStock;
        int croissantBefore = inventory.Single(i => i.Id == "ing-croissant").CurrentStock; // seeded = 9

        // Order needs beans (ample) AND 15 croissants (exceeds available 9!)
        var (lines, _) = OrderPricingEngine.CalculateOrderPricing([
            new("item-flat-white", 2),
            new("item-croissant", 15)
        ]);

        var outcome = InventoryDeductionEngine.TryDeductAtomically(inventory, lines);

        Assert.False(outcome.Succeeded);
        Assert.Single(outcome.Shortages);
        Assert.Equal("ing-croissant", outcome.Shortages[0].IngredientId);
        Assert.Equal(15, outcome.Shortages[0].RequiredAmount);
        Assert.Equal(croissantBefore, outcome.Shortages[0].AvailableStock);
        Assert.Equal(15 - croissantBefore, outcome.Shortages[0].DeficitAmount);
        Assert.NotEmpty(outcome.TriggeredRestockAlerts);
        Assert.Equal("URGENT", outcome.TriggeredRestockAlerts[0].Priority);

        // Critical invariant: beans were NOT deducted even though beans had enough stock
        Assert.Equal(beansBefore, outcome.UpdatedInventory.Single(i => i.Id == "ing-beans").CurrentStock);
        Assert.Equal(croissantBefore, outcome.UpdatedInventory.Single(i => i.Id == "ing-croissant").CurrentStock);
    }

    [Fact]
    public void InventoryDeductionEngine_DeductsRecipePlusModifierAndTriggersAutoPo()
    {
        var inventory = RoasteryCatalog.CreateInitialBranchInventory("q1-nguyenhue");
        int oatBefore = inventory.Single(i => i.Id == "ing-oat-milk").CurrentStock; // 1650 ml

        // 2x Dirty Matcha (150ml each) + Size L (60ml each) + Oat Milk addon (160ml each) = 740ml
        // 1650 - 740 = 910 (Low) ; order 3x -> 1650 - 1110 = 540 <= 900 (Critical -> URGENT alert!)
        var (lines, _) = OrderPricingEngine.CalculateOrderPricing([
            new("item-dirty-matcha", 3, ["size-l", "addon-oat"])
        ]);

        var outcome = InventoryDeductionEngine.TryDeductAtomically(inventory, lines);

        Assert.True(outcome.Succeeded);
        Assert.Empty(outcome.Shortages);
        Assert.Equal(oatBefore - 1110, outcome.UpdatedInventory.Single(i => i.Id == "ing-oat-milk").CurrentStock);
        Assert.Contains(outcome.TriggeredRestockAlerts, a => a.IngredientId == "ing-oat-milk" && a.Priority == "URGENT");
    }
}
