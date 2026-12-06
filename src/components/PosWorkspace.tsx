import { memo, useMemo, useState } from 'react';
import {
  Bike,
  CheckCircle2,
  ChefHat,
  Clock,
  Minus,
  PencilRuler,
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
  onOpenFloorplanDesigner: () => void;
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

export const PosWorkspace = memo(function PosWorkspace({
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
  onOpenFloorplanDesigner,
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
        bar: 'var(--accent-amber)',
        dot: 'var(--accent-amber)',
        bg: 'var(--accent-amber-soft)',
        color: 'var(--accent-amber)',
      };
    }
    if (status === 'serving') {
      return {
        bar: 'var(--accent-emerald)',
        dot: 'var(--accent-emerald)',
        bg: 'var(--accent-emerald-soft)',
        color: 'var(--accent-emerald)',
      };
    }
    return {
      bar: 'var(--border-strong)',
      dot: 'var(--text-muted)',
      bg: 'var(--bg-inset)',
      color: 'var(--text-secondary)',
    };
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
      {/* LEFT / CENTER COLUMN: Sunlit Floorplan Tiles + High-Contrast iPad Touch Menu Grid */}
      <div className="space-y-5 lg:col-span-7 xl:col-span-8">
        {/* Floorplan & Service Channels */}
        <section className="pulse-panel rounded-2xl p-4 sm:p-5">
          <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2.5">
            <div>
              <h2 className="text-[15px] font-extrabold tracking-tight sm:text-base">
                {dict.pos.floorplanTitle}
              </h2>
              <p className="mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                {dict.pos.floorplanSubtitle}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 text-[11px] font-semibold">
              {(
                [
                  { status: 'available', color: 'var(--border-strong)' },
                  { status: 'serving', color: 'var(--accent-emerald)' },
                  { status: 'awaiting-payment', color: 'var(--accent-amber)' },
                ] as const
              ).map((leg) => (
                <span
                  key={leg.status}
                  className="flex items-center gap-1.5 rounded-full border px-2.5 py-1"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-secondary)',
                  }}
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
                data-testid="edit-floorplan-btn"
                onClick={onOpenFloorplanDesigner}
                className="flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold transition-colors hover:opacity-90"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-primary)',
                }}
              >
                <PencilRuler className="h-3.5 w-3.5" style={{ color: 'var(--accent-amber)' }} />
                <span>{dict.floorplanDesigner.triggerBtn}</span>
              </button>
              <button
                type="button"
                data-testid="pos-table-qr-btn"
                onClick={onOpenTableQr}
                className="flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold transition-colors hover:opacity-90"
                style={{
                  backgroundColor: 'var(--accent-emerald-soft)',
                  borderColor: 'var(--accent-emerald)',
                  color: 'var(--accent-emerald)',
                }}
              >
                <QrCode className="h-3.5 w-3.5" />
                <span>{dict.tableQr.triggerBtn}</span>
              </button>
            </div>
          </div>

          {/* Tactile Table Cards */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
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
                  className="group relative flex cursor-pointer flex-col justify-between overflow-hidden rounded-xl border text-left transition-all"
                  style={{
                    backgroundColor: isSelected
                      ? 'var(--accent-amber-soft)'
                      : 'var(--bg-surface)',
                    borderColor: isSelected
                      ? 'var(--accent-amber)'
                      : table.status !== 'available'
                        ? 'var(--border-strong)'
                        : 'var(--border-subtle)',
                    boxShadow: isSelected
                      ? '0 0 0 1.5px var(--accent-amber), 0 4px 12px rgba(200, 90, 50, 0.14)'
                      : '0 2px 0 var(--border-subtle)',
                  }}
                >
                  {/* Top Ceramic Status Strip */}
                  <div
                    className="h-1.5 w-full"
                    style={{
                      backgroundColor: isSelected ? 'var(--accent-amber)' : style.bar,
                    }}
                  />

                  <div className="flex flex-1 flex-col justify-between p-2.5">
                    <div className="flex items-center justify-between gap-1">
                      <span className="flex items-center gap-1.5 font-mono-num text-xs font-extrabold">
                        {table.kind === 'takeaway' ? (
                          <ShoppingBag className="h-3.5 w-3.5" style={{ color: 'var(--accent-sky)' }} />
                        ) : table.kind === 'delivery' ? (
                          <Bike className="h-3.5 w-3.5" style={{ color: 'var(--accent-emerald)' }} />
                        ) : (
                          <UtensilsCrossed
                            className="h-3.5 w-3.5"
                            style={{
                              color: isSelected
                                ? 'var(--accent-amber)'
                                : table.status === 'serving'
                                  ? 'var(--accent-emerald)'
                                  : 'var(--text-muted)',
                            }}
                          />
                        )}
                        <span>{table.code}</span>
                      </span>
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: style.dot }}
                      />
                    </div>

                    <div className="mt-1.5 truncate text-xs font-bold">
                      {table.label[language]}
                    </div>

                    <div className="mt-2 flex items-center justify-between gap-1">
                      <span
                        className="truncate rounded-md px-1.5 py-0.5 text-[10px] font-bold"
                        style={{ backgroundColor: style.bg, color: style.color }}
                      >
                        {dict.tableStatus[table.status]}
                      </span>
                      {tableTotal > 0 ? (
                        <span
                          className="font-mono-num text-[11px] font-extrabold"
                          style={{ color: 'var(--text-primary)' }}
                        >
                          {formatCompactMoney(tableTotal, currency)}
                        </span>
                      ) : table.seats > 0 ? (
                        <span
                          className="flex items-center gap-0.5 font-mono-num text-[10px] font-semibold"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          <Users className="h-2.5 w-2.5" />
                          {table.seats}
                        </span>
                      ) : null}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Sunlit Specialty Bar & Bistro Touch Menu */}
        <section className="pulse-panel rounded-2xl p-4 sm:p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[15px] font-extrabold tracking-tight sm:text-base">
                {dict.pos.menuTitle}
              </h2>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {CATEGORIES.map((cat) => {
                const active = activeCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    data-testid={`cat-btn-${cat}`}
                    onClick={() => setActiveCategory(cat)}
                    className="cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-bold transition-all"
                    style={{
                      backgroundColor: active
                        ? 'var(--espresso-solid)'
                        : 'var(--bg-surface)',
                      borderColor: active
                        ? 'var(--espresso-solid)'
                        : 'var(--border-strong)',
                      color: active ? 'var(--espresso-ink)' : 'var(--text-secondary)',
                      boxShadow: active ? '0 3px 10px rgba(35, 25, 21, 0.16)' : 'none',
                    }}
                  >
                    {dict.categories[cat]}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 xl:grid-cols-4">
            {filteredMenu.map((item) => (
              <article
                key={item.id}
                className="pos-touch-tile group flex flex-col overflow-hidden rounded-2xl"
              >
                {/* Bright Sunlit Studio Food & Beverage Photo */}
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
                  className="relative aspect-[4/3] w-full cursor-pointer overflow-hidden"
                  style={{ backgroundColor: 'var(--bg-inset)' }}
                >
                  <img loading="lazy"
                    src={item.image}
                    alt={item.name[language]}
                    decoding="async"
                    className={`h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 ${item.imageFocus ?? 'object-center'}`}
                  />
                  {/* Subtle daylight contrast feather only at bottom edge */}
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-black/25 to-transparent" />

                  <div className="absolute top-2.5 left-2.5 flex flex-wrap items-center gap-1">
                    <span
                      className="rounded-md px-1.5 py-0.5 font-mono-num text-[10px] font-extrabold shadow-sm"
                      style={{
                        backgroundColor: 'rgba(255, 255, 255, 0.94)',
                        color: '#231915',
                      }}
                    >
                      {item.sku}
                    </span>
                    {item.badge && (
                      <span
                        className="rounded-md px-1.5 py-0.5 text-[10px] font-extrabold shadow-sm"
                        style={{
                          backgroundColor:
                            item.category === 'matcha-coldbrew'
                              ? '#2D6A4F'
                              : '#C85A32',
                          color: '#FFFFFF',
                        }}
                      >
                        {item.badge[language]}
                      </span>
                    )}
                  </div>

                  <div
                    className="absolute right-2.5 bottom-2.5 flex items-center gap-1 rounded-full px-2 py-0.5 font-mono-num text-[10px] font-bold shadow-sm"
                    style={{
                      backgroundColor: 'rgba(255, 255, 255, 0.93)',
                      color: '#231915',
                    }}
                  >
                    <Clock className="h-2.5 w-2.5 text-[#2D6A4F]" />
                    <span>{item.prepMinutes}m</span>
                  </div>
                </div>

                {/* High-Contrast Tactile Tile Body */}
                <div className="flex flex-1 flex-col justify-between p-3">
                  <div>
                    <button
                      type="button"
                      onClick={() => onOpenModifierModal(item)}
                      className="cursor-pointer text-left text-[13px] font-extrabold leading-snug hover:underline sm:text-[13.5px]"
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

                  <div
                    className="mt-3 flex items-center justify-between gap-1.5 border-t pt-2.5"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <span
                      className="font-mono-num text-[13px] font-extrabold sm:text-sm"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {formatMoney(item.priceVnd, currency, language)}
                    </span>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        data-testid={`customize-${item.sku}`}
                        onClick={() => onOpenModifierModal(item)}
                        className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border transition-colors hover:opacity-85"
                        style={{
                          backgroundColor: 'var(--bg-elevated)',
                          borderColor: 'var(--border-strong)',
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
                        className="btn-terracotta flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl"
                        title={dict.pos.quickAdd}
                        aria-label={`${dict.pos.quickAdd} ${item.name[language]}`}
                      >
                        <Plus className="h-4 w-4 stroke-[2.6]" />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>

      {/* RIGHT COLUMN: Paper-Receipt Style Order Ticket Docket */}
      <aside className="receipt-docket flex flex-col overflow-hidden rounded-2xl lg:sticky lg:top-[76px] lg:col-span-5 lg:max-h-[calc(100vh-92px)] xl:col-span-4">
        {/* Espresso Docket Header Strip */}
        <div
          className="flex items-center justify-between gap-2 px-4 py-3.5"
          style={{
            backgroundColor: 'var(--bg-header)',
            color: 'var(--header-ink)',
          }}
        >
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="rounded-lg px-2 py-0.5 font-mono-num text-xs font-extrabold"
                style={{
                  backgroundColor: '#C85A32',
                  color: '#FFFFFF',
                }}
              >
                {selectedTable.code}
              </span>
              <h2 className="truncate font-display text-[15px] font-bold tracking-tight text-[#FAF6F0]">
                {selectedTable.label[language]}
              </h2>
              {selectedTable.firedToKdsOrderCode && (
                <span
                  className="flex items-center gap-1 rounded-full px-2 py-0.5 font-mono-num text-[10px] font-extrabold"
                  style={{
                    backgroundColor: '#2D6A4F',
                    color: '#FAF6F0',
                  }}
                >
                  <CheckCircle2 className="h-3 w-3" />
                  {selectedTable.firedToKdsOrderCode}
                </span>
              )}
            </div>
            <div className="mt-1 font-mono-num text-[11px]" style={{ color: 'var(--header-muted)' }}>
              {dict.pos.ticketTitle.toUpperCase()} · {selectedTable.zone[language]} ·{' '}
              {pricing.itemCount} {language === 'vi' ? 'món' : 'items'}
            </div>
          </div>

          {selectedTable.lines.length > 0 && (
            <button
              type="button"
              onClick={onClearTicket}
              className="flex shrink-0 cursor-pointer items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition-colors hover:opacity-90"
              style={{
                borderColor: 'rgba(252, 165, 165, 0.35)',
                color: '#FCA5A5',
                backgroundColor: 'rgba(191, 59, 59, 0.22)',
              }}
            >
              <Trash2 className="h-3 w-3" />
              <span>{dict.pos.clearTicket}</span>
            </button>
          )}
        </div>

        {/* Itemized Café Paper Slip Lines */}
        <div className="flex-1 overflow-y-auto px-4 py-3">
          {selectedTable.lines.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <div
                className="flex h-14 w-14 items-center justify-center rounded-2xl border border-dashed"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-muted)',
                }}
              >
                <Receipt className="h-6 w-6" />
              </div>
              <div className="mt-3 text-sm font-bold">{dict.pos.emptyTicketTitle}</div>
              <p
                className="mt-1 max-w-[250px] text-xs leading-relaxed"
                style={{ color: 'var(--text-muted)' }}
              >
                {dict.pos.emptyTicketHint}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-dashed" style={{ borderColor: 'var(--border-strong)' }}>
              {selectedTable.lines.map((line) => (
                <div
                  key={line.lineId}
                  className="py-3 first:pt-1 last:pb-1"
                  style={{ borderColor: 'var(--border-strong)' }}
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="rounded px-1.5 py-0.5 font-mono-num text-[10px] font-extrabold"
                          style={{
                            backgroundColor: 'var(--bg-inset)',
                            color: 'var(--text-secondary)',
                          }}
                        >
                          {line.sku}
                        </span>
                        <span className="truncate text-[13px] font-extrabold">
                          {line.name[language]}
                        </span>
                      </div>
                      {line.modifiers.length > 0 && (
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {line.modifiers.map((mod) => (
                            <span
                              key={mod.id}
                              className="rounded-md border px-1.5 py-0.5 text-[10.5px] font-semibold"
                              style={{
                                backgroundColor: 'var(--bg-elevated)',
                                borderColor: 'var(--border-subtle)',
                                color: 'var(--text-secondary)',
                              }}
                            >
                              + {mod.label[language]}
                            </span>
                          ))}
                        </div>
                      )}
                      {line.note && (
                        <div
                          className="mt-1 text-[11px] font-semibold italic"
                          style={{ color: 'var(--accent-amber)' }}
                        >
                          * {line.note}
                        </div>
                      )}
                    </div>
                    <div className="shrink-0 text-right font-mono-num text-[13px] font-extrabold">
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
                      className="flex items-center gap-1 rounded-xl border p-0.5"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-strong)',
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => onChangeQuantity(line.lineId, -1)}
                        className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg transition-colors hover:opacity-80"
                        style={{ backgroundColor: 'var(--bg-surface)' }}
                        aria-label="Decrease quantity"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-6 text-center font-mono-num text-xs font-extrabold">
                        {line.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => onChangeQuantity(line.lineId, 1)}
                        className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg transition-colors hover:opacity-80"
                        style={{ backgroundColor: 'var(--bg-surface)' }}
                        aria-label="Increase quantity"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Perforated Receipt Footer: Promo, VAT & Settlement Controls */}
        <div
          className="receipt-perforation space-y-3 p-4"
          style={{ backgroundColor: 'var(--bg-elevated)' }}
        >
          {/* Promo Vouchers */}
          <div className="space-y-2">
            <div className="flex gap-1.5">
              <div
                className="flex flex-1 items-center gap-1.5 rounded-xl border px-2.5 py-2"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-strong)',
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
                className="cursor-pointer rounded-xl border px-3.5 py-2 text-xs font-extrabold transition-colors hover:opacity-90"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-primary)',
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
                    className="cursor-pointer rounded-full border px-2.5 py-0.5 font-mono-num text-[10.5px] font-bold transition-colors"
                    style={{
                      backgroundColor: isApplied
                        ? 'var(--accent-emerald)'
                        : 'var(--bg-surface)',
                      borderColor: isApplied
                        ? 'var(--accent-emerald)'
                        : 'var(--border-strong)',
                      color: isApplied ? '#FFFFFF' : 'var(--text-secondary)',
                    }}
                  >
                    {p.code} ({p.type === 'percent' ? `-${p.value}%` : '-20K'})
                  </button>
                );
              })}
            </div>

            {pricing.promoError && (
              <div className="text-[11px] font-bold" style={{ color: 'var(--accent-rose)' }}>
                {pricing.promoError === 'invalid'
                  ? dict.pos.promoInvalid
                  : dict.pos.promoMinSpend}
              </div>
            )}
          </div>

          {/* Paper Receipt Totals Ledger */}
          <div
            className="space-y-1.5 rounded-xl border p-3.5 text-xs"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="flex justify-between">
              <span style={{ color: 'var(--text-secondary)' }}>{dict.pos.subtotal}</span>
              <span className="font-mono-num font-bold">
                {formatMoney(pricing.subtotalVnd, currency, language)}
              </span>
            </div>

            {pricing.discountVnd > 0 && (
              <div
                className="flex justify-between font-bold"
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
                className="flex cursor-pointer items-center gap-2 text-xs font-medium"
                style={{ color: 'var(--text-secondary)' }}
              >
                <span
                  className="inline-flex h-4 w-7 items-center rounded-full p-0.5 transition-colors"
                  style={{
                    backgroundColor: selectedTable.vatEnabled
                      ? 'var(--accent-emerald)'
                      : 'var(--border-strong)',
                  }}
                >
                  <span
                    className={`h-3 w-3 rounded-full bg-white shadow-sm transition-transform ${
                      selectedTable.vatEnabled ? 'translate-x-3' : 'translate-x-0'
                    }`}
                  />
                </span>
                <span>{dict.pos.vatLabel}</span>
              </button>
              <span className="font-mono-num font-bold">
                {formatMoney(pricing.vatVnd, currency, language)}
              </span>
            </div>

            <div
              className="flex items-baseline justify-between border-t-2 border-dashed pt-2.5"
              style={{ borderColor: 'var(--border-strong)' }}
            >
              <span className="text-xs font-extrabold tracking-wide uppercase">
                {dict.pos.grandTotal}
              </span>
              <span
                data-testid="ticket-grand-total"
                className="font-mono-num text-xl font-extrabold tracking-tight"
                style={{ color: 'var(--accent-amber)' }}
              >
                {formatMoney(pricing.grandTotalVnd, currency, language)}
              </span>
            </div>
          </div>

          {/* Tactile iPad POS Settlement Actions */}
          <div className="space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                data-testid="split-bill-btn"
                disabled={selectedTable.lines.length === 0}
                onClick={onOpenSplitBill}
                className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-extrabold transition-colors hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-primary)',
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
                className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-extrabold transition-colors hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
                style={{
                  backgroundColor: 'var(--accent-emerald-soft)',
                  borderColor: 'var(--accent-emerald)',
                  color: 'var(--accent-emerald)',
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
              className="btn-terracotta flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-3.5 text-sm font-extrabold disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Receipt className="h-4 w-4" />
              <span>{dict.pos.sendAndPay}</span>
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
});
