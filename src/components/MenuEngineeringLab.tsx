import { memo, useDeferredValue, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Award,
  CheckCircle2,
  Compass,
  Download,
  Flame,
  Layers,
  RotateCcw,
  Sliders,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import type { BranchProfile, Currency, Language, PaidOrderRecord } from '../types/pos';
import {
  calculateMenuEngineering,
  exportMenuEngineeringCsv,
  INGREDIENT_LABELS,
  MAX_SUPPLIER_INFLATION_PCT,
  MIN_SUPPLIER_INFLATION_PCT,
  type BcgQuadrant,
  type MenuEngineeringScope,
} from '../engines/menuEngineeringEngine';
import { formatCompactMoney, formatMoney } from '../engines/pricingEngine';

interface MenuEngineeringLabProps {
  language: Language;
  currency: Currency;
  branch: BranchProfile;
  paidOrders: PaidOrderRecord[];
}

const LAB_COPY = {
  vi: {
    badge: 'Kasavana-Smith · Ma Trận BCG Thực Đơn',
    title: 'Phòng Lab Kỹ Thuật Thực Đơn (BCG) & Định Giá Recipe COGS',
    subtitle:
      'Phân loại 12 SKU Bar & Bếp theo Lãi Gộp Đóng Góp (Contribution Margin) × Tỷ Trọng Bán (Menu Mix %), mô phỏng lạm phát hạt Arabica / sữa yến mạch & tối ưu giá 1 chạm.',
    exportCsv: 'Xuất Bảng BCG (.CSV)',
    scopes: {
      all: 'Tất Cả 12 SKU',
      bar: 'Quầy Barista (6)',
      food: 'Bánh & Brunch (6)',
    },
    inflationLabel: 'Biến Động Giá Nguyên Liệu (Hạt Arabica & Sữa Yến Mạch)',
    inflationHint: 'Kéo thanh trượt từ -10% (vụ mùa bội thu) tới +35% (sốc giá cung ứng) để quan sát xói mòn biên lợi nhuận theo thời gian thực.',
    presets: [
      { value: -10, label: '-10% Được Mùa' },
      { value: 0, label: '0% Cơ Sở' },
      { value: 15, label: '+15% Cước Vận Tải' },
      { value: 25, label: '+25% Sốc El Niño' },
      { value: 35, label: '+35% Đỉnh Lạm Phát' },
    ],
    repricingTitle: 'Tối Ưu Định Giá Động (1-Click Dynamic Repricing)',
    repricingSub: 'Tự động đề xuất bước giá tinh gọn +1.000₫ đến +5.000₫ nhằm bảo vệ ngưỡng Biên Lãi Gộp >= 68%.',
    applyRepricing: 'Áp Dụng Định Giá Bảo Vệ >= 68%',
    repricingActive: 'Đang Bật Định Giá Tối Ưu (+1K–5K₫)',
    resetRepricing: 'Hoàn nguyên giá gốc',
    protectedBadge: 'Đạt Ngưỡng >= 68%',
    breachBadge: 'Cảnh Báo < 68%',
    kpis: {
      grossMargin: 'Biên Lãi Gộp Danh Mục',
      foodCost: 'Tỷ Lệ Giá Vốn (Food Cost)',
      avgCm: 'Lãi Đóng Góp TB (Weighted CM)',
      quadrants: 'Phân Bổ 4 Góc Phần Tư BCG',
    },
    scatterTitle: 'Biểu Đồ Phân Tán 4 Góc Phần Tư Kasavana-Smith (BCG)',
    scatterSub: 'Trục ngang: Tỷ Trọng Bán (Menu Mix %) · Trục dọc: Lãi Đóng Góp / Món (Contribution Margin) · Kích thước bong bóng: Doanh Thu SKU',
    xAxisLabel: 'Tỷ Trọng Bán — Menu Popularity Mix (%)',
    yAxisLabel: 'Lãi Đóng Góp (k₫)',
    popLineLabel: 'Ngưỡng Phổ Biến (70%)',
    cmLineLabel: 'Lãi TB',
    quadrantNames: {
      star: 'Ngôi Sao (Stars)',
      plowhorse: 'Ngựa Thồ (Plowhorses)',
      puzzle: 'Ẩn Số (Puzzles)',
      dog: 'Cần Tái Cấu Trúc (Dogs)',
    },
    quadrantDesc: {
      star: 'Lãi cao · Bán chạy',
      plowhorse: 'Lãi thấp · Bán chạy',
      puzzle: 'Lãi cao · Bán ít',
      dog: 'Lãi thấp · Bán ít',
    },
    inspectorTitle: 'Chi Tiết Recipe BOM & Đề Xuất Giá',
    bomHeader: 'Cấu Trúc Giá Vốn Công Thức (Commissary BOM)',
    inflationAffectedTag: 'Chịu Lạm Phát',
    basePrice: 'Giá niêm yết',
    newPrice: 'Giá đề xuất',
    recipeCogs: 'Giá vốn BOM',
    unitMargin: 'Biên lãi gộp',
    unitCm: 'Lãi đóng góp / món',
    mixShare: 'Tỷ trọng bán',
    migratedNote: 'Dịch chuyển góc phần tư từ',
    playbookTitle: 'Khuyến Nghị Hành Động',
    actions: {
      star: 'Giữ chuẩn công thức & vị trí nổi bật trên thực đơn; bảo vệ biên lợi nhuận trước biến động giá hạt.',
      plowhorse: 'Món kéo khách chủ lực — tăng giá tinh gọn +1K–5K₫ hoặc chuẩn hóa định lượng sữa yến mạch.',
      puzzle: 'Biên lợi nhuận xuất sắc nhưng ít khách chọn — đặt bảng nổi bật tại quầy & đào tạo barista upsell.',
      dog: 'Biên lãi và sức mua đều thấp — tái thiết kế BOM, thử nghiệm combo hoặc luân chuyển theo mùa.',
    },
    tableTitle: 'Sổ Cái Định Giá & Kỹ Thuật Thực Đơn Toàn Bộ SKU',
    tableSub: 'Nhấn bất kỳ dòng món nào để soi cấu trúc BOM & mũi tên dịch chuyển lợi nhuận trên biểu đồ BCG',
    cols: {
      sku: 'SKU & Món',
      price: 'Giá Bán',
      cogs: 'COGS BOM',
      fcGm: 'Food Cost / GM%',
      cm: 'Lãi Đóng Góp',
      mix: 'Mix %',
      quadrant: 'Phân Nhóm BCG',
      delta: 'Đề Xuất Giá',
    },
    profitLiftLabel: 'Lãi gộp bảo vệ / ca',
    skusAdjusted: 'món tinh chỉnh',
  },
  en: {
    badge: 'Kasavana-Smith · BCG Menu Engineering',
    title: 'Menu Engineering BCG Profitability Matrix & Recipe Food-Cost Lab',
    subtitle:
      'Classifies all 12 café & bakery SKUs by Unit Contribution Margin (Price − Recipe COGS) × Menu Popularity Mix %, simulates Arabica bean / oat milk inflation, and applies 1-click margin-guard repricing.',
    exportCsv: 'Export BCG Sheet (.CSV)',
    scopes: {
      all: 'All 12 SKUs',
      bar: 'Espresso & Bar (6)',
      food: 'Bakery & Brunch (6)',
    },
    inflationLabel: 'Arabica Bean & Barista Oat Milk Supplier Cost Inflation',
    inflationHint: 'Drag from -10% (harvest surplus) to +35% (supply shock) to watch recipe COGS rise and café SKUs migrate quadrants live.',
    presets: [
      { value: -10, label: '-10% Harvest' },
      { value: 0, label: '0% Baseline' },
      { value: 15, label: '+15% Freight' },
      { value: 25, label: '+25% Roast Shock' },
      { value: 35, label: '+35% Peak Inflation' },
    ],
    repricingTitle: '1-Click Dynamic Repricing Optimizer',
    repricingSub: 'Calculates exact +1,000–5,000 VND step adjustments to restore and defend the >= 68% target gross margin guardrail.',
    applyRepricing: 'Apply 1-Click Repricing (>= 68% Guard)',
    repricingActive: 'Dynamic Repricing Active (+1K–5K₫)',
    resetRepricing: 'Revert to Base Menu',
    protectedBadge: 'Target >= 68% Protected',
    breachBadge: 'Below 68% Guardrail',
    kpis: {
      grossMargin: 'Portfolio Gross Margin',
      foodCost: 'Portfolio Food Cost %',
      avgCm: 'Weighted Avg Contribution',
      quadrants: 'BCG Quadrant Mix',
    },
    scatterTitle: 'Kasavana-Smith 4-Quadrant BCG Scatter Plot',
    scatterSub: 'X-Axis: Menu Popularity Mix (%) · Y-Axis: Unit Contribution Margin (Price − COGS) · Bubble Area: SKU Revenue',
    xAxisLabel: 'Menu Popularity Mix (%)',
    yAxisLabel: 'Contribution Margin (k₫)',
    popLineLabel: '70% Popularity Rule',
    cmLineLabel: 'Avg CM',
    quadrantNames: {
      star: 'Stars',
      plowhorse: 'Plowhorses',
      puzzle: 'Puzzles',
      dog: 'Dogs',
    },
    quadrantDesc: {
      star: 'High Profit · High Pop',
      plowhorse: 'Low Profit · High Pop',
      puzzle: 'High Profit · Low Pop',
      dog: 'Low Profit · Low Pop',
    },
    inspectorTitle: 'Selected SKU Recipe BOM & Pricing Inspector',
    bomHeader: 'Commissary Recipe BOM Cost Breakdown',
    inflationAffectedTag: 'Inflation Sensitive',
    basePrice: 'Base Price',
    newPrice: 'Optimized Price',
    recipeCogs: 'Recipe COGS',
    unitMargin: 'Gross Margin',
    unitCm: 'Contribution Margin',
    mixShare: 'Popularity Mix',
    migratedNote: 'Quadrant shifted from',
    playbookTitle: 'Hospitality Playbook',
    actions: {
      star: 'Protect flagship quality & prominent counter placement; guard margin against bean cost drift.',
      plowhorse: 'High-volume traffic anchor — apply modest +1K–5K VND adjustment or standardize oat milk pours.',
      puzzle: 'High-margin hidden gem — spotlight on espresso bar menu boards & barista upsell scripts.',
      dog: 'Low mix & low margin — re-engineer recipe BOM, test bundle pairing, or rotate seasonally.',
    },
    tableTitle: 'Full SKU Food-Cost & Dynamic Repricing Ledger',
    tableSub: 'Select any SKU row to inspect its recipe BOM breakdown and contribution margin vector on the scatter plot',
    cols: {
      sku: 'SKU & Item',
      price: 'Price',
      cogs: 'Recipe COGS',
      fcGm: 'Food Cost / GM%',
      cm: 'Unit CM',
      mix: 'Mix %',
      quadrant: 'BCG Quadrant',
      delta: 'Repricing',
    },
    profitLiftLabel: 'Daily gross profit lift',
    skusAdjusted: 'SKUs repriced',
  },
} as const;

const QUADRANT_STYLE: Record<
  BcgQuadrant,
  { color: string; softBg: string; fillHex: string; strokeHex: string }
> = {
  star: {
    color: 'var(--accent-emerald)',
    softBg: 'var(--accent-emerald-soft)',
    fillHex: '#2D6A4F',
    strokeHex: '#1B4332',
  },
  plowhorse: {
    color: 'var(--accent-caramel)',
    softBg: 'var(--accent-caramel-soft)',
    fillHex: '#B4690E',
    strokeHex: '#7C4706',
  },
  puzzle: {
    color: 'var(--accent-sky)',
    softBg: 'var(--accent-sky-soft)',
    fillHex: '#25638A',
    strokeHex: '#184460',
  },
  dog: {
    color: 'var(--accent-rose)',
    softBg: 'var(--accent-rose-soft)',
    fillHex: '#BF3B3B',
    strokeHex: '#8C2525',
  },
};

export const MenuEngineeringLab = memo(function MenuEngineeringLab({
  language,
  currency,
  branch,
  paidOrders,
}: MenuEngineeringLabProps) {
  const copy = LAB_COPY[language];
  const [inflationPct, setInflationPct] = useState<number>(0);
  const deferredInflationPct = useDeferredValue(inflationPct);
  const [applyRepricing, setApplyRepricing] = useState<boolean>(false);
  const [scope, setScope] = useState<MenuEngineeringScope>('all');
  const [selectedId, setSelectedId] = useState<string>('item-velvet-latte');

  const report = useMemo(
    () =>
      calculateMenuEngineering({
        branchId: branch.id,
        supplierInflationPercent: deferredInflationPct,
        applyDynamicRepricing: applyRepricing,
        scope,
        paidOrders,
      }),
    [branch.id, deferredInflationPct, applyRepricing, scope, paidOrders]
  );

  // Also compute un-repriced baseline at current inflation so SVG can render upward repricing lift vectors
  const unrepricedAtInflation = useMemo(
    () =>
      applyRepricing
        ? calculateMenuEngineering({
            branchId: branch.id,
            supplierInflationPercent: deferredInflationPct,
            applyDynamicRepricing: false,
            scope,
            paidOrders,
          })
        : null,
    [applyRepricing, branch.id, deferredInflationPct, scope, paidOrders]
  );

  const selectedPoint =
    report.items.find((p) => p.item.id === selectedId) ?? report.items[0];

  const handleExportCsv = () => {
    const csv = exportMenuEngineeringCsv(report, language);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `PulsePOS_BCG_MenuEngineering_${branch.shortCode}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // SVG Scatter Plot geometry
  const W = 680;
  const H = 390;
  const padL = 62;
  const padR = 26;
  const padT = 28;
  const padB = 48;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const maxMix = Math.max(
    report.popularityThresholdPercent * 2.1,
    ...report.items.map((p) => p.menuMixPercent)
  ) * 1.12;

  const cmValues = report.items.map((p) => p.contributionMarginVnd);
  const minCm = Math.max(0, Math.min(...cmValues, report.weightedAvgContributionMarginVnd) * 0.72);
  const maxCm = Math.max(...cmValues, report.weightedAvgContributionMarginVnd) * 1.12;
  const cmSpan = Math.max(10000, maxCm - minCm);

  const maxRevenue = Math.max(1, ...report.items.map((p) => p.totalRevenueVnd));

  const xOf = (mixPct: number) => padL + (mixPct / Math.max(1, maxMix)) * plotW;
  const yOf = (cmVnd: number) => padT + plotH - ((cmVnd - minCm) / cmSpan) * plotH;

  const threshX = xOf(report.popularityThresholdPercent);
  const threshY = yOf(report.weightedAvgContributionMarginVnd);

  const unrepricedCmById = useMemo(() => {
    const map: Record<string, number> = {};
    if (unrepricedAtInflation) {
      for (const p of unrepricedAtInflation.items) {
        map[p.item.id] = p.contributionMarginVnd;
      }
    }
    return map;
  }, [unrepricedAtInflation]);

  return (
    <div data-testid="menu-lab-root" className="space-y-5">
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
                backgroundColor: 'var(--accent-amber-soft)',
                color: 'var(--accent-amber)',
              }}
            >
              <Compass className="h-3 w-3" />
              <span>{copy.badge}</span>
            </span>
            <span
              data-testid="bcg-target-badge"
              className="flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono-num text-[10px] font-extrabold"
              style={{
                backgroundColor: report.targetMarginMet
                  ? 'var(--accent-emerald-soft)'
                  : 'var(--accent-rose-soft)',
                color: report.targetMarginMet ? 'var(--accent-emerald)' : 'var(--accent-rose)',
              }}
            >
              {report.targetMarginMet ? (
                <CheckCircle2 className="h-3 w-3" />
              ) : (
                <AlertTriangle className="h-3 w-3" />
              )}
              <span>{report.targetMarginMet ? copy.protectedBadge : copy.breachBadge}</span>
            </span>
          </div>
          <h1 className="mt-1.5 font-display text-lg font-bold tracking-tight sm:text-xl">
            {copy.title}
          </h1>
          <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            {copy.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="flex rounded-xl border p-0.5"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            {(['all', 'bar', 'food'] as const).map((s) => {
              const active = scope === s;
              return (
                <button
                  key={s}
                  type="button"
                  data-testid={`bcg-scope-${s}`}
                  onClick={() => setScope(s)}
                  className="cursor-pointer rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--espresso-solid)' : 'transparent',
                    color: active ? 'var(--espresso-ink)' : 'var(--text-secondary)',
                  }}
                >
                  {copy.scopes[s]}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            data-testid="export-bcg-csv-btn"
            onClick={handleExportCsv}
            className="flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-colors hover:opacity-90"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-strong)',
            }}
          >
            <Download className="h-3.5 w-3.5" style={{ color: 'var(--accent-amber)' }} />
            <span>{copy.exportCsv}</span>
          </button>
        </div>
      </section>

      {/* Interactive Supplier Inflation Slider & 1-Click Dynamic Repricing Optimizer Deck */}
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Arabica Bean / Oat Milk Inflation Slider */}
        <div className="pulse-panel rounded-2xl p-4 sm:p-5 xl:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div
                className="flex h-8 w-8 items-center justify-center rounded-xl"
                style={{
                  backgroundColor:
                    inflationPct > 0
                      ? 'var(--accent-rose-soft)'
                      : inflationPct < 0
                        ? 'var(--accent-emerald-soft)'
                        : 'var(--accent-amber-soft)',
                  color:
                    inflationPct > 0
                      ? 'var(--accent-rose)'
                      : inflationPct < 0
                        ? 'var(--accent-emerald)'
                        : 'var(--accent-amber)',
                }}
              >
                {inflationPct > 0 ? (
                  <Flame className="h-4 w-4" />
                ) : (
                  <Sliders className="h-4 w-4" />
                )}
              </div>
              <div>
                <h2 className="text-sm font-extrabold">{copy.inflationLabel}</h2>
                <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  {copy.inflationHint}
                </p>
              </div>
            </div>

            <div
              data-testid="bean-inflation-value"
              className="rounded-xl border px-3 py-1.5 font-mono-num text-base font-extrabold"
              style={{
                backgroundColor:
                  inflationPct > 15
                    ? 'var(--accent-rose-soft)'
                    : inflationPct > 0
                      ? 'var(--accent-caramel-soft)'
                      : 'var(--accent-emerald-soft)',
                borderColor:
                  inflationPct > 15
                    ? 'var(--accent-rose)'
                    : inflationPct > 0
                      ? 'var(--accent-caramel)'
                      : 'var(--accent-emerald)',
                color:
                  inflationPct > 15
                    ? 'var(--accent-rose)'
                    : inflationPct > 0
                      ? 'var(--accent-caramel)'
                      : 'var(--accent-emerald)',
              }}
            >
              {inflationPct > 0 ? `+${inflationPct}%` : `${inflationPct}%`}
            </div>
          </div>

          <div className="mt-4">
            <label htmlFor="bean-inflation-range" className="sr-only">
              {copy.inflationLabel}
            </label>
            <input
              id="bean-inflation-range"
              data-testid="bean-inflation-slider"
              type="range"
              min={MIN_SUPPLIER_INFLATION_PCT}
              max={MAX_SUPPLIER_INFLATION_PCT}
              step={1}
              value={inflationPct}
              onChange={(e) => setInflationPct(Number(e.target.value))}
              className="h-2.5 w-full cursor-pointer appearance-none rounded-full"
              style={{
                backgroundColor: 'var(--bg-inset)',
                accentColor: '#C85A32',
              }}
            />
            <div
              className="mt-1.5 flex justify-between font-mono-num text-[10px] font-bold"
              style={{ color: 'var(--text-muted)' }}
            >
              <span>-10%</span>
              <span>0%</span>
              <span>+15%</span>
              <span>+25%</span>
              <span>+35%</span>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {copy.presets.map((preset) => {
              const active = inflationPct === preset.value;
              return (
                <button
                  key={preset.value}
                  type="button"
                  data-testid={`inflation-preset-${preset.value}`}
                  onClick={() => setInflationPct(preset.value)}
                  className="cursor-pointer rounded-full border px-2.5 py-1 font-mono-num text-[11px] font-bold transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--espresso-solid)' : 'var(--bg-elevated)',
                    borderColor: active ? 'var(--espresso-solid)' : 'var(--border-strong)',
                    color: active ? 'var(--espresso-ink)' : 'var(--text-secondary)',
                  }}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* 1-Click Dynamic Repricing Optimizer Card */}
        <div
          className="pulse-panel flex flex-col justify-between rounded-2xl border-2 p-4 sm:p-5 xl:col-span-5"
          style={{
            borderColor: applyRepricing
              ? 'var(--accent-emerald)'
              : !report.targetMarginMet
                ? 'var(--accent-amber)'
                : 'var(--border-subtle)',
            backgroundColor: applyRepricing
              ? 'var(--accent-emerald-soft)'
              : 'var(--bg-surface)',
          }}
        >
          <div>
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles
                  className="h-4 w-4 shrink-0"
                  style={{
                    color: applyRepricing ? 'var(--accent-emerald)' : 'var(--accent-amber)',
                  }}
                />
                <h2 className="text-sm font-extrabold">{copy.repricingTitle}</h2>
              </div>
              <span
                className="shrink-0 rounded-full px-2 py-0.5 font-mono-num text-[10px] font-extrabold"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--text-primary)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                {report.repricedItemCount} {copy.skusAdjusted}
              </span>
            </div>
            <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {copy.repricingSub}
            </p>
          </div>

          <div className="mt-4 space-y-2.5">
            <div
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <span className="text-[11px] font-bold" style={{ color: 'var(--text-secondary)' }}>
                {copy.profitLiftLabel}
              </span>
              <span
                className="font-mono-num text-sm font-extrabold"
                style={{ color: 'var(--accent-emerald)' }}
              >
                +{formatMoney(report.estimatedDailyProfitLiftVnd, currency, language)}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="toggle-repricing-btn"
                onClick={() => setApplyRepricing((prev) => !prev)}
                className={`flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold transition-all ${
                  applyRepricing ? '' : 'btn-terracotta'
                }`}
                style={
                  applyRepricing
                    ? {
                        backgroundColor: 'var(--accent-emerald)',
                        color: '#FFFFFF',
                        boxShadow: '0 3px 0 #1B4332',
                      }
                    : undefined
                }
              >
                {applyRepricing ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                ) : (
                  <TrendingUp className="h-4 w-4 shrink-0" />
                )}
                <span>{applyRepricing ? copy.repricingActive : copy.applyRepricing}</span>
              </button>

              {applyRepricing && (
                <button
                  type="button"
                  data-testid="reset-repricing-btn"
                  onClick={() => setApplyRepricing(false)}
                  className="flex cursor-pointer items-center gap-1 rounded-xl border px-3 py-2.5 text-xs font-bold"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-strong)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{copy.resetRepricing}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 4 Real-Time Menu Engineering KPI Cards */}
      <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <div className="pulse-panel relative overflow-hidden rounded-2xl p-4">
          <div
            className="absolute inset-x-0 top-0 h-1"
            style={{
              backgroundColor: report.targetMarginMet
                ? 'var(--accent-emerald)'
                : 'var(--accent-rose)',
            }}
          />
          <div className="flex items-center justify-between gap-2 pt-0.5">
            <span className="text-xs font-bold" style={{ color: 'var(--text-secondary)' }}>
              {copy.kpis.grossMargin}
            </span>
            <span
              className="flex items-center gap-0.5 rounded-full px-2 py-0.5 font-mono-num text-[10px] font-extrabold"
              style={{
                backgroundColor: report.targetMarginMet
                  ? 'var(--accent-emerald-soft)'
                  : 'var(--accent-rose-soft)',
                color: report.targetMarginMet ? 'var(--accent-emerald)' : 'var(--accent-rose)',
              }}
            >
              {report.targetMarginMet ? (
                <ArrowUpRight className="h-3 w-3" />
              ) : (
                <TrendingDown className="h-3 w-3" />
              )}
              Target &gt;= {report.targetGrossMarginPercent}%
            </span>
          </div>
          <div
            data-testid="bcg-gross-margin"
            className="mt-2 font-mono-num text-2xl font-extrabold tracking-tight"
            style={{
              color: report.targetMarginMet ? 'var(--accent-emerald)' : 'var(--accent-rose)',
            }}
          >
            {report.portfolioGrossMarginPercent.toFixed(2)}%
          </div>
          {applyRepricing && (
            <div className="mt-1 font-mono-num text-[11px] font-bold" style={{ color: 'var(--text-muted)' }}>
              {report.preRepricingGrossMarginPercent.toFixed(2)}% -&gt;{' '}
              <span style={{ color: 'var(--accent-emerald)' }}>
                {report.portfolioGrossMarginPercent.toFixed(2)}%
              </span>
            </div>
          )}
        </div>

        <div className="pulse-panel relative overflow-hidden rounded-2xl p-4">
          <div
            className="absolute inset-x-0 top-0 h-1"
            style={{ backgroundColor: 'var(--accent-amber)' }}
          />
          <div className="flex items-center justify-between gap-2 pt-0.5">
            <span className="text-xs font-bold" style={{ color: 'var(--text-secondary)' }}>
              {copy.kpis.foodCost}
            </span>
            <span
              className="rounded-full px-2 py-0.5 font-mono-num text-[10px] font-extrabold"
              style={{
                backgroundColor: 'var(--accent-amber-soft)',
                color: 'var(--accent-amber)',
              }}
            >
              COGS {formatCompactMoney(report.totalCogsVnd, currency)}
            </span>
          </div>
          <div
            data-testid="bcg-food-cost"
            className="mt-2 font-mono-num text-2xl font-extrabold tracking-tight"
          >
            {report.portfolioFoodCostPercent.toFixed(2)}%
          </div>
          <div className="mt-1 font-mono-num text-[11px]" style={{ color: 'var(--text-muted)' }}>
            Rev {formatCompactMoney(report.totalRevenueVnd, currency)} · {report.totalUnitsSold}{' '}
            {language === 'vi' ? 'đơn vị' : 'units'}
          </div>
        </div>

        <div className="pulse-panel relative overflow-hidden rounded-2xl p-4">
          <div
            className="absolute inset-x-0 top-0 h-1"
            style={{ backgroundColor: 'var(--accent-sky)' }}
          />
          <div className="flex items-center justify-between gap-2 pt-0.5">
            <span className="text-xs font-bold" style={{ color: 'var(--text-secondary)' }}>
              {copy.kpis.avgCm}
            </span>
            <span
              className="rounded-full px-2 py-0.5 font-mono-num text-[10px] font-extrabold"
              style={{
                backgroundColor: 'var(--accent-sky-soft)',
                color: 'var(--accent-sky)',
              }}
            >
              Mix &gt;= {report.popularityThresholdPercent.toFixed(2)}%
            </span>
          </div>
          <div
            data-testid="bcg-avg-cm"
            className="mt-2 font-mono-num text-2xl font-extrabold tracking-tight"
          >
            {formatMoney(report.weightedAvgContributionMarginVnd, currency, language)}
          </div>
          <div className="mt-1 font-mono-num text-[11px]" style={{ color: 'var(--text-muted)' }}>
            Kasavana-Smith 70% Rule
          </div>
        </div>

        <div className="pulse-panel relative overflow-hidden rounded-2xl p-4">
          <div
            className="absolute inset-x-0 top-0 h-1"
            style={{ backgroundColor: 'var(--espresso-solid)' }}
          />
          <div className="pt-0.5 text-xs font-bold" style={{ color: 'var(--text-secondary)' }}>
            {copy.kpis.quadrants}
          </div>
          <div className="mt-2.5 grid grid-cols-2 gap-1.5">
            {(['star', 'plowhorse', 'puzzle', 'dog'] as const).map((q) => (
              <div
                key={q}
                className="flex items-center justify-between rounded-lg px-2 py-1 text-[11px] font-bold"
                style={{
                  backgroundColor: QUADRANT_STYLE[q].softBg,
                  color: QUADRANT_STYLE[q].color,
                }}
              >
                <span className="truncate">{q.toUpperCase()}</span>
                <span className="font-mono-num font-extrabold">{report.quadrantCounts[q]}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Main Visual Row: Interactive SVG 4-Quadrant BCG Scatter Plot + Selected SKU Recipe Inspector */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* SVG 4-Quadrant Scatter Plot */}
        <section className="pulse-panel rounded-2xl p-4 sm:p-5 xl:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-sm font-extrabold">
                <Layers className="h-4 w-4" style={{ color: 'var(--accent-amber)' }} />
                <span>{copy.scatterTitle}</span>
              </h2>
              <p className="mt-0.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                {copy.scatterSub}
              </p>
            </div>
            {report.migratedSkuCount > 0 && (
              <span
                className="rounded-full px-2.5 py-1 font-mono-num text-[10.5px] font-extrabold"
                style={{
                  backgroundColor: 'var(--accent-caramel-soft)',
                  color: 'var(--accent-caramel)',
                }}
              >
                {report.migratedSkuCount}{' '}
                {language === 'vi' ? 'SKU chuyển nhóm' : 'SKU shifted'}
              </span>
            )}
          </div>

          <div className="mt-3 w-full overflow-hidden">
            <svg
              data-testid="bcg-scatter-svg"
              viewBox={`0 0 ${W} ${H}`}
              className="h-auto w-full select-none"
              role="img"
              aria-label={copy.scatterTitle}
            >
              {/* Soft Quadrant Background Tints */}
              {/* Top-Left: Puzzles */}
              <rect
                x={padL}
                y={padT}
                width={Math.max(0, threshX - padL)}
                height={Math.max(0, threshY - padT)}
                fill="#25638A"
                fillOpacity="0.065"
              />
              {/* Top-Right: Stars */}
              <rect
                x={threshX}
                y={padT}
                width={Math.max(0, padL + plotW - threshX)}
                height={Math.max(0, threshY - padT)}
                fill="#2D6A4F"
                fillOpacity="0.085"
              />
              {/* Bottom-Left: Dogs */}
              <rect
                x={padL}
                y={threshY}
                width={Math.max(0, threshX - padL)}
                height={Math.max(0, padT + plotH - threshY)}
                fill="#BF3B3B"
                fillOpacity="0.065"
              />
              {/* Bottom-Right: Plowhorses */}
              <rect
                x={threshX}
                y={threshY}
                width={Math.max(0, padL + plotW - threshX)}
                height={Math.max(0, padT + plotH - threshY)}
                fill="#B4690E"
                fillOpacity="0.075"
              />

              {/* Plot Frame Border */}
              <rect
                x={padL}
                y={padT}
                width={plotW}
                height={plotH}
                fill="none"
                stroke="var(--border-strong)"
                strokeWidth="1"
                rx="6"
              />

              {/* Quadrant Corner Labels */}
              <text
                x={padL + 10}
                y={padT + 18}
                fill="#25638A"
                fontSize="11"
                fontWeight="800"
              >
                PUZZLES
              </text>
              <text
                x={padL + plotW - 10}
                y={padT + 18}
                textAnchor="end"
                fill="#2D6A4F"
                fontSize="11"
                fontWeight="800"
              >
                STARS
              </text>
              <text
                x={padL + 10}
                y={padT + plotH - 10}
                fill="#BF3B3B"
                fontSize="11"
                fontWeight="800"
              >
                DOGS
              </text>
              <text
                x={padL + plotW - 10}
                y={padT + plotH - 10}
                textAnchor="end"
                fill="#B4690E"
                fontSize="11"
                fontWeight="800"
              >
                PLOWHORSES
              </text>

              {/* Y-Axis Ticks */}
              {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                const cmVal = minCm + frac * cmSpan;
                const y = padT + plotH - frac * plotH;
                return (
                  <g key={`y-${frac}`}>
                    <line
                      x1={padL}
                      y1={y}
                      x2={padL + plotW}
                      y2={y}
                      stroke="var(--border-subtle)"
                      strokeDasharray="3 4"
                    />
                    <text
                      x={padL - 8}
                      y={y + 3.5}
                      textAnchor="end"
                      fill="var(--text-muted)"
                      fontSize="10"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {Math.round(cmVal / 1000)}k
                    </text>
                  </g>
                );
              })}

              {/* X-Axis Ticks */}
              {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                const mixVal = frac * maxMix;
                const x = padL + frac * plotW;
                return (
                  <g key={`x-${frac}`}>
                    <text
                      x={x}
                      y={padT + plotH + 17}
                      textAnchor="middle"
                      fill="var(--text-muted)"
                      fontSize="10"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {mixVal.toFixed(0)}%
                    </text>
                  </g>
                );
              })}

              {/* Kasavana-Smith Threshold Crosshairs */}
              <line
                x1={threshX}
                y1={padT}
                x2={threshX}
                y2={padT + plotH}
                stroke="#C85A32"
                strokeWidth="1.6"
                strokeDasharray="6 4"
              />
              <text
                x={threshX + 5}
                y={padT + 34}
                fill="#C85A32"
                fontSize="9.5"
                fontWeight="700"
                fontFamily="JetBrains Mono, monospace"
              >
                {copy.popLineLabel}: {report.popularityThresholdPercent.toFixed(1)}%
              </text>

              <line
                x1={padL}
                y1={threshY}
                x2={padL + plotW}
                y2={threshY}
                stroke="#231915"
                strokeOpacity="0.65"
                strokeWidth="1.6"
                strokeDasharray="6 4"
              />
              <text
                x={padL + plotW - 8}
                y={threshY - 6}
                textAnchor="end"
                fill="var(--text-primary)"
                fontSize="9.5"
                fontWeight="700"
                fontFamily="JetBrains Mono, monospace"
              >
                {copy.cmLineLabel}: {Math.round(report.weightedAvgContributionMarginVnd / 1000)}k₫
              </text>

              {/* Axis Captions */}
              <text
                x={padL + plotW / 2}
                y={H - 8}
                textAnchor="middle"
                fill="var(--text-secondary)"
                fontSize="11"
                fontWeight="700"
              >
                {copy.xAxisLabel}
              </text>
              <text
                x={16}
                y={padT + plotH / 2}
                textAnchor="middle"
                fill="var(--text-secondary)"
                fontSize="11"
                fontWeight="700"
                transform={`rotate(-90 16 ${padT + plotH / 2})`}
              >
                {copy.yAxisLabel}
              </text>

              {/* SKU Bubbles & Upward Repricing Lift Trails */}
              {report.items.map((pt) => {
                const cx = xOf(pt.menuMixPercent);
                const cy = yOf(pt.contributionMarginVnd);
                const r = 9 + Math.sqrt(pt.totalRevenueVnd / maxRevenue) * 11;
                const style = QUADRANT_STYLE[pt.quadrant];
                const isSelected = selectedPoint?.item.id === pt.item.id;
                const prevCm = unrepricedCmById[pt.item.id];
                const hasLiftTrail =
                  applyRepricing &&
                  pt.repricingApplied &&
                  typeof prevCm === 'number' &&
                  prevCm !== pt.contributionMarginVnd;
                const prevCy = hasLiftTrail ? yOf(prevCm) : cy;

                return (
                  <g
                    key={pt.item.id}
                    data-testid={`bcg-dot-${pt.item.sku}`}
                    onClick={() => setSelectedId(pt.item.id)}
                    onMouseEnter={() => setSelectedId(pt.item.id)}
                    className="cursor-pointer"
                  >
                    {hasLiftTrail && (
                      <>
                        <circle
                          cx={cx}
                          cy={prevCy}
                          r={Math.max(5, r * 0.52)}
                          fill={style.fillHex}
                          fillOpacity="0.22"
                          stroke={style.fillHex}
                          strokeDasharray="2 2"
                        />
                        <line
                          x1={cx}
                          y1={prevCy}
                          x2={cx}
                          y2={cy + r}
                          stroke="#2D6A4F"
                          strokeWidth="2"
                        />
                      </>
                    )}

                    <circle
                      cx={cx}
                      cy={cy}
                      r={isSelected ? r + 2.5 : r}
                      fill={style.fillHex}
                      fillOpacity={isSelected ? 0.96 : 0.78}
                      stroke={isSelected ? '#231915' : '#FFFFFF'}
                      strokeWidth={isSelected ? 2.6 : 1.5}
                    />
                    <text
                      x={cx}
                      y={cy + 3.5}
                      textAnchor="middle"
                      fill="#FFFFFF"
                      fontSize="9"
                      fontWeight="800"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {pt.item.sku}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </section>

        {/* Selected SKU Recipe BOM Cost & Strategy Inspector */}
        {selectedPoint && (
          <section
            data-testid="bcg-sku-inspector"
            className="pulse-panel flex flex-col justify-between gap-4 rounded-2xl p-4 sm:p-5 xl:col-span-5"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className="rounded-md px-1.5 py-0.5 font-mono-num text-[10px] font-extrabold"
                      style={{
                        backgroundColor: 'var(--espresso-solid)',
                        color: 'var(--espresso-ink)',
                      }}
                    >
                      {selectedPoint.item.sku}
                    </span>
                    <span
                      className="rounded-full px-2 py-0.5 text-[10.5px] font-extrabold"
                      style={{
                        backgroundColor: QUADRANT_STYLE[selectedPoint.quadrant].softBg,
                        color: QUADRANT_STYLE[selectedPoint.quadrant].color,
                      }}
                    >
                      {copy.quadrantNames[selectedPoint.quadrant]}
                    </span>
                  </div>
                  <h3 className="mt-1.5 font-display text-base font-bold leading-snug">
                    {selectedPoint.item.name[language]}
                  </h3>
                </div>
                <Award
                  className="h-5 w-5 shrink-0"
                  style={{ color: QUADRANT_STYLE[selectedPoint.quadrant].color }}
                />
              </div>

              {selectedPoint.migratedQuadrant && (
                <div
                  className="mt-2.5 flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11px] font-bold"
                  style={{
                    backgroundColor: 'var(--accent-caramel-soft)',
                    borderColor: 'var(--accent-caramel)',
                    color: 'var(--accent-caramel)',
                  }}
                >
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    {copy.migratedNote}{' '}
                    <strong>{copy.quadrantNames[selectedPoint.baseQuadrant]}</strong> -&gt;{' '}
                    <strong>{copy.quadrantNames[selectedPoint.quadrant]}</strong>
                  </span>
                </div>
              )}

              {/* Unit Economics Grid */}
              <div className="mt-3.5 grid grid-cols-2 gap-2">
                <div className="pulse-elevated rounded-xl p-2.5">
                  <div className="text-[10px] font-bold uppercase" style={{ color: 'var(--text-muted)' }}>
                    {selectedPoint.repricingApplied ? copy.newPrice : copy.basePrice}
                  </div>
                  <div className="mt-0.5 font-mono-num text-sm font-extrabold">
                    {formatMoney(selectedPoint.effectivePriceVnd, currency, language)}
                  </div>
                  {selectedPoint.suggestedPriceDeltaVnd > 0 && (
                    <div
                      className="font-mono-num text-[10.5px] font-bold"
                      style={{ color: 'var(--accent-emerald)' }}
                    >
                      +{formatMoney(selectedPoint.suggestedPriceDeltaVnd, currency, language)}
                    </div>
                  )}
                </div>

                <div className="pulse-elevated rounded-xl p-2.5">
                  <div className="text-[10px] font-bold uppercase" style={{ color: 'var(--text-muted)' }}>
                    {copy.recipeCogs}
                  </div>
                  <div className="mt-0.5 font-mono-num text-sm font-extrabold">
                    {formatMoney(selectedPoint.inflatedRecipeCogsVnd, currency, language)}
                  </div>
                  <div className="font-mono-num text-[10.5px]" style={{ color: 'var(--text-muted)' }}>
                    FC {selectedPoint.foodCostPercent.toFixed(1)}%
                  </div>
                </div>

                <div className="pulse-elevated rounded-xl p-2.5">
                  <div className="text-[10px] font-bold uppercase" style={{ color: 'var(--text-muted)' }}>
                    {copy.unitCm}
                  </div>
                  <div
                    className="mt-0.5 font-mono-num text-sm font-extrabold"
                    style={{ color: 'var(--accent-amber)' }}
                  >
                    {formatMoney(selectedPoint.contributionMarginVnd, currency, language)}
                  </div>
                  <div className="font-mono-num text-[10.5px]" style={{ color: 'var(--text-muted)' }}>
                    GM {selectedPoint.grossMarginPercent.toFixed(1)}%
                  </div>
                </div>

                <div className="pulse-elevated rounded-xl p-2.5">
                  <div className="text-[10px] font-bold uppercase" style={{ color: 'var(--text-muted)' }}>
                    {copy.mixShare}
                  </div>
                  <div className="mt-0.5 font-mono-num text-sm font-extrabold">
                    {selectedPoint.menuMixPercent.toFixed(2)}%
                  </div>
                  <div className="font-mono-num text-[10.5px]" style={{ color: 'var(--text-muted)' }}>
                    {selectedPoint.unitsSold} {language === 'vi' ? 'ly/phần' : 'units'}
                  </div>
                </div>
              </div>

              {/* Recipe BOM Breakdown */}
              <div className="mt-4">
                <div
                  className="mb-2 text-[11px] font-extrabold tracking-wide uppercase"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {copy.bomHeader}
                </div>
                <div className="space-y-1.5">
                  {selectedPoint.recipeBreakdown.map((ing) => {
                    const meta = INGREDIENT_LABELS[ing.ingredientId];
                    return (
                      <div
                        key={ing.ingredientId}
                        className="flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs"
                        style={{
                          backgroundColor: 'var(--bg-elevated)',
                          borderColor: ing.inflationAffected
                            ? 'var(--accent-amber)'
                            : 'var(--border-subtle)',
                        }}
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="truncate font-bold">
                              {meta ? meta[language] : ing.ingredientId}
                            </span>
                            {ing.inflationAffected && (
                              <span
                                className="rounded px-1.5 py-0.5 font-mono-num text-[9.5px] font-extrabold"
                                style={{
                                  backgroundColor: 'var(--accent-amber-soft)',
                                  color: 'var(--accent-amber)',
                                }}
                              >
                                {copy.inflationAffectedTag}
                              </span>
                            )}
                          </div>
                          <div
                            className="font-mono-num text-[10.5px]"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            {ing.amount} {ing.unit} × {ing.baseUnitCostVnd.toLocaleString('en-US')}₫
                          </div>
                        </div>
                        <div className="shrink-0 text-right font-mono-num font-extrabold">
                          {formatMoney(ing.effectiveLineCostVnd, currency, language)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Strategic Playbook Box */}
            <div
              className="rounded-xl border p-3"
              style={{
                backgroundColor: QUADRANT_STYLE[selectedPoint.quadrant].softBg,
                borderColor: QUADRANT_STYLE[selectedPoint.quadrant].color,
              }}
            >
              <div
                className="text-[10.5px] font-extrabold tracking-wide uppercase"
                style={{ color: QUADRANT_STYLE[selectedPoint.quadrant].color }}
              >
                {copy.playbookTitle} · {copy.quadrantDesc[selectedPoint.quadrant]}
              </div>
              <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--text-primary)' }}>
                {copy.actions[selectedPoint.quadrant]}
              </p>
            </div>
          </section>
        )}
      </div>

      {/* Full SKU Menu Engineering & Repricing Table (Desktop) + Cards (Mobile) */}
      <section className="pulse-panel rounded-2xl p-4 sm:p-5">
        <div className="mb-3.5">
          <h2 className="text-sm font-extrabold">{copy.tableTitle}</h2>
          <p className="mt-0.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
            {copy.tableSub}
          </p>
        </div>

        {/* Desktop Table */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr
                className="border-b text-[10.5px] font-extrabold uppercase"
                style={{
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-muted)',
                }}
              >
                <th className="py-2 pr-3">{copy.cols.sku}</th>
                <th className="px-2 py-2 text-right">{copy.cols.price}</th>
                <th className="px-2 py-2 text-right">{copy.cols.cogs}</th>
                <th className="px-2 py-2 text-right">{copy.cols.fcGm}</th>
                <th className="px-2 py-2 text-right">{copy.cols.cm}</th>
                <th className="px-2 py-2 text-right">{copy.cols.mix}</th>
                <th className="px-2 py-2">{copy.cols.quadrant}</th>
                <th className="py-2 pl-2 text-right">{copy.cols.delta}</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
              {report.items.map((pt) => {
                const active = selectedPoint?.item.id === pt.item.id;
                const qStyle = QUADRANT_STYLE[pt.quadrant];
                return (
                  <tr
                    key={pt.item.id}
                    onClick={() => setSelectedId(pt.item.id)}
                    className="cursor-pointer transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--accent-amber-soft)' : 'transparent',
                    }}
                  >
                    <td className="py-2.5 pr-3">
                      <div className="flex items-center gap-2">
                        <span
                          className="rounded px-1.5 py-0.5 font-mono-num text-[10px] font-extrabold"
                          style={{
                            backgroundColor: 'var(--bg-inset)',
                            color: 'var(--text-secondary)',
                          }}
                        >
                          {pt.item.sku}
                        </span>
                        <span className="font-bold">{pt.item.name[language]}</span>
                      </div>
                    </td>
                    <td className="px-2 py-2.5 text-right font-mono-num font-bold">
                      {formatMoney(pt.effectivePriceVnd, currency, language)}
                    </td>
                    <td className="px-2 py-2.5 text-right font-mono-num">
                      {formatMoney(pt.inflatedRecipeCogsVnd, currency, language)}
                    </td>
                    <td className="px-2 py-2.5 text-right font-mono-num">
                      <span style={{ color: 'var(--text-muted)' }}>
                        {pt.foodCostPercent.toFixed(1)}%
                      </span>
                      {' / '}
                      <span
                        className="font-extrabold"
                        style={{
                          color:
                            pt.grossMarginPercent >= 68
                              ? 'var(--accent-emerald)'
                              : 'var(--accent-rose)',
                        }}
                      >
                        {pt.grossMarginPercent.toFixed(1)}%
                      </span>
                    </td>
                    <td
                      className="px-2 py-2.5 text-right font-mono-num font-extrabold"
                      style={{ color: 'var(--accent-amber)' }}
                    >
                      {formatMoney(pt.contributionMarginVnd, currency, language)}
                    </td>
                    <td className="px-2 py-2.5 text-right font-mono-num">
                      {pt.menuMixPercent.toFixed(1)}%
                    </td>
                    <td className="px-2 py-2.5">
                      <span
                        className="inline-flex rounded-full px-2 py-0.5 text-[10.5px] font-extrabold"
                        style={{ backgroundColor: qStyle.softBg, color: qStyle.color }}
                      >
                        {copy.quadrantNames[pt.quadrant]}
                      </span>
                    </td>
                    <td className="py-2.5 pl-2 text-right font-mono-num font-extrabold">
                      {pt.suggestedPriceDeltaVnd > 0 ? (
                        <span style={{ color: 'var(--accent-emerald)' }}>
                          +{formatMoney(pt.suggestedPriceDeltaVnd, currency, language)}
                        </span>
                      ) : (
                        <span style={{ color: 'var(--text-muted)' }}>—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Mobile Card Stack (0px horizontal overflow at 390px) */}
        <div className="space-y-2.5 md:hidden">
          {report.items.map((pt) => {
            const qStyle = QUADRANT_STYLE[pt.quadrant];
            return (
              <button
                key={pt.item.id}
                type="button"
                onClick={() => setSelectedId(pt.item.id)}
                className="w-full cursor-pointer rounded-xl border p-3 text-left"
                style={{
                  backgroundColor:
                    selectedPoint?.item.id === pt.item.id
                      ? 'var(--accent-amber-soft)'
                      : 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span
                      className="rounded px-1.5 py-0.5 font-mono-num text-[10px] font-extrabold"
                      style={{ backgroundColor: 'var(--bg-inset)' }}
                    >
                      {pt.item.sku}
                    </span>
                    <span className="truncate text-xs font-extrabold">
                      {pt.item.name[language]}
                    </span>
                  </div>
                  <span
                    className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-extrabold"
                    style={{ backgroundColor: qStyle.softBg, color: qStyle.color }}
                  >
                    {pt.quadrant.toUpperCase()}
                  </span>
                </div>
                <div className="mt-2 grid grid-cols-3 gap-2 font-mono-num text-[11px]">
                  <div>
                    <div className="text-[9.5px]" style={{ color: 'var(--text-muted)' }}>
                      {copy.cols.price}
                    </div>
                    <div className="font-bold">
                      {formatCompactMoney(pt.effectivePriceVnd, currency)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[9.5px]" style={{ color: 'var(--text-muted)' }}>
                      GM% / Mix
                    </div>
                    <div className="font-bold">
                      {pt.grossMarginPercent.toFixed(1)}% · {pt.menuMixPercent.toFixed(1)}%
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[9.5px]" style={{ color: 'var(--text-muted)' }}>
                      {copy.cols.delta}
                    </div>
                    <div
                      className="font-extrabold"
                      style={{
                        color:
                          pt.suggestedPriceDeltaVnd > 0
                            ? 'var(--accent-emerald)'
                            : 'var(--text-muted)',
                      }}
                    >
                      {pt.suggestedPriceDeltaVnd > 0
                        ? `+${Math.round(pt.suggestedPriceDeltaVnd / 1000)}k`
                        : '—'}
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
});
