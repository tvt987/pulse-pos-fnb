import { useMemo, useState } from 'react';
import { CheckCircle2, Split, Users, X } from 'lucide-react';
import type { Currency, Language, OrderLine } from '../types/pos';
import type { Dictionary } from '../data/i18n';
import {
  calculateEqualSplit,
  calculateItemSplit,
  type SplitGroupKey,
} from '../engines/paymentEngine';
import { formatMoney } from '../engines/pricingEngine';

interface SplitBillModalProps {
  open: boolean;
  onClose: () => void;
  lines: OrderLine[];
  grandTotalVnd: number;
  promoCode: string;
  vatEnabled: boolean;
  dict: Dictionary;
  language: Language;
  currency: Currency;
}

export function SplitBillModal({
  open,
  onClose,
  lines,
  grandTotalVnd,
  promoCode,
  vatEnabled,
  dict,
  language,
  currency,
}: SplitBillModalProps) {
  const [mode, setMode] = useState<'equal' | 'by-item'>('equal');
  const [guestCount, setGuestCount] = useState<number>(2);
  const [paidGuests, setPaidGuests] = useState<number[]>([]);
  const [assignments, setAssignments] = useState<Record<string, SplitGroupKey>>({});

  const equalShares = useMemo(
    () => calculateEqualSplit(grandTotalVnd, guestCount),
    [grandTotalVnd, guestCount]
  );

  const itemGroups = useMemo(
    () => calculateItemSplit(lines, assignments, promoCode, vatEnabled),
    [lines, assignments, promoCode, vatEnabled]
  );

  if (!open) return null;

  const toggleGuestPaid = (guestIdx: number) => {
    setPaidGuests((prev) =>
      prev.includes(guestIdx) ? prev.filter((g) => g !== guestIdx) : [...prev, guestIdx]
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#231915]/55 p-3 backdrop-blur-[3px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={dict.splitModal.title}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
          boxShadow: 'var(--shadow-modal)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-start justify-between gap-3 border-b p-4"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center gap-2.5">
            <div
              className="flex h-9 w-9 items-center justify-center rounded-xl"
              style={{
                backgroundColor: 'var(--accent-amber-soft)',
                color: 'var(--accent-amber)',
              }}
            >
              <Split className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-base font-bold">{dict.splitModal.title}</h3>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                {dict.splitModal.subtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border"
            style={{
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
            aria-label="Close split bill"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mode Switch */}
        <div className="border-b px-4 py-3" style={{ borderColor: 'var(--border-subtle)' }}>
          <div
            className="grid grid-cols-2 gap-1 rounded-xl border p-1"
            style={{
              backgroundColor: 'var(--bg-inset)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <button
              type="button"
              onClick={() => setMode('equal')}
              className="flex cursor-pointer items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition-all"
              style={{
                backgroundColor: mode === 'equal' ? 'var(--bg-surface)' : 'transparent',
                color: mode === 'equal' ? 'var(--accent-amber)' : 'var(--text-secondary)',
              }}
            >
              <Users className="h-3.5 w-3.5" />
              {dict.splitModal.equalTab}
            </button>
            <button
              type="button"
              onClick={() => setMode('by-item')}
              className="flex cursor-pointer items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition-all"
              style={{
                backgroundColor: mode === 'by-item' ? 'var(--bg-surface)' : 'transparent',
                color: mode === 'by-item' ? 'var(--accent-amber)' : 'var(--text-secondary)',
              }}
            >
              <Split className="h-3.5 w-3.5" />
              {dict.splitModal.byItemTab}
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {mode === 'equal' ? (
            <div className="space-y-4">
              <div>
                <div className="mb-2 flex items-center justify-between text-xs font-semibold">
                  <span style={{ color: 'var(--text-secondary)' }}>
                    {dict.splitModal.guestsLabel}
                  </span>
                  <span className="font-mono-num font-bold">
                    {formatMoney(grandTotalVnd, currency, language)}
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-2">
                  {[2, 3, 4, 5, 6].map((n) => {
                    const active = guestCount === n;
                    return (
                      <button
                        key={n}
                        type="button"
                        onClick={() => {
                          setGuestCount(n);
                          setPaidGuests([]);
                        }}
                        className="cursor-pointer rounded-xl border py-2.5 font-mono-num text-sm font-bold transition-all"
                        style={{
                          backgroundColor: active
                            ? 'var(--accent-amber)'
                            : 'var(--bg-elevated)',
                          borderColor: active ? 'var(--accent-amber)' : 'var(--border-subtle)',
                          color: active ? 'var(--accent-amber-ink)' : 'var(--text-primary)',
                        }}
                      >
                        {n}x
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {equalShares.map((share) => {
                  const isPaid = paidGuests.includes(share.guestIndex);
                  return (
                    <div
                      key={share.guestIndex}
                      className="flex items-center justify-between rounded-xl border p-3"
                      style={{
                        backgroundColor: isPaid
                          ? 'var(--accent-emerald-soft)'
                          : 'var(--bg-elevated)',
                        borderColor: isPaid
                          ? 'var(--accent-emerald)'
                          : 'var(--border-subtle)',
                      }}
                    >
                      <div>
                        <div className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                          {language === 'vi' ? `Khách #${share.guestIndex}` : `Guest #${share.guestIndex}`}
                        </div>
                        <div className="mt-0.5 font-mono-num text-base font-bold">
                          {formatMoney(share.amountVnd, currency, language)}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleGuestPaid(share.guestIndex)}
                        className="flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold"
                        style={{
                          backgroundColor: isPaid
                            ? 'var(--accent-emerald)'
                            : 'var(--bg-surface)',
                          borderColor: isPaid
                            ? 'var(--accent-emerald)'
                            : 'var(--border-strong)',
                          color: isPaid ? '#ffffff' : 'var(--text-primary)',
                        }}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>{isPaid ? dict.splitModal.paid : dict.splitModal.markPaid}</span>
                      </button>
                    </div>
                  );
                })}
              </div>

              <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                {dict.splitModal.remainderNote}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                {dict.splitModal.assignHint}
              </p>

              <div className="space-y-2">
                {lines.map((line) => {
                  const assigned = assignments[line.lineId] ?? 'A';
                  return (
                    <div
                      key={line.lineId}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-subtle)',
                      }}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-bold">
                          {line.quantity}x {line.name[language]}
                        </div>
                        <div
                          className="font-mono-num text-[11px]"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          {formatMoney(line.lineTotalVnd, currency, language)}
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        {(['A', 'B', 'C'] as SplitGroupKey[]).map((g) => {
                          const active = assigned === g;
                          return (
                            <button
                              key={g}
                              type="button"
                              onClick={() =>
                                setAssignments((prev) => ({ ...prev, [line.lineId]: g }))
                              }
                              className="h-8 w-9 cursor-pointer rounded-lg border font-mono-num text-xs font-bold transition-all"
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
                              {g}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="grid grid-cols-3 gap-2">
                {itemGroups.map((grp) => (
                  <div
                    key={grp.group}
                    className="rounded-xl border p-3"
                    style={{
                      backgroundColor:
                        grp.lines.length > 0 ? 'var(--bg-elevated)' : 'var(--bg-inset)',
                      borderColor:
                        grp.lines.length > 0 ? 'var(--border-strong)' : 'var(--border-subtle)',
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold" style={{ color: 'var(--accent-amber)' }}>
                        {dict.splitModal.groupLabel} {grp.group}
                      </span>
                      <span className="font-mono-num text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        {grp.lines.length} SKU
                      </span>
                    </div>
                    <div className="mt-1.5 font-mono-num text-sm font-bold">
                      {formatMoney(grp.totalVnd, currency, language)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div
          className="flex justify-end border-t px-4 py-3"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-xl border px-4 py-2 text-xs font-bold"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-strong)',
            }}
          >
            {dict.splitModal.close}
          </button>
        </div>
      </div>
    </div>
  );
}
