/**
 * Pure NAPAS 247 / VietQR order memo normalization helpers.
 * Kept dependency-free so core POS store never pulls the `qrcode` encoder into the initial entry chunk.
 */

export function sanitizeOrderMemo(raw: string, maxLength = 45): string {
  const stripped = raw
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();

  return stripped.slice(0, maxLength).trim();
}

export function buildAutoFillOrderMemo(
  branchShortCode: string,
  orderCode: string,
  tableCode: string
): string {
  const cleanBranch = branchShortCode.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  const cleanOrder = orderCode.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  const cleanTable = tableCode.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  return sanitizeOrderMemo(`PULSEPOS ${cleanBranch} ${cleanOrder} ${cleanTable}`, 45);
}
