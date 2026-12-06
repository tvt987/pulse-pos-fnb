import {
  lazy,
  startTransition,
  Suspense,
  useCallback,
  useDeferredValue,
  useEffect,
  useState,
} from 'react';
import { CheckCircle2, Info, X } from 'lucide-react';
import type { MenuItem, PaidOrderRecord, PaymentMethod, WorkspaceId } from './types/pos';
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
import {
  buildRushSurgeBurstPlan,
  getQuickFireMenuItemId,
  type QuickFireSkuKey,
} from './engines/roasteryCoreConstants';
import { MENU_MAP } from './data/menu';
import { formatMoney } from './engines/pricingEngine';
import type { InspectorTabId } from './components/RoasteryInspectorRail';

// Code-split 60fps Three.js 3D Roastery Twin, inspector rail, deep workspaces, and modals
const RoasteryFloor3DStage = lazy(() =>
  import('./components/RoasteryFloor3DStage').then((m) => ({
    default: m.RoasteryFloor3DStage,
  })),
);
const RoasteryInspectorRail = lazy(() =>
  import('./components/RoasteryInspectorRail').then((m) => ({
    default: m.RoasteryInspectorRail,
  })),
);
const PosWorkspace = lazy(() =>
  import('./components/PosWorkspace').then((m) => ({ default: m.PosWorkspace })),
);
const KdsWorkspace = lazy(() =>
  import('./components/KdsWorkspace').then((m) => ({ default: m.KdsWorkspace })),
);
const AnalyticsWorkspace = lazy(() =>
  import('./components/AnalyticsWorkspace').then((m) => ({
    default: m.AnalyticsWorkspace,
  })),
);
const MenuEngineeringLab = lazy(() =>
  import('./components/MenuEngineeringLab').then((m) => ({
    default: m.MenuEngineeringLab,
  })),
);
const KitchenQueueLab = lazy(() =>
  import('./components/KitchenQueueLab').then((m) => ({ default: m.KitchenQueueLab })),
);
const CommandPalette = lazy(() =>
  import('./components/CommandPalette').then((m) => ({ default: m.CommandPalette })),
);
const ModifierModal = lazy(() =>
  import('./components/ModifierModal').then((m) => ({ default: m.ModifierModal })),
);
const SplitBillModal = lazy(() =>
  import('./components/SplitBillModal').then((m) => ({ default: m.SplitBillModal })),
);
const PaymentModal = lazy(() =>
  import('./components/PaymentModal').then((m) => ({ default: m.PaymentModal })),
);
const FloorplanDesignerModal = lazy(() =>
  import('./components/FloorplanDesignerModal').then((m) => ({
    default: m.FloorplanDesignerModal,
  })),
);
const ThermalReceiptModal = lazy(() =>
  import('./components/ThermalReceiptModal').then((m) => ({
    default: m.ThermalReceiptModal,
  })),
);
const TableQrSimulatorModal = lazy(() =>
  import('./components/TableQrSimulatorModal').then((m) => ({
    default: m.TableQrSimulatorModal,
  })),
);
const ProjectDocsDrawer = lazy(() =>
  import('./components/ProjectDocsDrawer').then((m) => ({
    default: m.ProjectDocsDrawer,
  })),
);

function RoasteryStageSkeleton() {
  return (
    <div
      className="flex h-full min-h-[600px] w-full items-center justify-center rounded-2xl border font-mono-num text-xs font-bold"
      style={{
        backgroundColor: '#1a1310',
        borderColor: 'var(--border-strong)',
        color: '#f3d5a5',
      }}
    >
      Initializing Sunlit Italian-Saigon 3D Specialty Roastery Twin...
    </div>
  );
}

function RailSkeleton() {
  return (
    <div
      className="pulse-panel flex h-full w-full items-center justify-center rounded-2xl p-6 font-mono-num text-xs font-bold lg:w-[336px] lg:shrink-0"
      style={{ color: 'var(--text-muted)' }}
    >
      Loading POS Inspector...
    </div>
  );
}

function WorkspaceSkeleton() {
  return (
    <div
      className="pulse-panel flex min-h-[540px] items-center justify-center rounded-2xl p-8 text-xs font-bold"
      style={{ color: 'var(--text-muted)' }}
    >
      Loading workspace module...
    </div>
  );
}

const PULSE_WORKSPACES: readonly WorkspaceId[] = [
  'pos',
  'kds',
  'menu-lab',
  'queue-lab',
  'analytics',
];

const WORKSPACE_TO_RAIL: Record<WorkspaceId, InspectorTabId> = {
  pos: 'pos',
  kds: 'kds',
  'menu-lab': 'lab',
  'queue-lab': 'queue',
  analytics: 'pnl',
};

const PULSE_SHORTCUT_ITEMS: readonly StudioShortcutItem[] = [
  { keys: '1-5', labelEn: 'Switch Workspaces', labelVi: 'Chuyển không gian làm việc' },
  { keys: 'Space', labelEn: 'Play / Pause 3D Floor', labelVi: 'Chạy / Tạm dừng Sàn 3D' },
  { keys: 'R', labelEn: 'Reset 3D Camera', labelVi: 'Đặt lại góc nhìn 3D' },
  { keys: 'L', labelEn: 'Toggle EN / VI', labelVi: 'Đổi ngôn ngữ EN / VI' },
  { keys: 'Ctrl+K', labelEn: 'Quick Command Palette', labelVi: 'Tìm kiếm nhanh lệnh/món' },
  { keys: '?', labelEn: 'Shortcut Legend', labelVi: 'Bảng phím tắt' },
];

function triggerDownload(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function App() {
  const store = usePulseStore();
  const dict = I18N[store.language];

  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [inspectorTab, setInspectorTab] = useState<InspectorTabId>('pos');
  const [cmdOpen, setCmdOpen] = useState(false);
  const [docsOpen, setDocsOpen] = useState(false);
  const [shortcutHelpOpen, setShortcutHelpOpen] = useState(false);
  const [tableQrOpen, setTableQrOpen] = useState(false);
  const [floorplanOpen, setFloorplanOpen] = useState(false);
  const [modifierItem, setModifierItem] = useState<MenuItem | null>(null);
  const [splitOpen, setSplitOpen] = useState(false);
  const [paymentState, setPaymentState] = useState<{ open: boolean; orderCode: string }>({
    open: false,
    orderCode: '',
  });
  const [receiptOrder, setReceiptOrder] = useState<PaidOrderRecord | null>(null);

  useEffect(() => {
    document.documentElement.lang = store.language;
  }, [store.language]);

  // Defer heavy below-the-fold order/cart/KDS/analytics snapshots so rapid POS interactions never block 60 FPS WebGL
  const deferredTables = useDeferredValue(store.currentState.tables);
  const deferredKdsTickets = useDeferredValue(store.currentState.kdsTickets);
  const deferredInventory = useDeferredValue(store.currentState.inventory);
  const deferredPaidOrders = useDeferredValue(store.currentState.paidOrders);
  const deferredAnalytics = useDeferredValue(store.analytics);
  const deferredPurchaseOrder = useDeferredValue(store.purchaseOrder);

  const anyModalOpen =
    cmdOpen ||
    docsOpen ||
    floorplanOpen ||
    tableQrOpen ||
    splitOpen ||
    paymentState.open ||
    Boolean(modifierItem) ||
    Boolean(receiptOrder);

  useEffect(() => {
    window.dispatchEvent(new CustomEvent('tvt:pause-bg-webgl', { detail: { paused: anyModalOpen } }));
  }, [anyModalOpen]);

  const handleWorkspaceChange = useCallback(
    (ws: WorkspaceId) => {
      startTransition(() => {
        store.setActiveWorkspace(ws);
        setInspectorTab(WORKSPACE_TO_RAIL[ws]);
      });
    },
    [store],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
        return;
      }
      if (
        cmdOpen ||
        docsOpen ||
        floorplanOpen ||
        tableQrOpen ||
        splitOpen ||
        paymentState.open ||
        Boolean(modifierItem) ||
        Boolean(receiptOrder)
      ) {
        return;
      }
      const action = resolveStudioShortcut(
        extractShortcutEventLike(e),
        PULSE_WORKSPACES.length,
        shortcutHelpOpen,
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
        if (ws) handleWorkspaceChange(ws);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    cmdOpen,
    docsOpen,
    floorplanOpen,
    tableQrOpen,
    splitOpen,
    paymentState.open,
    modifierItem,
    receiptOrder,
    shortcutHelpOpen,
    store,
    handleWorkspaceChange,
  ]);

  const handleFireAndPay = () => {
    const orderCode = store.fireActiveTableToKds();
    if (!orderCode) return;
    setPaymentState({ open: true, orderCode });
  };

  const handleConfirmPayment = (
    method: PaymentMethod,
    amountTenderedVnd: number,
    orderMemo: string,
  ) => {
    const settled = store.settleActiveOrder(method, amountTenderedVnd, orderMemo);
    setPaymentState({ open: false, orderCode: '' });
    if (settled) setReceiptOrder(settled);
  };

  const handleSelectTableTransition = useCallback(
    (tableId: string) => {
      startTransition(() => {
        store.setSelectedTableId(tableId);
      });
    },
    [store],
  );

  const handleBaristaCountTransition = useCallback(
    (count: number) => {
      startTransition(() => {
        store.setBaristaCount(count);
      });
    },
    [store],
  );

  const handleToggleRushTransition = useCallback(() => {
    startTransition(() => {
      store.setRushActive(!store.rushActive);
    });
  }, [store]);

  const handleQuickFireFrom3D = useCallback(
    (tableId: string, skuKey: QuickFireSkuKey): boolean => {
      const res = store.fireQuickOrderFromRoastery(tableId, getQuickFireMenuItemId(skuKey));
      return res.ok;
    },
    [store],
  );

  const handleRushBurstFrom3D = useCallback((): number => {
    const specs = buildRushSurgeBurstPlan(store.currentState.inventory, MENU_MAP);
    const fired = store.triggerRushHourOrderBurst(specs);
    return fired.length;
  }, [store]);

  const handleBumpKdsFrom3D = useCallback((): string | null => {
    const res = store.bumpNextKdsPassTicket();
    return res ? res.orderCode : null;
  }, [store]);

  const handlePrintShiftPdf = useCallback(() => {
    document.documentElement.setAttribute('data-print-mode', 'z-report');
    window.print();
    window.setTimeout(() => {
      document.documentElement.removeAttribute('data-print-mode');
    }, 300);
  }, []);

  const handleExportCsv = useCallback(() => {
    const header = 'OrderCode,Table,Channel,PaymentMethod,GrandTotalVND,SLA_Met\n';
    const rows = store.currentState.paidOrders
      .map(
        (o) =>
          `${o.orderCode},${o.tableId},${o.channel},${o.paymentMethod},${o.pricing.grandTotalVnd},${o.slaMet}`,
      )
      .join('\n');
    // UTF-8 BOM for clean Excel Vietnamese rendering
    triggerDownload(`pulsepos-shift-${store.activeBranchId}.csv`, `\uFEFF${header}${rows}`, 'text/csv;charset=utf-8');
  }, [store.activeBranchId, store.currentState.paidOrders]);

  const handleExportJson = useCallback(() => {
    const payload = {
      schemaVersion: 'pulse-pos-fnb-w11-v1',
      branch: store.currentBranch.id,
      exportedAt: new Date(store.nowMs).toISOString(),
      analytics: store.analytics,
      erlangC: store.exactErlangResult,
      darcyEspresso: store.darcyResult,
      newsvendorPastry: store.newsvendorResult,
      fireCodeCapacity: store.fireCodeCapacity,
      paidOrders: store.currentState.paidOrders,
    };
    triggerDownload(
      `pulsepos-shift-${store.activeBranchId}.json`,
      JSON.stringify(payload, null, 2),
      'application/json;charset=utf-8',
    );
  }, [store]);

  const utilPct = Math.min(140, store.exactErlangResult.utilizationRho * 100);
  const waitSec = store.exactErlangResult.overloaded
    ? 999
    : (store.exactErlangResult.avgQueueWaitSeconds ?? 0);

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip">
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
        onWorkspaceChange={handleWorkspaceChange}
        activeTableCount={store.activeTableCount}
        kdsActiveCount={store.kdsTelemetry.activeCount}
        lowStockCount={store.lowStockAlerts.length}
        apiTransportMode={store.apiTransportMode}
        inspectorOpen={inspectorOpen}
        onToggleInspector={() => setInspectorOpen((prev) => !prev)}
        onOpenTableQr={() => setTableQrOpen(true)}
        onWarmDocs={() => {
          void import('./components/ProjectDocsDrawer');
        }}
        onOpenDocs={() => {
          window.dispatchEvent(new CustomEvent('tvt:pause-bg-webgl', { detail: { paused: true } }));
          setDocsOpen(true);
        }}
      />

      {/* Persistent Archetype A1 Hero Viewport (3D Roastery Stage NEVER unmounts on mode/tab switches!) */}
      <main className="mx-auto w-full max-w-[1680px] flex-1 space-y-4 px-2.5 py-2.5 sm:px-4">
        <div className="flex flex-col gap-3 lg:h-[calc(100vh-70px)] lg:min-h-[650px] lg:max-h-[840px] lg:flex-row">
          <div className="h-[460px] min-w-0 flex-1 sm:h-[600px] lg:h-full">
            <Suspense fallback={<RoasteryStageSkeleton />}>
              <RoasteryFloor3DStage
                language={store.language}
                currency={store.currency}
                tables={store.currentState.tables}
                kdsTickets={store.currentState.kdsTickets}
                inventory={store.currentState.inventory}
                selectedTableId={store.selectedTable.id}
                nowMs={store.nowMs}
                diurnalHour={store.diurnalHour}
                onDiurnalHourChange={store.setDiurnalHour}
                cameraMode={store.cameraMode}
                onCameraModeChange={store.setCameraMode}
                baristaCount={store.baristaCount}
                onBaristaCountChange={handleBaristaCountTransition}
                rushActive={store.rushActive}
                onToggleRush={handleToggleRushTransition}
                utilizationPct={utilPct}
                waitTimeSec={waitSec}
                isQueueOverloaded={store.exactErlangResult.overloaded}
                extractionBar={store.darcyInput.pressureBar}
                extractionYieldPct={store.darcyResult.extractionYieldPercent}
                darcyZone={store.darcyResult.zone}
                onSelectTable={handleSelectTableTransition}
                onFireQuickOrder={handleQuickFireFrom3D}
                onTriggerRushBurst={handleRushBurstFrom3D}
                onBumpNextKds={handleBumpKdsFrom3D}
              />
            </Suspense>
          </div>

          {inspectorOpen && (
            <Suspense fallback={<RailSkeleton />}>
              <RoasteryInspectorRail
                activeTab={inspectorTab}
                onTabChange={(tab) => startTransition(() => setInspectorTab(tab))}
                language={store.language}
                currency={store.currency}
                branch={store.currentBranch}
                tables={deferredTables}
                selectedTable={store.selectedTable}
                pricing={store.selectedTablePricing}
                kdsTickets={deferredKdsTickets}
                inventory={deferredInventory}
                paidOrders={deferredPaidOrders}
                analytics={deferredAnalytics}
                nowMs={store.nowMs}
                baristaCount={store.baristaCount}
                onBaristaCountChange={handleBaristaCountTransition}
                queueOrdersPerHour={store.queueOrdersPerHour}
                onQueueOrdersPerHourChange={(lam) => startTransition(() => store.setQueueOrdersPerHour(lam))}
                exactErlangResult={store.exactErlangResult}
                darcyInput={store.darcyInput}
                onDarcyInputChange={(patch) =>
                  startTransition(() => store.setDarcyInput({ ...store.darcyInput, ...patch }))
                }
                darcyResult={store.darcyResult}
                newsvendorInput={store.newsvendorInput}
                onNewsvendorInputChange={(patch) =>
                  startTransition(() => store.setNewsvendorInput({ ...store.newsvendorInput, ...patch }))
                }
                newsvendorResult={store.newsvendorResult}
                fireCodeCapacity={store.fireCodeCapacity}
                onSelectTable={handleSelectTableTransition}
                onMoveTable={store.moveTableOnFloorplan}
                onAddTable={store.addTableToFloorplan}
                onUpdateSeats={(tableId, seats) =>
                  store.updateTableInFloorplan(tableId, { seats })
                }
                onRemoveTable={store.removeTableFromFloorplan}
                onOpenFloorplanModal={() => setFloorplanOpen(true)}
                tableLocks={store.tableLocks}
                lastLockConflict={store.lastLockConflict}
                onAcquireSeatLock={(tableId) => store.acquireSeatLock(tableId)}
                onSimulate409Lock={store.simulateContending409Lock}
                onReleaseSeatLock={store.releaseSeatLock}
                onQuickAddItem={(item) => store.addItemToTable(item, 1)}
                onChangeLineQuantity={store.changeLineQuantity}
                onClearTicket={store.clearActiveTicket}
                onOpenSplitBill={() => setSplitOpen(true)}
                onFireKds={() => {
                  store.fireActiveTableToKds();
                }}
                onFireAndPay={handleFireAndPay}
                onAdvanceKds={store.advanceKdsStatus}
                onSimulateDelivery={store.simulateIncomingDelivery}
                onTriggerRushBurst={() => {
                  handleRushBurstFrom3D();
                }}
                onRestockAllLow={store.restockAllLowStock}
                onPrintShiftPdf={handlePrintShiftPdf}
                onExportCsv={handleExportCsv}
                onExportJson={handleExportJson}
              />
            </Suspense>
          )}
        </div>

        {/* Below-the-Fold Full Deep Hospitality Workbench Suite */}
        <div className="cv-auto-section">
          {store.activeWorkspace === 'pos' && (
            <Suspense fallback={<WorkspaceSkeleton />}>
              <PosWorkspace
                dict={dict}
                language={store.language}
                currency={store.currency}
                tables={deferredTables}
                selectedTable={store.selectedTable}
                pricing={store.selectedTablePricing}
                onSelectTable={handleSelectTableTransition}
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
          )}

          {store.activeWorkspace === 'kds' && (
            <Suspense fallback={<WorkspaceSkeleton />}>
              <KdsWorkspace
                dict={dict}
                language={store.language}
                tickets={deferredKdsTickets}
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
                analytics={deferredAnalytics}
                inventory={deferredInventory}
                purchaseOrder={deferredPurchaseOrder}
                paidOrders={deferredPaidOrders}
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
                paidOrders={deferredPaidOrders}
              />
            </Suspense>
          )}

          {store.activeWorkspace === 'queue-lab' && (
            <Suspense fallback={<WorkspaceSkeleton />}>
              <KitchenQueueLab
                language={store.language}
                currency={store.currency}
                branch={store.currentBranch}
                avgTicketVnd={deferredAnalytics.avgTicketVnd}
              />
            </Suspense>
          )}
        </div>
      </main>

      {/* Branded A4 Shift P&L Print Sheet (Visible strictly during @media print z-report mode) */}
      <section id="z-report-print-root" className="print-only-sheet">
        <div className="border-b-2 border-[#231915] pb-3">
          <div className="font-display text-2xl font-bold">
            PULSE ROASTERY SAIGON — SHIFT P&amp;L Z-REPORT
          </div>
          <div className="mt-1 font-mono-num text-xs">
            {store.currentBranch.name[store.language]} · {store.currentBranch.address} · Tax ID{' '}
            {store.currentBranch.taxId}
          </div>
        </div>
        <div className="mt-4 grid grid-cols-4 gap-3 font-mono-num text-xs">
          <div className="border p-2">
            <div>Total Revenue</div>
            <div className="text-base font-bold">
              {formatMoney(store.analytics.totalRevenueVnd, store.currency)}
            </div>
          </div>
          <div className="border p-2">
            <div>Total Orders</div>
            <div className="text-base font-bold">{store.analytics.totalOrders}</div>
          </div>
          <div className="border p-2">
            <div>Avg Ticket</div>
            <div className="text-base font-bold">
              {formatMoney(store.analytics.avgTicketVnd, store.currency)}
            </div>
          </div>
          <div className="border p-2">
            <div>SLA Attainment</div>
            <div className="text-base font-bold">
              {store.analytics.slaAttainmentPercent.toFixed(1)}%
            </div>
          </div>
        </div>
        <div className="mt-4 font-mono-num text-xs">
          Erlang-C M/M/{store.exactErlangResult.servers}: rho=
          {(store.exactErlangResult.utilizationRho * 100).toFixed(1)}%, optimal c*=
          {store.exactErlangResult.recommendedServersForSla} | Darcy EY=
          {store.darcyResult.extractionYieldPercent.toFixed(2)}% ({store.darcyResult.zone}) | Newsvendor
          Par Q*={store.newsvendorResult.optimalParUnits}
        </div>
      </section>

      <footer
        className="mt-auto border-t py-3"
        style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
      >
        <div className="mx-auto flex max-w-[1680px] flex-wrap items-center justify-between gap-2 px-3 text-[11px] sm:px-4">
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
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: 'var(--accent-emerald)' }} />
            <span>{dict.footer.status}</span>
          </div>
        </div>
      </footer>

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
            onSelectWorkspace={handleWorkspaceChange}
          />
        </Suspense>
      )}

      {modifierItem && (
        <Suspense fallback={null}>
          <ModifierModal
            item={modifierItem}
            onClose={() => setModifierItem(null)}
            onConfirm={(item, qty, mods, note) => store.addItemToTable(item, qty, mods, note)}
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
            onJumpToKds={() => handleWorkspaceChange('kds')}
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

      {docsOpen && (
        <Suspense fallback={null}>
          <ProjectDocsDrawer
            open={docsOpen}
            onClose={() => setDocsOpen(false)}
            language={store.language}
          />
        </Suspense>
      )}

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
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--accent-emerald)' }} />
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
