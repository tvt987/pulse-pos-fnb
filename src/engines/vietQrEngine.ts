import QRCode from 'qrcode';

export interface TechcombankVietQrConfig {
  bankCode: string;
  bankBin: string;
  bankName: string;
  accountNo: string;
  accountName: string;
}

export const TECHCOMBANK_VIETQR_CONFIG: TechcombankVietQrConfig = {
  bankCode: 'TCB',
  bankBin: '970407',
  bankName: 'Techcombank',
  accountNo: '19077742964012',
  accountName: 'TRUONG VAN TINH',
};

function tlv(tag: string, value: string): string {
  const len = value.length.toString().padStart(2, '0');
  return `${tag}${len}${value}`;
}

/**
 * Strips Vietnamese diacritics and unsafe characters so banking apps
 * parse Tag 62-08 transfer memos cleanly across NAPAS 247 rails.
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

/**
 * Standard EMVCo CRC-16/CCITT-FALSE (Polynomial 0x1021, Init 0xFFFF, no reflection).
 */
export function computeCrc16Ccitt(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= (payload.charCodeAt(i) & 0xff) << 8;
    for (let bit = 0; bit < 8; bit++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export function verifyEmvcoCrc(emvPayload: string): boolean {
  if (emvPayload.length < 12) return false;
  const body = emvPayload.slice(0, -4);
  const checksum = emvPayload.slice(-4).toUpperCase();
  if (!body.endsWith('6304')) return false;
  return computeCrc16Ccitt(body) === checksum;
}

export interface EmvcoVietQrParams {
  bankBin?: string;
  accountNo?: string;
  amountVnd?: number;
  memo?: string;
}

/**
 * Builds a real, scannable NAPAS 247 / VietQR EMVCo Merchant-Presented QR payload
 * compatible with all Vietnamese banking apps (Techcombank, VCB, MB, MoMo, ZaloPay).
 */
export function buildEmvcoVietQrString(params: EmvcoVietQrParams): string {
  const bankBin = (params.bankBin ?? TECHCOMBANK_VIETQR_CONFIG.bankBin).replace(/\D/g, '');
  const accountNo = (params.accountNo ?? TECHCOMBANK_VIETQR_CONFIG.accountNo).trim();
  const safeAmount = Math.max(0, Math.round(params.amountVnd ?? 0));
  const cleanMemo = params.memo ? sanitizeOrderMemo(params.memo, 45) : '';

  const beneficiaryOrg = tlv('00', bankBin) + tlv('01', accountNo);
  const merchantAccountInfo =
    tlv('00', 'A000000727') + tlv('01', beneficiaryOrg) + tlv('02', 'QRIBFTTA');

  let body = '';
  body += tlv('00', '01'); // Payload Format Indicator
  body += tlv('01', safeAmount > 0 ? '12' : '11'); // 12 = Dynamic QR, 11 = Static QR
  body += tlv('38', merchantAccountInfo); // VietQR NAPAS 247 Consumer Account Info
  body += tlv('53', '704'); // ISO 4217 Currency: VND
  if (safeAmount > 0) {
    body += tlv('54', String(safeAmount));
  }
  body += tlv('58', 'VN'); // Country Code
  if (cleanMemo.length > 0) {
    body += tlv('62', tlv('08', cleanMemo)); // Purpose of Transaction / Order Memo
  }
  body += '6304'; // CRC Tag + Length

  const crc = computeCrc16Ccitt(body);
  return `${body}${crc}`;
}

export interface LiveVietQrUrlParams {
  bankBin?: string;
  accountNo?: string;
  accountName?: string;
  amountVnd?: number;
  memo?: string;
  template?: 'compact2' | 'compact' | 'qr_only';
}

export function buildLiveVietQrImageUrl(params: LiveVietQrUrlParams): string {
  const bankBin = (params.bankBin ?? TECHCOMBANK_VIETQR_CONFIG.bankBin).replace(/\D/g, '');
  const accountNo = encodeURIComponent(
    (params.accountNo ?? TECHCOMBANK_VIETQR_CONFIG.accountNo).trim()
  );
  const template = params.template ?? 'compact2';
  const query = new URLSearchParams();

  const safeAmount = Math.max(0, Math.round(params.amountVnd ?? 0));
  if (safeAmount > 0) {
    query.set('amount', String(safeAmount));
  }
  const cleanMemo = params.memo ? sanitizeOrderMemo(params.memo, 45) : '';
  if (cleanMemo) {
    query.set('addInfo', cleanMemo);
  }
  const cleanName = (params.accountName ?? TECHCOMBANK_VIETQR_CONFIG.accountName).trim();
  if (cleanName) {
    query.set('accountName', cleanName);
  }

  return `https://img.vietqr.io/image/${bankBin}-${accountNo}-${template}.png?${query.toString()}`;
}

/**
 * Synchronously encodes any string (EMVCo VietQR payload or Table Order URL)
 * into a genuine ISO/IEC 18004 scannable QR code boolean matrix.
 */
export function generateScannableQrMatrix(payload: string): boolean[][] {
  const safeInput = payload.trim().length > 0 ? payload : 'PULSEPOS';
  const qr = QRCode.create(safeInput, { errorCorrectionLevel: 'M' });
  const size = qr.modules.size;
  const data = qr.modules.data;
  const matrix: boolean[][] = [];

  for (let r = 0; r < size; r++) {
    const row: boolean[] = [];
    for (let c = 0; c < size; c++) {
      row.push(Boolean(data[r * size + c]));
    }
    matrix.push(row);
  }

  return matrix;
}

/**
 * Converts a QR boolean matrix into a single crisp SVG path string with quiet zone offset.
 */
export function qrMatrixToSvgPath(matrix: boolean[][], quietZone = 2): string {
  const parts: string[] = [];
  for (let r = 0; r < matrix.length; r++) {
    const row = matrix[r];
    for (let c = 0; c < row.length; c++) {
      if (row[c]) {
        parts.push(`M${c + quietZone},${r + quietZone}h1v1h-1z`);
      }
    }
  }
  return parts.join('');
}
