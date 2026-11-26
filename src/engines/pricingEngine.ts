import type {
  Currency,
  Language,
  MenuItem,
  ModifierOption,
  OrderLine,
  PromoCode,
  TicketPricingSummary,
} from '../types/pos';
import { PROMO_CODES } from '../data/menu';

export const USD_EXCHANGE_RATE = 25000;
export const VAT_RATE = 0.08;

export function computeUnitPrice(basePriceVnd: number, modifiers: ModifierOption[]): number {
  const delta = modifiers.reduce((sum, mod) => sum + mod.priceDeltaVnd, 0);
  return Math.max(0, Math.round(basePriceVnd + delta));
}

export function createOrderLine(
  item: MenuItem,
  quantity: number,
  modifiers: ModifierOption[] = [],
  note = '',
  customLineId?: string
): OrderLine {
  const safeQty = Math.max(1, Math.floor(quantity));
  const unitPriceVnd = computeUnitPrice(item.priceVnd, modifiers);
  const modKey = modifiers
    .map((m) => m.id)
    .sort()
    .join('+');
  const trimmedNote = note.trim();
  const lineId =
    customLineId ??
    `${item.id}::${modKey}::${trimmedNote.toLowerCase()}::${Date.now().toString(36)}`;

  return {
    lineId,
    menuItemId: item.id,
    sku: item.sku,
    name: item.name,
    station: item.station,
    basePriceVnd: item.priceVnd,
    quantity: safeQty,
    modifiers,
    note: trimmedNote,
    unitPriceVnd,
    lineTotalVnd: unitPriceVnd * safeQty,
  };
}

export function getLineSignature(
  menuItemId: string,
  modifiers: ModifierOption[],
  note: string
): string {
  const modKey = modifiers
    .map((m) => m.id)
    .sort()
    .join('+');
  return `${menuItemId}::${modKey}::${note.trim().toLowerCase()}`;
}

export function updateOrderLineQuantity(line: OrderLine, nextQuantity: number): OrderLine | null {
  const safeQty = Math.floor(nextQuantity);
  if (safeQty <= 0) {
    return null;
  }
  return {
    ...line,
    quantity: safeQty,
    lineTotalVnd: line.unitPriceVnd * safeQty,
  };
}

export function resolvePromoCode(
  rawCode: string,
  subtotalVnd: number,
  catalog: PromoCode[] = PROMO_CODES
): { promo: PromoCode | null; discountVnd: number; error?: 'invalid' | 'min-spend' } {
  const normalized = rawCode.trim().toUpperCase();
  if (!normalized) {
    return { promo: null, discountVnd: 0 };
  }

  const matched = catalog.find((p) => p.code.toUpperCase() === normalized);
  if (!matched) {
    return { promo: null, discountVnd: 0, error: 'invalid' };
  }

  if (subtotalVnd < matched.minSubtotalVnd) {
    return { promo: null, discountVnd: 0, error: 'min-spend' };
  }

  const rawDiscount =
    matched.type === 'percent'
      ? Math.round((subtotalVnd * matched.value) / 100)
      : matched.value;

  const discountVnd = Math.min(subtotalVnd, Math.max(0, rawDiscount));
  return { promo: matched, discountVnd };
}

export function calculateTicketPricing(
  lines: OrderLine[],
  promoCode: string,
  vatEnabled: boolean,
  catalog: PromoCode[] = PROMO_CODES
): TicketPricingSummary {
  const subtotalVnd = lines.reduce((sum, line) => sum + line.unitPriceVnd * line.quantity, 0);
  const itemCount = lines.reduce((sum, line) => sum + line.quantity, 0);

  const { promo, discountVnd, error } = resolvePromoCode(promoCode, subtotalVnd, catalog);
  const taxableAmountVnd = Math.max(0, subtotalVnd - discountVnd);
  const vatVnd = vatEnabled ? Math.round(taxableAmountVnd * VAT_RATE) : 0;
  const grandTotalVnd = taxableAmountVnd + vatVnd;

  return {
    subtotalVnd,
    discountVnd,
    appliedPromo: promo,
    promoError: error,
    taxableAmountVnd,
    vatEnabled,
    vatRate: VAT_RATE,
    vatVnd,
    grandTotalVnd,
    itemCount,
  };
}

export function formatMoney(
  amountVnd: number,
  currency: Currency,
  _lang: Language = 'vi'
): string {
  const sign = amountVnd < 0 ? '-' : '';
  const absVnd = Math.abs(amountVnd);

  if (currency === 'USD') {
    const usd = absVnd / USD_EXCHANGE_RATE;
    return `${sign}$${usd.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }

  const formatted = Math.round(absVnd)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${sign}${formatted}₫`;
}

export function formatCompactMoney(amountVnd: number, currency: Currency): string {
  const absVnd = Math.abs(amountVnd);
  const sign = amountVnd < 0 ? '-' : '';

  if (currency === 'USD') {
    const usd = absVnd / USD_EXCHANGE_RATE;
    if (usd >= 1000) {
      return `${sign}$${(usd / 1000).toFixed(1)}k`;
    }
    return `${sign}$${usd.toFixed(usd >= 100 ? 0 : 1)}`;
  }

  if (absVnd >= 1000000) {
    return `${sign}${(absVnd / 1000000).toFixed(1)}M`;
  }
  if (absVnd >= 1000) {
    return `${sign}${Math.round(absVnd / 1000)}K`;
  }
  return `${sign}${Math.round(absVnd)}₫`;
}
