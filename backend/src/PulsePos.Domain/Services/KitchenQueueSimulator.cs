using PulsePos.Domain.Models;

namespace PulsePos.Domain.Services;

public sealed class QueueSimulationValidationException : Exception
{
    public string ErrorCode { get; }

    public QueueSimulationValidationException(string errorCode, string message) : base(message)
    {
        ErrorCode = errorCode;
    }
}

/// <summary>
/// Erlang-C M/M/c multi-server queueing simulator for specialty café Morning Rush (08:00-10:00)
/// across Espresso Bar (1-4 baristas) and Bakery/Brunch Kitchen (1-3 cooks).
/// </summary>
public static class KitchenQueueSimulator
{
    public const int MinOrdersPerHour = 20;
    public const int MaxOrdersPerHour = 140;
    public const int MinBaristas = 1;
    public const int MaxBaristas = 4;
    public const int MinKitchenCooks = 1;
    public const int MaxKitchenCooks = 3;

    public const double BaristaServiceRatePerHour = 36.0;
    public const double KitchenServiceRatePerHour = 30.0;
    public const double BaristaOrderShare = 0.92;
    public const double KitchenOrderShare = 0.55;
    public const double PeakEquivalentHoursPerDay = 2.4;

    private static readonly (string Label, double Multiplier)[] MorningRushProfile =
    [
        ("08:00", 0.72),
        ("08:15", 0.92),
        ("08:30", 1.12),
        ("08:45", 1.24),
        ("09:00", 1.18),
        ("09:15", 1.06),
        ("09:30", 0.96),
        ("09:45", 0.88),
        ("10:00", 0.78),
    ];

    public static QueueSimulationReport Simulate(QueueSimulationRequest request)
    {
        if (request is null)
        {
            throw new QueueSimulationValidationException("INVALID_REQUEST", "Queue simulation request body is required.");
        }

        if (request.OrdersPerHour < MinOrdersPerHour || request.OrdersPerHour > MaxOrdersPerHour)
        {
            throw new QueueSimulationValidationException(
                "INVALID_DEMAND_RANGE",
                $"OrdersPerHour must be between {MinOrdersPerHour} and {MaxOrdersPerHour}.");
        }

        if (request.BaristaCount < MinBaristas || request.BaristaCount > MaxBaristas)
        {
            throw new QueueSimulationValidationException(
                "INVALID_BARISTA_COUNT",
                $"BaristaCount must be between {MinBaristas} and {MaxBaristas}.");
        }

        if (request.KitchenCookCount < MinKitchenCooks || request.KitchenCookCount > MaxKitchenCooks)
        {
            throw new QueueSimulationValidationException(
                "INVALID_COOK_COUNT",
                $"KitchenCookCount must be between {MinKitchenCooks} and {MaxKitchenCooks}.");
        }

        if (request.SlaThresholdMinutes <= 0 || request.SlaThresholdMinutes > 30)
        {
            throw new QueueSimulationValidationException(
                "INVALID_SLA_THRESHOLD",
                "SlaThresholdMinutes must be between 1 and 30 minutes.");
        }

        long avgTicketVnd = request.AvgTicketVnd > 0 ? request.AvgTicketVnd : 118_000;
        long shiftCostVnd = request.BaristaShiftCostVnd > 0 ? request.BaristaShiftCostVnd : 300_000;

        var current = EvaluateCombo(
            request.OrdersPerHour,
            request.BaristaCount,
            request.KitchenCookCount,
            request.SlaThresholdMinutes,
            avgTicketVnd);

        // Compute Staff-Shift ROI Curve across 1..4 Baristas (holding kitchen cooks steady)
        var staffingCurve = new List<StaffingScenarioPoint>(MaxBaristas);
        for (int b = MinBaristas; b <= MaxBaristas; b++)
        {
            var eval = EvaluateCombo(
                request.OrdersPerHour,
                b,
                request.KitchenCookCount,
                request.SlaThresholdMinutes,
                avgTicketVnd);

            long labor = b * shiftCostVnd;
            staffingCurve.Add(new StaffingScenarioPoint(
                BaristaCount: b,
                BaristaUtilizationPercent: eval.Barista.UtilizationPercent,
                AvgTicketWaitMinutes: eval.AvgTicketWaitMinutes,
                SlaBreachRatePercent: eval.SlaBreachRatePercent,
                WalkAwayLostRevenueVndPerDay: eval.LostRevenueVndPerDay,
                DailyBaristaLaborCostVnd: labor,
                NetDailyEconomicCostVnd: eval.LostRevenueVndPerDay + labor));
        }

        int optimalBaristas = staffingCurve
            .OrderBy(s => s.NetDailyEconomicCostVnd)
            .ThenBy(s => s.BaristaCount)
            .First()
            .BaristaCount;

        // Also determine optimal kitchen cooks (1..3) minimizing combined loss + cook shift cost (280k/shift)
        const long cookShiftCost = 280_000;
        int optimalCooks = Enumerable.Range(MinKitchenCooks, MaxKitchenCooks - MinKitchenCooks + 1)
            .OrderBy(c =>
            {
                var eval = EvaluateCombo(
                    request.OrdersPerHour,
                    optimalBaristas,
                    c,
                    request.SlaThresholdMinutes,
                    avgTicketVnd);
                return eval.LostRevenueVndPerDay + (c * cookShiftCost);
            })
            .ThenBy(c => c)
            .First();

        // Marginal ROI of adding +1 peak-hour Barista
        MarginalBaristaRoi? nextUpgrade = null;
        if (request.BaristaCount < MaxBaristas)
        {
            var curPoint = staffingCurve[request.BaristaCount - 1];
            var nextPoint = staffingCurve[request.BaristaCount];
            long recovered = Math.Max(0, curPoint.WalkAwayLostRevenueVndPerDay - nextPoint.WalkAwayLostRevenueVndPerDay);
            long netGain = recovered - shiftCostVnd;
            double roiPct = shiftCostVnd > 0 ? Math.Round((netGain * 100.0) / shiftCostVnd, 1) : 0.0;
            // Minutes of the 120-min Morning Rush needed for recovered revenue to pay back the shift wage
            double paybackMins = recovered > 0
                ? Math.Round(Math.Min(120.0, (shiftCostVnd / (double)recovered) * 120.0), 1)
                : 120.0;

            nextUpgrade = new MarginalBaristaRoi(
                FromBaristas: request.BaristaCount,
                ToBaristas: request.BaristaCount + 1,
                WaitTimeReductionMinutes: Math.Round(Math.Max(0.0, curPoint.AvgTicketWaitMinutes - nextPoint.AvgTicketWaitMinutes), 2),
                SlaBreachReductionPoints: Math.Round(Math.Max(0.0, curPoint.SlaBreachRatePercent - nextPoint.SlaBreachRatePercent), 1),
                RecoveredRevenueVndPerDay: recovered,
                IncrementalShiftCostVnd: shiftCostVnd,
                NetDailyProfitGainVnd: netGain,
                DailyRoiPercent: roiPct,
                PaybackRushMinutes: paybackMins,
                IsRecommended: netGain > 0);
        }

        // Build 08:00-10:00 Morning Rush 15-minute Backlog Timeline (Current vs +1 Barista)
        int plusOneBaristas = Math.Min(MaxBaristas, request.BaristaCount + 1);
        var timeline = new List<RushHourSlotPoint>(MorningRushProfile.Length);
        foreach (var (slotLabel, mult) in MorningRushProfile)
        {
            double slotDemand = request.OrdersPerHour * mult;
            var curSlot = EvaluateCombo(
                slotDemand,
                request.BaristaCount,
                request.KitchenCookCount,
                request.SlaThresholdMinutes,
                avgTicketVnd);
            var plusSlot = EvaluateCombo(
                slotDemand,
                plusOneBaristas,
                request.KitchenCookCount,
                request.SlaThresholdMinutes,
                avgTicketVnd);

            timeline.Add(new RushHourSlotPoint(
                SlotLabel: slotLabel,
                DemandMultiplier: mult,
                OrdersPerHour: Math.Round(slotDemand, 1),
                CurrentBacklogTickets: Math.Round(curSlot.Barista.AvgQueueLength + curSlot.Kitchen.AvgQueueLength, 1),
                CurrentWaitMinutes: curSlot.AvgTicketWaitMinutes,
                PlusOneBaristaBacklogTickets: Math.Round(plusSlot.Barista.AvgQueueLength + plusSlot.Kitchen.AvgQueueLength, 1),
                PlusOneBaristaWaitMinutes: plusSlot.AvgTicketWaitMinutes));
        }

        string bottleneck = current.Barista.UtilizationPercent >= current.Kitchen.UtilizationPercent
            ? "barista"
            : "kitchen";

        return new QueueSimulationReport(
            OrdersPerHour: request.OrdersPerHour,
            BaristaCount: request.BaristaCount,
            KitchenCookCount: request.KitchenCookCount,
            SlaThresholdMinutes: request.SlaThresholdMinutes,
            BaristaStation: current.Barista,
            KitchenStation: current.Kitchen,
            PeakUtilizationPercent: Math.Max(current.Barista.UtilizationPercent, current.Kitchen.UtilizationPercent),
            BottleneckStation: bottleneck,
            AvgTicketWaitMinutes: current.AvgTicketWaitMinutes,
            SlaBreachRatePercent: current.SlaBreachRatePercent,
            EstimatedWalkAwayRatePercent: current.WalkAwayRatePercent,
            EstimatedWalkAwayLostRevenueVndPerDay: current.LostRevenueVndPerDay,
            OptimalBaristaCount: optimalBaristas,
            OptimalKitchenCookCount: optimalCooks,
            NextBaristaUpgrade: nextUpgrade,
            StaffingCurve: staffingCurve,
            RushHourTimeline: timeline);
    }

    public static StationQueueMetrics CalculateErlangCStation(
        string station,
        double arrivalRatePerHour,
        int serverCount,
        double serviceRatePerServerPerHour,
        double slaThresholdMinutes)
    {
        double capacity = serverCount * serviceRatePerServerPerHour;
        double serviceMinutes = 60.0 / serviceRatePerServerPerHour;

        if (arrivalRatePerHour <= 0)
        {
            return new StationQueueMetrics(
                station, serverCount, 0.0, serviceRatePerServerPerHour,
                0.0, 0.0, 0.0, Math.Round(serviceMinutes, 2), 0.0, 0.0);
        }

        double rho = arrivalRatePerHour / capacity;
        double ec, wqMin, pExceed;

        if (rho < 0.92)
        {
            (ec, wqMin, pExceed) = ComputeSteadyStateErlangC(
                rho, serverCount, serviceRatePerServerPerHour, slaThresholdMinutes);
        }
        else
        {
            var (ecEdge, wqEdge, pEdge) = ComputeSteadyStateErlangC(
                0.92, serverCount, serviceRatePerServerPerHour, slaThresholdMinutes);

            // Smooth strictly-monotonic 2-hour rush transient backlog growth beyond 92% utilization
            double over = rho - 0.92;
            wqMin = wqEdge + (14.0 * Math.Log(1.0 + (over * 3.8))) + (over * 4.5);
            ec = Math.Min(0.999, ecEdge + ((1.0 - ecEdge) * (1.0 - Math.Exp(-over * 6.0))));

            double wEdge = wqEdge + serviceMinutes;
            double wCur = wqMin + serviceMinutes;
            pExceed = 1.0 - ((1.0 - pEdge) * Math.Exp(-(wCur - wEdge) / 6.5));
            pExceed = Math.Clamp(pExceed, pEdge, 0.995);
        }

        double totalWaitMin = wqMin + serviceMinutes;
        double queueLength = (arrivalRatePerHour / 60.0) * wqMin;

        return new StationQueueMetrics(
            Station: station,
            ServerCount: serverCount,
            ArrivalRatePerHour: Math.Round(arrivalRatePerHour, 1),
            ServiceRatePerServerPerHour: serviceRatePerServerPerHour,
            UtilizationPercent: Math.Round(rho * 100.0, 1),
            DelayProbabilityPercent: Math.Round(ec * 100.0, 1),
            AvgQueueWaitMinutes: Math.Round(wqMin, 2),
            AvgTotalTicketMinutes: Math.Round(totalWaitMin, 2),
            SlaBreachRatePercent: Math.Round(pExceed * 100.0, 1),
            AvgQueueLength: Math.Round(queueLength, 1));
    }

    private static (double ErlangC, double WqMinutes, double SlaBreachProb) ComputeSteadyStateErlangC(
        double rho,
        int c,
        double mu,
        double slaMinutes)
    {
        double a = rho * c;
        double sum = 0.0;
        double fact = 1.0;

        for (int k = 0; k < c; k++)
        {
            if (k > 1) fact *= k;
            sum += Math.Pow(a, k) / fact;
        }

        double cFact = fact * c;
        double lastTerm = Math.Pow(a, c) / (cFact * (1.0 - rho));
        double p0 = 1.0 / (sum + lastTerm);
        double ec = lastTerm * p0;

        double wqMinutes = (ec / ((c * mu) * (1.0 - rho))) * 60.0;
        double tHours = slaMinutes / 60.0;
        double diff = c - 1.0 - a;

        double pExceed = Math.Abs(diff) < 1e-6
            ? Math.Exp(-mu * tHours) * (1.0 + (ec * mu * tHours))
            : Math.Exp(-mu * tHours) * (1.0 + (ec * (1.0 - Math.Exp(-mu * tHours * diff)) / diff));

        return (ec, wqMinutes, Math.Clamp(pExceed, 0.0, 0.995));
    }

    private static ComboEvaluation EvaluateCombo(
        double ordersPerHour,
        int baristas,
        int cooks,
        double slaMinutes,
        long avgTicketVnd)
    {
        var bar = CalculateErlangCStation(
            "barista", ordersPerHour * BaristaOrderShare, baristas, BaristaServiceRatePerHour, slaMinutes);
        var kit = CalculateErlangCStation(
            "kitchen", ordersPerHour * KitchenOrderShare, cooks, KitchenServiceRatePerHour, slaMinutes);

        // 45% drink-only, 8% food-only, 47% drink + food combo orders
        double comboWait = Math.Max(bar.AvgTotalTicketMinutes, kit.AvgTotalTicketMinutes) +
                           (0.12 * Math.Min(bar.AvgTotalTicketMinutes, kit.AvgTotalTicketMinutes));
        double avgWait = (0.45 * bar.AvgTotalTicketMinutes) +
                         (0.08 * kit.AvgTotalTicketMinutes) +
                         (0.47 * comboWait);

        double pb = bar.SlaBreachRatePercent / 100.0;
        double pk = kit.SlaBreachRatePercent / 100.0;
        double comboBreach = 1.0 - ((1.0 - pb) * (1.0 - pk));
        double slaBreachPct = ((0.45 * pb) + (0.08 * pk) + (0.47 * comboBreach)) * 100.0;

        // Smooth strictly-monotonic walk-away balking curve (bounded at 55% max)
        double rawWalkPressure = ((slaBreachPct / 100.0) * 0.36) + (Math.Max(0.0, avgWait - 5.5) * 0.016);
        double walkAwayRate = 0.55 * (1.0 - Math.Exp(-rawWalkPressure / 0.38));

        double peakOrdersPerDay = ordersPerHour * PeakEquivalentHoursPerDay;
        long lostRevenueVnd = (long)Math.Round((peakOrdersPerDay * walkAwayRate * avgTicketVnd) / 1_000.0,
            MidpointRounding.AwayFromZero) * 1_000;

        return new ComboEvaluation(
            bar,
            kit,
            Math.Round(avgWait, 2),
            Math.Round(slaBreachPct, 1),
            Math.Round(walkAwayRate * 100.0, 1),
            lostRevenueVnd);
    }

    private sealed record ComboEvaluation(
        StationQueueMetrics Barista,
        StationQueueMetrics Kitchen,
        double AvgTicketWaitMinutes,
        double SlaBreachRatePercent,
        double WalkAwayRatePercent,
        long LostRevenueVndPerDay
    );
}
