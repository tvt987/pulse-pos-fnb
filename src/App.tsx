import { useEffect, useState } from 'react';
import { CheckCircle2, Info, X } from 'lucide-react';
import type { MenuItem, PaidOrderRecord, PaymentMethod } from './types/pos';
import { I18N } from './data/i18n';
import { usePulseStore } from './state/usePulseStore';
import { TopBar } from './components/TopBar';
import { PosWorkspace } from './components/PosWorkspace';
import { KdsWorkspace } from './components/KdsWorkspace';
import { AnalyticsWorkspace } from './components/AnalyticsWorkspace';
import { CommandPalette } from './components/CommandPalette';
import { ModifierModal } from './components/ModifierModal';
import { SplitBillModal } from './components/SplitBillModal';
import { PaymentModal } from './components/PaymentModal';
import { ThermalReceiptModal } from './components/ThermalReceiptModal';
import { TableQrSimulatorModal } from './components/TableQrSimulatorModal';

export default function App() {
  const store = usePulseStore();
  const dict = I18N[store.language];

  const [cmdOpen, setCmdOpen] = useState(false);
  const [tableQrOpen, setTableQrOpen] = useState(false);
  const [modifierItem, setModifierItem] = useState<MenuItem | null>(null);
  const [splitOpen, setSplitOpen] = useState(false);
  const [paymentState, setPaymentState] = useState<{
    open: boolean;
    orderCode: string;
  }>({ open: false, orderCode: '' });
  const [receiptOrder, setReceiptOrder] = useState<PaidOrderRecord | null>(null);

  // Global Cmd+K / Ctrl+K shortcut for Quick Item Search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleFireAndPay = () => {
    const orderCode = store.fireActiveTableToKds();
    if (!orderCode) return;
    setPaymentState({ open: true, orderCode });
  };

  const handleConfirmPayment = (
    method: PaymentMethod,
    amountTenderedVnd: number,
    orderMemo: string
  ) => {
    const settled = store.settleActiveOrder(method, amountTenderedVnd, orderMemo);
    setPaymentState({ open: false, orderCode: '' });
    if (settled) {
      setReceiptOrder(settled);
    }
  };

  return (
    <div className="flex min-h-screen flex-col">
      <TopBar
        dict={dict}
        language={store.language}
        onLanguageChange={store.setLanguage}
        currency={store.currency}
        onCurrencyChange={store.setCurrency}
        theme={store.theme}
        onThemeChange={store.setTheme}
        activeBranchId={store.activeBranchId}
        onBranchChange={store.switchBranch}
        activeWorkspace={store.activeWorkspace}
        onWorkspaceChange={store.setActiveWorkspace}
        activeTableCount={store.activeTableCount}
        kdsActiveCount={store.kdsTelemetry.activeCount}
        lowStockCount={store.lowStockAlerts.length}
        nowMs={store.nowMs}
        onOpenCommandPalette={() => setCmdOpen(true)}
        onOpenTableQr={() => setTableQrOpen(true)}
      />

      {/* Main Sunlit Roastery Workspace Container */}
      <main className="mx-auto w-full max-w-[1600px] flex-1 px-3 py-5 sm:px-5">
        {store.activeWorkspace === 'pos' && (
          <PosWorkspace
            dict={dict}
            language={store.language}
            currency={store.currency}
            tables={store.currentState.tables}
            selectedTable={store.selectedTable}
            pricing={store.selectedTablePricing}
            onSelectTable={store.setSelectedTableId}
            onQuickAdd={(item) => store.addItemToTable(item, 1)}
            onOpenModifierModal={(item) => setModifierItem(item)}
            onChangeQuantity={store.changeLineQuantity}
            onClearTicket={store.clearActiveTicket}
            onApplyPromo={store.setActivePromoCode}
            onToggleVat={store.toggleActiveVat}
            onOpenSplitBill={() => setSplitOpen(true)}
            onOpenTableQr={() => setTableQrOpen(true)}
            onFireKdsOnly={() => {
              store.fireActiveTableToKds();
            }}
            onFireAndPay={handleFireAndPay}
          />
        )}

        {store.activeWorkspace === 'kds' && (
          <KdsWorkspace
            dict={dict}
            language={store.language}
            tickets={store.currentState.kdsTickets}
            telemetry={store.kdsTelemetry}
            nowMs={store.nowMs}
            onAdvanceTicket={store.advanceKdsStatus}
            onToggleItem={store.toggleKdsTicketItem}
            onSimulateDelivery={store.simulateIncomingDelivery}
            onOpenTableQr={() => setTableQrOpen(true)}
          />
        )}

        {store.activeWorkspace === 'analytics' && (
          <AnalyticsWorkspace
            dict={dict}
            language={store.language}
            currency={store.currency}
            branch={store.currentBranch}
            analytics={store.analytics}
            inventory={store.currentState.inventory}
            purchaseOrder={store.purchaseOrder}
            paidOrders={store.currentState.paidOrders}
            lastSavedAtMs={store.lastSavedAtMs}
            onRestock={store.restockIngredient}
            onRestockAllLow={store.restockAllLowStock}
            onResetShift={store.resetShiftDemo}
            onInspectReceipt={(order) => setReceiptOrder(order)}
          />
        )}
      </main>

      {/* Industrial Attribution Footer */}
      <footer
        className="mt-auto border-t py-3.5"
        style={{
          borderColor: 'var(--border-subtle)',
          backgroundColor: 'var(--bg-surface)',
        }}
      >
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-2 px-3 text-[11px] sm:px-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold" style={{ color: 'var(--text-primary)' }}>
              {dict.footer.attribution}
            </span>
            <span className="hidden sm:inline" style={{ color: 'var(--text-muted)' }}>
              ·
            </span>
            <span className="font-mono-num" style={{ color: 'var(--text-muted)' }}>
              {dict.footer.stack}
            </span>
          </div>
          <div
            className="flex items-center gap-1.5 font-mono-num font-semibold"
            style={{ color: 'var(--accent-emerald)' }}
          >
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: 'var(--accent-emerald)' }}
            />
            <span>{dict.footer.status}</span>
          </div>
        </div>
      </footer>

      {/* Modals */}
      <CommandPalette
        open={cmdOpen}
        onClose={() => setCmdOpen(false)}
        dict={dict}
        language={store.language}
        currency={store.currency}
        tables={store.currentState.tables}
        onQuickAddItem={(item) => store.addItemToTable(item, 1)}
        onSelectTable={store.setSelectedTableId}
        onSelectWorkspace={store.setActiveWorkspace}
      />

      <TableQrSimulatorModal
        open={tableQrOpen}
        onClose={() => setTableQrOpen(false)}
        branch={store.currentBranch}
        tables={store.currentState.tables}
        initialTableId={store.selectedTable.id}
        dict={dict}
        language={store.language}
        currency={store.currency}
        onSubmitOrder={store.submitTableQrOrder}
        onJumpToKds={() => store.setActiveWorkspace('kds')}
      />

      <ModifierModal
        item={modifierItem}
        onClose={() => setModifierItem(null)}
        onConfirm={(item, qty, mods, note) =>
          store.addItemToTable(item, qty, mods, note)
        }
        dict={dict}
        language={store.language}
        currency={store.currency}
      />

      <SplitBillModal
        open={splitOpen}
        onClose={() => setSplitOpen(false)}
        lines={store.selectedTable.lines}
        grandTotalVnd={store.selectedTablePricing.grandTotalVnd}
        promoCode={store.selectedTable.promoCode}
        vatEnabled={store.selectedTable.vatEnabled}
        dict={dict}
        language={store.language}
        currency={store.currency}
      />

      <PaymentModal
        open={paymentState.open}
        onClose={() => setPaymentState({ open: false, orderCode: '' })}
        orderCode={paymentState.orderCode}
        tableCode={store.selectedTable.code}
        tableLabel={store.selectedTable.label[store.language]}
        grandTotalVnd={store.selectedTablePricing.grandTotalVnd}
        branch={store.currentBranch}
        dict={dict}
        language={store.language}
        currency={store.currency}
        onConfirmPayment={handleConfirmPayment}
      />

      <ThermalReceiptModal
        order={receiptOrder}
        branch={store.currentBranch}
        dict={dict}
        language={store.language}
        currency={store.currency}
        onClose={() => setReceiptOrder(null)}
      />

      {/* Toast Notification */}
      {store.toast && (
        <div
          role="status"
          className="fixed right-4 bottom-4 z-50 flex max-w-sm items-start gap-2.5 rounded-2xl border-2 px-4 py-3"
          style={{
            backgroundColor: 'var(--bg-surface)',
            boxShadow: 'var(--shadow-modal)',
            borderColor:
              store.toast.tone === 'emerald'
                ? 'var(--accent-emerald)'
                : store.toast.tone === 'sky'
                  ? 'var(--accent-sky)'
                  : 'var(--accent-amber)',
          }}
        >
          {store.toast.tone === 'emerald' ? (
            <CheckCircle2
              className="mt-0.5 h-4 w-4 shrink-0"
              style={{ color: 'var(--accent-emerald)' }}
            />
          ) : (
            <Info
              className="mt-0.5 h-4 w-4 shrink-0"
              style={{
                color:
                  store.toast.tone === 'sky'
                    ? 'var(--accent-sky)'
                    : 'var(--accent-amber)',
              }}
            />
          )}
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold">{store.toast.title}</div>
            {store.toast.detail && (
              <div className="mt-0.5 text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                {store.toast.detail}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => store.setToast(null)}
            className="cursor-pointer opacity-60 hover:opacity-100"
            aria-label="Dismiss notification"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
