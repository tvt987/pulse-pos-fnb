using PulsePos.Domain.Catalog;
using PulsePos.Domain.Models;

namespace PulsePos.Domain.Services;

public sealed class PricingValidationException : Exception
{
    public string ErrorCode { get; }

    public PricingValidationException(string errorCode, string message) : base(message)
    {
        ErrorCode = errorCode;
    }
}

public static class OrderPricingEngine
{
    public static readonly decimal[] AllowedVatRates = [0.00m, 0.08m, 0.10m];

    public static (IReadOnlyList<PricedOrderLine> Lines, OrderPricingSummary Summary) CalculateOrderPricing(
        IReadOnlyList<OrderLineInput> lineInputs,
        string? voucherCode = null,
        bool vatEnabled = true,
        decimal vatRate = 0.08m,
        int? splitGuestCount = null)
    {
        if (lineInputs is null || lineInputs.Count == 0)
        {
            throw new PricingValidationException("EMPTY_ORDER", "Order must contain at least one menu item.");
        }

        if (vatEnabled && vatRate != 0.08m && vatRate != 0.10m)
        {
            throw new PricingValidationException(
                "INVALID_VAT_RATE",
                "Supported Vietnam F&B VAT rates are 0.08 (8%) or 0.10 (10%).");
        }

        var pricedLines = new List<PricedOrderLine>(lineInputs.Count);

        for (int i = 0; i < lineInputs.Count; i++)
        {
            var input = lineInputs[i];
            if (input.Quantity <= 0 || input.Quantity > 99)
            {
                throw new PricingValidationException(
                    "INVALID_QUANTITY",
                    $"Line quantity for '{input.MenuItemId}' must be between 1 and 99.");
            }

            if (!RoasteryCatalog.MenuItems.TryGetValue(input.MenuItemId, out var menuItem))
            {
                throw new PricingValidationException(
                    "UNKNOWN_MENU_ITEM",
                    $"Unknown menu item '{input.MenuItemId}'.");
            }

            long modifierDelta = 0;
            var resolvedModifiers = new List<string>();
            if (input.ModifierIds is not null)
            {
                foreach (var modId in input.ModifierIds)
                {
                    if (!RoasteryCatalog.Modifiers.TryGetValue(modId, out var mod))
                    {
                        throw new PricingValidationException(
                            "UNKNOWN_MODIFIER",
                            $"Unknown modifier '{modId}'.");
                    }
                    modifierDelta += mod.PriceDeltaVnd;
                    resolvedModifiers.Add(mod.Id);
                }
            }

            long unitPrice = Math.Max(0, menuItem.PriceVnd + modifierDelta);
            long lineTotal = unitPrice * input.Quantity;

            pricedLines.Add(new PricedOrderLine(
                LineId: $"ln-{i + 1}-{menuItem.Sku.ToLowerInvariant()}",
                MenuItemId: menuItem.Id,
                Sku: menuItem.Sku,
                NameEn: menuItem.NameEn,
                Station: menuItem.Station,
                BasePriceVnd: menuItem.PriceVnd,
                Quantity: input.Quantity,
                ModifierIds: resolvedModifiers,
                Note: (input.Note ?? string.Empty).Trim(),
                UnitPriceVnd: unitPrice,
                LineTotalVnd: lineTotal));
        }

        long subtotal = pricedLines.Sum(l => l.LineTotalVnd);
        int itemCount = pricedLines.Sum(l => l.Quantity);

        long discountVnd = 0;
        string? appliedVoucher = null;

        if (!string.IsNullOrWhiteSpace(voucherCode))
        {
            string normalized = voucherCode.Trim().ToUpperInvariant();
            if (!RoasteryCatalog.Vouchers.TryGetValue(normalized, out var voucher))
            {
                throw new PricingValidationException(
                    "INVALID_VOUCHER",
                    $"Promo voucher '{normalized}' does not exist.");
            }

            if (subtotal < voucher.MinSubtotalVnd)
            {
                throw new PricingValidationException(
                    "VOUCHER_MIN_SPEND",
                    $"Voucher '{voucher.Code}' requires a minimum subtotal of {voucher.MinSubtotalVnd:N0} VND.");
            }

            long rawDiscount = voucher.Type == VoucherType.Percent
                ? (long)Math.Round(subtotal * (voucher.Value / 100m), 0, MidpointRounding.AwayFromZero)
                : voucher.Value;

            discountVnd = Math.Min(subtotal, Math.Max(0, rawDiscount));
            appliedVoucher = voucher.Code;
        }

        long taxableAmount = Math.Max(0, subtotal - discountVnd);
        decimal effectiveVatRate = vatEnabled ? vatRate : 0.00m;
        long vatVnd = vatEnabled
            ? (long)Math.Round(taxableAmount * effectiveVatRate, 0, MidpointRounding.AwayFromZero)
            : 0;
        long grandTotal = taxableAmount + vatVnd;

        SplitBillResult? equalSplit = splitGuestCount.HasValue
            ? CalculateEqualSplit(grandTotal, splitGuestCount.Value)
            : null;

        var summary = new OrderPricingSummary(
            SubtotalVnd: subtotal,
            DiscountVnd: discountVnd,
            AppliedVoucherCode: appliedVoucher,
            TaxableAmountVnd: taxableAmount,
            VatEnabled: vatEnabled,
            VatRate: effectiveVatRate,
            VatVnd: vatVnd,
            GrandTotalVnd: grandTotal,
            ItemCount: itemCount,
            EqualSplit: equalSplit);

        return (pricedLines, summary);
    }

    /// <summary>
    /// Splits a VND check across N guests with exact zero-drift integer rounding.
    /// Guest #1 absorbs any indivisible remainder so sum(shares) == totalVnd strictly.
    /// </summary>
    public static SplitBillResult CalculateEqualSplit(long totalVnd, int guestCount)
    {
        if (guestCount < 2 || guestCount > 10)
        {
            throw new PricingValidationException(
                "INVALID_SPLIT_COUNT",
                "Split-bill guest count must be between 2 and 10.");
        }

        long safeTotal = Math.Max(0, totalVnd);
        long baseShare = safeTotal / guestCount;
        long remainder = safeTotal - (baseShare * guestCount);

        var shares = new List<SplitBillShare>(guestCount);
        for (int i = 0; i < guestCount; i++)
        {
            long amount = i == 0 ? baseShare + remainder : baseShare;
            shares.Add(new SplitBillShare(GuestIndex: i + 1, AmountVnd: amount));
        }

        return new SplitBillResult(guestCount, safeTotal, shares);
    }
}
