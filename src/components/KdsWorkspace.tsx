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
      accent: 'var(--accent-amber)',
      soft: 'var(--accent-amber-soft)',
    },
    {
      status: 'ready',
      title: dict.kds.columns.ready,
      accent: 'var(--accent-emerald)',
      soft: 'var(--accent-emerald-soft)',
    },
  ];

  const getSlaColors = (tier: 'normal' | 'warning' | 'critical') => {
    if (tier === 'critical') {
      return {
        color: 'var(--accent-rose)',
        bg: 'var(--accent-rose-soft)',
      };
    }
    if (tier === 'warning') {
      return {
        color: 'var(--accent-amber)',
        bg: 'var(--accent-amber-soft)',
      };
    }
    return {
      color: 'var(--accent-emerald)',
      bg: 'var(--accent-emerald-soft)',
    };
  };

  return (
    <div className="space-y-4">
      {/* Top Telemetry Bar */}
      <section className="pulse-panel rounded-2xl p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-base font-extrabold tracking-tight sm:text-lg">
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
              className="flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-transform active:scale-95"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-strong)',
                color: 'var(--accent-sky)',
              }}
            >
              <QrCode className="h-3.5 w-3.5" />
              <span>{dict.tableQr.triggerBtn}</span>
            </button>

            <button
              type="button"
              data-testid="simulate-delivery-btn"
              onClick={onSimulateDelivery}
              className="flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-transform active:scale-95"
              style={{
                backgroundColor: 'var(--accent-amber)',
                color: 'var(--accent-amber-ink)',
              }}
            >
              <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
              <span>{dict.kds.simulateOrder.replace(/^\+\s*/, '')}</span>
            </button>
          </div>
        </div>

        {/* Metrics Row */}
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
          {[
            {
              label: dict.kds.metrics.queued,
              value: telemetry.queuedCount.toString(),
              color: 'var(--accent-sky)',
            },
            {
              label: dict.kds.metrics.preparing,
              value: telemetry.preparingCount.toString(),
              color: 'var(--accent-amber)',
            },
            {
              label: dict.kds.metrics.ready,
              value: telemetry.readyCount.toString(),
              color: 'var(--accent-emerald)',
            },
            {
              label: dict.kds.metrics.avgPrep,
              value: formatElapsedTimer(telemetry.avgPrepSeconds),
              color: 'var(--text-primary)',
            },
            {
              label: dict.kds.metrics.ordersPerHour,
              value: `${telemetry.ordersPerHour}/h`,
              color: 'var(--text-primary)',
            },
          ].map((stat, idx) => (
            <div
              key={stat.label}
              className={`rounded-xl border px-3 py-2.5 ${idx === 4 ? 'col-span-2 sm:col-span-1' : ''}`}
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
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

        {/* Station Filter + SLA Legend */}
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2.5 border-t pt-3" style={{ borderColor: 'var(--border-subtle)' }}>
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
                  className="flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold"
                  style={{
                    backgroundColor: active
                      ? 'var(--accent-amber-soft)'
                      : 'var(--bg-elevated)',
                    borderColor: active ? 'var(--accent-amber)' : 'var(--border-subtle)',
                    color: active ? 'var(--accent-amber)' : 'var(--text-secondary)',
                  }}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{st.label}</span>
                </button>
              );
            })}
          </div>

          <div
            className="flex items-center gap-2 font-mono-num text-[11px] font-semibold"
            style={{ color: 'var(--text-secondary)' }}
          >
            <span className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: 'var(--accent-emerald)' }} />
            <span>&lt;3m</span>
            <span className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: 'var(--accent-amber)' }} />
            <span>3–6m</span>
            <span className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: 'var(--accent-rose)' }} />
            <span>&gt;6m</span>
          </div>
        </div>
      </section>

      {/* 3-Column Live Kanban Board */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {columns.map((col) => {
          const colTickets = activeTickets.filter((t) => t.status === col.status);
          return (
            <section
              key={col.status}
              data-testid={`kds-col-${col.status}`}
              className="pulse-panel flex min-h-[420px] flex-col rounded-2xl p-3.5"
            >
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: col.accent }}
                  />
                  <h2 className="text-sm font-bold">{col.title}</h2>
                </div>
                <span
                  className="rounded-md px-2 py-0.5 font-mono-num text-xs font-extrabold"
                  style={{ backgroundColor: col.soft, color: col.accent }}
                >
                  {colTickets.length}
                </span>
              </div>

              {colTickets.length === 0 ? (
                <div
                  className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed py-12 text-center text-xs"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-muted)',
                  }}
                >
                  {dict.kds.emptyCol}
                </div>
              ) : (
                <div className="space-y-3">
                  {colTickets.map((ticket) => {
                    const elapsedSec = getElapsedSeconds(
                      ticket.createdAtMs,
                      nowMs,
                      ticket.readyAtMs
                    );
                    const slaTier = getSlaTier(elapsedSec);
                    const slaStyle = getSlaColors(slaTier);
                    const completedCount = ticket.items.filter((i) => i.completed).length;

                    return (
                      <article
                        key={ticket.id}
                        data-testid={`kds-ticket-${ticket.orderCode}`}
                        className="overflow-hidden rounded-xl border"
                        style={{
                          backgroundColor: 'var(--bg-elevated)',
                          borderColor:
                            slaTier === 'critical' && ticket.status !== 'ready'
                              ? 'var(--accent-rose)'
                              : 'var(--border-strong)',
                        }}
                      >
                        {/* Top SLA Accent Bar */}
                        <div
                          className="h-1 w-full"
                          style={{
                            backgroundColor:
                              ticket.status === 'ready'
                                ? 'var(--accent-emerald)'
                                : slaStyle.color,
                          }}
                        />

                        <div className="p-3">
                          {/* Ticket Header */}
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-mono-num text-sm font-extrabold">
                                  {ticket.orderCode}
                                </span>
                                {ticket.priority === 'rush' && (
                                  <span
                                    className="flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-extrabold"
                                    style={{
                                      backgroundColor: 'var(--accent-rose-soft)',
                                      color: 'var(--accent-rose)',
                                    }}
                                  >
                                    <AlertTriangle className="h-2.5 w-2.5" />
                                    {dict.kds.rushBadge}
                                  </span>
                                )}
                                {ticket.source === 'table-qr' && (
                                  <span
                                    className="flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-extrabold"
                                    style={{
                                      backgroundColor: 'var(--accent-sky-soft)',
                                      color: 'var(--accent-sky)',
                                    }}
                                  >
                                    <QrCode className="h-2.5 w-2.5" />
                                    {dict.kds.qrSelfOrderBadge}
                                  </span>
                                )}
                                <span
                                  className="rounded px-1.5 py-0.5 text-[10px] font-bold"
                                  style={{
                                    backgroundColor: ticket.isPaid
                                      ? 'var(--accent-emerald-soft)'
                                      : 'var(--bg-inset)',
                                    color: ticket.isPaid
                                      ? 'var(--accent-emerald)'
                                      : 'var(--text-muted)',
                                  }}
                                >
                                  {ticket.isPaid ? dict.kds.paidBadge : dict.kds.unpaidBadge}
                                </span>
                              </div>

                              <div
                                className="mt-1 flex items-center gap-1.5 text-xs font-semibold"
                                style={{ color: 'var(--text-secondary)' }}
                              >
                                {ticket.channel === 'delivery' ? (
                                  <Bike className="h-3.5 w-3.5" style={{ color: 'var(--accent-emerald)' }} />
                                ) : ticket.channel === 'takeaway' ? (
                                  <ShoppingBag className="h-3.5 w-3.5" style={{ color: 'var(--accent-sky)' }} />
                                ) : (
                                  <UtensilsCrossed className="h-3.5 w-3.5" style={{ color: 'var(--accent-amber)' }} />
                                )}
                                <span>{ticket.tableLabel[language]}</span>
                              </div>
                            </div>

                            {/* Live Ticking Timer */}
                            <div
                              className="flex shrink-0 items-center gap-1.5 rounded-lg px-2 py-1 font-mono-num text-xs font-extrabold"
                              style={{
                                backgroundColor:
                                  ticket.status === 'ready'
                                    ? 'var(--accent-emerald-soft)'
                                    : slaStyle.bg,
                                color:
                                  ticket.status === 'ready'
                                    ? 'var(--accent-emerald)'
                                    : slaStyle.color,
                              }}
                            >
                              {slaTier === 'critical' && ticket.status !== 'ready' ? (
                                <span
                                  className="sla-critical-dot h-2 w-2 rounded-full"
                                  style={{ backgroundColor: 'var(--accent-rose)' }}
                                />
                              ) : (
                                <Clock className="h-3 w-3" />
                              )}
                              <span>{formatElapsedTimer(elapsedSec)}</span>
                            </div>
                          </div>

                          {/* Item Progress */}
                          <div className="mt-2.5 flex items-center justify-between text-[11px]" style={{ color: 'var(--text-muted)' }}>
                            <span>
                              {completedCount}/{ticket.items.length} {dict.kds.itemsDone}
                            </span>
                            <div
                              className="h-1.5 w-24 overflow-hidden rounded-full"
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

                          {/* Interactive Item Checklist */}
                          <div className="mt-2.5 space-y-1.5">
                            {ticket.items.map((item) => (
                              <button
                                key={item.lineId}
                                type="button"
                                onClick={() => onToggleItem(ticket.id, item.lineId)}
                                className="flex w-full cursor-pointer items-start gap-2 rounded-lg border px-2.5 py-2 text-left transition-all"
                                style={{
                                  backgroundColor: item.completed
                                    ? 'var(--bg-inset)'
                                    : 'var(--bg-surface)',
                                  borderColor: 'var(--border-subtle)',
                                  opacity: item.completed ? 0.65 : 1,
                                }}
                              >
                                <span
                                  className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border"
                                  style={{
                                    backgroundColor: item.completed
                                      ? 'var(--accent-emerald)'
                                      : 'transparent',
                                    borderColor: item.completed
                                      ? 'var(--accent-emerald)'
                                      : 'var(--border-strong)',
                                    color: '#ffffff',
                                  }}
                                >
                                  {item.completed && <Check className="h-3 w-3 stroke-[3]" />}
                                </span>
                                <div className="min-w-0 flex-1">
                                  <div
                                    className={`text-xs font-bold ${
                                      item.completed ? 'line-through' : ''
                                    }`}
                                  >
                                    <span
                                      className="mr-1 font-mono-num"
                                      style={{ color: 'var(--accent-amber)' }}
                                    >
                                      {item.quantity}x
                                    </span>
                                    {item.name[language]}
                                  </div>
                                  {item.modifiers.length > 0 && (
                                    <div
                                      className="mt-0.5 text-[10.5px]"
                                      style={{ color: 'var(--text-secondary)' }}
                                    >
                                      {item.modifiers.map((m) => m[language]).join(' · ')}
                                    </div>
                                  )}
                                  {item.note && (
                                    <div
                                      className="mt-0.5 text-[10.5px] font-semibold"
                                      style={{ color: 'var(--accent-amber)' }}
                                    >
                                      * {item.note}
                                    </div>
                                  )}
                                </div>
                                <span
                                  className="shrink-0 rounded px-1 py-0.5 font-mono-num text-[9px] font-bold uppercase"
                                  style={{
                                    backgroundColor: 'var(--bg-elevated)',
                                    color: 'var(--text-muted)',
                                  }}
                                >
                                  {item.station === 'barista' ? 'BAR' : 'KIT'}
                                </span>
                              </button>
                            ))}
                          </div>

                          {/* Stage Workflow Button */}
                          <div className="mt-3">
                            {ticket.status === 'queued' && (
                              <button
                                type="button"
                                data-testid={`kds-start-${ticket.orderCode}`}
                                onClick={() => onAdvanceTicket(ticket.id, 'preparing')}
                                className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-extrabold transition-all"
                                style={{
                                  backgroundColor: 'var(--accent-amber)',
                                  color: 'var(--accent-amber-ink)',
                                }}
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
                                className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-extrabold transition-all"
                                style={{
                                  backgroundColor: 'var(--accent-emerald)',
                                  color: '#ffffff',
                                }}
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                <span>{dict.kds.bumpReady}</span>
                              </button>
                            )}

                            {ticket.status === 'ready' && (
                              <button
                                type="button"
                                data-testid={`kds-serve-${ticket.orderCode}`}
                                onClick={() => onAdvanceTicket(ticket.id, 'served')}
                                className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-bold transition-all"
                                style={{
                                  backgroundColor: 'var(--bg-surface)',
                                  borderColor: 'var(--accent-emerald)',
                                  color: 'var(--accent-emerald)',
                                }}
                              >
                                <Check className="h-3.5 w-3.5 stroke-[2.5]" />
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
