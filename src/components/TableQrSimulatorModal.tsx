import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChefHat,
  Minus,
  Plus,
  QrCode,
  Send,
  Smartphone,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import type {
  BranchProfile,
  Currency,
  Language,
  MenuCategory,
  TableSlot,
} from '../types/pos';
import type { Dictionary } from '../data/i18n';
import { MENU_ITEMS } from '../data/menu';
import { calculateTicketPricing, createOrderLine, formatMoney } from '../engines/pricingEngine';
import type { TableQrOrderInput, TableQrOrderResult } from '../state/usePulseStore';
import { QrCodeSvg } from './QrCodeSvg';

interface TableQrSimulatorModalProps {
  open: boolean;
  onClose: () => void;
  branch: BranchProfile;
  tables: TableSlot[];
  initialTableId: string;
  dict: Dictionary;
  language: Language;
  currency: Currency;
  onSubmitOrder: (input: TableQrOrderInput) => TableQrOrderResult | null;
  onJumpToKds: () => void;
}

const GUEST_CATS: MenuCategory[] = ['all', 'coffee', 'matcha-coldbrew', 'bakery', 'brunch'];

export function TableQrSimulatorModal({
  open,
  onClose,
  branch,
  tables,
  initialTableId,
  dict,
  language,
  currency,
  onSubmitOrder,
  onJumpToKds,
}: TableQrSimulatorModalProps) {
  const dineInTables = useMemo(
    () => tables.filter((t) => t.kind === 'dine-in'),
    [tables]
  );

  const [tableId, setTableId] = useState<string>('T03');
  const [scanned, setScanned] = useState<boolean>(false);
  const [category, setCategory] = useState<MenuCategory>('all');
  const [cart, setCart] = useState<Record<string, number>>({});
  const [guestNote, setGuestNote] = useState<string>('');
  const [prepaidVietQr, setPrepaidVietQr] = useState<boolean>(true);
  const [submitted, setSubmitted] = useState<TableQrOrderResult | null>(null);
  const wasOpenRef = useRef<boolean>(false);

  useEffect(() => {
    const justOpened = open && !wasOpenRef.current;
    wasOpenRef.current = open;
    if (justOpened) {
      const validInit = dineInTables.some((t) => t.id === initialTableId)
        ? initialTableId
        : dineInTables[0]?.id ?? 'T01';
      setTableId(validInit);
      setScanned(false);
      setCategory('all');
      setCart({
        'item-dirty-matcha': 1,
        'item-croissant': 1,
      });
      setGuestNote('');
      setPrepaidVietQr(true);
      setSubmitted(null);
    }
  }, [open, initialTableId, dineInTables]);

  const activeTable = useMemo(
    () => dineInTables.find((t) => t.id === tableId) ?? dineInTables[0],
    [dineInTables, tableId]
  );

  const filteredItems = useMemo(
    () =>
      category === 'all'
        ? MENU_ITEMS
        : MENU_ITEMS.filter((item) => item.category === category),
    [category]
  );

  const cartEntries = useMemo(
    () =>
      MENU_ITEMS.filter((item) => (cart[item.id] ?? 0) > 0).map((item) => ({
        item,
        quantity: cart[item.id] ?? 0,
      })),
    [cart]
  );

  const previewPricing = useMemo(() => {
    const lines = cartEntries.map((entry) =>
      createOrderLine(entry.item, entry.quantity, [], '', `preview-${entry.item.id}`)
    );
    return calculateTicketPricing(lines, '', true);
  }, [cartEntries]);

  if (!open || !activeTable) return null;

  const qrDeepLink = `https://tvt987.github.io/pulse-pos-fnb/?branch=${branch.id}&table=${activeTable.id}&mode=guest`;

  const updateCart = (itemId: string, delta: number) => {
    setCart((prev) => {
      const nextQty = Math.max(0, (prev[itemId] ?? 0) + delta);
      if (nextQty === 0) {
        const copy = { ...prev };
        delete copy[itemId];
        return copy;
      }
      return { ...prev, [itemId]: nextQty };
    });
  };

  const handlePlaceOrder = () => {
    if (cartEntries.length === 0) return;
    const result = onSubmitOrder({
      tableId: activeTable.id,
      items: cartEntries,
      guestNote,
      prepaidVietQr,
    });
    if (result) {
      setSubmitted(result);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-2.5 backdrop-blur-sm sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={dict.tableQr.title}
    >
      <div
        className="flex max-h-[94vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
          boxShadow: 'var(--shadow-modal)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="flex items-start justify-between gap-3 border-b px-4 py-3.5"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-start gap-2.5">
            <div
              className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border"
              style={{
                backgroundColor: 'var(--accent-amber-soft)',
                borderColor: 'var(--accent-amber)',
                color: 'var(--accent-amber)',
              }}
            >
              <QrCode className="h-4.5 w-4.5" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold sm:text-base">{dict.tableQr.title}</h3>
              <p className="mt-0.5 text-[11px] sm:text-xs" style={{ color: 'var(--text-secondary)' }}>
                {dict.tableQr.subtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border"
            style={{
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
            aria-label="Close Table QR Simulator"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body: 2-Pane Tabletop Stand + Guest Mobile Phone */}
        <div className="grid flex-1 grid-cols-1 gap-4 overflow-y-auto p-4 lg:grid-cols-12">
          {/* LEFT PANE: Table Selector & Real Scannable Tabletop QR Stand */}
          <div className="space-y-3 lg:col-span-5">
            <div>
              <div
                className="mb-1.5 text-[11px] font-bold tracking-wider uppercase"
                style={{ color: 'var(--text-muted)' }}
              >
                {dict.tableQr.selectTableLabel}
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {dineInTables.map((t) => {
                  const active = t.id === activeTable.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      data-testid={`qr-select-${t.id}`}
                      onClick={() => {
                        setTableId(t.id);
                        setSubmitted(null);
                      }}
                      className="cursor-pointer rounded-lg border px-2 py-1.5 font-mono-num text-xs font-bold transition-all"
                      style={{
                        backgroundColor: active
                          ? 'var(--accent-amber)'
                          : 'var(--bg-elevated)',
                        borderColor: active
                          ? 'var(--accent-amber)'
                          : 'var(--border-subtle)',
                        color: active ? 'var(--accent-amber-ink)' : 'var(--text-primary)',
                      }}
                    >
                      {t.code}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Tabletop Acrylic QR Stand Card */}
            <div
              className="flex flex-col items-center rounded-2xl border p-4 text-center"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-strong)',
              }}
            >
              <div className="flex w-full items-center justify-between text-[11px] font-bold">
                <span className="font-mono-num" style={{ color: 'var(--accent-amber)' }}>
                  {branch.shortCode}
                </span>
                <span
                  className="flex items-center gap-1 font-mono-num"
                  style={{ color: 'var(--text-muted)' }}
                >
                  <Users className="h-3 w-3" />
                  {activeTable.seats} {dict.pos.seatsUnit}
                </span>
              </div>

              <div className="mt-1 text-base font-extrabold">{activeTable.label[language]}</div>
              <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                {dict.tableQr.standTitle} · {activeTable.zone[language]}
              </div>

              <div className="mt-3 rounded-2xl border bg-white p-3 shadow-md">
                <QrCodeSvg
                  value={qrDeepLink}
                  className="h-36 w-36"
                  ariaLabel={`Table QR ${activeTable.code}`}
                />
              </div>

              <div
                className="mt-2.5 max-w-[240px] text-[10.5px] leading-relaxed"
                style={{ color: 'var(--text-muted)' }}
              >
                {dict.tableQr.standHint}
              </div>

              <button
                type="button"
                data-testid="simulate-qr-scan-btn"
                onClick={() => {
                  setScanned(true);
                  setSubmitted(null);
                }}
                className="mt-3 flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-extrabold transition-all active:scale-[0.98]"
                style={{
                  backgroundColor: scanned
                    ? 'var(--accent-emerald-soft)'
                    : 'var(--accent-amber)',
                  color: scanned ? 'var(--accent-emerald)' : 'var(--accent-amber-ink)',
                  border: scanned ? '1px solid var(--accent-emerald)' : '1px solid transparent',
                }}
              >
                {scanned ? (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    <span>{dict.tableQr.scannedStatus}</span>
                  </>
                ) : (
                  <>
                    <Smartphone className="h-4 w-4" />
                    <span>{dict.tableQr.simulateScanBtn}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* RIGHT PANE: Guest Mobile Self-Order Device Simulator */}
          <div className="lg:col-span-7">
            <div
              className="flex h-full flex-col overflow-hidden rounded-2xl border-2"
              style={{
                backgroundColor: 'var(--bg-inset)',
                borderColor: scanned ? 'var(--accent-emerald)' : 'var(--border-strong)',
              }}
            >
              {/* Mobile Phone Top Notch Bar */}
              <div
                className="flex items-center justify-between border-b px-3.5 py-2.5"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="flex items-center gap-2">
                  <Smartphone
                    className="h-4 w-4"
                    style={{ color: scanned ? 'var(--accent-emerald)' : 'var(--accent-amber)' }}
                  />
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-extrabold">
                      <span>{dict.tableQr.phoneHeader}</span>
                      <span
                        className="rounded px-1.5 py-0.5 font-mono-num text-[10px]"
                        style={{
                          backgroundColor: 'var(--accent-amber-soft)',
                          color: 'var(--accent-amber)',
                        }}
                      >
                        {activeTable.code}
                      </span>
                    </div>
                    <div className="text-[10.5px]" style={{ color: 'var(--text-muted)' }}>
                      {dict.tableQr.phoneSub}
                    </div>
                  </div>
                </div>
                <span
                  className="shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 font-mono-num text-[10px] font-bold"
                  style={{
                    backgroundColor: 'var(--accent-emerald-soft)',
                    color: 'var(--accent-emerald)',
                  }}
                >
                  LIVE KDS
                </span>
              </div>

              {submitted ? (
                /* Confirmation State inside Mobile Phone */
                <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
                  <div
                    className="flex h-14 w-14 items-center justify-center rounded-2xl border"
                    style={{
                      backgroundColor: 'var(--accent-emerald-soft)',
                      borderColor: 'var(--accent-emerald)',
                      color: 'var(--accent-emerald)',
                    }}
                  >
                    <CheckCircle2 className="h-7 w-7" />
                  </div>
                  <div
                    className="mt-3 rounded-lg px-2.5 py-1 font-mono-num text-xs font-extrabold"
                    style={{
                      backgroundColor: 'var(--accent-amber-soft)',
                      color: 'var(--accent-amber)',
                    }}
                  >
                    {submitted.orderCode} · {activeTable.label[language]}
                  </div>
                  <h4 className="mt-2 text-base font-extrabold">{dict.tableQr.successTitle}</h4>
                  <p className="mt-1 max-w-sm text-xs" style={{ color: 'var(--text-secondary)' }}>
                    {dict.tableQr.successSub}
                  </p>

                  <div
                    className="mt-4 w-full max-w-xs space-y-1.5 rounded-xl border p-3 text-left font-mono-num text-[11px]"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <div className="flex justify-between">
                      <span style={{ color: 'var(--text-muted)' }}>{dict.pos.grandTotal}:</span>
                      <span className="font-bold" style={{ color: 'var(--accent-amber)' }}>
                        {formatMoney(submitted.grandTotalVnd, currency, language)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span style={{ color: 'var(--text-muted)' }}>Memo:</span>
                      <span className="truncate font-semibold">{submitted.orderMemo}</span>
                    </div>
                    <div className="flex justify-between">
                      <span style={{ color: 'var(--text-muted)' }}>Status:</span>
                      <span className="font-bold" style={{ color: 'var(--accent-emerald)' }}>
                        {submitted.prepaid ? 'VIETQR PAID · KDS QUEUED' : 'COUNTER PAY · KDS QUEUED'}
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 flex w-full max-w-xs flex-col gap-2">
                    <button
                      type="button"
                      data-testid="qr-jump-kds-btn"
                      onClick={() => {
                        onJumpToKds();
                        onClose();
                      }}
                      className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-extrabold"
                      style={{
                        backgroundColor: 'var(--accent-emerald)',
                        color: '#ffffff',
                      }}
                    >
                      <ChefHat className="h-4 w-4" />
                      <span>{dict.tableQr.jumpToKdsBtn}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSubmitted(null);
                        setCart({ 'item-flat-white': 1, 'item-pain-suisse': 1 });
                      }}
                      className="cursor-pointer rounded-xl border px-4 py-2 text-xs font-bold"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-strong)',
                      }}
                    >
                      {dict.tableQr.orderAgainBtn}
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {/* Category Pills */}
                  <div
                    className="flex gap-1.5 overflow-x-auto border-b px-3 py-2"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    {GUEST_CATS.map((cat) => {
                      const active = category === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setCategory(cat)}
                          className="shrink-0 cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-bold"
                          style={{
                            backgroundColor: active
                              ? 'var(--accent-amber)'
                              : 'var(--bg-surface)',
                            borderColor: active
                              ? 'var(--accent-amber)'
                              : 'var(--border-subtle)',
                            color: active
                              ? 'var(--accent-amber-ink)'
                              : 'var(--text-secondary)',
                          }}
                        >
                          {dict.categories[cat]}
                        </button>
                      );
                    })}
                  </div>

                  {/* Guest Menu List */}
                  <div className="max-h-[260px] flex-1 space-y-2 overflow-y-auto p-3">
                    {filteredItems.map((item) => {
                      const qty = cart[item.id] ?? 0;
                      return (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-2.5 rounded-xl border p-2"
                          style={{
                            backgroundColor: 'var(--bg-surface)',
                            borderColor: qty > 0 ? 'var(--accent-amber)' : 'var(--border-subtle)',
                          }}
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <img
                              src={item.image}
                              alt={item.name[language]}
                              className="h-11 w-11 shrink-0 rounded-lg object-cover"
                            />
                            <div className="min-w-0">
                              <div className="truncate text-xs font-bold">
                                {item.name[language]}
                              </div>
                              <div
                                className="font-mono-num text-[11px] font-bold"
                                style={{ color: 'var(--accent-amber)' }}
                              >
                                {formatMoney(item.priceVnd, currency, language)}
                              </div>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-1">
                            {qty > 0 && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => updateCart(item.id, -1)}
                                  className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border"
                                  style={{
                                    backgroundColor: 'var(--bg-elevated)',
                                    borderColor: 'var(--border-subtle)',
                                  }}
                                  aria-label={`Remove ${item.name[language]}`}
                                >
                                  <Minus className="h-3 w-3" />
                                </button>
                                <span className="w-5 text-center font-mono-num text-xs font-extrabold">
                                  {qty}
                                </span>
                              </>
                            )}
                            <button
                              type="button"
                              data-testid={`guest-add-${item.sku}`}
                              onClick={() => {
                                setScanned(true);
                                updateCart(item.id, 1);
                              }}
                              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg"
                              style={{
                                backgroundColor: 'var(--accent-amber)',
                                color: 'var(--accent-amber-ink)',
                              }}
                              aria-label={`Add ${item.name[language]}`}
                            >
                              <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Guest Note + VietQR Pre-pay + Place Order CTA */}
                  <div
                    className="space-y-2.5 border-t p-3"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <input
                      type="text"
                      value={guestNote}
                      onChange={(e) => setGuestNote(e.target.value)}
                      placeholder={dict.tableQr.guestNotePlaceholder}
                      aria-label={dict.tableQr.guestNoteLabel}
                      className="w-full rounded-xl border px-3 py-2 text-xs outline-none"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    />

                    <button
                      type="button"
                      role="switch"
                      aria-checked={prepaidVietQr}
                      onClick={() => setPrepaidVietQr((p) => !p)}
                      className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left"
                      style={{
                        backgroundColor: prepaidVietQr
                          ? 'var(--accent-emerald-soft)'
                          : 'var(--bg-elevated)',
                        borderColor: prepaidVietQr
                          ? 'var(--accent-emerald)'
                          : 'var(--border-subtle)',
                      }}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-xs font-bold">
                          <Sparkles
                            className="h-3.5 w-3.5 shrink-0"
                            style={{ color: 'var(--accent-emerald)' }}
                          />
                          <span className="truncate">{dict.tableQr.prepayToggleLabel}</span>
                        </div>
                        <div
                          className="text-[10.5px]"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          {dict.tableQr.prepayToggleHint}
                        </div>
                      </div>
                      <span
                        className="inline-flex h-4 w-7 shrink-0 items-center rounded-full p-0.5 transition-colors"
                        style={{
                          backgroundColor: prepaidVietQr
                            ? 'var(--accent-emerald)'
                            : 'var(--border-strong)',
                        }}
                      >
                        <span
                          className={`h-3 w-3 rounded-full bg-white transition-transform ${
                            prepaidVietQr ? 'translate-x-3' : 'translate-x-0'
                          }`}
                        />
                      </span>
                    </button>

                    <button
                      type="button"
                      data-testid="guest-place-order-btn"
                      disabled={cartEntries.length === 0}
                      onClick={handlePlaceOrder}
                      className="flex w-full cursor-pointer items-center justify-between rounded-xl px-4 py-2.5 text-xs font-extrabold transition-all active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-45"
                      style={{
                        backgroundColor: 'var(--accent-amber)',
                        color: 'var(--accent-amber-ink)',
                      }}
                    >
                      <span className="flex items-center gap-1.5">
                        <Send className="h-3.5 w-3.5" />
                        <span>
                          {cartEntries.length === 0
                            ? dict.tableQr.emptyCartHint
                            : `${dict.tableQr.placeOrderBtn} (${previewPricing.itemCount})`}
                        </span>
                      </span>
                      {cartEntries.length > 0 && (
                        <span className="font-mono-num">
                          {formatMoney(previewPricing.grandTotalVnd, currency, language)}
                        </span>
                      )}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
