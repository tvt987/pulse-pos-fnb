namespace PulsePos.Domain.Models;

public enum KdsStatus
{
    QUEUED,
    PREPARING,
    READY,
    SERVED
}

public enum KdsSlaTier
{
    Normal,
    Warning,
    Critical
}

public sealed record KdsTicketItem(
    string LineId,
    string MenuItemId,
    string Sku,
    string NameEn,
    string Station,
    int Quantity,
    IReadOnlyList<string> Modifiers,
    string Note,
    bool Completed
);

public sealed record KdsTicket(
    string TicketId,
    string OrderCode,
    string BranchId,
    string TableId,
    string Channel,
    KdsStatus Status,
    DateTimeOffset CreatedAtUtc,
    DateTimeOffset? StartedAtUtc,
    DateTimeOffset? ReadyAtUtc,
    DateTimeOffset? ServedAtUtc,
    IReadOnlyList<KdsTicketItem> Items
);

public sealed record KdsAdvanceResult(
    KdsTicket Ticket,
    KdsStatus PreviousStatus,
    KdsStatus CurrentStatus,
    int SlaElapsedSeconds,
    KdsSlaTier SlaTier,
    bool SlaMet
);
