namespace PulsePos.Domain.Models;

public sealed record BranchProfile(
    string BranchId,
    string ShortCode,
    string NameVi,
    string NameEn,
    string Address,
    string BankCode,
    string BankBin,
    string BankName,
    string BankAccountNo,
    string BankAccountName,
    string TaxId
);

public sealed record RecipeIngredientRequirement(
    string IngredientId,
    int Amount
);

public sealed record ModifierDefinition(
    string Id,
    string GroupId,
    string LabelEn,
    long PriceDeltaVnd,
    RecipeIngredientRequirement? IngredientDeduction = null
);

public sealed record MenuItemDefinition(
    string Id,
    string Sku,
    string Category,
    string Station,
    string NameEn,
    long PriceVnd,
    IReadOnlyList<RecipeIngredientRequirement> Recipe
);

public enum VoucherType
{
    Percent,
    Fixed
}

public sealed record VoucherDefinition(
    string Code,
    VoucherType Type,
    long Value,
    long MinSubtotalVnd
);

public sealed record OrderLineInput(
    string MenuItemId,
    int Quantity,
    IReadOnlyList<string>? ModifierIds = null,
    string? Note = null
);

public sealed record PricedOrderLine(
    string LineId,
    string MenuItemId,
    string Sku,
    string NameEn,
    string Station,
    long BasePriceVnd,
    int Quantity,
    IReadOnlyList<string> ModifierIds,
    string Note,
    long UnitPriceVnd,
    long LineTotalVnd
);

public sealed record SplitBillShare(
    int GuestIndex,
    long AmountVnd
);

public sealed record SplitBillResult(
    int GuestCount,
    long TotalVnd,
    IReadOnlyList<SplitBillShare> Shares
);

public sealed record OrderPricingSummary(
    long SubtotalVnd,
    long DiscountVnd,
    string? AppliedVoucherCode,
    long TaxableAmountVnd,
    bool VatEnabled,
    decimal VatRate,
    long VatVnd,
    long GrandTotalVnd,
    int ItemCount,
    SplitBillResult? EqualSplit = null
);
