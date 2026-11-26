import { useEffect, useState } from 'react';
import { Check, Minus, Plus, X } from 'lucide-react';
import type { Currency, Language, MenuItem, ModifierOption } from '../types/pos';
import type { Dictionary } from '../data/i18n';
import {
  DRINK_ADDON_MODIFIERS,
  DRINK_ICE_SUGAR_MODIFIERS,
  DRINK_SIZE_MODIFIERS,
  KITCHEN_PREP_MODIFIERS,
} from '../data/menu';
import { computeUnitPrice, formatMoney } from '../engines/pricingEngine';

interface ModifierModalProps {
  item: MenuItem | null;
  onClose: () => void;
  onConfirm: (
    item: MenuItem,
    quantity: number,
    modifiers: ModifierOption[],
    note: string
  ) => void;
  dict: Dictionary;
  language: Language;
  currency: Currency;
}

export function ModifierModal({
  item,
  onClose,
  onConfirm,
  dict,
  language,
  currency,
}: ModifierModalProps) {
  const [sizeId, setSizeId] = useState<string>('size-m');
  const [iceSugarId, setIceSugarId] = useState<string>('ice-std');
  const [selectedAddons, setSelectedAddons] = useState<string[]>([]);
  const [selectedPrep, setSelectedPrep] = useState<string[]>([]);
  const [quantity, setQuantity] = useState<number>(1);
  const [note, setNote] = useState<string>('');

  useEffect(() => {
    if (item) {
      setSizeId('size-m');
      setIceSugarId('ice-std');
      setSelectedAddons([]);
      setSelectedPrep(item.allowKitchenModifiers ? ['prep-warm'] : []);
      setQuantity(1);
      setNote('');
    }
  }, [item]);

  if (!item) return null;

  const chosenModifiers: ModifierOption[] = [];
  if (item.allowDrinkModifiers) {
    const size = DRINK_SIZE_MODIFIERS.find((m) => m.id === sizeId);
    if (size && size.id !== 'size-m') chosenModifiers.push(size);

    const ice = DRINK_ICE_SUGAR_MODIFIERS.find((m) => m.id === iceSugarId);
    if (ice && ice.id !== 'ice-std') chosenModifiers.push(ice);

    for (const id of selectedAddons) {
      const addon = DRINK_ADDON_MODIFIERS.find((m) => m.id === id);
      if (addon) chosenModifiers.push(addon);
    }
  }

  if (item.allowKitchenModifiers) {
    for (const id of selectedPrep) {
      const prep = KITCHEN_PREP_MODIFIERS.find((m) => m.id === id);
      if (prep) chosenModifiers.push(prep);
    }
  }

  const unitPrice = computeUnitPrice(item.priceVnd, chosenModifiers);
  const lineTotal = unitPrice * quantity;

  const toggleMulti = (id: string, list: string[], setter: (next: string[]) => void) => {
    if (list.includes(id)) {
      setter(list.filter((x) => x !== id));
    } else {
      setter([...list, id]);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={dict.modifierModal.title}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
          boxShadow: 'var(--shadow-modal)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header with item thumbnail */}
        <div
          className="flex items-start justify-between gap-3 border-b p-4"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center gap-3">
            <img
              src={item.image}
              alt={item.name[language]}
              className="h-16 w-16 shrink-0 rounded-xl object-cover"
            />
            <div>
              <div className="flex items-center gap-2">
                <span
                  className="rounded px-1.5 py-0.5 font-mono-num text-[10px] font-bold"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    color: 'var(--text-muted)',
                  }}
                >
                  {item.sku}
                </span>
                <span
                  className="font-mono-num text-xs font-semibold"
                  style={{ color: 'var(--accent-amber)' }}
                >
                  {formatMoney(item.priceVnd, currency, language)}
                </span>
              </div>
              <h3 className="mt-1 text-base font-bold leading-snug">{item.name[language]}</h3>
              <p className="mt-0.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
                {item.description[language]}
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
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Modifier Groups */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {item.allowDrinkModifiers && (
            <>
              {/* Cup Size */}
              <div>
                <div className="mb-2 text-xs font-bold tracking-wider uppercase" style={{ color: 'var(--text-secondary)' }}>
                  {dict.modifierModal.sizeGroup}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {DRINK_SIZE_MODIFIERS.map((opt) => {
                    const active = sizeId === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setSizeId(opt.id)}
                        className="flex cursor-pointer items-center justify-between rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition-all"
                        style={{
                          backgroundColor: active ? 'var(--accent-amber-soft)' : 'var(--bg-elevated)',
                          borderColor: active ? 'var(--accent-amber)' : 'var(--border-subtle)',
                          color: active ? 'var(--accent-amber)' : 'var(--text-primary)',
                        }}
                      >
                        <span>{opt.label[language]}</span>
                        <span className="font-mono-num text-[11px]">
                          {opt.priceDeltaVnd > 0
                            ? `+${formatMoney(opt.priceDeltaVnd, currency, language)}`
                            : '0'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Ice & Sugar */}
              <div>
                <div className="mb-2 text-xs font-bold tracking-wider uppercase" style={{ color: 'var(--text-secondary)' }}>
                  {dict.modifierModal.iceSugarGroup}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {DRINK_ICE_SUGAR_MODIFIERS.map((opt) => {
                    const active = iceSugarId === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setIceSugarId(opt.id)}
                        className="flex cursor-pointer items-center justify-between rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-all"
                        style={{
                          backgroundColor: active ? 'var(--accent-amber-soft)' : 'var(--bg-elevated)',
                          borderColor: active ? 'var(--accent-amber)' : 'var(--border-subtle)',
                          color: active ? 'var(--accent-amber)' : 'var(--text-primary)',
                        }}
                      >
                        <span>{opt.label[language]}</span>
                        {active && <Check className="h-3.5 w-3.5 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Add-ons */}
              <div>
                <div className="mb-2 text-xs font-bold tracking-wider uppercase" style={{ color: 'var(--text-secondary)' }}>
                  {dict.modifierModal.addonGroup}
                </div>
                <div className="space-y-1.5">
                  {DRINK_ADDON_MODIFIERS.map((opt) => {
                    const active = selectedAddons.includes(opt.id);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => toggleMulti(opt.id, selectedAddons, setSelectedAddons)}
                        className="flex w-full cursor-pointer items-center justify-between rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition-all"
                        style={{
                          backgroundColor: active ? 'var(--accent-amber-soft)' : 'var(--bg-elevated)',
                          borderColor: active ? 'var(--accent-amber)' : 'var(--border-subtle)',
                          color: active ? 'var(--accent-amber)' : 'var(--text-primary)',
                        }}
                      >
                        <span className="flex items-center gap-2">
                          <span
                            className="flex h-4 w-4 items-center justify-center rounded border"
                            style={{
                              borderColor: active ? 'var(--accent-amber)' : 'var(--border-strong)',
                              backgroundColor: active ? 'var(--accent-amber)' : 'transparent',
                              color: 'var(--accent-amber-ink)',
                            }}
                          >
                            {active && <Check className="h-3 w-3" />}
                          </span>
                          <span>{opt.label[language]}</span>
                        </span>
                        <span className="font-mono-num">
                          +{formatMoney(opt.priceDeltaVnd, currency, language)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {item.allowKitchenModifiers && (
            <div>
              <div className="mb-2 text-xs font-bold tracking-wider uppercase" style={{ color: 'var(--text-secondary)' }}>
                {dict.modifierModal.prepGroup}
              </div>
              <div className="space-y-1.5">
                {KITCHEN_PREP_MODIFIERS.map((opt) => {
                  const active = selectedPrep.includes(opt.id);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => toggleMulti(opt.id, selectedPrep, setSelectedPrep)}
                      className="flex w-full cursor-pointer items-center justify-between rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition-all"
                      style={{
                        backgroundColor: active ? 'var(--accent-amber-soft)' : 'var(--bg-elevated)',
                        borderColor: active ? 'var(--accent-amber)' : 'var(--border-subtle)',
                        color: active ? 'var(--accent-amber)' : 'var(--text-primary)',
                      }}
                    >
                      <span className="flex items-center gap-2">
                        <span
                          className="flex h-4 w-4 items-center justify-center rounded border"
                          style={{
                            borderColor: active ? 'var(--accent-amber)' : 'var(--border-strong)',
                            backgroundColor: active ? 'var(--accent-amber)' : 'transparent',
                            color: 'var(--accent-amber-ink)',
                          }}
                        >
                          {active && <Check className="h-3 w-3" />}
                        </span>
                        <span>{opt.label[language]}</span>
                      </span>
                      <span className="font-mono-num">
                        {opt.priceDeltaVnd > 0
                          ? `+${formatMoney(opt.priceDeltaVnd, currency, language)}`
                          : 'Free'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Special Note */}
          <div>
            <label
              htmlFor="modifier-note-input"
              className="mb-1.5 block text-xs font-bold tracking-wider uppercase"
              style={{ color: 'var(--text-secondary)' }}
            >
              {dict.modifierModal.noteLabel}
            </label>
            <input
              id="modifier-note-input"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={dict.modifierModal.notePlaceholder}
              className="w-full rounded-xl border px-3 py-2 text-xs outline-none"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
          </div>
        </div>

        {/* Footer Confirm */}
        <div
          className="flex items-center justify-between gap-3 border-t p-4"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div
            className="flex items-center gap-2 rounded-xl border p-1"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg transition-colors hover:opacity-80"
              style={{ backgroundColor: 'var(--bg-surface)' }}
              aria-label="Decrease quantity"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <span className="w-7 text-center font-mono-num text-sm font-bold">{quantity}</span>
            <button
              type="button"
              onClick={() => setQuantity((q) => q + 1)}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg transition-colors hover:opacity-80"
              style={{ backgroundColor: 'var(--bg-surface)' }}
              aria-label="Increase quantity"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            type="button"
            data-testid="confirm-modifier-add"
            onClick={() => {
              onConfirm(item, quantity, chosenModifiers, note);
              onClose();
            }}
            className="flex flex-1 cursor-pointer items-center justify-between rounded-xl px-4 py-2.5 text-sm font-bold transition-transform active:scale-[0.99]"
            style={{
              backgroundColor: 'var(--accent-amber)',
              color: 'var(--accent-amber-ink)',
            }}
          >
            <span>{dict.modifierModal.addToOrder}</span>
            <span className="font-mono-num">
              {formatMoney(lineTotal, currency, language)}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
