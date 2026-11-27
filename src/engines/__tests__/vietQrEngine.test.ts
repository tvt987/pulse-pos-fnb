import { describe, expect, it } from 'vitest';
import {
  buildAutoFillOrderMemo,
  buildEmvcoVietQrString,
  buildLiveVietQrImageUrl,
  computeCrc16Ccitt,
  generateScannableQrMatrix,
  qrMatrixToSvgPath,
  sanitizeOrderMemo,
  TECHCOMBANK_VIETQR_CONFIG,
  verifyEmvcoCrc,
} from '../vietQrEngine';

describe('vietQrEngine', () => {
  it('computes standard EMVCo CRC-16/CCITT-FALSE and detects tampered payloads', () => {
    const sample = '123456789';
    // Canonical CRC-16/CCITT-FALSE check vector for ASCII "123456789" is 0x29B1
    expect(computeCrc16Ccitt(sample)).toBe('29B1');

    const emv = buildEmvcoVietQrString({
      bankBin: TECHCOMBANK_VIETQR_CONFIG.bankBin,
      accountNo: TECHCOMBANK_VIETQR_CONFIG.accountNo,
      amountVnd: 185000,
      memo: 'PULSEPOS Q1NH POS1049 T01',
    });
    expect(verifyEmvcoCrc(emv)).toBe(true);
    expect(verifyEmvcoCrc(`${emv.slice(0, -1)}0`.replace(/00$/, 'FF'))).toBe(false);
  });

  it('encodes real Techcombank NAPAS 247 EMVCo TLV payload with amount and Tag 62-08 memo', () => {
    const payload = buildEmvcoVietQrString({
      bankBin: '970407',
      accountNo: '19077742964012',
      amountVnd: 256000,
      memo: 'PULSEPOS Q1NH POS1050 T02',
    });

    expect(payload.startsWith('000201010212')).toBe(true);
    expect(payload).toContain('0010A000000727');
    expect(payload).toContain('0006970407');
    expect(payload).toContain('011419077742964012');
    expect(payload).toContain('0208QRIBFTTA');
    expect(payload).toContain('5303704');
    expect(payload).toContain('5406256000');
    expect(payload).toContain('5802VN');
    expect(payload).toContain('0825PULSEPOS Q1NH POS1050 T02');
    expect(verifyEmvcoCrc(payload)).toBe(true);
  });

  it('switches EMVCo initiation tag cleanly between static (11) and dynamic (12)', () => {
    const staticQr = buildEmvcoVietQrString({
      bankBin: '970407',
      accountNo: '19077742964012',
      amountVnd: 0,
    });
    expect(staticQr.startsWith('000201010211')).toBe(true);
    expect(staticQr).not.toContain('540');
    expect(verifyEmvcoCrc(staticQr)).toBe(true);
  });

  it('sanitizes Vietnamese accented text into clean banking-safe ASCII order memos', () => {
    expect(sanitizeOrderMemo('Đơn Bàn 05 - Nguyễn Huệ!')).toBe('DON BAN 05 - NGUYEN HUE');
    expect(buildAutoFillOrderMemo('Q1-NH', 'POS-1049', 'T01')).toBe('PULSEPOS Q1NH POS1049 T01');
  });

  it('builds official Live Techcombank VietQR image URL with encoded amount, memo, and beneficiary', () => {
    const url = buildLiveVietQrImageUrl({
      bankBin: '970407',
      accountNo: '19077742964012',
      accountName: 'TRUONG VAN TINH',
      amountVnd: 320000,
      memo: 'PULSEPOS Q1NH POS1055 T03',
    });

    expect(url).toContain('https://img.vietqr.io/image/970407-19077742964012-compact2.png?');
    expect(url).toContain('amount=320000');
    expect(url).toContain('addInfo=PULSEPOS+Q1NH+POS1055+T03');
    expect(url).toContain('accountName=TRUONG+VAN+TINH');
  });

  it('generates real scannable ISO-18004 QR boolean matrix and SVG path offline', () => {
    const payload = buildEmvcoVietQrString({
      bankBin: '970407',
      accountNo: '19077742964012',
      amountVnd: 145000,
      memo: 'PULSEPOS TEST',
    });

    const matrix = generateScannableQrMatrix(payload);
    expect(matrix.length).toBeGreaterThanOrEqual(29);
    expect(matrix.length).toBe(matrix[0].length);
    // Standard ISO-18004 7x7 top-left finder pattern verification
    expect(matrix[0][0]).toBe(true);
    expect(matrix[3][3]).toBe(true);
    expect(matrix[1][1]).toBe(false);

    const pathD = qrMatrixToSvgPath(matrix, 2);
    expect(pathD.startsWith('M2,2h1v1h-1z')).toBe(true);
  });
});
