import { useMemo, useState } from 'react';
import {
  Bike,
  CheckCircle2,
  ChefHat,
  Clock,
  Minus,
  Plus,
  QrCode,
  Receipt,
  ShoppingBag,
  SlidersHorizontal,
  Split,
  Tag,
  Trash2,
  Users,
  UtensilsCrossed,
} from 'lucide-react';
import type {
  Currency,
  Language,
  MenuCategory,
  MenuItem,
  TableSlot,
  TicketPricingSummary,
} from '../types/pos';
import type { Dictionary } from '../data/i18n';
import { MENU_ITEMS, PROMO_CODES } from '../data/menu';
import {
  calculateTicketPricing,
  formatCompactMoney,
  formatMoney,
} from '../engines/pricingEngine';

interface PosWorkspaceProps {
  dict: Dictionary;
  language: Language;
  currency: Currency;
  tables: TableSlot[];
  selectedTable: TableSlot;
  pricing: TicketPricingSummary;
  onSelectTable: (tableId: string) => void;
  onQuickAdd: (item: MenuItem) => void;
  onOpenModifierModal: (item: MenuItem) => void;
  onChangeQuantity: (lineId: string, delta: number) => void;
  onClearTicket: () => void;
  onApplyPromo: (code: string) => void;
  onToggleVat: () => void;
  onOpenSplitBill: () => void;
  onOpenTableQr: () => void;
  onFireKdsOnly: () => void;
  onFireAndPay: () => void;
}

const CATEGORIES: MenuCategory[] = [
  'all',
  'coffee',
  'matcha-coldbrew',
  'bakery',
  'brunch',
];

export function PosWorkspace({
  dict,
  language,
  currency,
  tables,
  selectedTable,
  pricing,
  onSelectTable,
  onQuickAdd,
  onOpenModifierModal,
  onChangeQuantity,
  onClearTicket,
  onApplyPromo,
  onToggleVat,
  onOpenSplitBill,
  onOpenTableQr,
  onFireKdsOnly,
  onFireAndPay,
}: PosWorkspaceProps) {
  const [activeCategory, setActiveCategory] = useState<MenuCategory>('all');
  const [promoDraft, setPromoDraft] = useState<string>('');

  const filteredMenu = useMemo(
    () =>
      activeCategory === 'all'
        ? MENU_ITEMS
        : MENU_ITEMS.filter((m) => m.category === activeCategory),
    [activeCategory]
  );

  const getStatusStyle = (status: TableSlot['status']) => {
    if (status === 'awaiting-payment') {
      return {
        dot: 'var(--accent-amber)',
        bg: 'var(--accent-amber-soft)',
        color: 'var(--accent-amber)',
      };
    }
    if (status === 'serving') {
      return {
        dot: 'var(--accent-emerald)',
        bg: 'var(--accent-emerald-soft)',
        color: 'var(--accent-emerald)',
      };
    }
    return {
      dot: 'var(--text-muted)',
      bg: 'var(--bg-inset)',
      color: 'var(--text-muted)',
    };
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start">
      {/* LEFT / CENTER COLUMN: Floorplan Table Selector + 12-Item Studio Menu Grid */}
      <div className="space-y-4 lg:col-span-7 xl:col-span-8">
        {/* Floorplan Table Map */}
        <section className="pulse-panel rounded-2xl p-3.5 sm:p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold tracking-tight sm:text-[15px]">
                {dict.pos.floorplanTitle}
              </h2>
              <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                {dict.pos.floorplanSubtitle}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 text-[11px] font-medium">
              {(
                [
                  { status: 'available', color: 'var(--text-muted)' },
                  { status: 'serving', color: 'var(--accent-emerald)' },
                  { status: 'awaiting-payment', color: 'var(--accent-amber)' },
                ] as const
              ).map((leg) => (
                <span
                  key={leg.status}
                  className="flex items-center gap-1.5"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: leg.color }}
                  />
                  <span>{dict.tableStatus[leg.status]}</span>
                </span>
              ))}
              <button
                type="button"
                data-testid="pos-table-qr-btn"
                onClick={onOpenTableQr}
                className="flex cursor-pointer items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-bold transition-colors hover:opacity-90"
                style={{
                  backgroundColor: 'var(--accent-sky-soft)',
                  borderColor: 'var(--accent-sky)',
                  color: 'var(--accent-sky)',
                }}
              >
                <QrCode className="h-3.5 w-3.5" />
                <span>{dict.tableQr.triggerBtn}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {tables.map((table) => {
              const isSelected = table.id === selectedTable.id;
              const style = getStatusStyle(table.status);
              const tableTotal =
                table.lines.length > 0
                  ? calculateTicketPricing(table.lines, table.promoCode, table.vatEnabled)
                      .grandTotalVnd
                  : 0;

              return (
                <button
                  key={table.id}
                  type="button"
                  data-testid={`table-btn-${table.id}`}
                  onClick={() => onSelectTable(table.id)}
                  className="group flex cursor-pointer flex-col justify-between rounded-xl border p-2.5 text-left transition-all"
                  style={{
                    backgroundColor: isSelected
                      ? 'var(--accent-amber-soft)'
                      : 'var(--bg-elevated)',
                    borderColor: isSelected
                      ? 'var(--accent-amber)'
                      : table.status !== 'available'
                        ? 'var(--border-strong)'
                        : 'var(--border-subtle)',
                  }}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="flex items-center gap-1.5 font-mono-num text-xs font-extrabold">
                      {table.kind === 'takeaway' ? (
                        <ShoppingBag className="h-3.5 w-3.5" style={{ color: 'var(--accent-sky)' }} />
                      ) : table.kind === 'delivery' ? (
                        <Bike className="h-3.5 w-3.5" style={{ color: 'var(--accent-emerald)' }} />
                      ) : (
                        <UtensilsCrossed
                          className="h-3.5 w-3.5"
                          style={{ color: isSelected ? 'var(--accent-amber)' : 'var(--text-muted)' }}
                        />
                      )}
                      <span>{table.code}</span>
                    </span>
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: style.dot }}
                    />
                  </div>

                  <div className="mt-1.5 truncate text-[11px] font-semibold">
                    {table.label[language]}
                  </div>

                  <div className="mt-1.5 flex items-center justify-between gap-1">
                    <span
                      className="truncate rounded px-1.5 py-0.5 text-[10px] font-bold"
                      style={{ backgroundColor: style.bg, color: style.color }}
                    >
                      {dict.tableStatus[table.status]}
                    </span>
                    {tableTotal > 0 ? (
                      <span
                        className="font-mono-num text-[11px] font-bold"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {formatCompactMoney(tableTotal, currency)}
                      </span>
                    ) : table.seats > 0 ? (
                      <span
                        className="flex items-center gap-0.5 font-mono-num text-[10px]"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        <Users className="h-2.5 w-2.5" />
                        {table.seats}
                      </span>
                    ) : null}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Menu Grid Section */}
        <section className="pulse-panel rounded-2xl p-3.5 sm:p-4">
          <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2.5">
            <h2 className="text-sm font-bold tracking-tight sm:text-[15px]">
              {dict.pos.menuTitle}
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {CATEGORIES.map((cat) => {
                const active = activeCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    data-testid={`cat-btn-${cat}`}
                    onClick={() => setActiveCategory(cat)}
                    className="cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-all"
                    style={{
                      backgroundColor: active
                        ? 'var(--accent-amber)'
                        : 'var(--bg-elevated)',
                      borderColor: active ? 'var(--accent-amber)' : 'var(--border-subtle)',
                      color: active ? 'var(--accent-amber-ink)' : 'var(--text-secondary)',
                    }}
                  >
                    {dict.categories[cat]}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {filteredMenu.map((item) => (
              <article
                key={item.id}
                className="group flex flex-col overflow-hidden rounded-xl border transition-all hover:translate-y-[-1px]"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                {/* Studio Photo */}
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => onOpenModifierModal(item)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onOpenModifierModal(item);
                    }
                  }}
                  className="relative aspect-[4/3] w-full cursor-pointer overflow-hidden bg-black/20"
                >
                  <img
                    src={item.image}
                    alt={item.name[language]}
                    decoding="async"
                    className={`h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 ${item.imageFocus ?? 'object-center'}`}
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />

                  <div className="absolute top-2 left-2 flex items-center gap-1">
                    <span className="rounded bg-black/70 px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-white backdrop-blur-sm">
                      {item.sku}
                    </span>
                    {item.badge && (
                      <span
                        className="rounded px-1.5 py-0.5 text-[10px] font-bold"
                        style={{
                          backgroundColor: 'var(--accent-amber)',
                          color: 'var(--accent-amber-ink)',
                        }}
                      >
                        {item.badge[language]}
                      </span>
                    )}
                  </div>

                  <div className="absolute right-2 bottom-2 flex items-center gap-1 rounded bg-black/70 px-1.5 py-0.5 font-mono-num text-[10px] font-semibold text-white/90 backdrop-blur-sm">
                    <Clock className="h-2.5 w-2.5" />
                    <span>{item.prepMinutes}m</span>
                  </div>
                </div>

                {/* Card Content */}
                <div className="flex flex-1 flex-col justify-between p-2.5 sm:p-3">
                  <div>
                    <button
                      type="button"
                      onClick={() => onOpenModifierModal(item)}
                      className="cursor-pointer text-left text-xs font-bold leading-snug hover:underline sm:text-[13px]"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {item.name[language]}
                    </button>
                    <p
                      className="mt-1 line-clamp-2 text-[11px] leading-relaxed"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      {item.description[language]}
                    </p>
                  </div>

                  <div className="mt-2.5 flex items-center justify-between gap-1.5 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                    <span
                      className="font-mono-num text-xs font-extrabold sm:text-[13px]"
                      style={{ color: 'var(--accent-amber)' }}
                    >
                      {formatMoney(item.priceVnd, currency, language)}
                    </span>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        data-testid={`customize-${item.sku}`}
                        onClick={() => onOpenModifierModal(item)}
                        className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border transition-colors"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-secondary)',
                        }}
                        title={dict.pos.customize}
                        aria-label={`${dict.pos.customize} ${item.name[language]}`}
                      >
                        <SlidersHorizontal className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        data-testid={`quick-add-${item.sku}`}
                        onClick={() => onQuickAdd(item)}
                        className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg transition-transform active:scale-95"
                        style={{
                          backgroundColor: 'var(--accent-amber)',
                          color: 'var(--accent-amber-ink)',
                        }}
                        title={dict.pos.quickAdd}
                        aria-label={`${dict.pos.quickAdd} ${item.name[language]}`}
                      >
                        <Plus className="h-4 w-4 stroke-[2.5]" />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>

      {/* RIGHT COLUMN: Sticky Live Order Ticket Panel */}
      <aside className="pulse-panel flex flex-col rounded-2xl lg:sticky lg:top-[76px] lg:col-span-5 lg:max-h-[calc(100vh-92px)] xl:col-span-4">
        {/* Ticket Header */}
        <div
          className="flex items-center justify-between gap-2 border-b p-3.5 sm:p-4"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="rounded-md px-2 py-0.5 font-mono-num text-xs font-extrabold"
                style={{
                  backgroundColor: 'var(--accent-amber-soft)',
                  color: 'var(--accent-amber)',
                }}
              >
                {selectedTable.code}
              </span>
              <h2 className="truncate text-sm font-bold">
                {selectedTable.label[language]}
              </h2>
              {selectedTable.firedToKdsOrderCode && (
                <span
                  className="flex items-center gap-1 rounded px-1.5 py-0.5 font-mono-num text-[10px] font-bold"
                  style={{
                    backgroundColor: 'var(--accent-emerald-soft)',
                    color: 'var(--accent-emerald)',
                  }}
                >
                  <CheckCircle2 className="h-3 w-3" />
                  {selectedTable.firedToKdsOrderCode}
                </span>
              )}
            </div>
            <div className="mt-0.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
              {selectedTable.zone[language]} · {pricing.itemCount}{' '}
              {language === 'vi' ? 'món' : 'items'}
            </div>
          </div>

          {selectedTable.lines.length > 0 && (
            <button
              type="button"
              onClick={onClearTicket}
              className="flex cursor-pointer items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition-colors"
              style={{
                borderColor: 'var(--border-subtle)',
                color: 'var(--accent-rose)',
                backgroundColor: 'var(--accent-rose-soft)',
              }}
            >
              <Trash2 className="h-3 w-3" />
              <span>{dict.pos.clearTicket}</span>
            </button>
          )}
        </div>

        {/* Itemized Lines */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-4">
          {selectedTable.lines.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <div
                className="flex h-12 w-12 items-center justify-center rounded-2xl border"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-muted)',
                }}
              >
                <Receipt className="h-5 w-5" />
              </div>
              <div className="mt-3 text-xs font-bold">{dict.pos.emptyTicketTitle}</div>
              <p
                className="mt-1 max-w-[240px] text-[11px] leading-relaxed"
                style={{ color: 'var(--text-muted)' }}
              >
                {dict.pos.emptyTicketHint}
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {selectedTable.lines.map((line) => (
                <div
                  key={line.lineId}
                  className="rounded-xl border p-2.5"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="font-mono-num text-[10px] font-bold"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          {line.sku}
                        </span>
                        <span className="truncate text-xs font-bold">
                          {line.name[language]}
                        </span>
                      </div>
                      {line.modifiers.length > 0 && (
                        <div className="mt-1 flex flex-wrap gap-1">
                          {line.modifiers.map((mod) => (
                            <span
                              key={mod.id}
                              className="rounded px-1.5 py-0.5 text-[10px] font-medium"
                              style={{
                                backgroundColor: 'var(--bg-surface)',
                                color: 'var(--text-secondary)',
                              }}
                            >
                              {mod.label[language]}
                            </span>
                          ))}
                        </div>
                      )}
                      {line.note && (
                        <div
                          className="mt-1 text-[10.5px] italic"
                          style={{ color: 'var(--accent-amber)' }}
                        >
                          * {line.note}
                        </div>
                      )}
                    </div>
                    <div className="shrink-0 text-right font-mono-num text-xs font-bold">
                      {formatMoney(line.lineTotalVnd, currency, language)}
                    </div>
                  </div>

                  <div className="mt-2 flex items-center justify-between">
                    <span
                      className="font-mono-num text-[11px]"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      {formatMoney(line.unitPriceVnd, currency, language)} /{' '}
                      {language === 'vi' ? 'món' : 'ea'}
                    </span>
                    <div
                      className="flex items-center gap-1.5 rounded-lg border p-0.5"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-subtle)',
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => onChangeQuantity(line.lineId, -1)}
                        className="flex h-6 w-6 cursor-pointer items-center justify-center rounded transition-colors hover:opacity-80"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="w-5 text-center font-mono-num text-xs font-bold">
                        {line.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => onChangeQuantity(line.lineId, 1)}
                        className="flex h-6 w-6 cursor-pointer items-center justify-center rounded transition-colors hover:opacity-80"
                        aria-label="Increase quantity"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Promo, VAT & Settlement Footer */}
        <div
          className="space-y-3 border-t p-3.5 sm:p-4"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          {/* Promo Vouchers */}
          <div className="space-y-1.5">
            <div className="flex gap-1.5">
              <div
                className="flex flex-1 items-center gap-1.5 rounded-lg border px-2.5 py-1.5"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <Tag className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent-amber)' }} />
                <input
                  type="text"
                  value={promoDraft}
                  onChange={(e) => setPromoDraft(e.target.value.toUpperCase())}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      onApplyPromo(promoDraft);
                    }
                  }}
                  placeholder={dict.pos.promoPlaceholder}
                  className="w-full bg-transparent font-mono-num text-xs font-semibold outline-none"
                  style={{ color: 'var(--text-primary)' }}
                />
              </div>
              <button
                type="button"
                onClick={() => onApplyPromo(promoDraft)}
                className="cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-bold"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-strong)',
                }}
              >
                {dict.pos.applyPromo}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {PROMO_CODES.map((p) => {
                const isApplied = selectedTable.promoCode.toUpperCase() === p.code;
                return (
                  <button
                    key={p.code}
                    type="button"
                    data-testid={`promo-pill-${p.code}`}
                    onClick={() => {
                      const next = isApplied ? '' : p.code;
                      setPromoDraft(next);
                      onApplyPromo(next);
                    }}
                    className="cursor-pointer rounded-md border px-2 py-0.5 font-mono-num text-[10px] font-bold transition-colors"
                    style={{
                      backgroundColor: isApplied
                        ? 'var(--accent-emerald-soft)'
                        : 'var(--bg-inset)',
                      borderColor: isApplied
                        ? 'var(--accent-emerald)'
                        : 'var(--border-subtle)',
                      color: isApplied
                        ? 'var(--accent-emerald)'
                        : 'var(--text-secondary)',
                    }}
                  >
                    {p.code} ({p.type === 'percent' ? `-${p.value}%` : '-20K'})
                  </button>
                );
              })}
            </div>

            {pricing.promoError && (
              <div className="text-[11px] font-semibold" style={{ color: 'var(--accent-rose)' }}>
                {pricing.promoError === 'invalid'
                  ? dict.pos.promoInvalid
                  : dict.pos.promoMinSpend}
              </div>
            )}
          </div>

          {/* Pricing Breakdown + VAT 8% Switch */}
          <div
            className="space-y-1.5 rounded-xl border p-3 text-xs"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="flex justify-between">
              <span style={{ color: 'var(--text-secondary)' }}>{dict.pos.subtotal}</span>
              <span className="font-mono-num font-semibold">
                {formatMoney(pricing.subtotalVnd, currency, language)}
              </span>
            </div>

            {pricing.discountVnd > 0 && (
              <div
                className="flex justify-between font-semibold"
                style={{ color: 'var(--accent-emerald)' }}
              >
                <span>
                  {dict.pos.discount} ({pricing.appliedPromo?.code})
                </span>
                <span className="font-mono-num">
                  -{formatMoney(pricing.discountVnd, currency, language)}
                </span>
              </div>
            )}

            <div className="flex items-center justify-between">
              <button
                type="button"
                role="switch"
                aria-checked={selectedTable.vatEnabled}
                data-testid="vat-toggle"
                onClick={onToggleVat}
                className="flex cursor-pointer items-center gap-2 text-xs"
                style={{ color: 'var(--text-secondary)' }}
              >
                <span
                  className="inline-flex h-4 w-7 items-center rounded-full p-0.5 transition-colors"
                  style={{
                    backgroundColor: selectedTable.vatEnabled
                      ? 'var(--accent-amber)'
                      : 'var(--border-strong)',
                  }}
                >
                  <span
                    className={`h-3 w-3 rounded-full bg-white transition-transform ${
                      selectedTable.vatEnabled ? 'translate-x-3' : 'translate-x-0'
                    }`}
                  />
                </span>
                <span>{dict.pos.vatLabel}</span>
              </button>
              <span className="font-mono-num font-semibold">
                {formatMoney(pricing.vatVnd, currency, language)}
              </span>
            </div>

            <div
              className="flex items-baseline justify-between border-t pt-2"
              style={{ borderColor: 'var(--border-strong)' }}
            >
              <span className="text-xs font-extrabold uppercase">{dict.pos.grandTotal}</span>
              <span
                data-testid="ticket-grand-total"
                className="font-mono-num text-lg font-extrabold"
                style={{ color: 'var(--accent-amber)' }}
              >
                {formatMoney(pricing.grandTotalVnd, currency, language)}
              </span>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                data-testid="split-bill-btn"
                disabled={selectedTable.lines.length === 0}
                onClick={onOpenSplitBill}
                className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-40"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-strong)',
                }}
              >
                <Split className="h-3.5 w-3.5" />
                <span>{dict.pos.splitBill}</span>
              </button>

              <button
                type="button"
                data-testid="fire-kds-only-btn"
                disabled={selectedTable.lines.length === 0}
                onClick={onFireKdsOnly}
                className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-40"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--accent-sky)',
                }}
              >
                <ChefHat className="h-3.5 w-3.5" />
                <span>{dict.pos.sendKdsOnly}</span>
              </button>
            </div>

            <button
              type="button"
              data-testid="fire-kds-pay-btn"
              disabled={selectedTable.lines.length === 0}
              onClick={onFireAndPay}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-extrabold transition-all active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40"
              style={{
                backgroundColor: 'var(--accent-amber)',
                color: 'var(--accent-amber-ink)',
              }}
            >
              <Receipt className="h-4 w-4" />
              <span>{dict.pos.sendAndPay}</span>
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
}
