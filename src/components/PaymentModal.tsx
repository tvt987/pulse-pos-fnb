import { useEffect, useMemo, useState } from 'react';
import {
  Banknote,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Globe,
  QrCode,
  ShieldCheck,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import type {
  BranchProfile,
  Currency,
  Language,
  PaymentMethod,
} from '../types/pos';
import type { Dictionary } from '../data/i18n';
import {
  calculateCashChange,
  suggestCashDenominations,
} from '../engines/paymentEngine';
import {
  buildAutoFillOrderMemo,
  buildEmvcoVietQrString,
  buildLiveVietQrImageUrl,
  sanitizeOrderMemo,
  verifyEmvcoCrc,
} from '../engines/vietQrEngine';
import { formatMoney } from '../engines/pricingEngine';
import { QrCodeSvg } from './QrCodeSvg';

interface PaymentModalProps {
  open: boolean;
  onClose: () => void;
  orderCode: string;
  tableCode: string;
  tableLabel: string;
  grandTotalVnd: number;
  branch: BranchProfile;
  dict: Dictionary;
  language: Language;
  currency: Currency;
  onConfirmPayment: (
    method: PaymentMethod,
    amountTenderedVnd: number,
    orderMemo: string
  ) => void;
}

export function PaymentModal({
  open,
  onClose,
  orderCode,
  tableCode,
  tableLabel,
  grandTotalVnd,
  branch,
  dict,
  language,
  currency,
  onConfirmPayment,
}: PaymentModalProps) {
  const [method, setMethod] = useState<PaymentMethod>('vietqr');
  const [qrMode, setQrMode] = useState<'offline' | 'live'>('offline');
  const [liveImgError, setLiveImgError] = useState<boolean>(false);
  const [orderMemo, setOrderMemo] = useState<string>('');
  const [cashTenderedVnd, setCashTenderedVnd] = useState<number>(grandTotalVnd);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      const suggestions = suggestCashDenominations(grandTotalVnd);
      setCashTenderedVnd(suggestions[Math.min(1, suggestions.length - 1)] ?? grandTotalVnd);
      setOrderMemo(buildAutoFillOrderMemo(branch.shortCode, orderCode, tableCode));
      setQrMode('offline');
      setLiveImgError(false);
      setCopiedField(null);
    }
  }, [open, grandTotalVnd, branch.shortCode, orderCode, tableCode]);

  const denominations = useMemo(
    () => suggestCashDenominations(grandTotalVnd),
    [grandTotalVnd]
  );

  const cashResult = useMemo(
    () => calculateCashChange(grandTotalVnd, cashTenderedVnd),
    [grandTotalVnd, cashTenderedVnd]
  );

  const effectiveMemo = useMemo(() => {
    const cleaned = sanitizeOrderMemo(orderMemo, 45);
    return cleaned || buildAutoFillOrderMemo(branch.shortCode, orderCode, tableCode);
  }, [orderMemo, branch.shortCode, orderCode, tableCode]);

  const emvcoPayload = useMemo(
    () =>
      buildEmvcoVietQrString({
        bankBin: branch.bankBin,
        accountNo: branch.bankAccountNo,
        amountVnd: grandTotalVnd,
        memo: effectiveMemo,
      }),
    [branch.bankBin, branch.bankAccountNo, grandTotalVnd, effectiveMemo]
  );

  const emvcoCrc = emvcoPayload.slice(-4);
  const emvcoValid = useMemo(() => verifyEmvcoCrc(emvcoPayload), [emvcoPayload]);

  const liveVietQrUrl = useMemo(
    () =>
      buildLiveVietQrImageUrl({
        bankBin: branch.bankBin,
        accountNo: branch.bankAccountNo,
        accountName: branch.bankAccountName,
        amountVnd: grandTotalVnd,
        memo: effectiveMemo,
        template: 'compact2',
      }),
    [branch.bankBin, branch.bankAccountNo, branch.bankAccountName, grandTotalVnd, effectiveMemo]
  );

  if (!open) return null;

  const copyText = (field: string, value: string) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(value).catch(() => {});
    }
    setCopiedField(field);
    window.setTimeout(() => setCopiedField(null), 1800);
  };

  const canConfirm = method !== 'cash' || cashResult.valid;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={dict.paymentModal.title}
    >
      <div
        className="flex max-h-[94vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
          boxShadow: 'var(--shadow-modal)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="flex items-start justify-between gap-3 border-b p-4"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div>
            <div className="flex items-center gap-2">
              <span
                className="rounded-md px-2 py-0.5 font-mono-num text-xs font-bold"
                style={{
                  backgroundColor: 'var(--accent-amber-soft)',
                  color: 'var(--accent-amber)',
                }}
              >
                {orderCode}
              </span>
              <span className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                {tableLabel}
              </span>
            </div>
            <h3 className="mt-1 text-base font-bold">{dict.paymentModal.title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border"
            style={{
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
            aria-label="Close payment"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Live KDS Synced Banner + Amount Due */}
        <div
          className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div>
            <div className="text-[11px] font-semibold uppercase" style={{ color: 'var(--text-muted)' }}>
              {dict.paymentModal.totalDue}
            </div>
            <div
              className="font-mono-num text-2xl font-extrabold tracking-tight"
              style={{ color: 'var(--accent-amber)' }}
            >
              {formatMoney(grandTotalVnd, currency, language)}
            </div>
          </div>
          <div
            className="flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold"
            style={{
              backgroundColor: 'var(--accent-emerald-soft)',
              borderColor: 'var(--accent-emerald)',
              color: 'var(--accent-emerald)',
            }}
          >
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            <span>{dict.paymentModal.kdsPushedNote}</span>
          </div>
        </div>

        {/* Method Tabs */}
        <div className="px-4 pt-3">
          <div
            className="grid grid-cols-3 gap-1 rounded-xl border p-1"
            style={{
              backgroundColor: 'var(--bg-inset)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            {(
              [
                { id: 'vietqr', label: dict.paymentModal.methods.vietqr, icon: QrCode },
                { id: 'cash', label: dict.paymentModal.methods.cash, icon: Banknote },
                { id: 'card', label: dict.paymentModal.methods.card, icon: CreditCard },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = method === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={`pay-tab-${tab.id}`}
                  onClick={() => setMethod(tab.id)}
                  className="flex cursor-pointer items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition-all"
                  style={{
                    backgroundColor: active ? 'var(--bg-surface)' : 'transparent',
                    color: active ? 'var(--accent-amber)' : 'var(--text-secondary)',
                    border: active
                      ? '1px solid var(--border-strong)'
                      : '1px solid transparent',
                  }}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4">
          {method === 'vietqr' && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-[224px_1fr]">
              {/* Real Offline EMVCo SVG / Live VietQR Card */}
              <div className="flex flex-col items-center rounded-2xl border bg-white p-3 text-[#11151b]">
                <div className="mb-2 flex w-full items-center justify-between text-[10px] font-extrabold tracking-wider">
                  <span className="text-[#c9192e]">VIETQR · NAPAS 247</span>
                  <span className="rounded bg-[#b91c1c] px-1.5 py-0.5 font-mono-num text-white">
                    {branch.bankCode} {branch.bankBin}
                  </span>
                </div>

                {/* Offline vs Live Mode Switcher */}
                <div className="mb-2 grid w-full grid-cols-2 gap-1 rounded-lg bg-slate-100 p-0.5 text-[10px] font-bold">
                  <button
                    type="button"
                    data-testid="qr-mode-offline"
                    onClick={() => setQrMode('offline')}
                    className={`flex cursor-pointer items-center justify-center gap-1 whitespace-nowrap rounded-md px-1.5 py-1 transition-all ${
                      qrMode === 'offline'
                        ? 'bg-slate-900 text-white shadow-sm'
                        : 'text-slate-600'
                    }`}
                  >
                    <WifiOff className="h-3 w-3 shrink-0" />
                    <span>{dict.paymentModal.qrModeOffline}</span>
                  </button>
                  <button
                    type="button"
                    data-testid="qr-mode-live"
                    onClick={() => {
                      setLiveImgError(false);
                      setQrMode('live');
                    }}
                    className={`flex cursor-pointer items-center justify-center gap-1 whitespace-nowrap rounded-md px-1.5 py-1 transition-all ${
                      qrMode === 'live'
                        ? 'bg-[#c9192e] text-white shadow-sm'
                        : 'text-slate-600'
                    }`}
                  >
                    <Globe className="h-3 w-3 shrink-0" />
                    <span>{dict.paymentModal.qrModeLive}</span>
                  </button>
                </div>

                {qrMode === 'live' && !liveImgError ? (
                  <img
                    src={liveVietQrUrl}
                    alt={`Live Techcombank VietQR ${orderCode}`}
                    onError={() => setLiveImgError(true)}
                    className="h-44 w-44 rounded-lg object-contain"
                  />
                ) : (
                  <QrCodeSvg
                    value={emvcoPayload}
                    className="h-44 w-44"
                    ariaLabel={`Offline EMVCo VietQR ${orderCode}`}
                  />
                )}

                {qrMode === 'live' && liveImgError && (
                  <div className="mt-1 text-center text-[9.5px] font-semibold text-amber-700">
                    {dict.paymentModal.qrLiveFallback}
                  </div>
                )}

                <div className="mt-2 flex w-full items-center justify-between border-t border-slate-200 pt-2 font-mono-num text-[10px] font-bold text-slate-700">
                  <span>{emvcoValid ? dict.paymentModal.emvcoVerified : 'EMVCo'}</span>
                  <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-emerald-700">
                    CRC {emvcoCrc}
                  </span>
                </div>
              </div>

              {/* Techcombank Settlement Details + Auto-Fill Order Memo */}
              <div className="flex flex-col justify-between space-y-3">
                <div>
                  <div className="text-sm font-bold">{dict.paymentModal.qrTitle}</div>
                  <p className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
                    {dict.paymentModal.qrScanHint}
                  </p>
                </div>

                <div
                  className="space-y-2 rounded-xl border p-3 text-xs"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span style={{ color: 'var(--text-muted)' }}>
                      {dict.paymentModal.bankLabel}
                    </span>
                    <span className="font-mono-num font-bold">
                      {branch.bankName} ({branch.bankCode} · {branch.bankBin})
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span style={{ color: 'var(--text-muted)' }}>
                      {dict.paymentModal.accountNoLabel}
                    </span>
                    <button
                      type="button"
                      onClick={() => copyText('acct', branch.bankAccountNo)}
                      className="flex cursor-pointer items-center gap-1.5 font-mono-num font-extrabold"
                    >
                      <span>{branch.bankAccountNo}</span>
                      {copiedField === 'acct' ? (
                        <Check className="h-3.5 w-3.5" style={{ color: 'var(--accent-emerald)' }} />
                      ) : (
                        <Copy className="h-3.5 w-3.5" style={{ color: 'var(--text-muted)' }} />
                      )}
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span style={{ color: 'var(--text-muted)' }}>
                      {dict.paymentModal.accountNameLabel}
                    </span>
                    <span className="font-mono-num font-extrabold">{branch.bankAccountName}</span>
                  </div>

                  {/* Editable Auto-Fill Order Memo */}
                  <div
                    className="space-y-1.5 border-t pt-2"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="vietqr-memo-input"
                        className="text-[11px] font-semibold"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        {dict.paymentModal.transferNoteLabel}
                      </label>
                      <button
                        type="button"
                        onClick={() => copyText('ref', effectiveMemo)}
                        className="flex cursor-pointer items-center gap-1 rounded px-1.5 py-0.5 text-[10.5px] font-bold"
                        style={{
                          backgroundColor: 'var(--accent-amber-soft)',
                          color: 'var(--accent-amber)',
                        }}
                      >
                        {copiedField === 'ref' ? (
                          <>
                            <Check className="h-3 w-3" />
                            <span>{dict.paymentModal.copied}</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            <span>{dict.paymentModal.copy}</span>
                          </>
                        )}
                      </button>
                    </div>
                    <input
                      id="vietqr-memo-input"
                      data-testid="vietqr-memo-input"
                      type="text"
                      maxLength={45}
                      value={orderMemo}
                      onChange={(e) => setOrderMemo(e.target.value)}
                      className="w-full rounded-lg border px-2.5 py-1.5 font-mono-num text-xs font-bold uppercase outline-none"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-strong)',
                        color: 'var(--accent-amber)',
                      }}
                    />
                    <div className="flex items-center justify-between gap-2 text-[10px]">
                      <span style={{ color: 'var(--text-muted)' }}>
                        {dict.paymentModal.autoFillHint}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyText('emv', emvcoPayload)}
                        className="shrink-0 cursor-pointer font-mono-num font-semibold underline"
                        style={{ color: 'var(--accent-sky)' }}
                      >
                        {copiedField === 'emv'
                          ? dict.paymentModal.copied
                          : dict.paymentModal.copyEmvco}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {method === 'cash' && (
            <div className="space-y-4">
              <div>
                <label
                  htmlFor="cash-tendered-input"
                  className="mb-1.5 block text-xs font-bold uppercase"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {dict.paymentModal.cashTendered} (VNĐ)
                </label>
                <input
                  id="cash-tendered-input"
                  type="number"
                  min={0}
                  step={1000}
                  value={cashTenderedVnd}
                  onChange={(e) => setCashTenderedVnd(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full rounded-xl border px-3.5 py-2.5 font-mono-num text-lg font-bold outline-none"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-strong)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>

              <div className="flex flex-wrap gap-2">
                {denominations.map((amt, idx) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setCashTenderedVnd(amt)}
                    className="cursor-pointer rounded-lg border px-3 py-1.5 font-mono-num text-xs font-bold transition-colors"
                    style={{
                      backgroundColor:
                        cashTenderedVnd === amt
                          ? 'var(--accent-amber-soft)'
                          : 'var(--bg-elevated)',
                      borderColor:
                        cashTenderedVnd === amt
                          ? 'var(--accent-amber)'
                          : 'var(--border-subtle)',
                      color:
                        cashTenderedVnd === amt
                          ? 'var(--accent-amber)'
                          : 'var(--text-primary)',
                    }}
                  >
                    {idx === 0
                      ? `${dict.paymentModal.exactAmount} (${formatMoney(amt, currency, language)})`
                      : formatMoney(amt, currency, language)}
                  </button>
                ))}
              </div>

              <div
                className="flex items-center justify-between rounded-xl border p-3.5"
                style={{
                  backgroundColor: cashResult.valid
                    ? 'var(--accent-emerald-soft)'
                    : 'var(--accent-rose-soft)',
                  borderColor: cashResult.valid
                    ? 'var(--accent-emerald)'
                    : 'var(--accent-rose)',
                }}
              >
                <span
                  className="text-xs font-bold"
                  style={{
                    color: cashResult.valid
                      ? 'var(--accent-emerald)'
                      : 'var(--accent-rose)',
                  }}
                >
                  {cashResult.valid
                    ? dict.paymentModal.changeDue
                    : dict.paymentModal.insufficientCash}
                </span>
                <span
                  className="font-mono-num text-lg font-extrabold"
                  style={{
                    color: cashResult.valid
                      ? 'var(--accent-emerald)'
                      : 'var(--accent-rose)',
                  }}
                >
                  {cashResult.valid
                    ? formatMoney(cashResult.changeDueVnd, currency, language)
                    : `-${formatMoney(cashResult.shortfallVnd, currency, language)}`}
                </span>
              </div>
            </div>
          )}

          {method === 'card' && (
            <div
              className="flex flex-col items-center rounded-2xl border p-6 text-center"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div
                className="flex h-14 w-14 items-center justify-center rounded-2xl border"
                style={{
                  backgroundColor: 'var(--accent-sky-soft)',
                  borderColor: 'var(--accent-sky)',
                  color: 'var(--accent-sky)',
                }}
              >
                <Wifi className="h-7 w-7 rotate-90" />
              </div>
              <h4 className="mt-3 text-sm font-bold">{dict.paymentModal.cardTitle}</h4>
              <p className="mt-1 max-w-sm text-xs" style={{ color: 'var(--text-secondary)' }}>
                {dict.paymentModal.cardSubtitle}
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2 font-mono-num text-[11px] font-bold">
                {['VISA', 'MASTERCARD', 'NAPAS CHIP', 'APPLE PAY'].map((net) => (
                  <span
                    key={net}
                    className="rounded-md border px-2.5 py-1"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-strong)',
                    }}
                  >
                    {net}
                  </span>
                ))}
              </div>
              <div
                className="mt-4 flex items-center gap-1.5 font-mono-num text-[11px] font-semibold"
                style={{ color: 'var(--accent-emerald)' }}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>{dict.paymentModal.cardTerminalReady}</span>
              </div>
            </div>
          )}
        </div>

        {/* Confirm Action */}
        <div
          className="border-t p-4"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <button
            type="button"
            data-testid="confirm-payment-btn"
            disabled={!canConfirm}
            onClick={() =>
              onConfirmPayment(
                method,
                method === 'cash' ? cashTenderedVnd : grandTotalVnd,
                effectiveMemo
              )
            }
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-extrabold transition-all disabled:cursor-not-allowed disabled:opacity-45"
            style={{
              backgroundColor: 'var(--accent-amber)',
              color: 'var(--accent-amber-ink)',
            }}
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>
              {method === 'cash'
                ? dict.paymentModal.confirmCash
                : method === 'vietqr'
                  ? dict.paymentModal.confirmQr
                  : dict.paymentModal.confirmCard}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
