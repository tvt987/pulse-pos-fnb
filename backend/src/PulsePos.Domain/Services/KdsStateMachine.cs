using PulsePos.Domain.Models;

namespace PulsePos.Domain.Services;

public sealed class KdsTransitionException : Exception
{
    public string ErrorCode { get; }

    public KdsTransitionException(string errorCode, string message) : base(message)
    {
        ErrorCode = errorCode;
    }
}

public static class KdsStateMachine
{
    public const int SlaWarningSeconds = 180;  // 3 minutes
    public const int SlaCriticalSeconds = 360; // 6 minutes

    public static KdsSlaTier ResolveSlaTier(int elapsedSeconds)
    {
        if (elapsedSeconds >= SlaCriticalSeconds) return KdsSlaTier.Critical;
        if (elapsedSeconds >= SlaWarningSeconds) return KdsSlaTier.Warning;
        return KdsSlaTier.Normal;
    }

    public static KdsStatus GetNextStatus(KdsStatus current) => current switch
    {
        KdsStatus.QUEUED => KdsStatus.PREPARING,
        KdsStatus.PREPARING => KdsStatus.READY,
        KdsStatus.READY => KdsStatus.SERVED,
        KdsStatus.SERVED => throw new KdsTransitionException(
            "TICKET_ALREADY_SERVED",
            "KDS ticket is already in terminal state SERVED."),
        _ => throw new KdsTransitionException("INVALID_STATUS", $"Unsupported KDS status '{current}'.")
    };

    public static KdsTicket CreateTicket(
        string ticketId,
        string orderCode,
        string branchId,
        string tableId,
        string channel,
        IReadOnlyList<PricedOrderLine> lines,
        DateTimeOffset createdAtUtc)
    {
        var items = lines.Select(l => new KdsTicketItem(
            LineId: l.LineId,
            MenuItemId: l.MenuItemId,
            Sku: l.Sku,
            NameEn: l.NameEn,
            Station: l.Station,
            Quantity: l.Quantity,
            Modifiers: l.ModifierIds,
            Note: l.Note,
            Completed: false)).ToList();

        return new KdsTicket(
            TicketId: ticketId,
            OrderCode: orderCode,
            BranchId: branchId,
            TableId: tableId,
            Channel: channel,
            Status: KdsStatus.QUEUED,
            CreatedAtUtc: createdAtUtc,
            StartedAtUtc: null,
            ReadyAtUtc: null,
            ServedAtUtc: null,
            Items: items);
    }

    public static KdsAdvanceResult Advance(
        KdsTicket ticket,
        DateTimeOffset utcNow,
        KdsStatus? requestedTarget = null)
    {
        KdsStatus expectedNext = GetNextStatus(ticket.Status);
        if (requestedTarget.HasValue && requestedTarget.Value != expectedNext)
        {
            throw new KdsTransitionException(
                "INVALID_KDS_TRANSITION",
                $"Strict KDS SLA transition requires {ticket.Status} -> {expectedNext}, but received {requestedTarget.Value}.");
        }

        DateTimeOffset? startedAt = ticket.StartedAtUtc;
        DateTimeOffset? readyAt = ticket.ReadyAtUtc;
        DateTimeOffset? servedAt = ticket.ServedAtUtc;
        IReadOnlyList<KdsTicketItem> nextItems = ticket.Items;

        switch (expectedNext)
        {
            case KdsStatus.PREPARING:
                startedAt ??= utcNow;
                break;
            case KdsStatus.READY:
                startedAt ??= utcNow;
                readyAt = utcNow;
                nextItems = ticket.Items.Select(i => i with { Completed = true }).ToList();
                break;
            case KdsStatus.SERVED:
                startedAt ??= utcNow;
                readyAt ??= utcNow;
                servedAt = utcNow;
                nextItems = ticket.Items.Select(i => i with { Completed = true }).ToList();
                break;
        }

        var updated = ticket with
        {
            Status = expectedNext,
            StartedAtUtc = startedAt,
            ReadyAtUtc = readyAt,
            ServedAtUtc = servedAt,
            Items = nextItems
        };

        var slaEnd = updated.ReadyAtUtc ?? utcNow;
        int elapsedSeconds = Math.Max(0, (int)Math.Floor((slaEnd - updated.CreatedAtUtc).TotalSeconds));
        var slaTier = ResolveSlaTier(elapsedSeconds);

        return new KdsAdvanceResult(
            Ticket: updated,
            PreviousStatus: ticket.Status,
            CurrentStatus: updated.Status,
            SlaElapsedSeconds: elapsedSeconds,
            SlaTier: slaTier,
            SlaMet: elapsedSeconds <= SlaCriticalSeconds);
    }
}
