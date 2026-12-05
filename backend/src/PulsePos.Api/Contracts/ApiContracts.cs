using PulsePos.Domain.Models;

namespace PulsePos.Api.Contracts;

public sealed record CreateOrderRequestDto(
    string TableId,
    string? Channel,
    IReadOnlyList<OrderLineInput> Lines,
    string? VoucherCode = null,
    bool VatEnabled = true,
    decimal VatRate = 0.08m,
    int? SplitGuestCount = null
);

public sealed record CreateOrderResponseDto(
    string OrderCode,
    string BranchId,
    string TableId,
    string Channel,
    string IdempotencyKey,
    bool IdempotentReplay,
    DateTimeOffset CreatedAtUtc,
    IReadOnlyList<PricedOrderLine> Lines,
    OrderPricingSummary Pricing,
    KdsTicket KdsTicket,
    IReadOnlyDictionary<string, int> DeductedIngredients,
    IReadOnlyList<AutoPoLine> TriggeredRestockAlerts
);

public sealed record StockConflictResponseDto(
    string ErrorCode,
    string Message,
    string BranchId,
    IReadOnlyList<StockShortage> Shortages,
    bool AutoPoTriggered,
    IReadOnlyList<AutoPoLine> AutoPoAlerts
);

public sealed record AdvanceKdsRequestDto(
    KdsStatus? TargetStatus = null
);

public sealed record AdvanceKdsResponseDto(
    KdsTicket Ticket,
    KdsStatus PreviousStatus,
    KdsStatus CurrentStatus,
    int SlaElapsedSeconds,
    KdsSlaTier SlaTier,
    bool SlaMet
);

public sealed record BranchAutoPoResponseDto(
    AutoPoDocument PurchaseOrder,
    IReadOnlyList<InventoryItem> InventorySnapshot,
    int ActiveRestockAlertCount
);

public sealed record ApiErrorDto(
    string ErrorCode,
    string Message
);

public sealed record AcquireTableLockRequestDto(
    string TerminalId,
    string GuestName = "Walk-in Guest",
    int PartySize = 2,
    int? ExpectedVersion = null,
    int TtlSeconds = 900
);

public sealed record TableSeatLockDto(
    string LockId,
    string TableId,
    string BranchId,
    string HolderTerminal,
    string GuestName,
    int PartySize,
    int Version,
    DateTimeOffset AcquiredAtUtc,
    DateTimeOffset ExpiresAtUtc
);

public sealed record TableLockConflictResponseDto(
    string ErrorCode,
    string Message,
    TableSeatLockDto ActiveLock
);
