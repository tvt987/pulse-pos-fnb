import { describe, expect, it } from 'vitest';
import {
  buildVietQrMatrix,
  buildVietQrPayload,
  calculateCashChange,
  calculateEqualSplit,
  calculateItemSplit,
  formatOrderCode,
  generateThermalReceiptText,
  suggestCashDenominations,
} from '../paymentEngine';
import { calculateTicketPricing, createOrderLine } from '../pricingEngine';
import { BRANCH_PROFILES } from '../../data/branches';
import { MENU_MAP } from '../../data/menu';

describe('paymentEngine', () => {
  it('computes exact cash change and flags shortfall when cash tendered is insufficient', () => {
    const paid = calculateCashChange(184000, 200000);
    expect(paid.valid).toBe(true);
    expect(paid.changeDueVnd).toBe(16000);
    expect(paid.shortfallVnd).toBe(0);

    const short = calculateCashChange(184000, 150000);
    expect(short.valid).toBe(false);
    expect(short.changeDueVnd).toBe(0);
    expect(short.shortfallVnd).toBe(34000);
  });

  it('suggests exact amount plus clean upward Vietnamese currency bills', () => {
    const suggestions = suggestCashDenominations(143000);
    expect(suggestions[0]).toBe(143000);
    expect(suggestions).toContain(150000);
    expect(suggestions).toContain(200000);
    expect(suggestions.every((val, i, arr) => i === 0 || val > arr[i - 1])).toBe(true);
  });

  it('splits bill equally across 2 to 6 guests with 100% exact total reconciliation', () => {
    for (const guests of [2, 3, 4, 5, 6]) {
      const total = 277560;
      const shares = calculateEqualSplit(total, guests);
      expect(shares).toHaveLength(guests);
      const sum = shares.reduce((acc, s) => acc + s.amountVnd, 0);
      expect(sum).toBe(total);
      expect(shares[0].amountVnd).toBeGreaterThanOrEqual(shares[1].amountVnd);
    }
  });

  it('splits bill by assigned items across checks A/B/C and reconciles promo + VAT exactly', () => {
    const l1 = createOrderLine(MENU_MAP['item-salmon-tartine'], 1, [], '', 'a1');
    const l2 = createOrderLine(MENU_MAP['item-dirty-matcha'], 2, [], '', 'b1');
    const l3 = createOrderLine(MENU_MAP['item-pain-suisse'], 1, [], '', 'c1');

    const lines = [l1, l2, l3];
    const overall = calculateTicketPricing(lines, 'PULSE10', true);
    const groups = calculateItemSplit(lines, { a1: 'A', b1: 'B', c1: 'C' }, 'PULSE10', true);

    const sumSplit = groups.reduce((acc, g) => acc + g.totalVnd, 0);
    expect(sumSplit).toBe(overall.grandTotalVnd);
    expect(groups.find((g) => g.group === 'A')?.lines).toHaveLength(1);
    expect(groups.find((g) => g.group === 'B')?.lines).toHaveLength(1);
    expect(groups.find((g) => g.group === 'C')?.lines).toHaveLength(1);
  });

  it('formats POS-XXXX order codes cleanly', () => {
    expect(formatOrderCode(7)).toBe('POS-0007');
    expect(formatOrderCode(1049)).toBe('POS-1049');
  });

  it('generates deterministic 25x25 VietQR matrix with finder squares and distinct payloads', () => {
    const branch = BRANCH_PROFILES['q1-nguyenhue'];
    const p1 = buildVietQrPayload(branch, 'POS-1051', 215000);
    const p2 = buildVietQrPayload(branch, 'POS-1052', 215000);

    const m1 = buildVietQrMatrix(p1, 25);
    const m1Repeat = buildVietQrMatrix(p1, 25);
    const m2 = buildVietQrMatrix(p2, 25);

    expect(m1).toHaveLength(25);
    expect(m1[0]).toHaveLength(25);
    // Top-left finder square border & center must be true
    expect(m1[0][0]).toBe(true);
    expect(m1[3][3]).toBe(true);
    expect(m1[1][1]).toBe(false);
    // Deterministic for same payload, unique for different order code
    expect(m1).toEqual(m1Repeat);
    expect(m1).not.toEqual(m2);
  });

  it('exports 80mm thermal receipt text with UTF-8 BOM, order code, and payment summary', () => {
    const branch = BRANCH_PROFILES['q1-nguyenhue'];
    const line = createOrderLine(MENU_MAP['item-flat-white'], 2, [], 'No sugar', 'r1');
    const pricing = calculateTicketPricing([line], 'PULSE10', true);

    const text = generateThermalReceiptText(
      {
        orderCode: 'POS-1099',
        branchId: branch.id,
        tableId: 'T01',
        tableLabel: { vi: 'Bàn 01', en: 'Table 01' },
        channel: 'dine-in',
        cashierName: branch.cashierName,
        paidAtMs: Date.UTC(2026, 10, 26, 3, 15, 0),
        hourBucket: 10,
        lines: [line],
        pricing,
        paymentMethod: 'cash',
        amountTenderedVnd: 200000,
        changeDueVnd: 200000 - pricing.grandTotalVnd,
        prepDurationSeconds: 180,
        slaMet: true,
      },
      branch,
      'VND',
      'vi'
    );

    expect(text.startsWith('\uFEFF')).toBe(true);
    expect(text).toContain('POS-1099');
    expect(text).toContain('PULSE10');
    expect(text).toContain('VAT (8%)');
    expect(text).toContain('CASH');
  });
});
