import { useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Download,
  FileJson,
  FileSpreadsheet,
  Package,
  Plus,
  Receipt,
  TrendingUp,
} from 'lucide-react';
import type {
  BranchProfile,
  Currency,
  InventoryItem,
  Language,
  PaidOrderRecord,
} from '../types/pos';
import type { Dictionary } from '../data/i18n';
import {
  generateZReportCsv,
  generateZReportJson,
  type ShiftAnalyticsSnapshot,
} from '../engines/analyticsEngine';
import {
  getShiftUsageAmount,
  getStockPercentage,
  getStockStatus,
} from '../engines/inventoryEngine';
import { formatCompactMoney, formatMoney } from '../engines/pricingEngine';

interface AnalyticsWorkspaceProps {
  dict: Dictionary;
  language: Language;
  currency: Currency;
  branch: BranchProfile;
  analytics: ShiftAnalyticsSnapshot;
  inventory: InventoryItem[];
  paidOrders: PaidOrderRecord[];
  onRestock: (ingredientId: string) => void;
  onInspectReceipt: (order: PaidOrderRecord) => void;
}

export function AnalyticsWorkspace({
  dict,
  language,
  currency,
  branch,
  analytics,
  inventory,
  paidOrders,
  onRestock,
  onInspectReceipt,
}: AnalyticsWorkspaceProps) {
  const [hoveredHour, setHoveredHour] = useState<number | null>(null);

  const activePoint =
    analytics.hourlySeries.find((p) => p.hour === hoveredHour) ??
    analytics.peakHour ??
    analytics.hourlySeries[0];

  const maxHourlyRevenue = Math.max(
    1,
    ...analytics.hourlySeries.map((h) => h.revenueVnd)
  );

  const downloadFile = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleExportCsv = () => {
    const csv = generateZReportCsv(branch, analytics, paidOrders, inventory);
    downloadFile(csv, `PulsePOS_ZReport_${branch.shortCode}.csv`, 'text/csv;charset=utf-8');
  };

  const handleExportJson = () => {
    const json = generateZReportJson(branch, analytics, paidOrders, inventory);
    downloadFile(
      json,
      `PulsePOS_ZReport_${branch.shortCode}.json`,
      'application/json;charset=utf-8'
    );
  };

  return (
    <div className="space-y-4">
      {/* Header + Z-Report Export Bar */}
      <section className="pulse-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
        <div>
          <div className="flex items-center gap-2">
            <span
              className="rounded px-2 py-0.5 font-mono-num text-[11px] font-bold"
              style={{
                backgroundColor: 'var(--accent-amber-soft)',
                color: 'var(--accent-amber)',
              }}
            >
              {branch.shortCode}
            </span>
            <h1 className="text-base font-extrabold tracking-tight sm:text-lg">
              {dict.analytics.title}
            </h1>
          </div>
          <p className="mt-0.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
            {dict.analytics.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="export-csv-btn"
            onClick={handleExportCsv}
            className="flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold transition-transform active:scale-95"
            style={{
              backgroundColor: 'var(--accent-amber)',
              color: 'var(--accent-amber-ink)',
            }}
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            <span>{dict.analytics.exportCsv}</span>
          </button>

          <button
            type="button"
            data-testid="export-json-btn"
            onClick={handleExportJson}
            className="flex cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-strong)',
            }}
          >
            <FileJson className="h-3.5 w-3.5" style={{ color: 'var(--accent-sky)' }} />
            <span>{dict.analytics.exportJson}</span>
            <Download className="h-3 w-3" style={{ color: 'var(--text-muted)' }} />
          </button>
        </div>
      </section>

      {/* 4 Real-Time KPI Cards */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            testId: 'kpi-revenue',
            label: dict.analytics.kpis.revenue,
            value: formatMoney(analytics.totalRevenueVnd, currency, language),
            delta: '+14.2%',
            tone: 'amber' as const,
          },
          {
            testId: 'kpi-orders',
            label: dict.analytics.kpis.orders,
            value: analytics.totalOrders.toLocaleString('en-US'),
            delta: `${paidOrders.length} live`,
            tone: 'sky' as const,
          },
          {
            testId: 'kpi-avg-ticket',
            label: dict.analytics.kpis.avgTicket,
            value: formatMoney(analytics.avgTicketVnd, currency, language),
            delta: '+6.4%',
            tone: 'emerald' as const,
          },
          {
            testId: 'kpi-sla',
            label: dict.analytics.kpis.slaRate,
            value: `${analytics.slaAttainmentPercent}%`,
            delta: 'Target >= 92%',
            tone: 'emerald' as const,
          },
        ].map((kpi) => (
          <div key={kpi.testId} className="pulse-panel rounded-2xl p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                {kpi.label}
              </span>
              <span
                className="flex items-center gap-0.5 rounded-md px-2 py-0.5 font-mono-num text-[10px] font-bold"
                style={{
                  backgroundColor:
                    kpi.tone === 'amber'
                      ? 'var(--accent-amber-soft)'
                      : kpi.tone === 'sky'
                        ? 'var(--accent-sky-soft)'
                        : 'var(--accent-emerald-soft)',
                  color:
                    kpi.tone === 'amber'
                      ? 'var(--accent-amber)'
                      : kpi.tone === 'sky'
                        ? 'var(--accent-sky)'
                        : 'var(--accent-emerald)',
                }}
              >
                <ArrowUpRight className="h-3 w-3" />
                {kpi.delta}
              </span>
            </div>
            <div
              data-testid={kpi.testId}
              className="mt-2 font-mono-num text-2xl font-extrabold tracking-tight"
            >
              {kpi.value}
            </div>
          </div>
        ))}
      </section>

      {/* Charts Row: SVG Hourly Revenue + Top SKU & Payment Mix */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* SVG Hourly Revenue Bar Chart */}
        <section className="pulse-panel rounded-2xl p-4 xl:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-sm font-bold">
                <TrendingUp className="h-4 w-4" style={{ color: 'var(--accent-amber)' }} />
                <span>{dict.analytics.hourlyChartTitle}</span>
              </h2>
              <p className="mt-0.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                {dict.analytics.hourlyChartSub}
              </p>
            </div>

            {activePoint && (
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
                  {activePoint.label}
                  {activePoint.isPeak ? ` · ${dict.analytics.peakHour}` : ''}
                </div>
                <div
                  className="font-mono-num text-sm font-extrabold"
                  style={{ color: 'var(--accent-amber)' }}
                >
                  {formatMoney(activePoint.revenueVnd, currency, language)}{' '}
                  <span
                    className="text-[11px] font-medium"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    ({activePoint.orders})
                  </span>
                </div>
              </div>
            )}
          </div>

          <div className="mt-4 w-full overflow-hidden">
            <svg
              viewBox="0 0 640 230"
              className="h-auto w-full"
              role="img"
              aria-label={dict.analytics.hourlyChartTitle}
            >
              <defs>
                <linearGradient id="pulseBarPeak" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#f59e0b" />
                  <stop offset="100%" stopColor="#b45309" stopOpacity="0.65" />
                </linearGradient>
                <linearGradient id="pulseBarStd" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.88" />
                  <stop offset="100%" stopColor="#0284c7" stopOpacity="0.35" />
                </linearGradient>
              </defs>

              {/* Gridlines */}
              {[0, 0.25, 0.5, 0.75, 1].map((step) => {
                const y = 185 - step * 155;
                return (
                  <g key={step}>
                    <line
                      x1="54"
                      y1={y}
                      x2="626"
                      y2={y}
                      stroke="var(--border-subtle)"
                      strokeDasharray={step === 0 ? undefined : '4 4'}
                    />
                    <text
                      x="46"
                      y={y + 4}
                      textAnchor="end"
                      fill="var(--text-muted)"
                      fontSize="10"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {formatCompactMoney(maxHourlyRevenue * step, currency)}
                    </text>
                  </g>
                );
              })}

              {/* Bars */}
              {analytics.hourlySeries.map((point, idx) => {
                const count = Math.max(1, analytics.hourlySeries.length);
                const chartWidth = 560;
                const slotW = chartWidth / count;
                const barW = Math.min(44, slotW * 0.62);
                const x = 60 + idx * slotW + (slotW - barW) / 2;
                const barH = Math.max(6, (point.revenueVnd / maxHourlyRevenue) * 155);
                const y = 185 - barH;
                const isSelected = activePoint?.hour === point.hour;

                return (
                  <g
                    key={point.hour}
                    onMouseEnter={() => setHoveredHour(point.hour)}
                    onClick={() => setHoveredHour(point.hour)}
                    className="cursor-pointer"
                  >
                    <rect
                      x={x}
                      y={y}
                      width={barW}
                      height={barH}
                      rx={6}
                      fill={point.isPeak ? 'url(#pulseBarPeak)' : 'url(#pulseBarStd)'}
                      opacity={isSelected ? 1 : 0.8}
                      stroke={isSelected ? 'var(--text-primary)' : 'none'}
                      strokeWidth={isSelected ? 1.2 : 0}
                    />
                    <text
                      x={x + barW / 2}
                      y={206}
                      textAnchor="middle"
                      fill={point.isPeak ? 'var(--accent-amber)' : 'var(--text-secondary)'}
                      fontSize="10.5"
                      fontWeight={point.isPeak ? '700' : '500'}
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {point.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </section>

        {/* Top-Selling SKUs + Payment Method Mix */}
        <section className="pulse-panel flex flex-col justify-between gap-4 rounded-2xl p-4 xl:col-span-5">
          <div>
            <h2 className="text-sm font-bold">{dict.analytics.topSkuTitle}</h2>
            <p className="mt-0.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
              {dict.analytics.topSkuSub}
            </p>

            <div className="mt-3.5 space-y-2.5">
              {analytics.topSkus.map((sku, idx) => {
                const maxSkuRev = analytics.topSkus[0]?.revenueVnd || 1;
                const pct = Math.max(10, Math.round((sku.revenueVnd / maxSkuRev) * 100));
                return (
                  <div key={sku.menuItemId}>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className="w-4 font-mono-num text-[11px] font-bold"
                          style={{
                            color: idx === 0 ? 'var(--accent-amber)' : 'var(--text-muted)',
                          }}
                        >
                          0{idx + 1}
                        </span>
                        <span className="truncate font-semibold">{sku.name[language]}</span>
                      </div>
                      <div className="shrink-0 font-mono-num text-[11px]">
                        <span className="font-bold">
                          {formatCompactMoney(sku.revenueVnd, currency)}
                        </span>
                        <span className="ml-1.5" style={{ color: 'var(--text-muted)' }}>
                          ({sku.unitsSold} {dict.analytics.unitsSold})
                        </span>
                      </div>
                    </div>
                    <div
                      className="mt-1 h-1.5 w-full overflow-hidden rounded-full"
                      style={{ backgroundColor: 'var(--bg-inset)' }}
                    >
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${pct}%`,
                          backgroundColor:
                            idx === 0
                              ? 'var(--accent-amber)'
                              : idx === 1
                                ? 'var(--accent-emerald)'
                                : 'var(--accent-sky)',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Payment Tender Mix */}
          <div className="border-t pt-3.5" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="text-xs font-bold">{dict.analytics.paymentMixTitle}</div>
            <div
              className="mt-2 flex h-2.5 w-full overflow-hidden rounded-full"
              style={{ backgroundColor: 'var(--bg-inset)' }}
            >
              {analytics.paymentMix.map((pm) => (
                <div
                  key={pm.method}
                  style={{
                    width: `${pm.sharePercent}%`,
                    backgroundColor:
                      pm.method === 'vietqr'
                        ? 'var(--accent-amber)'
                        : pm.method === 'card'
                          ? 'var(--accent-sky)'
                          : 'var(--accent-emerald)',
                  }}
                />
              ))}
            </div>
            <div className="mt-2.5 grid grid-cols-3 gap-2">
              {analytics.paymentMix.map((pm) => (
                <div
                  key={pm.method}
                  className="rounded-lg border px-2 py-1.5"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="text-[10px] font-bold uppercase" style={{ color: 'var(--text-muted)' }}>
                    {dict.paymentModal.methods[pm.method]}
                  </div>
                  <div className="mt-0.5 font-mono-num text-xs font-extrabold">
                    {pm.sharePercent}%
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Bottom Row: Live Ingredient Inventory + Recent Settled Receipts */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Live Ingredient Inventory Stock Tracker */}
        <section className="pulse-panel rounded-2xl p-4 xl:col-span-7">
          <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-sm font-bold">
                <Package className="h-4 w-4" style={{ color: 'var(--accent-amber)' }} />
                <span>{dict.analytics.inventoryTitle}</span>
              </h2>
              <p className="mt-0.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                {dict.analytics.inventorySub}
              </p>
            </div>
            {analytics.lowStockCount > 0 && (
              <span
                className="flex items-center gap-1 rounded-lg px-2.5 py-1 font-mono-num text-[11px] font-bold"
                style={{
                  backgroundColor: 'var(--accent-rose-soft)',
                  color: 'var(--accent-rose)',
                }}
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                <span>
                  {analytics.lowStockCount}{' '}
                  {language === 'vi' ? 'mã sắp hết' : 'low alerts'}
                </span>
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {inventory.map((item) => {
              const status = getStockStatus(item);
              const pct = getStockPercentage(item);
              const used = getShiftUsageAmount(item);
              const statusColor =
                status === 'critical'
                  ? 'var(--accent-rose)'
                  : status === 'low'
                    ? 'var(--accent-amber)'
                    : 'var(--accent-emerald)';
              const statusBg =
                status === 'critical'
                  ? 'var(--accent-rose-soft)'
                  : status === 'low'
                    ? 'var(--accent-amber-soft)'
                    : 'var(--accent-emerald-soft)';

              return (
                <div
                  key={item.id}
                  data-testid={`inv-card-${item.id}`}
                  className="rounded-xl border p-3"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor:
                      status === 'critical'
                        ? 'var(--accent-rose)'
                        : status === 'low'
                          ? 'var(--accent-amber)'
                          : 'var(--border-subtle)',
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="font-mono-num text-[10px] font-bold"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          {item.sku}
                        </span>
                        <span
                          className="rounded px-1.5 py-0.5 text-[10px] font-bold"
                          style={{ backgroundColor: statusBg, color: statusColor }}
                        >
                          {dict.analytics.stockStatus[status]}
                        </span>
                      </div>
                      <div className="mt-1 truncate text-xs font-bold">
                        {item.name[language]}
                      </div>
                    </div>

                    <button
                      type="button"
                      data-testid={`restock-${item.id}`}
                      onClick={() => onRestock(item.id)}
                      className="flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border px-2 py-1 text-[10.5px] font-bold transition-colors"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-strong)',
                      }}
                    >
                      <Plus className="h-3 w-3" />
                      <span>{dict.analytics.restockBtn}</span>
                    </button>
                  </div>

                  <div className="mt-2.5 flex items-baseline justify-between font-mono-num text-xs">
                    <span className="font-extrabold" style={{ color: statusColor }}>
                      {item.currentStock.toLocaleString('en-US')} {item.unit}
                    </span>
                    <span className="text-[10.5px]" style={{ color: 'var(--text-muted)' }}>
                      {dict.analytics.usedShift}: -{used.toLocaleString('en-US')} {item.unit}
                    </span>
                  </div>

                  <div
                    className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full"
                    style={{ backgroundColor: 'var(--bg-inset)' }}
                  >
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${pct}%`, backgroundColor: statusColor }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Recent Settled Orders Ledger */}
        <section className="pulse-panel rounded-2xl p-4 xl:col-span-5">
          <div className="mb-3.5">
            <h2 className="flex items-center gap-2 text-sm font-bold">
              <Receipt className="h-4 w-4" style={{ color: 'var(--accent-emerald)' }} />
              <span>{dict.analytics.recentOrdersTitle}</span>
            </h2>
            <p className="mt-0.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
              {dict.analytics.recentOrdersSub}
            </p>
          </div>

          <div className="space-y-2">
            {paidOrders.slice(0, 8).map((order) => (
              <button
                key={order.orderCode}
                type="button"
                onClick={() => onInspectReceipt(order)}
                className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left transition-colors"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono-num text-xs font-extrabold">
                      {order.orderCode}
                    </span>
                    <span
                      className="rounded px-1.5 py-0.5 font-mono-num text-[10px] font-bold uppercase"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      {order.paymentMethod}
                    </span>
                  </div>
                  <div
                    className="mt-0.5 truncate text-[11px]"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {order.tableLabel[language]} · {order.pricing.itemCount}{' '}
                    {language === 'vi' ? 'món' : 'items'}
                  </div>
                </div>

                <div className="shrink-0 text-right">
                  <div
                    className="font-mono-num text-xs font-extrabold"
                    style={{ color: 'var(--accent-amber)' }}
                  >
                    {formatMoney(order.pricing.grandTotalVnd, currency, language)}
                  </div>
                  <div
                    className="mt-0.5 flex items-center justify-end gap-1 text-[10px] font-semibold"
                    style={{ color: 'var(--accent-emerald)' }}
                  >
                    <CheckCircle2 className="h-3 w-3" />
                    <span>{dict.analytics.viewReceipt}</span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
