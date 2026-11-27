import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bike,
  Check,
  CheckCircle2,
  ChefHat,
  Clock,
  Coffee,
  Flame,
  Play,
  Plus,
  QrCode,
  ShoppingBag,
  UtensilsCrossed,
} from 'lucide-react';
import type { KdsStatus, KdsTicket, KitchenStation, Language } from '../types/pos';
import type { Dictionary } from '../data/i18n';
import {
  formatElapsedTimer,
  getElapsedSeconds,
  getSlaTier,
  type KdsTelemetry,
} from '../engines/kdsEngine';

interface KdsWorkspaceProps {
  dict: Dictionary;
  language: Language;
  tickets: KdsTicket[];
  telemetry: KdsTelemetry;
  nowMs: number;
  onAdvanceTicket: (ticketId: string, nextStatus: KdsStatus) => void;
  onToggleItem: (ticketId: string, lineId: string) => void;
  onSimulateDelivery: () => void;
  onOpenTableQr: () => void;
}

export function KdsWorkspace({
  dict,
  language,
  tickets,
  telemetry,
  nowMs,
  onAdvanceTicket,
  onToggleItem,
  onSimulateDelivery,
  onOpenTableQr,
}: KdsWorkspaceProps) {
  const [stationFilter, setStationFilter] = useState<'all' | KitchenStation>('all');

  const activeTickets = useMemo(
    () =>
      tickets
        .filter((t) => t.status !== 'served')
        .filter((t) =>
          stationFilter === 'all'
            ? true
            : t.items.some((i) => i.station === stationFilter)
        ),
    [tickets, stationFilter]
  );

  const columns: Array<{
    status: Exclude<KdsStatus, 'served'>;
    title: string;
    accent: string;
    soft: string;
  }> = [
    {
      status: 'queued',
      title: dict.kds.columns.queued,
      accent: 'var(--accent-sky)',
      soft: 'var(--accent-sky-soft)',
    },
    {
      status: 'preparing',
      title: dict.kds.columns.preparing,
      accent: 'var(--accent-caramel)',
      soft: 'var(--accent-caramel-soft)',
    },
    {
      status: 'ready',
      title: dict.kds.columns.ready,
      accent: 'var(--accent-emerald)',
      soft: 'var(--accent-emerald-soft)',
    },
  ];

  const getTicketHeaderPalette = (
    status: KdsTicket['status'],
    tier: 'normal' | 'warning' | 'critical'
  ) => {
    if (status === 'ready') {
      return {
        headerBg: '#2D6A4F',
        border: '#2D6A4F',
        pillBg: 'rgba(255, 255, 255, 0.18)',
      };
    }
    if (tier === 'critical') {
      return {
        headerBg: '#BF3B3B',
        border: '#BF3B3B',
        pillBg: 'rgba(255, 255, 255, 0.2)',
      };
    }
    if (tier === 'warning') {
      return {
        headerBg: '#B4690E',
        border: '#B4690E',
        pillBg: 'rgba(255, 255, 255, 0.2)',
      };
    }
    if (status === 'queued') {
      return {
        headerBg: '#25638A',
        border: '#25638A',
        pillBg: 'rgba(255, 255, 255, 0.18)',
      };
    }
    return {
      headerBg: '#231915',
      border: 'var(--border-strong)',
      pillBg: 'rgba(255, 255, 255, 0.16)',
    };
  };

  return (
    <div className="space-y-5">
      {/* Sunlit KDS Command & Telemetry Bar */}
      <section className="pulse-panel rounded-2xl p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="font-display text-lg font-bold tracking-tight sm:text-xl">
              {dict.kds.title}
            </h1>
            <p className="mt-0.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
              {dict.kds.subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenTableQr}
              className="flex cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-extrabold transition-colors hover:opacity-90"
              style={{
                backgroundColor: 'var(--accent-emerald-soft)',
                borderColor: 'var(--accent-emerald)',
                color: 'var(--accent-emerald)',
              }}
            >
              <QrCode className="h-3.5 w-3.5" />
              <span>{dict.tableQr.triggerBtn}</span>
            </button>

            <button
              type="button"
              data-testid="simulate-delivery-btn"
              onClick={onSimulateDelivery}
              className="btn-terracotta flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold"
            >
              <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
              <span>{dict.kds.simulateOrder.replace(/^\+\s*/, '')}</span>
            </button>
          </div>
        </div>

        {/* High-Contrast Kitchen Metrics Strip */}
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
          {[
            {
              label: dict.kds.metrics.queued,
              value: telemetry.queuedCount.toString(),
              color: 'var(--accent-sky)',
              bar: 'var(--accent-sky)',
            },
            {
              label: dict.kds.metrics.preparing,
              value: telemetry.preparingCount.toString(),
              color: 'var(--accent-caramel)',
              bar: 'var(--accent-caramel)',
            },
            {
              label: dict.kds.metrics.ready,
              value: telemetry.readyCount.toString(),
              color: 'var(--accent-emerald)',
              bar: 'var(--accent-emerald)',
            },
            {
              label: dict.kds.metrics.avgPrep,
              value: formatElapsedTimer(telemetry.avgPrepSeconds),
              color: 'var(--text-primary)',
              bar: 'var(--border-strong)',
            },
            {
              label: dict.kds.metrics.ordersPerHour,
              value: `${telemetry.ordersPerHour}/h`,
              color: 'var(--text-primary)',
              bar: 'var(--accent-amber)',
            },
          ].map((stat, idx) => (
            <div
              key={stat.label}
              className={`relative overflow-hidden rounded-xl border px-3.5 py-2.5 ${idx === 4 ? 'col-span-2 sm:col-span-1' : ''}`}
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div
                className="absolute inset-y-0 left-0 w-1"
                style={{ backgroundColor: stat.bar }}
              />
              <div className="text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                {stat.label}
              </div>
              <div
                className="mt-1 font-mono-num text-xl font-extrabold"
                style={{ color: stat.color }}
              >
                {stat.value}
              </div>
            </div>
          ))}
        </div>

        {/* Station Filter Pills + SLA Color Legend */}
        <div
          className="mt-4 flex flex-wrap items-center justify-between gap-2.5 border-t pt-3.5"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'all', label: dict.kds.allStations, icon: ChefHat },
                { id: 'barista', label: dict.kds.baristaStation, icon: Coffee },
                { id: 'kitchen', label: dict.kds.kitchenStation, icon: Flame },
              ] as const
            ).map((st) => {
              const Icon = st.icon;
              const active = stationFilter === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setStationFilter(st.id)}
                  className="flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold transition-all"
                  style={{
                    backgroundColor: active
                      ? 'var(--espresso-solid)'
                      : 'var(--bg-surface)',
                    borderColor: active
                      ? 'var(--espresso-solid)'
                      : 'var(--border-strong)',
                    color: active ? 'var(--espresso-ink)' : 'var(--text-secondary)',
                  }}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{st.label}</span>
                </button>
              );
            })}
          </div>

          <div
            className="flex flex-wrap items-center gap-2 rounded-full border px-3 py-1 font-mono-num text-[11px] font-bold"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: 'var(--accent-emerald)' }} />
            <span>&lt;3m</span>
            <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: 'var(--accent-caramel)' }} />
            <span>3–6m</span>
            <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: 'var(--accent-rose)' }} />
            <span>&gt;6m</span>
          </div>
        </div>
      </section>

      {/* 3-Column Color-Coded Café KDS Ticket Board */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {columns.map((col) => {
          const colTickets = activeTickets.filter((t) => t.status === col.status);
          return (
            <section
              key={col.status}
              data-testid={`kds-col-${col.status}`}
              className="flex min-h-[440px] flex-col rounded-2xl border p-3.5"
              style={{
                backgroundColor: 'var(--bg-inset)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              {/* Column Rail Header */}
              <div
                className="mb-3.5 flex items-center justify-between rounded-xl border px-3.5 py-2.5"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  boxShadow: '0 1px 3px rgba(35, 25, 21, 0.05)',
                }}
              >
                <div className="flex items-center gap-2">
                  <span
                    className="h-3 w-3 rounded-full"
                    style={{ backgroundColor: col.accent }}
                  />
                  <h2 className="text-sm font-extrabold tracking-tight">{col.title}</h2>
                </div>
                <span
                  className="rounded-full px-2.5 py-0.5 font-mono-num text-xs font-extrabold"
                  style={{ backgroundColor: col.soft, color: col.accent }}
                >
                  {colTickets.length}
                </span>
              </div>

              {colTickets.length === 0 ? (
                <div
                  className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed py-12 text-center text-xs font-medium"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-strong)',
                    color: 'var(--text-muted)',
                  }}
                >
                  {dict.kds.emptyCol}
                </div>
              ) : (
                <div className="space-y-3.5">
                  {colTickets.map((ticket) => {
                    const elapsedSec = getElapsedSeconds(
                      ticket.createdAtMs,
                      nowMs,
                      ticket.readyAtMs
                    );
                    const slaTier = getSlaTier(elapsedSec);
                    const palette = getTicketHeaderPalette(ticket.status, slaTier);
                    const completedCount = ticket.items.filter((i) => i.completed).length;

                    return (
                      <article
                        key={ticket.id}
                        data-testid={`kds-ticket-${ticket.orderCode}`}
                        className="overflow-hidden rounded-2xl border-2 transition-shadow"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: palette.border,
                          boxShadow: 'var(--shadow-panel)',
                        }}
                      >
                        {/* Bold Color-Coded KDS Kitchen Ticket Header */}
                        <div
                          className="px-3.5 py-3 text-white"
                          style={{ backgroundColor: palette.headerBg }}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-mono-num text-base font-extrabold tracking-tight text-white">
                                  {ticket.orderCode}
                                </span>
                                {ticket.priority === 'rush' && (
                                  <span className="flex items-center gap-0.5 rounded-md bg-white px-1.5 py-0.5 text-[10px] font-extrabold text-[#BF3B3B]">
                                    <AlertTriangle className="h-2.5 w-2.5" />
                                    {dict.kds.rushBadge}
                                  </span>
                                )}
                                {ticket.source === 'table-qr' && (
                                  <span className="flex items-center gap-0.5 rounded-md bg-white/95 px-1.5 py-0.5 text-[10px] font-extrabold text-[#25638A]">
                                    <QrCode className="h-2.5 w-2.5" />
                                    {dict.kds.qrSelfOrderBadge}
                                  </span>
                                )}
                                <span
                                  className="rounded-md px-1.5 py-0.5 text-[10px] font-extrabold"
                                  style={{
                                    backgroundColor: ticket.isPaid
                                      ? 'rgba(255, 255, 255, 0.24)'
                                      : 'rgba(0, 0, 0, 0.22)',
                                    color: '#FFFFFF',
                                  }}
                                >
                                  {ticket.isPaid ? dict.kds.paidBadge : dict.kds.unpaidBadge}
                                </span>
                              </div>

                              <div className="mt-1 flex items-center gap-1.5 text-xs font-bold text-white/90">
                                {ticket.channel === 'delivery' ? (
                                  <Bike className="h-3.5 w-3.5 shrink-0" />
                                ) : ticket.channel === 'takeaway' ? (
                                  <ShoppingBag className="h-3.5 w-3.5 shrink-0" />
                                ) : (
                                  <UtensilsCrossed className="h-3.5 w-3.5 shrink-0" />
                                )}
                                <span className="truncate">{ticket.tableLabel[language]}</span>
                              </div>
                            </div>

                            {/* Live High-Contrast Elapsed Timer */}
                            <div
                              className="flex shrink-0 items-center gap-1.5 rounded-xl px-2.5 py-1.5 font-mono-num text-xs font-extrabold text-white"
                              style={{ backgroundColor: palette.pillBg }}
                            >
                              {slaTier === 'critical' && ticket.status !== 'ready' ? (
                                <span className="sla-critical-dot h-2 w-2 rounded-full bg-white" />
                              ) : (
                                <Clock className="h-3.5 w-3.5" />
                              )}
                              <span>{formatElapsedTimer(elapsedSec)}</span>
                            </div>
                          </div>
                        </div>

                        {/* Crisp Paper Ticket Body */}
                        <div className="p-3.5">
                          {/* Item Completion Progress */}
                          <div
                            className="flex items-center justify-between text-[11px] font-bold"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            <span>
                              {completedCount}/{ticket.items.length} {dict.kds.itemsDone}
                            </span>
                            <div
                              className="h-2 w-28 overflow-hidden rounded-full"
                              style={{ backgroundColor: 'var(--bg-inset)' }}
                            >
                              <div
                                className="h-full rounded-full transition-all"
                                style={{
                                  width: `${(completedCount / Math.max(1, ticket.items.length)) * 100}%`,
                                  backgroundColor: 'var(--accent-emerald)',
                                }}
                              />
                            </div>
                          </div>

                          {/* Interactive Tactile Checklist */}
                          <div className="mt-2.5 space-y-2">
                            {ticket.items.map((item) => (
                              <button
                                key={item.lineId}
                                type="button"
                                onClick={() => onToggleItem(ticket.id, item.lineId)}
                                className="flex w-full cursor-pointer items-start gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-all"
                                style={{
                                  backgroundColor: item.completed
                                    ? 'var(--bg-inset)'
                                    : 'var(--bg-elevated)',
                                  borderColor: item.completed
                                    ? 'var(--border-subtle)'
                                    : 'var(--border-strong)',
                                  opacity: item.completed ? 0.68 : 1,
                                }}
                              >
                                <span
                                  className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2"
                                  style={{
                                    backgroundColor: item.completed
                                      ? 'var(--accent-emerald)'
                                      : 'var(--bg-surface)',
                                    borderColor: item.completed
                                      ? 'var(--accent-emerald)'
                                      : 'var(--border-strong)',
                                    color: '#ffffff',
                                  }}
                                >
                                  {item.completed && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                                </span>
                                <div className="min-w-0 flex-1">
                                  <div
                                    className={`text-[13px] font-extrabold leading-snug ${
                                      item.completed ? 'line-through' : ''
                                    }`}
                                  >
                                    <span
                                      className="mr-1.5 font-mono-num"
                                      style={{ color: 'var(--accent-amber)' }}
                                    >
                                      {item.quantity}x
                                    </span>
                                    {item.name[language]}
                                  </div>
                                  {item.modifiers.length > 0 && (
                                    <div
                                      className="mt-0.5 text-[11px] font-semibold"
                                      style={{ color: 'var(--text-secondary)' }}
                                    >
                                      {item.modifiers.map((m) => m[language]).join(' · ')}
                                    </div>
                                  )}
                                  {item.note && (
                                    <div
                                      className="mt-1 inline-block rounded px-1.5 py-0.5 text-[11px] font-bold"
                                      style={{
                                        backgroundColor: 'var(--accent-amber-soft)',
                                        color: 'var(--accent-amber)',
                                      }}
                                    >
                                      * {item.note}
                                    </div>
                                  )}
                                </div>
                                <span
                                  className="shrink-0 rounded-md px-1.5 py-0.5 font-mono-num text-[9.5px] font-extrabold uppercase"
                                  style={{
                                    backgroundColor:
                                      item.station === 'barista'
                                        ? 'var(--accent-emerald-soft)'
                                        : 'var(--accent-caramel-soft)',
                                    color:
                                      item.station === 'barista'
                                        ? 'var(--accent-emerald)'
                                        : 'var(--accent-caramel)',
                                  }}
                                >
                                  {item.station === 'barista' ? 'BAR' : 'KIT'}
                                </span>
                              </button>
                            ))}
                          </div>

                          {/* Stage Workflow Bump Action */}
                          <div className="mt-3.5">
                            {ticket.status === 'queued' && (
                              <button
                                type="button"
                                data-testid={`kds-start-${ticket.orderCode}`}
                                onClick={() => onAdvanceTicket(ticket.id, 'preparing')}
                                className="btn-terracotta flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-extrabold"
                              >
                                <Play className="h-3.5 w-3.5 fill-current" />
                                <span>{dict.kds.startPrep}</span>
                              </button>
                            )}

                            {ticket.status === 'preparing' && (
                              <button
                                type="button"
                                data-testid={`kds-bump-${ticket.orderCode}`}
                                onClick={() => onAdvanceTicket(ticket.id, 'ready')}
                                className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-extrabold transition-all hover:opacity-95"
                                style={{
                                  backgroundColor: 'var(--accent-emerald)',
                                  color: '#ffffff',
                                  boxShadow: '0 3px 0 #1f4d39',
                                }}
                              >
                                <CheckCircle2 className="h-4 w-4" />
                                <span>{dict.kds.bumpReady}</span>
                              </button>
                            )}

                            {ticket.status === 'ready' && (
                              <button
                                type="button"
                                data-testid={`kds-serve-${ticket.orderCode}`}
                                onClick={() => onAdvanceTicket(ticket.id, 'served')}
                                className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border-2 py-2.5 text-xs font-extrabold transition-all hover:opacity-90"
                                style={{
                                  backgroundColor: 'var(--accent-emerald-soft)',
                                  borderColor: 'var(--accent-emerald)',
                                  color: 'var(--accent-emerald)',
                                }}
                              >
                                <Check className="h-4 w-4 stroke-[2.8]" />
                                <span>{dict.kds.markServed}</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
