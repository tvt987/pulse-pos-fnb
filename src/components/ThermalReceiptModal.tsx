import { useMemo } from 'react';
import { CheckCircle2, Download, Printer, X } from 'lucide-react';
import type {
  BranchProfile,
  Currency,
  Language,
  PaidOrderRecord,
} from '../types/pos';
import type { Dictionary } from '../data/i18n';
import { generateThermalReceiptText } from '../engines/paymentEngine';
import {
  buildAutoFillOrderMemo,
  buildEmvcoVietQrString,
} from '../engines/vietQrEngine';
import { formatMoney } from '../engines/pricingEngine';
import { QrCodeSvg } from './QrCodeSvg';

interface ThermalReceiptModalProps {
  order: PaidOrderRecord | null;
  branch: BranchProfile;
  dict: Dictionary;
  language: Language;
  currency: Currency;
  onClose: () => void;
}

export function ThermalReceiptModal({
  order,
  branch,
  dict,
  language,
  currency,
  onClose,
}: ThermalReceiptModalProps) {
  const receiptMemo = useMemo(() => {
    if (!order) return '';
    return (
      order.orderMemo ||
      buildAutoFillOrderMemo(branch.shortCode, order.orderCode, order.tableId)
    );
  }, [order, branch.shortCode]);

  const emvcoQrPayload = useMemo(() => {
    if (!order) return '';
    return buildEmvcoVietQrString({
      bankBin: branch.bankBin,
      accountNo: branch.bankAccountNo,
      amountVnd: order.pricing.grandTotalVnd,
      memo: receiptMemo,
    });
  }, [order, branch.bankBin, branch.bankAccountNo, receiptMemo]);

  if (!order) return null;

  const formattedTime = new Date(order.paidAtMs).toLocaleString(
    language === 'vi' ? 'vi-VN' : 'en-US',
    {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }
  );

  const handlePrintThermal = () => {
    document.documentElement.setAttribute('data-print-mode', 'thermal');
    window.print();
  };

  const handleDownloadTxt = () => {
    const content = generateThermalReceiptText(order, branch, currency, language);
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `PulsePOS_${order.orderCode}_80mm.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#231915]/55 p-3 backdrop-blur-[3px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={dict.receiptModal.title}
    >
      <div
        className="flex max-h-[94vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
          boxShadow: 'var(--shadow-modal)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Header */}
        <div
          className="flex items-center justify-between border-b px-4 py-3"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4" style={{ color: 'var(--accent-emerald)' }} />
            <h3 className="text-sm font-bold">{dict.receiptModal.title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border"
            style={{
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
            aria-label="Close receipt"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Thermal 80mm Paper Preview */}
        <div
          className="flex-1 overflow-y-auto px-5 py-6"
          style={{ backgroundColor: 'var(--bg-inset)' }}
        >
          <div
            id="thermal-receipt-print-root"
            className="thermal-paper mx-auto max-w-[320px] px-5 py-5 font-mono-num text-[11px] leading-relaxed"
          >
            <div className="text-center">
              <div className="text-sm font-extrabold tracking-wider">PULSEPOS ROASTERS</div>
              <div className="text-[11px] font-bold">{branch.name[language].toUpperCase()}</div>
              <div className="mt-0.5 text-[10px] text-neutral-600">{branch.address}</div>
              <div className="text-[10px] text-neutral-600">
                Tel: {branch.phone} · MST: {branch.taxId}
              </div>
              <div className="mt-2 border-y border-dashed border-neutral-400 py-1 text-[10px] font-bold tracking-widest">
                {dict.receiptModal.printedCopy}
              </div>
            </div>

            <div className="mt-3 space-y-0.5 text-[10.5px]">
              <div className="flex justify-between">
                <span className="text-neutral-600">{dict.receiptModal.invoiceNo}:</span>
                <span className="font-bold">{order.orderCode}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-600">{dict.receiptModal.time}:</span>
                <span>{formattedTime}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-600">{dict.receiptModal.table}:</span>
                <span className="font-bold">{order.tableLabel[language]}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-600">{dict.receiptModal.cashier}:</span>
                <span>{order.cashierName}</span>
              </div>
            </div>

            <div className="my-2.5 border-t border-dashed border-neutral-400" />

            {/* Line Items */}
            <div className="space-y-2">
              {order.lines.map((line) => (
                <div key={line.lineId}>
                  <div className="flex items-start justify-between gap-2 font-semibold">
                    <span>
                      {line.quantity}x {line.name[language]}
                    </span>
                    <span className="shrink-0">
                      {formatMoney(line.lineTotalVnd, currency, language)}
                    </span>
                  </div>
                  {line.modifiers.length > 0 && (
                    <div className="pl-3 text-[10px] text-neutral-600">
                      + {line.modifiers.map((m) => m.label[language]).join(', ')}
                    </div>
                  )}
                  {line.note && (
                    <div className="pl-3 text-[10px] italic text-neutral-600">
                      * {line.note}
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="my-2.5 border-t border-dashed border-neutral-400" />

            {/* Pricing Totals */}
            <div className="space-y-1 text-[11px]">
              <div className="flex justify-between">
                <span>{dict.pos.subtotal}</span>
                <span>{formatMoney(order.pricing.subtotalVnd, currency, language)}</span>
              </div>
              {order.pricing.discountVnd > 0 && (
                <div className="flex justify-between text-neutral-700">
                  <span>
                    {dict.pos.discount} ({order.pricing.appliedPromo?.code})
                  </span>
                  <span>-{formatMoney(order.pricing.discountVnd, currency, language)}</span>
                </div>
              )}
              {order.pricing.vatEnabled && (
                <div className="flex justify-between">
                  <span>{dict.pos.vatLabel}</span>
                  <span>{formatMoney(order.pricing.vatVnd, currency, language)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-neutral-900 pt-1.5 text-xs font-extrabold">
                <span>{dict.pos.grandTotal.toUpperCase()}</span>
                <span>{formatMoney(order.pricing.grandTotalVnd, currency, language)}</span>
              </div>
              <div className="flex justify-between pt-1 text-[10.5px]">
                <span className="text-neutral-600">{dict.receiptModal.payment}:</span>
                <span className="font-bold uppercase">{order.paymentMethod}</span>
              </div>
              {order.paymentMethod === 'cash' && (
                <>
                  <div className="flex justify-between text-[10.5px]">
                    <span className="text-neutral-600">{dict.receiptModal.tendered}:</span>
                    <span>{formatMoney(order.amountTenderedVnd, currency, language)}</span>
                  </div>
                  <div className="flex justify-between text-[10.5px] font-bold">
                    <span>{dict.receiptModal.change}:</span>
                    <span>{formatMoney(order.changeDueVnd, currency, language)}</span>
                  </div>
                </>
              )}
            </div>

            {/* Footer Real EMVCo Techcombank VietQR + Auto-Fill Memo + Wi-Fi */}
            <div className="mt-4 flex flex-col items-center border-t border-dashed border-neutral-400 pt-3 text-center">
              <div className="text-[9.5px] font-bold tracking-wider uppercase text-neutral-700">
                {dict.receiptModal.vietQrLabel}
              </div>
              <div className="mt-1.5 rounded-md border border-neutral-300 bg-white p-1">
                <QrCodeSvg
                  value={emvcoQrPayload}
                  className="h-24 w-24"
                  bgColor="#ffffff"
                  fgColor="#14161a"
                  quietZone={1}
                  ariaLabel={`Receipt VietQR ${order.orderCode}`}
                />
              </div>
              <div className="mt-1.5 text-[9.5px] font-bold text-neutral-800">
                {branch.bankAccountNo} · {branch.bankAccountName}
              </div>
              <div className="text-[9px] text-neutral-600">Memo: {receiptMemo}</div>
              <div className="mt-2 text-[10.5px] font-bold">{dict.receiptModal.thankYou}</div>
              <div className="text-[9.5px] text-neutral-600">{dict.receiptModal.wifiLine}</div>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div
          className="space-y-2 border-t p-3.5"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              data-testid="print-thermal-btn"
              onClick={handlePrintThermal}
              className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-bold"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-strong)',
              }}
            >
              <Printer className="h-3.5 w-3.5" />
              <span>{dict.receiptModal.printBtn}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadTxt}
              className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-bold"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-strong)',
              }}
            >
              <Download className="h-3.5 w-3.5" />
              <span>{dict.receiptModal.downloadTxtBtn}</span>
            </button>
          </div>
          <button
            type="button"
            data-testid="receipt-done-btn"
            onClick={onClose}
            className="w-full cursor-pointer rounded-xl py-2.5 text-xs font-extrabold"
            style={{
              backgroundColor: 'var(--accent-emerald)',
              color: '#ffffff',
            }}
          >
            {dict.receiptModal.doneBtn}
          </button>
        </div>
      </div>
    </div>
  );
}
