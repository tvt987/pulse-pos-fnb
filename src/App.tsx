import { lazy, Suspense, useEffect, useState } from 'react';
import { CheckCircle2, Info, X } from 'lucide-react';
import type { MenuItem, PaidOrderRecord, PaymentMethod } from './types/pos';
import { I18N } from './data/i18n';
import { usePulseStore } from './state/usePulseStore';
import { TopBar } from './components/TopBar';
import {
  StudioShortcutLegend,
  type StudioShortcutItem,
} from './components/StudioShortcutLegend';
import {
  dispatchWave9StageControl,
  extractShortcutEventLike,
  resolveStudioShortcut,
} from './engines/wave9Studio';

// Code-split 60fps Three.js 3D Roastery Twin, workspaces, labs, and modals into dedicated async chunks
const RoasteryFloor3DStage = lazy(() =>
  import('./components/RoasteryFloor3DStage').then((m) => ({
    default: m.RoasteryFloor3DStage,
  }))
);
const PosWorkspace = lazy(() =>
  import('./components/PosWorkspace').then((m) => ({
    default: m.PosWorkspace,
  }))
);
const KdsWorkspace = lazy(() =>
  import('./components/KdsWorkspace').then((m) => ({ default: m.KdsWorkspace }))
);
const AnalyticsWorkspace = lazy(() =>
  import('./components/AnalyticsWorkspace').then((m) => ({
    default: m.AnalyticsWorkspace,
  }))
);
const MenuEngineeringLab = lazy(() =>
  import('./components/MenuEngineeringLab').then((m) => ({
    default: m.MenuEngineeringLab,
  }))
);
const KitchenQueueLab = lazy(() =>
  import('./components/KitchenQueueLab').then((m) => ({
    default: m.KitchenQueueLab,
  }))
);
const CommandPalette = lazy(() =>
  import('./components/CommandPalette').then((m) => ({ default: m.CommandPalette }))
);
const ModifierModal = lazy(() =>
  import('./components/ModifierModal').then((m) => ({ default: m.ModifierModal }))
);
const SplitBillModal = lazy(() =>
  import('./components/SplitBillModal').then((m) => ({ default: m.SplitBillModal }))
);
const PaymentModal = lazy(() =>
  import('./components/PaymentModal').then((m) => ({ default: m.PaymentModal }))
);
const FloorplanDesignerModal = lazy(() =>
  import('./components/FloorplanDesignerModal').then((m) => ({
    default: m.FloorplanDesignerModal,
  }))
);
const ThermalReceiptModal = lazy(() =>
  import('./components/ThermalReceiptModal').then((m) => ({
    default: m.ThermalReceiptModal,
  }))
);
const TableQrSimulatorModal = lazy(() =>
  import('./components/TableQrSimulatorModal').then((m) => ({
    default: m.TableQrSimulatorModal,
  }))
);

function RoasteryStageSkeleton() {
  return (
    <div
      className="pulse-panel flex min-h-[520px] items-center justify-center rounded-2xl p-8 font-mono-num text-xs font-bold"
      style={{
        backgroundColor: 'var(--bg-elevated)',
        color: 'var(--text-muted)',
      }}
    >
      Initializing 60fps Sunlit 3D Specialty Roastery Twin...
    </div>
  );
}

function WorkspaceSkeleton() {
  return (
    <div
      className="pulse-panel flex min-h-[360px] items-center justify-center rounded-2xl p-8 text-xs font-bold"
      style={{ color: 'var(--text-muted)' }}
    >
      Loading workspace module...
    </div>
  );
}

const PULSE_WORKSPACES = ['pos', 'kds', 'analytics', 'menu-lab', 'queue-lab'] as const;

const PULSE_SHORTCUT_ITEMS: readonly StudioShortcutItem[] = [
  { keys: '1-5', labelEn: 'Switch Workspaces', labelVi: 'Chuyển không gian làm việc' },
  { keys: 'Space', labelEn: 'Play / Pause 3D Floor', labelVi: 'Chạy / Tạm dừng Sàn 3D' },
  { keys: 'R', labelEn: 'Reset 3D Camera', labelVi: 'Đặt lại góc nhìn 3D' },
  { keys: 'L', labelEn: 'Toggle EN / VI', labelVi: 'Đổi ngôn ngữ EN / VI' },
  { keys: 'Ctrl+K', labelEn: 'Quick Command Palette', labelVi: 'Tìm kiếm nhanh lệnh/món' },
  { keys: '?', labelEn: 'Shortcut Legend', labelVi: 'Bảng phím tắt' },
];

export default function App() {
  const store = usePulseStore();
  const dict = I18N[store.language];

  const [cmdOpen, setCmdOpen] = useState(false);
  const [shortcutHelpOpen, setShortcutHelpOpen] = useState(false);
  const [tableQrOpen, setTableQrOpen] = useState(false);
  const [floorplanOpen, setFloorplanOpen] = useState(false);
  const [modifierItem, setModifierItem] = useState<MenuItem | null>(null);
  const [splitOpen, setSplitOpen] = useState(false);
  const [paymentState, setPaymentState] = useState<{
    open: boolean;
    orderCode: string;
  }>({ open: false, orderCode: '' });
  const [receiptOrder, setReceiptOrder] = useState<PaidOrderRecord | null>(null);

  // Sync HTML lang attribute with live EN/VI store state
  useEffect(() => {
    document.documentElement.lang = store.language;
  }, [store.language]);

  // Global Studio Keyboard Shortcuts (preserves Cmd+K / Ctrl+K palette)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
        return;
      }
      if (cmdOpen || floorplanOpen || tableQrOpen || splitOpen || paymentState.open || Boolean(modifierItem) || Boolean(receiptOrder)) {
        return;
      }
      const action = resolveStudioShortcut(
        extractShortcutEventLike(e),
        PULSE_WORKSPACES.length,
        shortcutHelpOpen
      );
      if (!action) return;
      if (action.type === 'toggle-pause') {
        e.preventDefault();
        dispatchWave9StageControl('toggle-pause');
      } else if (action.type === 'reset-camera') {
        dispatchWave9StageControl('reset-camera');
      } else if (action.type === 'toggle-lang') {
        store.setLanguage(store.language === 'en' ? 'vi' : 'en');
      } else if (action.type === 'toggle-help') {
        e.preventDefault();
        setShortcutHelpOpen((prev) => !prev);
      } else if (action.type === 'close-help') {
        setShortcutHelpOpen(false);
      } else if (action.type === 'section') {
        const ws = PULSE_WORKSPACES[action.index - 1];
        if (ws) store.setActiveWorkspace(ws);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    cmdOpen,
    floorplanOpen,
    tableQrOpen,
    splitOpen,
    paymentState.open,
    modifierItem,
    receiptOrder,
    shortcutHelpOpen,
    store,
  ]);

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

  const handleOpenPairedKdsTab = () => {
    const targetWorkspace = store.activeWorkspace === 'kds' ? 'pos' : 'kds';
    const url = new URL(window.location.href);
    url.searchParams.set('workspace', targetWorkspace);
    window.open(url.toString(), '_blank', 'noopener');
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
        connectedTabs={store.connectedTabs}
        lastSyncLatencyMs={store.lastSyncLatencyMs}
        nowMs={store.nowMs}
        onOpenCommandPalette={() => setCmdOpen(true)}
        onOpenTableQr={() => setTableQrOpen(true)}
        onOpenPairedKdsTab={handleOpenPairedKdsTab}
      />

      {/* Main Sunlit Roastery Workspace Container */}
      <main className="mx-auto w-full max-w-[1600px] flex-1 px-3 py-4 sm:px-5">
        {store.activeWorkspace === 'pos' && (
          <div className="space-y-5">
            <Suspense fallback={<RoasteryStageSkeleton />}>
              <RoasteryFloor3DStage
                language={store.language}
                currency={store.currency}
                theme={store.theme}
                tables={store.currentState.tables}
                kdsTickets={store.currentState.kdsTickets}
                inventory={store.currentState.inventory}
                selectedTableId={store.selectedTable.id}
                nowMs={store.nowMs}
                connectedTabs={store.connectedTabs}
                onSelectTable={store.setSelectedTableId}
                onFireQuickOrder={store.fireQuickOrderFromRoastery}
                onTriggerRushBurst={store.triggerRushHourOrderBurst}
                onBumpNextKds={store.bumpNextKdsPassTicket}
                onRestockPastry={() => store.restockIngredient('ing-croissant')}
              />
            </Suspense>

            <div className="cv-auto-section">
              <Suspense fallback={<WorkspaceSkeleton />}>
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
                  onOpenFloorplanDesigner={() => setFloorplanOpen(true)}
                  onFireKdsOnly={() => {
                    store.fireActiveTableToKds();
                  }}
                  onFireAndPay={handleFireAndPay}
                />
              </Suspense>
            </div>
          </div>
        )}

        {store.activeWorkspace === 'kds' && (
          <Suspense fallback={<WorkspaceSkeleton />}>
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
          </Suspense>
        )}

        {store.activeWorkspace === 'analytics' && (
          <Suspense fallback={<WorkspaceSkeleton />}>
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
          </Suspense>
        )}

        {store.activeWorkspace === 'menu-lab' && (
          <Suspense fallback={<WorkspaceSkeleton />}>
            <MenuEngineeringLab
              language={store.language}
              currency={store.currency}
              branch={store.currentBranch}
              paidOrders={store.currentState.paidOrders}
            />
          </Suspense>
        )}

        {store.activeWorkspace === 'queue-lab' && (
          <Suspense fallback={<WorkspaceSkeleton />}>
            <KitchenQueueLab
              language={store.language}
              currency={store.currency}
              branch={store.currentBranch}
              avgTicketVnd={store.analytics.avgTicketVnd}
            />
          </Suspense>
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

      {/* Code-Split Lazy Modals (loaded strictly on demand to keep initial entry JS < 130 kB) */}
      {cmdOpen && (
        <Suspense fallback={null}>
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
        </Suspense>
      )}

      {modifierItem && (
        <Suspense fallback={null}>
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
        </Suspense>
      )}

      {splitOpen && (
        <Suspense fallback={null}>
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
        </Suspense>
      )}

      {floorplanOpen && (
        <Suspense fallback={null}>
          <FloorplanDesignerModal
            open={floorplanOpen}
            onClose={() => setFloorplanOpen(false)}
            tables={store.currentState.tables}
            dict={dict}
            language={store.language}
            onAddTable={store.addTableToFloorplan}
            onUpdateTable={store.updateTableInFloorplan}
            onReorderTable={store.reorderTableInFloorplan}
            onRemoveTable={store.removeTableFromFloorplan}
          />
        </Suspense>
      )}

      {tableQrOpen && (
        <Suspense fallback={null}>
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
        </Suspense>
      )}

      {paymentState.open && (
        <Suspense fallback={null}>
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
        </Suspense>
      )}

      {receiptOrder && (
        <Suspense fallback={null}>
          <ThermalReceiptModal
            order={receiptOrder}
            branch={store.currentBranch}
            dict={dict}
            language={store.language}
            currency={store.currency}
            onClose={() => setReceiptOrder(null)}
          />
        </Suspense>
      )}

      {/* Toast Notification */}
      <StudioShortcutLegend
        language={store.language}
        open={shortcutHelpOpen}
        onToggle={() => setShortcutHelpOpen((prev) => !prev)}
        onClose={() => setShortcutHelpOpen(false)}
        items={PULSE_SHORTCUT_ITEMS}
      />

      {store.toast && (
        <div
          role="status"
          data-testid="live-toast"
          className="fixed right-4 bottom-4 z-50 flex max-w-sm items-start gap-2.5 rounded-2xl border-2 px-4 py-3"
          style={{
            backgroundColor: 'var(--bg-surface)',
            boxShadow: 'var(--shadow-modal)',
            borderColor:
              store.toast.tone === 'emerald'
                ? 'var(--accent-emerald)'
                : store.toast.tone === 'rose'
                  ? 'var(--accent-rose)'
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
                  store.toast.tone === 'rose'
                    ? 'var(--accent-rose)'
                    : store.toast.tone === 'sky'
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
