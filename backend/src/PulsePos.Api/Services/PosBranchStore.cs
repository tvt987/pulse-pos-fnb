using System.Collections.Concurrent;
using PulsePos.Api.Contracts;
using PulsePos.Domain.Catalog;
using PulsePos.Domain.Models;
using PulsePos.Domain.Services;

namespace PulsePos.Api.Services;

public sealed class PosBranchStore
{
    private sealed class BranchRuntimeState
    {
        public object SyncLock { get; } = new();
        public required BranchProfile Profile { get; init; }
        public required List<InventoryItem> Inventory { get; set; }
        public int OrderSequence { get; set; }
        public Dictionary<string, CreateOrderResponseDto> IdempotencyCache { get; } =
            new(StringComparer.Ordinal);
        public Dictionary<string, KdsTicket> Tickets { get; } =
            new(StringComparer.OrdinalIgnoreCase);
        public Dictionary<string, TableSeatLockDto> TableLocks { get; } =
            new(StringComparer.OrdinalIgnoreCase);
    }

    private readonly ConcurrentDictionary<string, BranchRuntimeState> _branches =
        new(StringComparer.OrdinalIgnoreCase);

    private readonly ConcurrentDictionary<string, string> _ticketBranchIndex =
        new(StringComparer.OrdinalIgnoreCase);

    private readonly TimeProvider _timeProvider;

    public PosBranchStore(TimeProvider? timeProvider = null)
    {
        _timeProvider = timeProvider ?? TimeProvider.System;
        SeedBranches();
    }

    private void SeedBranches()
    {
        int seqSeed = 1048;
        foreach (var profile in RoasteryCatalog.Branches.Values)
        {
            _branches[profile.BranchId] = new BranchRuntimeState
            {
                Profile = profile,
                Inventory = RoasteryCatalog.CreateInitialBranchInventory(profile.BranchId),
                OrderSequence = seqSeed
            };
            seqSeed += 1000;
        }
    }

    public IReadOnlyList<string> GetBranchIds() => _branches.Keys.OrderBy(k => k).ToList();

    public sealed record CreateOrderOperationResult(
        int StatusCode,
        bool IsReplay,
        CreateOrderResponseDto? CreatedOrder = null,
        StockConflictResponseDto? Conflict = null,
        ApiErrorDto? Error = null
    );

    public CreateOrderOperationResult CreateOrder(
        string branchId,
        string idempotencyKey,
        CreateOrderRequestDto request)
    {
        if (string.IsNullOrWhiteSpace(idempotencyKey))
        {
            return new CreateOrderOperationResult(
                StatusCodes.Status400BadRequest,
                false,
                Error: new ApiErrorDto("MISSING_IDEMPOTENCY_KEY", "Header 'Idempotency-Key' is required."));
        }

        if (!_branches.TryGetValue(branchId, out var branchState))
        {
            return new CreateOrderOperationResult(
                StatusCodes.Status404NotFound,
                false,
                Error: new ApiErrorDto("BRANCH_NOT_FOUND", $"Branch '{branchId}' does not exist."));
        }

        string tableId = string.IsNullOrWhiteSpace(request.TableId) ? "T01" : request.TableId.Trim().ToUpperInvariant();
        string channel = string.IsNullOrWhiteSpace(request.Channel) ? "dine-in" : request.Channel.Trim().ToLowerInvariant();

        lock (branchState.SyncLock)
        {
            if (branchState.IdempotencyCache.TryGetValue(idempotencyKey, out var cached))
            {
                var replay = cached with { IdempotentReplay = true };
                return new CreateOrderOperationResult(
                    StatusCodes.Status200OK,
                    IsReplay: true,
                    CreatedOrder: replay);
            }

            IReadOnlyList<PricedOrderLine> pricedLines;
            OrderPricingSummary pricingSummary;
            try
            {
                (pricedLines, pricingSummary) = OrderPricingEngine.CalculateOrderPricing(
                    request.Lines,
                    request.VoucherCode,
                    request.VatEnabled,
                    request.VatRate,
                    request.SplitGuestCount);
            }
            catch (PricingValidationException ex)
            {
                return new CreateOrderOperationResult(
                    StatusCodes.Status400BadRequest,
                    false,
                    Error: new ApiErrorDto(ex.ErrorCode, ex.Message));
            }

            var deduction = InventoryDeductionEngine.TryDeductAtomically(
                branchState.Inventory,
                pricedLines);

            if (!deduction.Succeeded)
            {
                var conflict = new StockConflictResponseDto(
                    ErrorCode: "INSUFFICIENT_INVENTORY",
                    Message: "Atomic recipe deduction failed due to insufficient ingredient stock. No stock was mutated.",
                    BranchId: branchState.Profile.BranchId,
                    Shortages: deduction.Shortages,
                    AutoPoTriggered: deduction.TriggeredRestockAlerts.Count > 0,
                    AutoPoAlerts: deduction.TriggeredRestockAlerts);

                return new CreateOrderOperationResult(
                    StatusCodes.Status409Conflict,
                    false,
                    Conflict: conflict);
            }

            // Commit atomic stock update, order sequence, and KDS ticket enqueue inside critical section
            branchState.Inventory = deduction.UpdatedInventory.ToList();
            branchState.OrderSequence += 1;

            var utcNow = _timeProvider.GetUtcNow();
            string orderCode = $"POS-{branchState.OrderSequence}";
            string ticketId = $"kds-{branchState.Profile.ShortCode.ToLowerInvariant()}-{branchState.OrderSequence}";

            var ticket = KdsStateMachine.CreateTicket(
                ticketId: ticketId,
                orderCode: orderCode,
                branchId: branchState.Profile.BranchId,
                tableId: tableId,
                channel: channel,
                lines: pricedLines,
                createdAtUtc: utcNow);

            branchState.Tickets[ticket.TicketId] = ticket;
            _ticketBranchIndex[ticket.TicketId] = branchState.Profile.BranchId;

            var response = new CreateOrderResponseDto(
                OrderCode: orderCode,
                BranchId: branchState.Profile.BranchId,
                TableId: tableId,
                Channel: channel,
                IdempotencyKey: idempotencyKey,
                IdempotentReplay: false,
                CreatedAtUtc: utcNow,
                Lines: pricedLines,
                Pricing: pricingSummary,
                KdsTicket: ticket,
                DeductedIngredients: deduction.RequiredAmounts,
                TriggeredRestockAlerts: deduction.TriggeredRestockAlerts);

            branchState.IdempotencyCache[idempotencyKey] = response;

            return new CreateOrderOperationResult(
                StatusCodes.Status201Created,
                IsReplay: false,
                CreatedOrder: response);
        }
    }

    public sealed record AdvanceKdsOperationResult(
        int StatusCode,
        AdvanceKdsResponseDto? Data = null,
        ApiErrorDto? Error = null
    );

    public AdvanceKdsOperationResult AdvanceKdsTicket(string ticketId, KdsStatus? targetStatus = null)
    {
        if (!_ticketBranchIndex.TryGetValue(ticketId, out var branchId) ||
            !_branches.TryGetValue(branchId, out var branchState))
        {
            return new AdvanceKdsOperationResult(
                StatusCodes.Status404NotFound,
                Error: new ApiErrorDto("TICKET_NOT_FOUND", $"KDS ticket '{ticketId}' does not exist."));
        }

        lock (branchState.SyncLock)
        {
            if (!branchState.Tickets.TryGetValue(ticketId, out var currentTicket))
            {
                return new AdvanceKdsOperationResult(
                    StatusCodes.Status404NotFound,
                    Error: new ApiErrorDto("TICKET_NOT_FOUND", $"KDS ticket '{ticketId}' does not exist."));
            }

            try
            {
                var result = KdsStateMachine.Advance(
                    currentTicket,
                    _timeProvider.GetUtcNow(),
                    targetStatus);

                branchState.Tickets[ticketId] = result.Ticket;

                return new AdvanceKdsOperationResult(
                    StatusCodes.Status200OK,
                    Data: new AdvanceKdsResponseDto(
                        Ticket: result.Ticket,
                        PreviousStatus: result.PreviousStatus,
                        CurrentStatus: result.CurrentStatus,
                        SlaElapsedSeconds: result.SlaElapsedSeconds,
                        SlaTier: result.SlaTier,
                        SlaMet: result.SlaMet));
            }
            catch (KdsTransitionException ex)
            {
                return new AdvanceKdsOperationResult(
                    StatusCodes.Status409Conflict,
                    Error: new ApiErrorDto(ex.ErrorCode, ex.Message));
            }
        }
    }

    public BranchAutoPoResponseDto? GetBranchAutoPo(string branchId)
    {
        if (!_branches.TryGetValue(branchId, out var branchState))
        {
            return null;
        }

        lock (branchState.SyncLock)
        {
            var snapshot = branchState.Inventory.ToList();
            var po = InventoryDeductionEngine.BuildAutoPurchaseOrder(
                branchState.Profile,
                snapshot,
                _timeProvider.GetUtcNow());

            return new BranchAutoPoResponseDto(
                PurchaseOrder: po,
                InventorySnapshot: snapshot,
                ActiveRestockAlertCount: po.TotalLines);
        }
    }

    public sealed record TableLockOperationResult(
        int StatusCode,
        TableSeatLockDto? Lock = null,
        TableLockConflictResponseDto? Conflict = null,
        ApiErrorDto? Error = null
    );

    public TableLockOperationResult AcquireTableLock(
        string branchId,
        string tableId,
        AcquireTableLockRequestDto request)
    {
        if (!_branches.TryGetValue(branchId, out var branchState))
        {
            return new TableLockOperationResult(
                StatusCodes.Status404NotFound,
                Error: new ApiErrorDto("BRANCH_NOT_FOUND", $"Branch '{branchId}' does not exist."));
        }

        string normalizedTable = string.IsNullOrWhiteSpace(tableId) ? "T01" : tableId.Trim().ToUpperInvariant();
        string terminal = string.IsNullOrWhiteSpace(request.TerminalId) ? "POS-MAIN" : request.TerminalId.Trim();
        int ttlSec = Math.Clamp(request.TtlSeconds > 0 ? request.TtlSeconds : 900, 60, 3600);
        int partySize = Math.Clamp(request.PartySize > 0 ? request.PartySize : 2, 1, 10);

        lock (branchState.SyncLock)
        {
            var now = _timeProvider.GetUtcNow();
            if (branchState.TableLocks.TryGetValue(normalizedTable, out var existing) &&
                existing.ExpiresAtUtc <= now)
            {
                branchState.TableLocks.Remove(normalizedTable);
                existing = null;
            }

            if (existing is not null &&
                !string.Equals(existing.HolderTerminal, terminal, StringComparison.OrdinalIgnoreCase))
            {
                return new TableLockOperationResult(
                    StatusCodes.Status409Conflict,
                    Conflict: new TableLockConflictResponseDto(
                        ErrorCode: "TABLE_SEAT_LOCKED",
                        Message: $"Table '{normalizedTable}' is currently locked by terminal '{existing.HolderTerminal}'.",
                        ActiveLock: existing));
            }

            int currentVersion = existing?.Version ?? 0;
            if (request.ExpectedVersion.HasValue && request.ExpectedVersion.Value != currentVersion)
            {
                var placeholder = existing ?? new TableSeatLockDto(
                    "none", normalizedTable, branchState.Profile.BranchId, "", "", 0, currentVersion, now, now);
                return new TableLockOperationResult(
                    StatusCodes.Status409Conflict,
                    Conflict: new TableLockConflictResponseDto(
                        ErrorCode: "VERSION_CONFLICT",
                        Message: $"Optimistic lock version mismatch: expected v{request.ExpectedVersion.Value}, actual v{currentVersion}.",
                        ActiveLock: placeholder));
            }

            int nextVersion = currentVersion + 1;
            var nextLock = new TableSeatLockDto(
                LockId: $"LK-{normalizedTable}-V{nextVersion}",
                TableId: normalizedTable,
                BranchId: branchState.Profile.BranchId,
                HolderTerminal: terminal,
                GuestName: string.IsNullOrWhiteSpace(request.GuestName) ? "Walk-in Guest" : request.GuestName.Trim(),
                PartySize: partySize,
                Version: nextVersion,
                AcquiredAtUtc: now,
                ExpiresAtUtc: now.AddSeconds(ttlSec));

            branchState.TableLocks[normalizedTable] = nextLock;

            return new TableLockOperationResult(
                StatusCodes.Status200OK,
                Lock: nextLock);
        }
    }

    public int ReleaseTableLock(string branchId, string tableId, string? terminalId = null)
    {
        if (!_branches.TryGetValue(branchId, out var branchState))
        {
            return StatusCodes.Status404NotFound;
        }

        string normalizedTable = string.IsNullOrWhiteSpace(tableId) ? "T01" : tableId.Trim().ToUpperInvariant();
        lock (branchState.SyncLock)
        {
            if (!branchState.TableLocks.TryGetValue(normalizedTable, out var existing))
            {
                return StatusCodes.Status404NotFound;
            }
            if (!string.IsNullOrWhiteSpace(terminalId) &&
                !string.Equals(existing.HolderTerminal, terminalId.Trim(), StringComparison.OrdinalIgnoreCase))
            {
                return StatusCodes.Status409Conflict;
            }
            branchState.TableLocks.Remove(normalizedTable);
            return StatusCodes.Status200OK;
        }
    }
}
