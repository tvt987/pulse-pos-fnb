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

public sealed class PulsePosApiIntegrationTests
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
    public async Task HealthEndpoint_ReturnsHealthyWithBranches()
    {
        using var client = CreateIsolatedClient();
        var response = await client.GetAsync("/health");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        string body = await response.Content.ReadAsStringAsync();
        Assert.Contains("\"status\":\"healthy\"", body);
        Assert.Contains("PulsePos.Api", body);
        Assert.Contains("q1-nguyenhue", body);
        Assert.Contains("q2-thaodien", body);
        Assert.Contains("q7-phumyhung", body);
    }

    [Fact]
    public async Task CreateOrder_WithoutIdempotencyKey_Returns400BadRequest()
    {
        using var client = CreateIsolatedClient();
        var req = new CreateOrderRequestDto(
            TableId: "T01",
            Channel: "dine-in",
            Lines: [new OrderLineInput("item-flat-white", 1)]);

        var response = await client.PostAsJsonAsync("/api/v1/branches/q1-nguyenhue/orders", req);
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);

        var err = await response.Content.ReadFromJsonAsync<ApiErrorDto>(JsonOpts);
        Assert.NotNull(err);
        Assert.Equal("MISSING_IDEMPOTENCY_KEY", err.ErrorCode);
    }

    [Fact]
    public async Task CreateOrder_ComputesPricingDeductsInventoryAndEnqueuesKdsTicket()
    {
        using var client = CreateIsolatedClient();

        using var httpReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/branches/q1-nguyenhue/orders");
        httpReq.Headers.Add("Idempotency-Key", "idem-order-001");
        httpReq.Content = JsonContent.Create(new CreateOrderRequestDto(
            TableId: "T04",
            Channel: "dine-in",
            Lines:
            [
                new OrderLineInput("item-dirty-matcha", 2, ["size-l"], "Less ice"),
                new OrderLineInput("item-croissant", 2)
            ],
            VoucherCode: "PULSE10",
            VatEnabled: true,
            VatRate: 0.08m,
            SplitGuestCount: 3));

        var response = await client.SendAsync(httpReq);
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);

        var created = await response.Content.ReadFromJsonAsync<CreateOrderResponseDto>(JsonOpts);
        Assert.NotNull(created);
        Assert.False(created.IdempotentReplay);
        Assert.Equal("POS-1049", created.OrderCode);
        Assert.Equal(KdsStatus.QUEUED, created.KdsTicket.Status);
        Assert.Equal(2, created.DeductedIngredients["ing-croissant"]);
        Assert.NotNull(created.Pricing.EqualSplit);
        Assert.Equal(created.Pricing.GrandTotalVnd, created.Pricing.EqualSplit!.Shares.Sum(s => s.AmountVnd));
    }

    [Fact]
    public async Task CreateOrder_IdempotentReplay_ReturnsOriginalOrderWithoutDoubleStockDeduction()
    {
        using var client = CreateIsolatedClient();

        var payload = new CreateOrderRequestDto(
            TableId: "T02",
            Channel: "dine-in",
            Lines: [new OrderLineInput("item-croissant", 3)]);

        async Task<HttpResponseMessage> PostOnce()
        {
            var msg = new HttpRequestMessage(HttpMethod.Post, "/api/v1/branches/q1-nguyenhue/orders");
            msg.Headers.Add("Idempotency-Key", "idem-replay-key-99");
            msg.Content = JsonContent.Create(payload);
            return await client.SendAsync(msg);
        }

        var firstResp = await PostOnce();
        Assert.Equal(HttpStatusCode.Created, firstResp.StatusCode);
        var firstOrder = await firstResp.Content.ReadFromJsonAsync<CreateOrderResponseDto>(JsonOpts);

        var secondResp = await PostOnce();
        Assert.Equal(HttpStatusCode.OK, secondResp.StatusCode);
        Assert.True(secondResp.Headers.TryGetValues("X-Idempotency-Replay", out var headerVals));
        Assert.Equal("true", headerVals.Single());

        var secondOrder = await secondResp.Content.ReadFromJsonAsync<CreateOrderResponseDto>(JsonOpts);
        Assert.NotNull(firstOrder);
        Assert.NotNull(secondOrder);
        Assert.Equal(firstOrder.OrderCode, secondOrder.OrderCode);
        Assert.Equal(firstOrder.KdsTicket.TicketId, secondOrder.KdsTicket.TicketId);
        Assert.True(secondOrder.IdempotentReplay);

        // Verify croissant stock was deducted ONLY ONCE (9 -> 6, not 9 -> 3)
        var autoPo = await client.GetFromJsonAsync<BranchAutoPoResponseDto>(
            "/api/v1/branches/q1-nguyenhue/inventory/auto-po", JsonOpts);
        Assert.NotNull(autoPo);
        Assert.Equal(6, autoPo.InventorySnapshot.Single(i => i.Id == "ing-croissant").CurrentStock);
    }

    [Fact]
    public async Task CreateOrder_OnAtomicStockDepletion_Returns409ConflictAndTriggersAutoPoAlert()
    {
        using var client = CreateIsolatedClient();

        // q1-nguyenhue starts with 9 croissants; requesting 12 must atomically fail 409 Conflict
        var beforePo = await client.GetFromJsonAsync<BranchAutoPoResponseDto>(
            "/api/v1/branches/q1-nguyenhue/inventory/auto-po", JsonOpts);
        int beansBefore = beforePo!.InventorySnapshot.Single(i => i.Id == "ing-beans").CurrentStock;

        using var msg = new HttpRequestMessage(HttpMethod.Post, "/api/v1/branches/q1-nguyenhue/orders");
        msg.Headers.Add("Idempotency-Key", "idem-depletion-001");
        msg.Content = JsonContent.Create(new CreateOrderRequestDto(
            TableId: "T06",
            Channel: "dine-in",
            Lines:
            [
                new OrderLineInput("item-flat-white", 2),
                new OrderLineInput("item-croissant", 12)
            ]));

        var response = await client.SendAsync(msg);
        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);

        var conflict = await response.Content.ReadFromJsonAsync<StockConflictResponseDto>(JsonOpts);
        Assert.NotNull(conflict);
        Assert.Equal("INSUFFICIENT_INVENTORY", conflict.ErrorCode);
        Assert.True(conflict.AutoPoTriggered);
        Assert.Single(conflict.Shortages);
        Assert.Equal("ing-croissant", conflict.Shortages[0].IngredientId);
        Assert.Equal(3, conflict.Shortages[0].DeficitAmount);
        Assert.Contains(conflict.AutoPoAlerts, a => a.IngredientId == "ing-croissant" && a.Priority == "URGENT");

        // Confirm atomic rollback: beans stock remained completely untouched!
        var afterPo = await client.GetFromJsonAsync<BranchAutoPoResponseDto>(
            "/api/v1/branches/q1-nguyenhue/inventory/auto-po", JsonOpts);
        Assert.Equal(beansBefore, afterPo!.InventorySnapshot.Single(i => i.Id == "ing-beans").CurrentStock);
    }

    [Fact]
    public async Task KdsAdvanceEndpoint_ProgressesFullSlaLifecycleAndBlocksTerminalReAdvance()
    {
        using var client = CreateIsolatedClient();

        using var createMsg = new HttpRequestMessage(HttpMethod.Post, "/api/v1/branches/q2-thaodien/orders");
        createMsg.Headers.Add("Idempotency-Key", "idem-kds-lifecycle");
        createMsg.Content = JsonContent.Create(new CreateOrderRequestDto(
            TableId: "T03",
            Channel: "dine-in",
            Lines: [new OrderLineInput("item-velvet-latte", 1)]));

        var createResp = await client.SendAsync(createMsg);
        var created = await createResp.Content.ReadFromJsonAsync<CreateOrderResponseDto>(JsonOpts);
        string ticketId = created!.KdsTicket.TicketId;

        // QUEUED -> PREPARING
        var step1Resp = await client.PatchAsync($"/api/v1/kds/tickets/{ticketId}/advance", null);
        Assert.Equal(HttpStatusCode.OK, step1Resp.StatusCode);
        var step1 = await step1Resp.Content.ReadFromJsonAsync<AdvanceKdsResponseDto>(JsonOpts);
        Assert.Equal(KdsStatus.QUEUED, step1!.PreviousStatus);
        Assert.Equal(KdsStatus.PREPARING, step1.CurrentStatus);
        Assert.True(step1.SlaElapsedSeconds >= 0);

        // PREPARING -> READY (explicit targetStatus)
        var step2Resp = await client.PatchAsJsonAsync(
            $"/api/v1/kds/tickets/{ticketId}/advance",
            new AdvanceKdsRequestDto(KdsStatus.READY));
        Assert.Equal(HttpStatusCode.OK, step2Resp.StatusCode);
        var step2 = await step2Resp.Content.ReadFromJsonAsync<AdvanceKdsResponseDto>(JsonOpts);
        Assert.Equal(KdsStatus.READY, step2!.CurrentStatus);
        Assert.All(step2.Ticket.Items, i => Assert.True(i.Completed));

        // READY -> SERVED
        var step3Resp = await client.PatchAsync($"/api/v1/kds/tickets/{ticketId}/advance", null);
        Assert.Equal(HttpStatusCode.OK, step3Resp.StatusCode);
        var step3 = await step3Resp.Content.ReadFromJsonAsync<AdvanceKdsResponseDto>(JsonOpts);
        Assert.Equal(KdsStatus.SERVED, step3!.CurrentStatus);

        // SERVED -> Conflict 409
        var step4Resp = await client.PatchAsync($"/api/v1/kds/tickets/{ticketId}/advance", null);
        Assert.Equal(HttpStatusCode.Conflict, step4Resp.StatusCode);
    }

    [Fact]
    public async Task KdsAdvanceEndpoint_UnknownTicketReturns404NotFound()
    {
        using var client = CreateIsolatedClient();
        var response = await client.PatchAsync("/api/v1/kds/tickets/kds-does-not-exist/advance", null);
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task AutoPoEndpoint_ReflectsCriticalTriggerAfterHeavyOrderDeduction()
    {
        using var client = CreateIsolatedClient();

        // Deduct 5 croissants (q1 starts at 9 -> 4 <= criticalThreshold 5 -> URGENT!)
        using var msg = new HttpRequestMessage(HttpMethod.Post, "/api/v1/branches/q1-nguyenhue/orders");
        msg.Headers.Add("Idempotency-Key", "idem-auto-po-trigger");
        msg.Content = JsonContent.Create(new CreateOrderRequestDto(
            TableId: "T07",
            Channel: "dine-in",
            Lines: [new OrderLineInput("item-croissant", 5)]));

        var orderResp = await client.SendAsync(msg);
        Assert.Equal(HttpStatusCode.Created, orderResp.StatusCode);

        var autoPoResp = await client.GetAsync("/api/v1/branches/q1-nguyenhue/inventory/auto-po");
        Assert.Equal(HttpStatusCode.OK, autoPoResp.StatusCode);

        var dto = await autoPoResp.Content.ReadFromJsonAsync<BranchAutoPoResponseDto>(JsonOpts);
        Assert.NotNull(dto);
        var croissantPo = dto.PurchaseOrder.Lines.Single(l => l.IngredientId == "ing-croissant");
        Assert.Equal("URGENT", croissantPo.Priority);
        Assert.Equal(4, croissantPo.CurrentStock);
        Assert.Equal(48, croissantPo.RecommendedOrderQuantity); // critical = 2x restockStep (24)
        Assert.True(dto.PurchaseOrder.TotalEstimatedCostVnd > 0);
    }

    [Fact]
    public async Task VietQrEndpoint_GeneratesVerifiedCrc16AndRejectsInvalidBankBin()
    {
        using var client = CreateIsolatedClient();

        var okResp = await client.PostAsJsonAsync("/api/v1/payments/vietqr", new VietQrRequest(
            BankBin: "970407",
            AccountNo: "19077742964012",
            AccountName: "TRUONG VAN TINH",
            AmountVnd: 185_000,
            Memo: "PULSEPOS Q1NH POS1055 T02"));

        Assert.Equal(HttpStatusCode.OK, okResp.StatusCode);
        var qr = await okResp.Content.ReadFromJsonAsync<VietQrPayloadResult>(JsonOpts);
        Assert.NotNull(qr);
        Assert.True(qr.CrcValid);
        Assert.True(VietQrEmvCoBuilder.VerifyCrc16(qr.EmvPayload));
        Assert.Contains("970407-19077742964012-compact2.png", qr.LiveVietQrImageUrl);

        var badResp = await client.PostAsJsonAsync("/api/v1/payments/vietqr", new VietQrRequest(
            BankBin: "123",
            AccountNo: "19077742964012",
            AccountName: "TRUONG VAN TINH",
            AmountVnd: 50_000,
            Memo: "TEST"));
        Assert.Equal(HttpStatusCode.BadRequest, badResp.StatusCode);
    }
}
