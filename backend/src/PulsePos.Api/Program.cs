using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Http.Json;
using PulsePos.Api.Contracts;
using PulsePos.Api.Services;
using PulsePos.Domain.Models;
using PulsePos.Domain.Services;

var builder = WebApplication.CreateBuilder(args);

builder.Services.Configure<JsonOptions>(options =>
{
    options.SerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.CamelCase;
    options.SerializerOptions.Converters.Add(new JsonStringEnumConverter());
});

builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddSingleton<PosBranchStore>();

builder.Services.AddCors(options =>
{
    options.AddPolicy("PulsePosFrontend", policy =>
    {
        policy
            .AllowAnyOrigin()
            .AllowAnyMethod()
            .AllowAnyHeader()
            .WithExposedHeaders("X-Idempotency-Replay");
    });
});

var app = builder.Build();

app.UseCors("PulsePosFrontend");

// 1. Service Health & Runtime Diagnostics
app.MapGet("/health", (PosBranchStore store, TimeProvider clock) =>
    Results.Ok(new
    {
        status = "healthy",
        service = "PulsePos.Api",
        version = "5.0.0",
        runtime = ".NET 10",
        branches = store.GetBranchIds(),
        timestampUtc = clock.GetUtcNow()
    }));

// 2. Atomic Multi-Branch Order Creation (Idempotency-Key + Pricing + Atomic BOM Stock + KDS Enqueue)
app.MapPost("/api/v1/branches/{branchId}/orders", (
    string branchId,
    HttpRequest httpRequest,
    HttpResponse httpResponse,
    CreateOrderRequestDto request,
    PosBranchStore store) =>
{
    string idempotencyKey = httpRequest.Headers["Idempotency-Key"].ToString().Trim();
    if (string.IsNullOrWhiteSpace(idempotencyKey))
    {
        return Results.BadRequest(new ApiErrorDto(
            "MISSING_IDEMPOTENCY_KEY",
            "Request must include a non-empty 'Idempotency-Key' header to guarantee exactly-once order processing."));
    }

    var result = store.CreateOrder(branchId, idempotencyKey, request);

    if (result.IsReplay)
    {
        httpResponse.Headers["X-Idempotency-Replay"] = "true";
        return Results.Ok(result.CreatedOrder);
    }

    return result.StatusCode switch
    {
        StatusCodes.Status201Created => Results.Created(
            $"/api/v1/branches/{branchId}/orders/{result.CreatedOrder!.OrderCode}",
            result.CreatedOrder),
        StatusCodes.Status409Conflict => Results.Conflict(result.Conflict),
        StatusCodes.Status404NotFound => Results.NotFound(result.Error),
        _ => Results.BadRequest(result.Error)
    };
});

// 3. KDS State Machine SLA Progression (QUEUED -> PREPARING -> READY -> SERVED)
app.MapPatch("/api/v1/kds/tickets/{ticketId}/advance", async (
    string ticketId,
    HttpRequest httpRequest,
    PosBranchStore store) =>
{
    AdvanceKdsRequestDto? body = null;
    if (httpRequest.ContentLength is > 0)
    {
        try
        {
            body = await httpRequest.ReadFromJsonAsync<AdvanceKdsRequestDto>(
                new JsonSerializerOptions
                {
                    PropertyNameCaseInsensitive = true,
                    Converters = { new JsonStringEnumConverter() }
                });
        }
        catch (JsonException)
        {
            return Results.BadRequest(new ApiErrorDto(
                "INVALID_JSON",
                "Invalid JSON payload. Expected optional { \"targetStatus\": \"PREPARING\" | \"READY\" | \"SERVED\" }."));
        }
    }

    var result = store.AdvanceKdsTicket(ticketId, body?.TargetStatus);
    return result.StatusCode switch
    {
        StatusCodes.Status200OK => Results.Ok(result.Data),
        StatusCodes.Status404NotFound => Results.NotFound(result.Error),
        StatusCodes.Status409Conflict => Results.Conflict(result.Error),
        _ => Results.BadRequest(result.Error)
    };
});

// 4. Branch Live Inventory & Automated Restock Purchase Order (Auto-PO)
app.MapGet("/api/v1/branches/{branchId}/inventory/auto-po", (
    string branchId,
    PosBranchStore store) =>
{
    var po = store.GetBranchAutoPo(branchId);
    if (po is null)
    {
        return Results.NotFound(new ApiErrorDto("BRANCH_NOT_FOUND", $"Branch '{branchId}' does not exist."));
    }
    return Results.Ok(po);
});

// 5. NAPAS 247 EMVCo VietQR Payload Builder with CRC-16/CCITT-FALSE Verification
app.MapPost("/api/v1/payments/vietqr", (VietQrRequest request) =>
{
    try
    {
        var payload = VietQrEmvCoBuilder.Build(request);
        return Results.Ok(payload);
    }
    catch (ArgumentException ex)
    {
        return Results.BadRequest(new ApiErrorDto("INVALID_VIETQR_PARAMS", ex.Message));
    }
});

// 6. Kasavana-Smith Menu Engineering BCG Matrix & Supplier Inflation Repricing Optimizer (v4.0)
app.MapPost("/api/v1/analytics/menu-engineering", (MenuEngineeringRequest request) =>
{
    try
    {
        var report = MenuEngineeringEngine.Analyze(request);
        return Results.Ok(report);
    }
    catch (MenuEngineeringValidationException ex) when (ex.ErrorCode == "BRANCH_NOT_FOUND")
    {
        return Results.NotFound(new ApiErrorDto(ex.ErrorCode, ex.Message));
    }
    catch (MenuEngineeringValidationException ex)
    {
        return Results.BadRequest(new ApiErrorDto(ex.ErrorCode, ex.Message));
    }
});

// 7. Erlang-C M/M/c Peak-Hour Espresso Bar & Kitchen Queueing Simulator (v4.0)
app.MapPost("/api/v1/operations/queue-simulate", (QueueSimulationRequest request) =>
{
    try
    {
        var simulation = KitchenQueueSimulator.Simulate(request);
        return Results.Ok(simulation);
    }
    catch (QueueSimulationValidationException ex)
    {
        return Results.BadRequest(new ApiErrorDto(ex.ErrorCode, ex.Message));
    }
});

// 8. Wave 11 Closed-Form Roastery Physics Bundle (Exact Erlang-C + Darcy Espresso + Newsvendor Par Q*)
app.MapPost("/api/v1/operations/roastery-physics", (RoasteryPhysicsBundleRequest request) =>
{
    var erlang = RoasteryPhysicsEngine.EvaluateExactErlangC(
        request.ErlangC ?? new ExactErlangCRequest(54.0, 36.0, 2, 7.0));
    var darcy = RoasteryPhysicsEngine.EvaluateDarcyEspresso(
        request.Darcy ?? new DarcyEspressoRequest());
    var newsvendor = RoasteryPhysicsEngine.EvaluateNewsvendorPastryPar(
        request.Newsvendor ?? new NewsvendorPastryRequest());

    return Results.Ok(new RoasteryPhysicsBundleResponse(erlang, darcy, newsvendor));
});

// 9. Optimistic 409 Conflict Table-Seat Lock (Multi-Terminal POS & Host Stand Concurrency)
app.MapPost("/api/v1/branches/{branchId}/tables/{tableId}/lock", (
    string branchId,
    string tableId,
    AcquireTableLockRequestDto request,
    PosBranchStore store) =>
{
    var result = store.AcquireTableLock(branchId, tableId, request);
    return result.StatusCode switch
    {
        StatusCodes.Status200OK => Results.Ok(result.Lock),
        StatusCodes.Status409Conflict => Results.Conflict(result.Conflict),
        _ => Results.NotFound(result.Error)
    };
});

app.MapDelete("/api/v1/branches/{branchId}/tables/{tableId}/lock", (
    string branchId,
    string tableId,
    string? terminalId,
    PosBranchStore store) =>
{
    int status = store.ReleaseTableLock(branchId, tableId, terminalId);
    return status switch
    {
        StatusCodes.Status200OK => Results.Ok(new { released = true, tableId = tableId.ToUpperInvariant() }),
        StatusCodes.Status409Conflict => Results.Conflict(new ApiErrorDto("LOCK_OWNED_BY_ANOTHER_TERMINAL", "Cannot release lock held by another terminal.")),
        _ => Results.NotFound(new ApiErrorDto("LOCK_NOT_FOUND", $"No active lock on table '{tableId}'."))
    };
});

app.Run();

public partial class Program;
