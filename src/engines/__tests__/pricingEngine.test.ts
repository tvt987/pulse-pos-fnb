import { describe, expect, it } from 'vitest';
import {
  calculateTicketPricing,
  computeUnitPrice,
  createOrderLine,
  formatCompactMoney,
  formatMoney,
  updateOrderLineQuantity,
} from '../pricingEngine';
import {
  DRINK_ADDON_MODIFIERS,
  DRINK_SIZE_MODIFIERS,
  MENU_MAP,
} from '../../data/menu';

describe('pricingEngine', () => {
  it('computes unit price accurately with stacked beverage modifiers (Size L + Oat Milk + Extra Shot)', () => {
    const sizeL = DRINK_SIZE_MODIFIERS.find((m) => m.id === 'size-l')!;
    const oat = DRINK_ADDON_MODIFIERS.find((m) => m.id === 'addon-oat')!;
    const extraShot = DRINK_ADDON_MODIFIERS.find((m) => m.id === 'addon-shot')!;

    const unit = computeUnitPrice(68000, [sizeL, oat, extraShot]);
    expect(unit).toBe(68000 + 10000 + 12000 + 15000);
  });

  it('updates order line quantity and removes line when quantity drops to zero', () => {
    const flatWhite = MENU_MAP['item-flat-white'];
    const line = createOrderLine(flatWhite, 2, [], 'Less foam', 'line-1');
    expect(line.lineTotalVnd).toBe(136000);

    const increased = updateOrderLineQuantity(line, 3);
    expect(increased?.lineTotalVnd).toBe(204000);

    const removed = updateOrderLineQuantity(line, 0);
    expect(removed).toBeNull();
  });

  it('applies PULSE10 (-10%) promo code and calculates VAT 8% on discounted taxable amount', () => {
    const line = createOrderLine(MENU_MAP['item-salmon-tartine'], 1, [], '', 'l1'); // 165,000
    const summary = calculateTicketPricing([line], 'pulse10', true);

    expect(summary.subtotalVnd).toBe(165000);
    expect(summary.discountVnd).toBe(16500);
    expect(summary.taxableAmountVnd).toBe(148500);
    expect(summary.vatVnd).toBe(Math.round(148500 * 0.08));
    expect(summary.grandTotalVnd).toBe(148500 + Math.round(148500 * 0.08));
    expect(summary.appliedPromo?.code).toBe('PULSE10');
  });

  it('enforces minimum subtotal on MORNING20K and applies 20,000 VND once threshold is met', () => {
    const smallLine = createOrderLine(MENU_MAP['item-croissant'], 1, [], '', 'l-small'); // 58,000
    const failed = calculateTicketPricing([smallLine], 'MORNING20K', true);
    expect(failed.discountVnd).toBe(0);
    expect(failed.promoError).toBe('min-spend');

    const biggerLine = createOrderLine(MENU_MAP['item-croissant'], 2, [], '', 'l-big'); // 116,000
    const passed = calculateTicketPricing([biggerLine], 'MORNING20K', false);
    expect(passed.discountVnd).toBe(20000);
    expect(passed.vatVnd).toBe(0);
    expect(passed.grandTotalVnd).toBe(96000);
  });

  it('returns invalid error when unrecognized promo code is supplied', () => {
    const line = createOrderLine(MENU_MAP['item-dirty-matcha'], 2, [], '', 'l-inv');
    const summary = calculateTicketPricing([line], 'FREEDRINK99', true);
    expect(summary.appliedPromo).toBeNull();
    expect(summary.promoError).toBe('invalid');
    expect(summary.discountVnd).toBe(0);
  });

  it('toggles VAT 8% off cleanly with zero tax charge', () => {
    const line = createOrderLine(MENU_MAP['item-bistro-platter'], 1, [], '', 'l-novat'); // 195,000
    const withVat = calculateTicketPricing([line], '', true);
    const withoutVat = calculateTicketPricing([line], '', false);

    expect(withVat.vatVnd).toBe(15600);
    expect(withVat.grandTotalVnd).toBe(210600);
    expect(withoutVat.vatVnd).toBe(0);
    expect(withoutVat.grandTotalVnd).toBe(195000);
  });

  it('formats currencies cleanly across VND, USD, and compact notation', () => {
    expect(formatMoney(185000, 'VND')).toBe('185.000₫');
    expect(formatMoney(250000, 'USD')).toBe('$10.00');
    expect(formatCompactMoney(2450000, 'VND')).toBe('2.5M');
    expect(formatCompactMoney(75000, 'VND')).toBe('75K');
    expect(formatCompactMoney(250000, 'USD')).toBe('$10.0');
  });
});
