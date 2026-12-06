import { memo, useDeferredValue, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ChefHat,
  Clock,
  Coffee,
  Gauge,
  Sparkles,
  TrendingDown,
  Users,
  Wallet,
} from 'lucide-react';
import type { BranchProfile, Currency, Language } from '../types/pos';
import {
  MAX_BARISTA_COUNT,
  MAX_DEMAND_ORDERS_PER_HOUR,
  MAX_KITCHEN_COOK_COUNT,
  MIN_BARISTA_COUNT,
  MIN_DEMAND_ORDERS_PER_HOUR,
  MIN_KITCHEN_COOK_COUNT,
  simulateKitchenQueue,
} from '../engines/kitchenQueueEngine';
import { formatCompactMoney, formatMoney } from '../engines/pricingEngine';

interface KitchenQueueLabProps {
  language: Language;
  currency: Currency;
  branch: BranchProfile;
  avgTicketVnd: number;
}

const QUEUE_COPY = {
  vi: {
    badge: 'Erlang-C M/M/c · Mô Phỏng Tải Cao Điểm 08:00–10:00',
    title: 'Trình Mô Phỏng Nghẽn Cổ Chai Quầy Bar & Bếp Giờ Cao Điểm',
    subtitle:
      'Mô hình toán học hàng đợi đa máy chủ M/M/c cho khung Morning Rush (08:00–10:00) theo số lượng Barista (1–4) và Bếp (1–3), đo tỷ lệ vi phạm SLA (> 7 phút) & hoàn vốn tuyển thêm +1 Barista.',
    presets: [
      { demand: 40, baristas: 2, cooks: 1, label: 'Sáng Thưa · 40 đơn/h' },
      { demand: 85, baristas: 2, cooks: 2, label: 'Cao Điểm Văn Phòng · 85 đơn/h' },
      { demand: 120, baristas: 3, cooks: 2, label: 'Cuối Tuần Quá Tải · 120 đơn/h' },
    ],
    demandLabel: 'Lưu Lượng Đơn Giờ Cao Điểm (Orders / Hour)',
    baristaLabel: 'Nhân Sự Quầy Espresso Bar (Baristas)',
    baristaSub: '36 ly-phiếu / giờ / Barista (La Marzocco 2-Group)',
    cookLabel: 'Nhân Sự Bếp Bánh & Brunch (Kitchen Cooks)',
    cookSub: '30 phiếu bếp / giờ / Đầu bếp',
    applyOptimalBtn: 'Áp Dụng Biên Chế Tối Ưu',
    optimalApplied: 'Đang Ở Biên Chế Tối Ưu',
    kpis: {
      utilization: 'Công Suất Tải Đỉnh (ρ%)',
      avgWait: 'Thời Gian Chờ Trung Bình',
      slaBreach: 'Tỷ Lệ Vượt SLA (> 7 Phút)',
      lostRevenue: 'Doanh Thu Bỏ Về / Ngày',
    },
    bottleneckBarista: 'Nút thắt: Quầy Barista',
    bottleneckKitchen: 'Nút thắt: Bếp Bánh/Brunch',
    walkAwaySub: 'khách bỏ hàng vì chờ lâu',
    timelineTitle: 'Biểu Đồ Ùn Ứ Hàng Đợi Morning Rush (08:00–10:00)',
    timelineSub: 'So sánh thời gian chờ thực tế (phút) giữa biên chế hiện tại và phương án tăng +1 Barista ca sáng',
    currentSeries: 'Biên chế hiện tại',
    plusOneSeries: 'Thêm +1 Barista',
    slaLimitLabel: 'Ngưỡng SLA 7.0 phút',
    roiTitle: 'Đường Cong Hoàn Vốn Nhân Sự (Staff-Shift ROI · 1–4 Barista)',
    roiSub: 'Tổng chi phí kinh tế/ngày = Doanh thu mất do khách bỏ đi + Lương ca sáng (300K₫/Barista)',
    lostRevLegend: 'Doanh thu thất thoát',
    laborLegend: 'Chi phí lương ca sáng',
    optimalTag: 'TỐI ƯU',
    paybackCardTitle: 'Phân Tích Hoàn Vốn Khi Tăng +1 Barista Giờ Cao Điểm',
    recommendedBadge: 'NÊN TĂNG CA NGAY',
    overstaffedBadge: 'KHÔNG CẦN TĂNG THÊM',
    maxBaristasNote: 'Quầy Espresso Bar đã đạt tối đa 4 Barista cho hệ máy 2-Group. Nếu còn nghẽn, hãy cân nhắc tăng Bếp hoặc mở thêm máy pha thứ 2.',
    waitReduced: 'Giảm thời gian chờ',
    revRecovered: 'Doanh thu cứu lại / ngày',
    shiftWage: 'Chi phí +1 ca sáng (4h)',
    netGain: 'Lợi nhuận ròng tăng / ngày',
    dailyRoi: 'Tỷ suất ROI / ngày',
    paybackMins: 'Hoàn vốn sau',
    rushMinsUnit: 'phút cao điểm',
    stationBreakdown: 'Chi Tiết Tải Từng Trạm (Erlang-C)',
    baristaStation: 'Quầy Barista (Espresso & Matcha)',
    kitchenStation: 'Bếp Bánh & Brunch Pass',
    arrivalRate: 'Tốc độ vào',
    delayProb: 'Xác suất phải chờ',
    queueBacklog: 'Phiếu đang đợi',
  },
  en: {
    badge: 'Erlang-C M/M/c · Morning Rush 08:00–10:00',
    title: 'Peak-Hour Espresso Bar & Kitchen Queueing Bottleneck Simulator',
    subtitle:
      'Models M/M/c multi-server queueing physics during Morning Rush (08:00–10:00) across 1–4 Baristas and 1–3 Kitchen Cooks, quantifying >7 min SLA breach, walk-away revenue loss & exact +1 Barista shift payback.',
    presets: [
      { demand: 40, baristas: 2, cooks: 1, label: 'Quiet Morning · 40/hr' },
      { demand: 85, baristas: 2, cooks: 2, label: 'Office Rush · 85/hr' },
      { demand: 120, baristas: 3, cooks: 2, label: 'Weekend Surge · 120/hr' },
    ],
    demandLabel: 'Peak-Hour Arrival Demand (Orders / Hour)',
    baristaLabel: 'Espresso Bar Headcount (Baristas)',
    baristaSub: '36 drink tickets / hr / barista (2-Group Commercial Espresso)',
    cookLabel: 'Bakery & Brunch Pass (Kitchen Cooks)',
    cookSub: '30 kitchen tickets / hr / cook',
    applyOptimalBtn: 'Apply Optimal Staffing',
    optimalApplied: 'Optimal Headcount Active',
    kpis: {
      utilization: 'Peak Station Utilization (ρ%)',
      avgWait: 'Average Ticket Wait Time',
      slaBreach: 'SLA Breach Rate (> 7 min)',
      lostRevenue: 'Est. Walk-Away Lost Revenue',
    },
    bottleneckBarista: 'Bottleneck: Espresso Bar',
    bottleneckKitchen: 'Bottleneck: Kitchen Pass',
    walkAwaySub: 'estimated balking rate',
    timelineTitle: 'Morning Rush Queue Wait & Backlog Curve (08:00–10:00)',
    timelineSub: '15-minute arrival wave comparing Current Staffing wait time vs adding +1 Peak-Hour Barista against the 7-min SLA line',
    currentSeries: 'Current Staffing',
    plusOneSeries: '+1 Peak Barista',
    slaLimitLabel: '7.0 min SLA Limit',
    roiTitle: 'Staff-Shift Economic Cost & ROI Curve (1–4 Baristas)',
    roiSub: 'Total Daily Economic Cost = Walk-Away Lost Revenue + Peak Shift Wage (300K₫ / Barista)',
    lostRevLegend: 'Walk-Away Lost Revenue',
    laborLegend: 'Barista Shift Labor Cost',
    optimalTag: 'OPTIMAL',
    paybackCardTitle: 'Marginal +1 Peak-Hour Barista Payback Proof',
    recommendedBadge: 'HIGH-ROI HIRE',
    overstaffedBadge: 'NO EXTRA BARISTA NEEDED',
    maxBaristasNote: 'Espresso Bar is at maximum 4-Barista machine capacity. Scale Kitchen Cooks or add a second espresso group to absorb >125 orders/hr.',
    waitReduced: 'Wait Time Slashed',
    revRecovered: 'Recovered Revenue / Day',
    shiftWage: '+1 Morning Shift Cost (4h)',
    netGain: 'Net Daily Profit Gain',
    dailyRoi: 'Daily Shift ROI',
    paybackMins: 'Payback Within',
    rushMinsUnit: 'min of Morning Rush',
    stationBreakdown: 'Station-Level Erlang-C Telemetry',
    baristaStation: 'Espresso & Matcha Bar',
    kitchenStation: 'Bakery & Brunch Kitchen',
    arrivalRate: 'Arrival Rate',
    delayProb: 'P(Delay > 0)',
    queueBacklog: 'Avg Queue Backlog',
  },
} as const;

export const KitchenQueueLab = memo(function KitchenQueueLab({
  language,
  currency,
  branch,
  avgTicketVnd,
}: KitchenQueueLabProps) {
  const copy = QUEUE_COPY[language];
  const [ordersPerHour, setOrdersPerHour] = useState<number>(85);
  const deferredOrdersPerHour = useDeferredValue(ordersPerHour);
  const [baristaCount, setBaristaCount] = useState<number>(2);
  const [kitchenCookCount, setKitchenCookCount] = useState<number>(2);
  const [hoveredSlotIdx, setHoveredSlotIdx] = useState<number>(3); // 08:45 peak

  const sim = useMemo(
    () =>
      simulateKitchenQueue({
        ordersPerHour: deferredOrdersPerHour,
        baristaCount,
        kitchenCookCount,
        avgTicketVnd: avgTicketVnd > 40000 ? avgTicketVnd : 118000,
      }),
    [deferredOrdersPerHour, baristaCount, kitchenCookCount, avgTicketVnd]
  );

  const isOptimalActive =
    baristaCount === sim.optimalBaristaCount &&
    kitchenCookCount === sim.optimalKitchenCookCount;

  // Timeline SVG geometry
  const TW = 640;
  const TH = 250;
  const tPadL = 48;
  const tPadR = 22;
  const tPadT = 24;
  const tPadB = 38;
  const tPlotW = TW - tPadL - tPadR;
  const tPlotH = TH - tPadT - tPadB;

  const maxWaitScale = Math.max(
    10,
    ...sim.rushHourTimeline.map((s) =>
      Math.max(s.currentWaitMinutes, s.plusOneBaristaWaitMinutes)
    )
  ) * 1.15;

  const tx = (idx: number) =>
    tPadL + (idx / Math.max(1, sim.rushHourTimeline.length - 1)) * tPlotW;
  const ty = (waitMin: number) =>
    tPadT + tPlotH - (Math.min(waitMin, maxWaitScale) / maxWaitScale) * tPlotH;

  const currentLinePath = sim.rushHourTimeline
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${tx(i).toFixed(1)} ${ty(pt.currentWaitMinutes).toFixed(1)}`)
    .join(' ');
  const currentAreaPath = `${currentLinePath} L ${tx(sim.rushHourTimeline.length - 1).toFixed(1)} ${(tPadT + tPlotH).toFixed(1)} L ${tx(0).toFixed(1)} ${(tPadT + tPlotH).toFixed(1)} Z`;

  const plusOneLinePath = sim.rushHourTimeline
    .map(
      (pt, i) =>
        `${i === 0 ? 'M' : 'L'} ${tx(i).toFixed(1)} ${ty(pt.plusOneBaristaWaitMinutes).toFixed(1)}`
    )
    .join(' ');

  const slaY = ty(sim.slaThresholdMinutes);
  const activeSlot = sim.rushHourTimeline[hoveredSlotIdx] ?? sim.rushHourTimeline[3];

  // Staff-Shift ROI Curve SVG geometry
  const RW = 480;
  const RH = 230;
  const rPadL = 56;
  const rPadR = 20;
  const rPadT = 26;
  const rPadB = 38;
  const rPlotW = RW - rPadL - rPadR;
  const rPlotH = RH - rPadT - rPadB;
  const maxTotalCost = Math.max(
    1,
    ...sim.staffingCurve.map((p) => p.netDailyEconomicCostVnd)
  ) * 1.12;

  const waitTone =
    sim.avgTicketWaitMinutes > 7
      ? 'var(--accent-rose)'
      : sim.avgTicketWaitMinutes > 4.5
        ? 'var(--accent-caramel)'
        : 'var(--accent-emerald)';

  return (
    <div data-testid="queue-lab-root" className="space-y-5">
      {/* Header Banner */}
      <section className="pulse-panel flex flex-wrap items-start justify-between gap-3 rounded-2xl p-4 sm:p-5">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="rounded-lg px-2 py-0.5 font-mono-num text-[11px] font-extrabold"
              style={{
                backgroundColor: 'var(--espresso-solid)',
                color: 'var(--espresso-ink)',
              }}
            >
              {branch.shortCode}
            </span>
            <span
              className="flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono-num text-[10px] font-extrabold"
              style={{
                backgroundColor: 'var(--accent-sky-soft)',
                color: 'var(--accent-sky)',
              }}
            >
              <Activity className="h-3 w-3" />
              <span>{copy.badge}</span>
            </span>
            <span
              className="rounded-full px-2.5 py-0.5 font-mono-num text-[10px] font-extrabold"
              style={{
                backgroundColor:
                  sim.bottleneckStation === 'barista'
                    ? 'var(--accent-amber-soft)'
                    : 'var(--accent-caramel-soft)',
                color:
                  sim.bottleneckStation === 'barista'
                    ? 'var(--accent-amber)'
                    : 'var(--accent-caramel)',
              }}
            >
              {sim.bottleneckStation === 'barista'
                ? copy.bottleneckBarista
                : copy.bottleneckKitchen}
            </span>
          </div>
          <h1 className="mt-1.5 font-display text-lg font-bold tracking-tight sm:text-xl">
            {copy.title}
          </h1>
          <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            {copy.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {copy.presets.map((p) => {
            const active =
              ordersPerHour === p.demand &&
              baristaCount === p.baristas &&
              kitchenCookCount === p.cooks;
            return (
              <button
                key={p.demand}
                type="button"
                data-testid={`queue-preset-${p.demand}`}
                onClick={() => {
                  setOrdersPerHour(p.demand);
                  setBaristaCount(p.baristas);
                  setKitchenCookCount(p.cooks);
                }}
                className="cursor-pointer rounded-full border px-3 py-1.5 font-mono-num text-[11px] font-bold transition-colors"
                style={{
                  backgroundColor: active ? 'var(--espresso-solid)' : 'var(--bg-elevated)',
                  borderColor: active ? 'var(--espresso-solid)' : 'var(--border-strong)',
                  color: active ? 'var(--espresso-ink)' : 'var(--text-secondary)',
                }}
              >
                {p.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Interactive Erlang-C Controls Deck */}
      <section className="pulse-panel rounded-2xl p-4 sm:p-5">
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-end">
          {/* Demand Slider (20-140 orders/hr) */}
          <div className="lg:col-span-5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="queue-demand-range"
                className="flex items-center gap-1.5 text-xs font-extrabold"
              >
                <Gauge className="h-4 w-4" style={{ color: 'var(--accent-amber)' }} />
                <span>{copy.demandLabel}</span>
              </label>
              <span
                data-testid="queue-demand-value"
                className="rounded-lg px-2.5 py-0.5 font-mono-num text-sm font-extrabold"
                style={{
                  backgroundColor: 'var(--accent-amber-soft)',
                  color: 'var(--accent-amber)',
                }}
              >
                {ordersPerHour} / hr
              </span>
            </div>
            <input
              id="queue-demand-range"
              data-testid="queue-demand-slider"
              type="range"
              min={MIN_DEMAND_ORDERS_PER_HOUR}
              max={MAX_DEMAND_ORDERS_PER_HOUR}
              step={5}
              value={ordersPerHour}
              onChange={(e) => setOrdersPerHour(Number(e.target.value))}
              className="mt-3 h-2.5 w-full cursor-pointer appearance-none rounded-full"
              style={{
                backgroundColor: 'var(--bg-inset)',
                accentColor: '#C85A32',
              }}
            />
            <div
              className="mt-1 flex justify-between font-mono-num text-[10px] font-bold"
              style={{ color: 'var(--text-muted)' }}
            >
              <span>20/hr</span>
              <span>50/hr</span>
              <span>85/hr</span>
              <span>115/hr</span>
              <span>140/hr</span>
            </div>
          </div>

          {/* Baristas Control (1-4) */}
          <div className="lg:col-span-3">
            <div className="flex items-center justify-between gap-1">
              <label
                htmlFor="barista-range"
                className="flex items-center gap-1.5 text-xs font-extrabold"
              >
                <Coffee className="h-4 w-4" style={{ color: 'var(--accent-emerald)' }} />
                <span>{copy.baristaLabel}</span>
              </label>
              <span
                data-testid="barista-count-value"
                className="font-mono-num text-xs font-extrabold"
                style={{ color: 'var(--accent-emerald)' }}
              >
                {baristaCount}
              </span>
            </div>
            <p className="mt-0.5 text-[10.5px]" style={{ color: 'var(--text-muted)' }}>
              {copy.baristaSub}
            </p>
            <div className="mt-2 grid grid-cols-4 gap-1.5">
              {[1, 2, 3, 4].map((b) => {
                const active = baristaCount === b;
                const isOpt = sim.optimalBaristaCount === b;
                return (
                  <button
                    key={b}
                    type="button"
                    data-testid={`barista-btn-${b}`}
                    onClick={() => setBaristaCount(b)}
                    className="relative cursor-pointer rounded-xl border py-2 font-mono-num text-xs font-extrabold transition-all"
                    style={{
                      backgroundColor: active ? 'var(--espresso-solid)' : 'var(--bg-elevated)',
                      borderColor: active
                        ? 'var(--espresso-solid)'
                        : isOpt
                          ? 'var(--accent-emerald)'
                          : 'var(--border-strong)',
                      color: active ? 'var(--espresso-ink)' : 'var(--text-primary)',
                    }}
                  >
                    {b}
                    {isOpt && (
                      <span
                        className="absolute -top-1.5 right-1 rounded-full px-1 text-[8px] font-extrabold"
                        style={{
                          backgroundColor: 'var(--accent-emerald)',
                          color: '#FFFFFF',
                        }}
                      >
                        OPT
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            <input
              id="barista-range"
              data-testid="barista-count-slider"
              type="range"
              min={MIN_BARISTA_COUNT}
              max={MAX_BARISTA_COUNT}
              step={1}
              value={baristaCount}
              onChange={(e) => setBaristaCount(Number(e.target.value))}
              className="mt-2 h-1.5 w-full cursor-pointer appearance-none rounded-full"
              style={{ backgroundColor: 'var(--bg-inset)', accentColor: '#2D6A4F' }}
            />
          </div>

          {/* Kitchen Cooks Control (1-3) */}
          <div className="lg:col-span-2">
            <div className="flex items-center justify-between gap-1">
              <label
                htmlFor="cook-range"
                className="flex items-center gap-1.5 text-xs font-extrabold"
              >
                <ChefHat className="h-4 w-4" style={{ color: 'var(--accent-caramel)' }} />
                <span>{copy.cookLabel}</span>
              </label>
              <span
                data-testid="cook-count-value"
                className="font-mono-num text-xs font-extrabold"
                style={{ color: 'var(--accent-caramel)' }}
              >
                {kitchenCookCount}
              </span>
            </div>
            <p className="mt-0.5 text-[10.5px]" style={{ color: 'var(--text-muted)' }}>
              {copy.cookSub}
            </p>
            <div className="mt-2 grid grid-cols-3 gap-1.5">
              {[1, 2, 3].map((c) => {
                const active = kitchenCookCount === c;
                return (
                  <button
                    key={c}
                    type="button"
                    data-testid={`cook-btn-${c}`}
                    onClick={() => setKitchenCookCount(c)}
                    className="cursor-pointer rounded-xl border py-2 font-mono-num text-xs font-extrabold transition-all"
                    style={{
                      backgroundColor: active ? 'var(--espresso-solid)' : 'var(--bg-elevated)',
                      borderColor: active ? 'var(--espresso-solid)' : 'var(--border-strong)',
                      color: active ? 'var(--espresso-ink)' : 'var(--text-primary)',
                    }}
                  >
                    {c}
                  </button>
                );
              })}
            </div>
            <input
              id="cook-range"
              data-testid="cook-count-slider"
              type="range"
              min={MIN_KITCHEN_COOK_COUNT}
              max={MAX_KITCHEN_COOK_COUNT}
              step={1}
              value={kitchenCookCount}
              onChange={(e) => setKitchenCookCount(Number(e.target.value))}
              className="mt-2 h-1.5 w-full cursor-pointer appearance-none rounded-full"
              style={{ backgroundColor: 'var(--bg-inset)', accentColor: '#B4690E' }}
            />
          </div>

          {/* 1-Click Optimal Staffing Button */}
          <div className="lg:col-span-2">
            <button
              type="button"
              data-testid="apply-optimal-staffing-btn"
              onClick={() => {
                setBaristaCount(sim.optimalBaristaCount);
                setKitchenCookCount(sim.optimalKitchenCookCount);
              }}
              className={`flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 py-3 text-xs font-extrabold transition-all ${
                isOptimalActive ? '' : 'btn-terracotta'
              }`}
              style={
                isOptimalActive
                  ? {
                      backgroundColor: 'var(--accent-emerald)',
                      color: '#FFFFFF',
                    }
                  : undefined
              }
            >
              {isOptimalActive ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <Sparkles className="h-4 w-4 shrink-0" />
              )}
              <span>
                {isOptimalActive
                  ? copy.optimalApplied
                  : `${copy.applyOptimalBtn} (${sim.optimalBaristaCount}B / ${sim.optimalKitchenCookCount}K)`}
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* 4 Live Erlang-C Telemetry KPI Cards */}
      <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <div className="pulse-panel relative overflow-hidden rounded-2xl p-4">
          <div
            className="absolute inset-x-0 top-0 h-1"
            style={{
              backgroundColor:
                sim.peakUtilizationPercent >= 95
                  ? 'var(--accent-rose)'
                  : sim.peakUtilizationPercent >= 78
                    ? 'var(--accent-caramel)'
                    : 'var(--accent-emerald)',
            }}
          />
          <div className="flex items-center justify-between gap-2 pt-0.5">
            <span className="text-xs font-bold" style={{ color: 'var(--text-secondary)' }}>
              {copy.kpis.utilization}
            </span>
            <Users className="h-3.5 w-3.5" style={{ color: 'var(--text-muted)' }} />
          </div>
          <div
            data-testid="queue-utilization"
            className="mt-2 font-mono-num text-2xl font-extrabold tracking-tight"
            style={{
              color:
                sim.peakUtilizationPercent >= 95
                  ? 'var(--accent-rose)'
                  : sim.peakUtilizationPercent >= 78
                    ? 'var(--accent-caramel)'
                    : 'var(--accent-emerald)',
            }}
          >
            {sim.peakUtilizationPercent.toFixed(1)}%
          </div>
          <div className="mt-1 font-mono-num text-[11px]" style={{ color: 'var(--text-muted)' }}>
            Bar {sim.baristaStation.utilizationPercent.toFixed(1)}% · Kitchen{' '}
            {sim.kitchenStation.utilizationPercent.toFixed(1)}%
          </div>
        </div>

        <div className="pulse-panel relative overflow-hidden rounded-2xl p-4">
          <div className="absolute inset-x-0 top-0 h-1" style={{ backgroundColor: waitTone }} />
          <div className="flex items-center justify-between gap-2 pt-0.5">
            <span className="text-xs font-bold" style={{ color: 'var(--text-secondary)' }}>
              {copy.kpis.avgWait}
            </span>
            <Clock className="h-3.5 w-3.5" style={{ color: waitTone }} />
          </div>
          <div
            data-testid="queue-avg-wait"
            className="mt-2 font-mono-num text-2xl font-extrabold tracking-tight"
            style={{ color: waitTone }}
          >
            {sim.avgTicketWaitMinutes.toFixed(2)} min
          </div>
          <div className="mt-1 font-mono-num text-[11px]" style={{ color: 'var(--text-muted)' }}>
            Bar {sim.baristaStation.avgTotalTicketMinutes.toFixed(1)}m · Kitchen{' '}
            {sim.kitchenStation.avgTotalTicketMinutes.toFixed(1)}m
          </div>
        </div>

        <div className="pulse-panel relative overflow-hidden rounded-2xl p-4">
          <div
            className="absolute inset-x-0 top-0 h-1"
            style={{
              backgroundColor:
                sim.slaBreachRatePercent > 25
                  ? 'var(--accent-rose)'
                  : sim.slaBreachRatePercent > 12
                    ? 'var(--accent-caramel)'
                    : 'var(--accent-emerald)',
            }}
          />
          <div className="flex items-center justify-between gap-2 pt-0.5">
            <span className="text-xs font-bold" style={{ color: 'var(--text-secondary)' }}>
              {copy.kpis.slaBreach}
            </span>
            <AlertTriangle
              className="h-3.5 w-3.5"
              style={{
                color:
                  sim.slaBreachRatePercent > 25
                    ? 'var(--accent-rose)'
                    : 'var(--accent-emerald)',
              }}
            />
          </div>
          <div
            data-testid="queue-sla-breach"
            className="mt-2 font-mono-num text-2xl font-extrabold tracking-tight"
            style={{
              color:
                sim.slaBreachRatePercent > 25
                  ? 'var(--accent-rose)'
                  : sim.slaBreachRatePercent > 12
                    ? 'var(--accent-caramel)'
                    : 'var(--accent-emerald)',
            }}
          >
            {sim.slaBreachRatePercent.toFixed(1)}%
          </div>
          <div className="mt-1 font-mono-num text-[11px]" style={{ color: 'var(--text-muted)' }}>
            SLA Target &lt;= {sim.slaThresholdMinutes.toFixed(0)} min
          </div>
        </div>

        <div className="pulse-panel relative overflow-hidden rounded-2xl p-4">
          <div
            className="absolute inset-x-0 top-0 h-1"
            style={{ backgroundColor: 'var(--accent-amber)' }}
          />
          <div className="flex items-center justify-between gap-2 pt-0.5">
            <span className="text-xs font-bold" style={{ color: 'var(--text-secondary)' }}>
              {copy.kpis.lostRevenue}
            </span>
            <Wallet className="h-3.5 w-3.5" style={{ color: 'var(--accent-amber)' }} />
          </div>
          <div
            data-testid="queue-lost-revenue"
            className="mt-2 font-mono-num text-2xl font-extrabold tracking-tight"
            style={{ color: 'var(--accent-rose)' }}
          >
            {formatMoney(sim.estimatedWalkAwayLostRevenueVndPerDay, currency, language)}
          </div>
          <div className="mt-1 font-mono-num text-[11px]" style={{ color: 'var(--text-muted)' }}>
            {sim.estimatedWalkAwayRatePercent.toFixed(1)}% {copy.walkAwaySub}
          </div>
        </div>
      </section>

      {/* Main SVG Charts Row: Rush-Hour Queue Backlog Curve + Staff-Shift ROI Curve */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* SVG Morning Rush Queue Backlog Timeline (08:00-10:00) */}
        <section className="pulse-panel rounded-2xl p-4 sm:p-5 xl:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-extrabold">{copy.timelineTitle}</h2>
              <p className="mt-0.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                {copy.timelineSub}
              </p>
            </div>
            {activeSlot && (
              <div
                className="rounded-xl border px-3 py-1.5 text-right"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-strong)',
                }}
              >
                <div
                  className="font-mono-num text-[10px] font-bold uppercase"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {activeSlot.slotLabel} · {activeSlot.ordersPerHour} ord/hr
                </div>
                <div className="font-mono-num text-xs font-extrabold">
                  <span style={{ color: 'var(--accent-amber)' }}>
                    {activeSlot.currentWaitMinutes.toFixed(1)}m
                  </span>
                  {baristaCount < MAX_BARISTA_COUNT && (
                    <span style={{ color: 'var(--accent-emerald)' }}>
                      {' '}
                      -&gt; {activeSlot.plusOneBaristaWaitMinutes.toFixed(1)}m
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="mt-3 w-full overflow-hidden">
            <svg
              data-testid="queue-timeline-svg"
              viewBox={`0 0 ${TW} ${TH}`}
              className="h-auto w-full select-none"
              role="img"
              aria-label={copy.timelineTitle}
            >
              <defs>
                <linearGradient id="queueCurrentGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#C85A32" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#C85A32" stopOpacity="0.02" />
                </linearGradient>
              </defs>

              {/* Horizontal Gridlines */}
              {[0, 0.25, 0.5, 0.75, 1].map((f) => {
                const y = tPadT + tPlotH - f * tPlotH;
                const val = f * maxWaitScale;
                return (
                  <g key={`tg-${f}`}>
                    <line
                      x1={tPadL}
                      y1={y}
                      x2={tPadL + tPlotW}
                      y2={y}
                      stroke="var(--border-subtle)"
                      strokeDasharray={f === 0 ? undefined : '4 4'}
                    />
                    <text
                      x={tPadL - 8}
                      y={y + 3.5}
                      textAnchor="end"
                      fill="var(--text-muted)"
                      fontSize="10"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {val.toFixed(0)}m
                    </text>
                  </g>
                );
              })}

              {/* 7.0 min SLA Limit Reference Line */}
              <line
                x1={tPadL}
                y1={slaY}
                x2={tPadL + tPlotW}
                y2={slaY}
                stroke="#BF3B3B"
                strokeWidth="1.5"
                strokeDasharray="5 4"
              />
              <text
                x={tPadL + tPlotW - 4}
                y={slaY - 5}
                textAnchor="end"
                fill="#BF3B3B"
                fontSize="9.5"
                fontWeight="800"
                fontFamily="JetBrains Mono, monospace"
              >
                {copy.slaLimitLabel}
              </text>

              {/* Current Staffing Area + Line */}
              <path d={currentAreaPath} fill="url(#queueCurrentGrad)" />
              <path
                d={currentLinePath}
                fill="none"
                stroke="#C85A32"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* +1 Peak Barista Comparison Curve */}
              {baristaCount < MAX_BARISTA_COUNT && (
                <path
                  d={plusOneLinePath}
                  fill="none"
                  stroke="#2D6A4F"
                  strokeWidth="2.5"
                  strokeDasharray="6 4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {/* Interactive Slot Points */}
              {sim.rushHourTimeline.map((pt, idx) => {
                const x = tx(idx);
                const yCur = ty(pt.currentWaitMinutes);
                const yPlus = ty(pt.plusOneBaristaWaitMinutes);
                const isSelected = hoveredSlotIdx === idx;
                return (
                  <g
                    key={pt.slotLabel}
                    onMouseEnter={() => setHoveredSlotIdx(idx)}
                    onClick={() => setHoveredSlotIdx(idx)}
                    className="cursor-pointer"
                  >
                    <circle
                      cx={x}
                      cy={yCur}
                      r={isSelected ? 5.5 : 3.5}
                      fill="#C85A32"
                      stroke="#FFFFFF"
                      strokeWidth="1.5"
                    />
                    {baristaCount < MAX_BARISTA_COUNT && (
                      <circle
                        cx={x}
                        cy={yPlus}
                        r={isSelected ? 5 : 3}
                        fill="#2D6A4F"
                        stroke="#FFFFFF"
                        strokeWidth="1.5"
                      />
                    )}
                    <text
                      x={x}
                      y={TH - 12}
                      textAnchor="middle"
                      fill={isSelected ? 'var(--accent-amber)' : 'var(--text-secondary)'}
                      fontSize="10"
                      fontWeight={isSelected ? '800' : '600'}
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {pt.slotLabel}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-4 text-[11px] font-bold">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: '#C85A32' }} />
              <span>
                {copy.currentSeries} ({baristaCount}B)
              </span>
            </span>
            {baristaCount < MAX_BARISTA_COUNT && (
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: '#2D6A4F' }} />
                <span>
                  {copy.plusOneSeries} ({baristaCount + 1}B)
                </span>
              </span>
            )}
          </div>
        </section>

        {/* SVG Staff-Shift ROI & Total Economic Cost Curve (1-4 Baristas) */}
        <section className="pulse-panel flex flex-col justify-between gap-4 rounded-2xl p-4 sm:p-5 xl:col-span-5">
          <div>
            <h2 className="text-sm font-extrabold">{copy.roiTitle}</h2>
            <p className="mt-0.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
              {copy.roiSub}
            </p>

            <div className="mt-3 w-full overflow-hidden">
              <svg
                data-testid="queue-roi-svg"
                viewBox={`0 0 ${RW} ${RH}`}
                className="h-auto w-full select-none"
                role="img"
                aria-label={copy.roiTitle}
              >
                {[0, 0.5, 1].map((f) => {
                  const y = rPadT + rPlotH - f * rPlotH;
                  return (
                    <g key={`rg-${f}`}>
                      <line
                        x1={rPadL}
                        y1={y}
                        x2={rPadL + rPlotW}
                        y2={y}
                        stroke="var(--border-subtle)"
                        strokeDasharray={f === 0 ? undefined : '4 4'}
                      />
                      <text
                        x={rPadL - 6}
                        y={y + 3.5}
                        textAnchor="end"
                        fill="var(--text-muted)"
                        fontSize="9.5"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {formatCompactMoney(maxTotalCost * f, currency)}
                      </text>
                    </g>
                  );
                })}

                {sim.staffingCurve.map((pt, idx) => {
                  const slotW = rPlotW / 4;
                  const barW = Math.min(54, slotW * 0.58);
                  const x = rPadL + idx * slotW + (slotW - barW) / 2;
                  const laborH = (pt.dailyBaristaLaborCostVnd / maxTotalCost) * rPlotH;
                  const lostH = (pt.walkAwayLostRevenueVndPerDay / maxTotalCost) * rPlotH;
                  const totalH = laborH + lostH;
                  const yBase = rPadT + rPlotH;
                  const isCurrent = pt.baristaCount === baristaCount;
                  const isOptimal = pt.baristaCount === sim.optimalBaristaCount;

                  return (
                    <g
                      key={pt.baristaCount}
                      onClick={() => setBaristaCount(pt.baristaCount)}
                      className="cursor-pointer"
                    >
                      {/* Walk-Away Lost Revenue Top Segment */}
                      <rect
                        x={x}
                        y={yBase - totalH}
                        width={barW}
                        height={Math.max(0, lostH)}
                        rx="5"
                        fill="#BF3B3B"
                        fillOpacity={isCurrent ? 0.92 : 0.65}
                      />
                      {/* Barista Shift Labor Cost Base Segment */}
                      <rect
                        x={x}
                        y={yBase - laborH}
                        width={barW}
                        height={Math.max(4, laborH)}
                        rx="4"
                        fill="#25638A"
                        fillOpacity={isCurrent ? 0.95 : 0.78}
                      />
                      {/* Optimal Ring / Badge */}
                      {isOptimal && (
                        <>
                          <rect
                            x={x - 3}
                            y={yBase - totalH - 3}
                            width={barW + 6}
                            height={totalH + 6}
                            rx="7"
                            fill="none"
                            stroke="#2D6A4F"
                            strokeWidth="2"
                          />
                          <text
                            x={x + barW / 2}
                            y={Math.max(13, yBase - totalH - 8)}
                            textAnchor="middle"
                            fill="#2D6A4F"
                            fontSize="9"
                            fontWeight="800"
                            fontFamily="JetBrains Mono, monospace"
                          >
                            {copy.optimalTag}
                          </text>
                        </>
                      )}
                      <text
                        x={x + barW / 2}
                        y={RH - 14}
                        textAnchor="middle"
                        fill={isCurrent ? 'var(--accent-amber)' : 'var(--text-secondary)'}
                        fontSize="10.5"
                        fontWeight={isCurrent ? '800' : '600'}
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {pt.baristaCount}B · {pt.avgTicketWaitMinutes.toFixed(1)}m
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] font-bold">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: '#BF3B3B' }} />
                <span>{copy.lostRevLegend}</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: '#25638A' }} />
                <span>{copy.laborLegend}</span>
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* Bottom Row: +1 Barista Payback Proof Card + Station Erlang-C Telemetry */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Marginal +1 Barista Payback Proof */}
        <section
          data-testid="barista-roi-proof"
          className="pulse-panel rounded-2xl border-2 p-4 sm:p-5 xl:col-span-7"
          style={{
            borderColor: sim.nextBaristaUpgrade?.isRecommended
              ? 'var(--accent-emerald)'
              : 'var(--border-subtle)',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-extrabold">
              <TrendingDown className="h-4 w-4" style={{ color: 'var(--accent-emerald)' }} />
              <span>{copy.paybackCardTitle}</span>
            </h2>
            {sim.nextBaristaUpgrade && (
              <span
                className="rounded-full px-2.5 py-0.5 font-mono-num text-[10.5px] font-extrabold"
                style={{
                  backgroundColor: sim.nextBaristaUpgrade.isRecommended
                    ? 'var(--accent-emerald-soft)'
                    : 'var(--bg-inset)',
                  color: sim.nextBaristaUpgrade.isRecommended
                    ? 'var(--accent-emerald)'
                    : 'var(--text-secondary)',
                }}
              >
                {sim.nextBaristaUpgrade.isRecommended
                  ? copy.recommendedBadge
                  : copy.overstaffedBadge}
              </span>
            )}
          </div>

          {sim.nextBaristaUpgrade ? (
            <div className="mt-3.5 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              <div className="pulse-elevated rounded-xl p-3">
                <div className="text-[10px] font-bold uppercase" style={{ color: 'var(--text-muted)' }}>
                  {copy.waitReduced}
                </div>
                <div
                  className="mt-1 font-mono-num text-base font-extrabold"
                  style={{ color: 'var(--accent-emerald)' }}
                >
                  -{sim.nextBaristaUpgrade.waitTimeReductionMinutes.toFixed(2)} min
                </div>
                <div className="font-mono-num text-[10.5px]" style={{ color: 'var(--text-muted)' }}>
                  {sim.nextBaristaUpgrade.fromBaristas}B -&gt; {sim.nextBaristaUpgrade.toBaristas}B
                </div>
              </div>

              <div className="pulse-elevated rounded-xl p-3">
                <div className="text-[10px] font-bold uppercase" style={{ color: 'var(--text-muted)' }}>
                  {copy.revRecovered}
                </div>
                <div className="mt-1 font-mono-num text-base font-extrabold">
                  +{formatMoney(sim.nextBaristaUpgrade.recoveredRevenueVndPerDay, currency, language)}
                </div>
                <div className="font-mono-num text-[10.5px]" style={{ color: 'var(--text-muted)' }}>
                  SLA -{sim.nextBaristaUpgrade.slaBreachReductionPoints.toFixed(1)} pp
                </div>
              </div>

              <div className="pulse-elevated rounded-xl p-3">
                <div className="text-[10px] font-bold uppercase" style={{ color: 'var(--text-muted)' }}>
                  {copy.shiftWage}
                </div>
                <div className="mt-1 font-mono-num text-base font-extrabold">
                  {formatMoney(sim.nextBaristaUpgrade.incrementalShiftCostVnd, currency, language)}
                </div>
                <div className="font-mono-num text-[10.5px]" style={{ color: 'var(--text-muted)' }}>
                  07:00–11:00 shift
                </div>
              </div>

              <div className="pulse-elevated rounded-xl p-3">
                <div className="text-[10px] font-bold uppercase" style={{ color: 'var(--text-muted)' }}>
                  {copy.netGain}
                </div>
                <div
                  className="mt-1 font-mono-num text-base font-extrabold"
                  style={{
                    color:
                      sim.nextBaristaUpgrade.netDailyProfitGainVnd >= 0
                        ? 'var(--accent-emerald)'
                        : 'var(--accent-rose)',
                  }}
                >
                  {sim.nextBaristaUpgrade.netDailyProfitGainVnd >= 0 ? '+' : ''}
                  {formatMoney(sim.nextBaristaUpgrade.netDailyProfitGainVnd, currency, language)}
                </div>
              </div>

              <div className="pulse-elevated rounded-xl p-3">
                <div className="text-[10px] font-bold uppercase" style={{ color: 'var(--text-muted)' }}>
                  {copy.dailyRoi}
                </div>
                <div
                  className="mt-1 font-mono-num text-base font-extrabold"
                  style={{
                    color:
                      sim.nextBaristaUpgrade.dailyRoiPercent >= 0
                        ? 'var(--accent-emerald)'
                        : 'var(--accent-rose)',
                  }}
                >
                  {sim.nextBaristaUpgrade.dailyRoiPercent >= 0 ? '+' : ''}
                  {sim.nextBaristaUpgrade.dailyRoiPercent.toFixed(0)}%
                </div>
              </div>

              <div className="pulse-elevated rounded-xl p-3">
                <div className="text-[10px] font-bold uppercase" style={{ color: 'var(--text-muted)' }}>
                  {copy.paybackMins}
                </div>
                <div
                  className="mt-1 font-mono-num text-base font-extrabold"
                  style={{ color: 'var(--accent-amber)' }}
                >
                  {sim.nextBaristaUpgrade.paybackRushMinutes.toFixed(1)} min
                </div>
                <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                  {copy.rushMinsUnit}
                </div>
              </div>
            </div>
          ) : (
            <div
              className="mt-3 rounded-xl border p-3.5 text-xs leading-relaxed"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              {copy.maxBaristasNote}
            </div>
          )}
        </section>

        {/* Station-Level Erlang-C Telemetry Cards */}
        <section className="pulse-panel rounded-2xl p-4 sm:p-5 xl:col-span-5">
          <h2 className="text-sm font-extrabold">{copy.stationBreakdown}</h2>
          <div className="mt-3.5 space-y-3">
            {[
              {
                label: copy.baristaStation,
                metric: sim.baristaStation,
                accent: 'var(--accent-emerald)',
                icon: Coffee,
              },
              {
                label: copy.kitchenStation,
                metric: sim.kitchenStation,
                accent: 'var(--accent-caramel)',
                icon: ChefHat,
              },
            ].map(({ label, metric, accent, icon: Icon }) => {
              const barPct = Math.min(100, metric.utilizationPercent);
              const overloaded = metric.utilizationPercent >= 95;
              return (
                <div key={metric.station} className="pulse-elevated rounded-xl p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-xs font-extrabold">
                      <Icon className="h-3.5 w-3.5" style={{ color: accent }} />
                      <span>{label}</span>
                    </span>
                    <span
                      className="font-mono-num text-xs font-extrabold"
                      style={{ color: overloaded ? 'var(--accent-rose)' : accent }}
                    >
                      ρ = {metric.utilizationPercent.toFixed(1)}% ({metric.serverCount}x)
                    </span>
                  </div>
                  <div
                    className="mt-2 h-2 w-full overflow-hidden rounded-full"
                    style={{ backgroundColor: 'var(--bg-inset)' }}
                  >
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${barPct}%`,
                        backgroundColor: overloaded ? 'var(--accent-rose)' : accent,
                      }}
                    />
                  </div>
                  <div
                    className="mt-2.5 grid grid-cols-3 gap-2 font-mono-num text-[11px]"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    <div>
                      <div className="text-[9.5px]" style={{ color: 'var(--text-muted)' }}>
                        {copy.arrivalRate}
                      </div>
                      <div className="font-bold">{metric.arrivalRatePerHour}/hr</div>
                    </div>
                    <div>
                      <div className="text-[9.5px]" style={{ color: 'var(--text-muted)' }}>
                        {copy.delayProb}
                      </div>
                      <div className="font-bold">{metric.delayProbabilityPercent.toFixed(1)}%</div>
                    </div>
                    <div className="text-right">
                      <div className="text-[9.5px]" style={{ color: 'var(--text-muted)' }}>
                        {copy.queueBacklog}
                      </div>
                      <div className="font-bold">{metric.avgQueueLength.toFixed(1)} tix</div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
});
