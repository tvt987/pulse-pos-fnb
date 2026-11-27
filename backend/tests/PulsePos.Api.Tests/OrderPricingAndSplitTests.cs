using PulsePos.Domain.Models;
using PulsePos.Domain.Services;
using Xunit;

namespace PulsePos.Api.Tests;

public sealed class OrderPricingAndSplitTests
{
    [Fact]
    public void CalculateOrderPricing_AppliesModifiersVoucherAndEightPercentVat()
    {
        var lines = new List<OrderLineInput>
        {
            // Dirty Matcha 85,000 + Size L 10,000 + Oat Milk 12,000 = 107,000 x 2 = 214,000
            new("item-dirty-matcha", 2, ["size-l", "addon-oat"], "Less ice"),
            // Croissant 58,000 x 1 = 58,000
            new("item-croissant", 1)
        };

        var (priced, summary) = OrderPricingEngine.CalculateOrderPricing(
            lines, voucherCode: "PULSE10", vatEnabled: true, vatRate: 0.08m);

        Assert.Equal(2, priced.Count);
        Assert.Equal(272_000, summary.SubtotalVnd);
        Assert.Equal(27_200, summary.DiscountVnd); // 10%
        Assert.Equal("PULSE10", summary.AppliedVoucherCode);
        Assert.Equal(244_800, summary.TaxableAmountVnd);
        Assert.Equal(19_584, summary.VatVnd);      // 244,800 * 0.08 = 19,584
        Assert.Equal(264_384, summary.GrandTotalVnd);
        Assert.Equal(3, summary.ItemCount);
    }

    [Fact]
    public void CalculateOrderPricing_SupportsTenPercentVatAndFixedVoucher()
    {
        var lines = new List<OrderLineInput>
        {
            new("item-salmon-tartine", 1, ["prep-extra-egg"]) // 165,000 + 22,000 = 187,000
        };

        var (_, summary) = OrderPricingEngine.CalculateOrderPricing(
            lines, voucherCode: "MORNING20K", vatEnabled: true, vatRate: 0.10m);

        Assert.Equal(187_000, summary.SubtotalVnd);
        Assert.Equal(20_000, summary.DiscountVnd);
        Assert.Equal(167_000, summary.TaxableAmountVnd);
        Assert.Equal(16_700, summary.VatVnd);
        Assert.Equal(183_700, summary.GrandTotalVnd);
    }

    [Fact]
    public void CalculateOrderPricing_RejectsVoucherBelowMinimumSpendAndInvalidVat()
    {
        var singleCroissant = new List<OrderLineInput> { new("item-croissant", 1) };

        var minSpendEx = Assert.Throws<PricingValidationException>(() =>
            OrderPricingEngine.CalculateOrderPricing(singleCroissant, voucherCode: "MORNING20K"));
        Assert.Equal("VOUCHER_MIN_SPEND", minSpendEx.ErrorCode);

        var badVatEx = Assert.Throws<PricingValidationException>(() =>
            OrderPricingEngine.CalculateOrderPricing(singleCroissant, vatEnabled: true, vatRate: 0.15m));
        Assert.Equal("INVALID_VAT_RATE", badVatEx.ErrorCode);
    }

    [Theory]
    [InlineData(100_000, 3, 33_334, 33_333)]
    [InlineData(264_385, 4, 66_097, 66_096)]
    [InlineData(250_000, 5, 50_000, 50_000)]
    public void CalculateEqualSplit_GuaranteesZeroDriftExactReconciliation(
        long totalVnd,
        int guestCount,
        long expectedFirstGuest,
        long expectedOtherGuest)
    {
        var split = OrderPricingEngine.CalculateEqualSplit(totalVnd, guestCount);

        Assert.Equal(guestCount, split.Shares.Count);
        Assert.Equal(expectedFirstGuest, split.Shares[0].AmountVnd);
        Assert.All(split.Shares.Skip(1), s => Assert.Equal(expectedOtherGuest, s.AmountVnd));
        Assert.Equal(totalVnd, split.Shares.Sum(s => s.AmountVnd));
    }

    [Fact]
    public void CalculateOrderPricing_CanDisableVatCleanly()
    {
        var lines = new List<OrderLineInput> { new("item-flat-white", 2) };
        var (_, summary) = OrderPricingEngine.CalculateOrderPricing(lines, vatEnabled: false);

        Assert.Equal(136_000, summary.SubtotalVnd);
        Assert.Equal(0, summary.VatVnd);
        Assert.Equal(0.00m, summary.VatRate);
        Assert.Equal(136_000, summary.GrandTotalVnd);
    }
}
