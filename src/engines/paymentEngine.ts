import type {
  BranchProfile,
  Currency,
  Language,
  OrderLine,
  PaidOrderRecord,
} from '../types/pos';
import { calculateTicketPricing, formatMoney } from './pricingEngine';

export interface CashChangeResult {
  valid: boolean;
  tenderedVnd: number;
  changeDueVnd: number;
  shortfallVnd: number;
}

export function calculateCashChange(totalVnd: number, tenderedVnd: number): CashChangeResult {
  const safeTotal = Math.max(0, Math.round(totalVnd));
  const safeTendered = Math.max(0, Math.round(tenderedVnd));

  if (safeTendered < safeTotal) {
    return {
      valid: false,
      tenderedVnd: safeTendered,
      changeDueVnd: 0,
      shortfallVnd: safeTotal - safeTendered,
    };
  }

  return {
    valid: true,
    tenderedVnd: safeTendered,
    changeDueVnd: safeTendered - safeTotal,
    shortfallVnd: 0,
  };
}

export function suggestCashDenominations(totalVnd: number): number[] {
  const safeTotal = Math.max(0, Math.round(totalVnd));
  if (safeTotal === 0) return [0];

  const candidates = new Set<number>([safeTotal]);
  const roundSteps = [10000, 50000, 100000, 200000, 500000];

  for (const step of roundSteps) {
    const rounded = Math.ceil(safeTotal / step) * step;
    if (rounded >= safeTotal) {
      candidates.add(rounded);
    }
  }

  const fixedNotes = [100000, 200000, 500000, 1000000];
  for (const note of fixedNotes) {
    if (note >= safeTotal) {
      candidates.add(note);
    }
  }

  return Array.from(candidates)
    .sort((a, b) => a - b)
    .slice(0, 5);
}

export interface EqualSplitShare {
  guestIndex: number;
  amountVnd: number;
}

export function calculateEqualSplit(totalVnd: number, guestCount: number): EqualSplitShare[] {
  const clampedGuests = Math.min(6, Math.max(2, Math.floor(guestCount)));
  const safeTotal = Math.max(0, Math.round(totalVnd));

  // Round base share down to nearest 1,000₫ for clean VND cash handling when total >= guests * 1000
  const useThousandStep = safeTotal >= clampedGuests * 1000;
  const baseShare = useThousandStep
    ? Math.floor(safeTotal / clampedGuests / 1000) * 1000
    : Math.floor(safeTotal / clampedGuests);
  const remainder = safeTotal - baseShare * clampedGuests;

  return Array.from({ length: clampedGuests }, (_, idx) => ({
    guestIndex: idx + 1,
    amountVnd: idx === 0 ? baseShare + remainder : baseShare,
  }));
}

export type SplitGroupKey = 'A' | 'B' | 'C';

export interface SplitGroupSummary {
  group: SplitGroupKey;
  lines: OrderLine[];
  subtotalVnd: number;
  discountVnd: number;
  vatVnd: number;
  totalVnd: number;
}

export function calculateItemSplit(
  lines: OrderLine[],
  assignments: Record<string, SplitGroupKey>,
  promoCode: string,
  vatEnabled: boolean
): SplitGroupSummary[] {
  const overall = calculateTicketPricing(lines, promoCode, vatEnabled);
  const groups: SplitGroupKey[] = ['A', 'B', 'C'];

  const buckets: Record<SplitGroupKey, OrderLine[]> = { A: [], B: [], C: [] };
  for (const line of lines) {
    const target = assignments[line.lineId] ?? 'A';
    buckets[target].push(line);
  }

  const rawSummaries = groups.map((group) => {
    const groupLines = buckets[group];
    const subtotalVnd = groupLines.reduce((sum, l) => sum + l.lineTotalVnd, 0);
    const ratio = overall.subtotalVnd > 0 ? subtotalVnd / overall.subtotalVnd : 0;
    const discountVnd = Math.round(overall.discountVnd * ratio);
    const vatVnd = Math.round(overall.vatVnd * ratio);
    const totalVnd = Math.max(0, subtotalVnd - discountVnd + vatVnd);
    return { group, lines: groupLines, subtotalVnd, discountVnd, vatVnd, totalVnd };
  });

  // Reconcile rounding drift on first non-empty group so sum of split checks equals overall grandTotalVnd exactly
  const nonEmpty = rawSummaries.filter((g) => g.lines.length > 0);
  if (nonEmpty.length > 0) {
    const sumTotals = nonEmpty.reduce((sum, g) => sum + g.totalVnd, 0);
    const drift = overall.grandTotalVnd - sumTotals;
    if (drift !== 0) {
      nonEmpty[0].totalVnd += drift;
    }
  }

  return rawSummaries;
}

export function formatOrderCode(sequence: number): string {
  const padded = Math.max(1, Math.floor(sequence)).toString().padStart(4, '0');
  return `POS-${padded}`;
}

export function buildVietQrPayload(
  branch: BranchProfile,
  orderCode: string,
  amountVnd: number
): string {
  return `VIETQR|${branch.bankCode}|${branch.bankAccountNo}|${Math.round(amountVnd)}|${orderCode}`;
}

/**
 * Generates a deterministic scannable-style QR code boolean matrix (25x25)
 * with proper 3 corner finder patterns, timing strips, alignment marker, and
 * hash-seeded data modules unique to every VietQR transfer payload.
 */
export function buildVietQrMatrix(payload: string, size = 25): boolean[][] {
  const grid: (boolean | null)[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => null)
  );

  const placeFinder = (top: number, left: number) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const rr = top + r;
        const cc = left + c;
        if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
        if (r === -1 || r === 7 || c === -1 || c === 7) {
          grid[rr][cc] = false;
        } else if (
          r === 0 ||
          r === 6 ||
          c === 0 ||
          c === 6 ||
          (r >= 2 && r <= 4 && c >= 2 && c <= 4)
        ) {
          grid[rr][cc] = true;
        } else {
          grid[rr][cc] = false;
        }
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    grid[6][i] = i % 2 === 0;
    grid[i][6] = i % 2 === 0;
  }

  // Alignment marker near bottom-right
  const alignCenter = size - 7;
  for (let r = -2; r <= 2; r++) {
    for (let c = -2; c <= 2; c++) {
      const rr = alignCenter + r;
      const cc = alignCenter + c;
      if (rr >= 0 && rr < size && cc >= 0 && cc < size && grid[rr][cc] === null) {
        const dist = Math.max(Math.abs(r), Math.abs(c));
        grid[rr][cc] = dist === 0 || dist === 2;
      }
    }
  }

  // FNV-1a 32-bit seed from payload + xorshift PRNG for deterministic unique data bits
  let hash = 0x811c9dc5;
  for (let i = 0; i < payload.length; i++) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  let state = (hash >>> 0) || 0x9e3779b9;

  const nextBit = (): boolean => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return ((state >>> 0) & 1) === 1;
  };

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (grid[r][c] === null) {
        grid[r][c] = nextBit();
      }
    }
  }

  return grid.map((row) => row.map((cell) => Boolean(cell)));
}

export function generateThermalReceiptText(
  order: PaidOrderRecord,
  branch: BranchProfile,
  currency: Currency,
  lang: Language
): string {
  const hr = '------------------------------------------';
  const dateStr = new Date(order.paidAtMs).toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-US');
  const padLine = (left: string, right: string) => {
    const maxW = 42;
    const space = Math.max(1, maxW - left.length - right.length);
    return `${left}${' '.repeat(space)}${right}`;
  };

  const linesOut: string[] = [
    '         PULSEPOS & CLOUD F&B             ',
    `       ${branch.name[lang].toUpperCase()}`,
    branch.address,
    `Tel: ${branch.phone} | MST: ${branch.taxId}`,
    hr,
    padLine(lang === 'vi' ? 'So HD:' : 'Receipt:', order.orderCode),
    padLine(lang === 'vi' ? 'Thoi gian:' : 'Time:', dateStr),
    padLine(lang === 'vi' ? 'Ban / Kenh:' : 'Table:', order.tableLabel[lang]),
    padLine(lang === 'vi' ? 'Thu ngan:' : 'Cashier:', order.cashierName),
    hr,
  ];

  for (const item of order.lines) {
    linesOut.push(
      padLine(
        `${item.quantity}x ${item.name[lang].slice(0, 24)}`,
        formatMoney(item.lineTotalVnd, currency, lang)
      )
    );
    if (item.modifiers.length > 0) {
      linesOut.push(`   + ${item.modifiers.map((m) => m.label[lang]).join(', ')}`);
    }
    if (item.note) {
      linesOut.push(`   Note: ${item.note}`);
    }
  }

  linesOut.push(hr);
  linesOut.push(
    padLine(
      lang === 'vi' ? 'Tam tinh:' : 'Subtotal:',
      formatMoney(order.pricing.subtotalVnd, currency, lang)
    )
  );
  if (order.pricing.discountVnd > 0) {
    linesOut.push(
      padLine(
        `${lang === 'vi' ? 'Giam gia' : 'Discount'} (${order.pricing.appliedPromo?.code ?? ''}):`,
        `-${formatMoney(order.pricing.discountVnd, currency, lang)}`
      )
    );
  }
  if (order.pricing.vatEnabled) {
    linesOut.push(
      padLine('VAT (8%):', formatMoney(order.pricing.vatVnd, currency, lang))
    );
  }
  linesOut.push(hr);
  linesOut.push(
    padLine(
      lang === 'vi' ? 'TONG CONG:' : 'GRAND TOTAL:',
      formatMoney(order.pricing.grandTotalVnd, currency, lang)
    )
  );
  linesOut.push(
    padLine(
      lang === 'vi' ? 'Thanh toan:' : 'Tender:',
      order.paymentMethod.toUpperCase()
    )
  );
  if (order.paymentMethod === 'cash') {
    linesOut.push(
      padLine(
        lang === 'vi' ? 'Khach dua:' : 'Received:',
        formatMoney(order.amountTenderedVnd, currency, lang)
      )
    );
    linesOut.push(
      padLine(
        lang === 'vi' ? 'Tien thoi:' : 'Change:',
        formatMoney(order.changeDueVnd, currency, lang)
      )
    );
  }
  linesOut.push(hr);
  linesOut.push(`VietQR: ${branch.bankName} (${branch.bankBin})`);
  linesOut.push(`STK: ${branch.bankAccountNo} - ${branch.bankAccountName}`);
  if (order.orderMemo) {
    linesOut.push(`Memo: ${order.orderMemo}`);
  }
  linesOut.push(hr);
  linesOut.push(
    lang === 'vi'
      ? '   Cam on quy khach - Hen gap lai!        '
      : '    Thank you for visiting PulsePOS!      '
  );
  linesOut.push('  Wi-Fi: PulseRoasters_5G / specialtycoffee');
  return `\uFEFF${linesOut.join('\n')}\n`;
}
