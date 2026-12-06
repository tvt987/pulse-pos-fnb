import { memo, useDeferredValue, useMemo } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ChefHat,
  CreditCard,
  Download,
  FileText,
  FlaskConical,
  Grid2x2,
  Lock,
  Plus,
  Printer,
  RefreshCw,
  Send,
  ShieldAlert,
  Split,
  Trash2,
  Unlock,
  UtensilsCrossed,
} from 'lucide-react';
import type {
  BranchProfile,
  Currency,
  InventoryItem,
  KdsStatus,
  KdsTicket,
  Language,
  MenuItem,
  PaidOrderRecord,
  TableSlot,
  TicketPricingSummary,
} from '../types/pos';
import { MENU_ITEMS } from '../data/menu';
import { formatMoney } from '../engines/pricingEngine';
import type { ShiftAnalyticsSnapshot } from '../engines/analyticsEngine';
import type {
  DarcyEspressoInput,
  DarcyEspressoResult,
  ExactErlangCResult,
  NewsvendorPastryInput,
  NewsvendorPastryResult,
} from '../engines/roasteryPhysicsEngine';
import type {
  FireCodeCapacitySummary,
  FloorplanMutationResult,
  NewTableDraft,
} from '../engines/floorplanEditorEngine';
import type { TableLockAttemptResult, TableSeatLock } from '../engines/tableLockEngine';
import { FloorplanInteractive2D } from './FloorplanInteractive2D';
import { BrewAndNewsvendorPanel, QueueLabPanel } from './RoasteryPhysicsInspector';

export type InspectorTabId = 'pos' | 'kds' | 'plan' | 'queue' | 'lab' | 'pnl';

interface RoasteryInspectorRailProps {
  activeTab: InspectorTabId;
  onTabChange: (tab: InspectorTabId) => void;
  language: Language;
  currency: Currency;
  branch: BranchProfile;
  tables: TableSlot[];
  selectedTable: TableSlot;
  pricing: TicketPricingSummary;
  kdsTickets: KdsTicket[];
  inventory: InventoryItem[];
  paidOrders: PaidOrderRecord[];
  analytics: ShiftAnalyticsSnapshot;
  nowMs: number;
  baristaCount: number;
  onBaristaCountChange: (c: number) => void;
  queueOrdersPerHour: number;
  onQueueOrdersPerHourChange: (lam: number) => void;
  exactErlangResult: ExactErlangCResult;
  darcyInput: DarcyEspressoInput;
  onDarcyInputChange: (patch: Partial<DarcyEspressoInput>) => void;
  darcyResult: DarcyEspressoResult;
  newsvendorInput: NewsvendorPastryInput;
  onNewsvendorInputChange: (patch: Partial<NewsvendorPastryInput>) => void;
  newsvendorResult: NewsvendorPastryResult;
  fireCodeCapacity: FireCodeCapacitySummary;
  onSelectTable: (tableId: string) => void;
  onMoveTable: (tableId: string, floorX: number, floorZ: number) => FloorplanMutationResult;
  onAddTable: (draft: NewTableDraft) => FloorplanMutationResult;
  onUpdateSeats: (tableId: string, seats: number) => FloorplanMutationResult;
  onRemoveTable: (tableId: string) => FloorplanMutationResult;
  onOpenFloorplanModal: () => void;
  tableLocks: Record<string, TableSeatLock>;
  lastLockConflict: TableLockAttemptResult | null;
  onAcquireSeatLock: (tableId: string) => void;
  onSimulate409Lock: (tableId: string) => void;
  onReleaseSeatLock: (tableId: string) => void;
  onQuickAddItem: (item: MenuItem) => void;
  onChangeLineQuantity: (lineId: string, delta: number) => void;
  onClearTicket: () => void;
  onOpenSplitBill: () => void;
  onFireKds: () => void;
  onFireAndPay: () => void;
  onAdvanceKds: (ticketId: string, nextStatus: KdsStatus) => void;
  onSimulateDelivery: () => void;
  onTriggerRushBurst: () => void;
  onRestockAllLow: () => void;
  onPrintShiftPdf: () => void;
  onExportCsv: () => void;
  onExportJson: () => void;
}

const FEATURED_QUICK_IDS = [
  'item-citrus-coldbrew',
  'item-dirty-matcha',
  'item-flat-white',
  'item-croissant',
  'item-salted-espresso',
  'item-salmon-tartine',
];

export const RoasteryInspectorRail = memo(function RoasteryInspectorRail(props: RoasteryInspectorRailProps) {
  const {
    activeTab,
    onTabChange,
    language,
    currency,
    branch,
    tables,
    selectedTable,
    pricing,
    kdsTickets,
    inventory,
    paidOrders,
    analytics,
    nowMs,
  } = props;
  const isVi = language === 'vi';

  const quickMenu = useMemo(
    () =>
      FEATURED_QUICK_IDS.map((id) => MENU_ITEMS.find((m) => m.id === id)).filter(
        (m): m is MenuItem => Boolean(m),
      ),
    [],
  );

  const deferredTables = useDeferredValue(tables);
  const deferredTickets = useDeferredValue(kdsTickets);
  const deferredInventory = useDeferredValue(inventory);

  const dineInTables = useMemo(
    () => deferredTables.filter((t) => t.kind === 'dine-in'),
    [deferredTables],
  );
  const activeTickets = useMemo(
    () => deferredTickets.filter((t) => t.status !== 'served'),
    [deferredTickets],
  );
  const lowStockItems = useMemo(
    () => deferredInventory.filter((i) => i.currentStock <= i.lowThreshold),
    [deferredInventory],
  );

  const currentLock = props.tableLocks[selectedTable.id];
  const lockActive = Boolean(currentLock && currentLock.expiresAtMs > nowMs);

  const railTabs: Array<{ id: InspectorTabId; label: string; icon: typeof UtensilsCrossed }> = [
    { id: 'pos', label: 'POS', icon: UtensilsCrossed },
    { id: 'kds', label: isVi ? 'Bếp' : 'KDS', icon: ChefHat },
    { id: 'plan', label: isVi ? 'Sơ đồ' : 'Plan', icon: Grid2x2 },
    { id: 'queue', label: 'M/M/c', icon: Activity },
    { id: 'lab', label: isVi ? 'Chiết' : 'Brew', icon: FlaskConical },
    { id: 'pnl', label: 'P&L', icon: FileText },
  ];

  return (
    <aside
      data-testid="roastery-inspector-rail"
      className="pulse-panel flex h-full w-full flex-col overflow-hidden rounded-2xl lg:w-[336px] lg:shrink-0"
    >
      <div
        className="grid grid-cols-6 gap-0.5 border-b p-1"
        style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
      >
        {railTabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              data-testid={`rail-tab-${tab.id}`}
              onClick={() => onTabChange(tab.id)}
              className="flex cursor-pointer flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-1.5 text-[10px] font-bold whitespace-nowrap transition"
              style={{
                backgroundColor: active ? 'var(--accent-amber)' : 'transparent',
                color: active ? '#ffffff' : 'var(--text-secondary)',
              }}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-3">
        {activeTab === 'pos' && (
          <>
            <div>
              <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold">
                <span>
                  {selectedTable.code} · {selectedTable.label[language]}
                </span>
                <span className="font-mono-num text-[10px]" style={{ color: 'var(--text-muted)' }}>
                  {selectedTable.seats} {isVi ? 'ghế' : 'seats'}
                </span>
              </div>
              <div className="grid grid-cols-6 gap-1">
                {dineInTables.slice(0, 12).map((tbl) => {
                  const selected = tbl.id === selectedTable.id;
                  const occupied = tbl.lines.length > 0;
                  return (
                    <button
                      key={tbl.id}
                      type="button"
                      data-testid={`rail-table-${tbl.id}`}
                      onClick={() => props.onSelectTable(tbl.id)}
                      className="cursor-pointer rounded-md border py-1 font-mono-num text-[10.5px] font-bold transition"
                      style={{
                        backgroundColor: selected
                          ? 'var(--accent-amber)'
                          : occupied
                            ? 'var(--accent-emerald-soft)'
                            : 'var(--bg-elevated)',
                        borderColor: selected
                          ? 'var(--accent-amber)'
                          : occupied
                            ? 'var(--accent-emerald)'
                            : 'var(--border-subtle)',
                        color: selected
                          ? '#ffffff'
                          : occupied
                            ? 'var(--accent-emerald)'
                            : 'var(--text-primary)',
                      }}
                    >
                      {tbl.code}
                    </button>
                  );
                })}
              </div>
            </div>

            <div
              className="rounded-xl border p-2.5 text-[11px]"
              style={{
                backgroundColor: props.lastLockConflict ? 'var(--accent-rose-soft)' : 'var(--bg-elevated)',
                borderColor: props.lastLockConflict ? 'var(--accent-rose)' : 'var(--border-subtle)',
              }}
            >
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 font-bold">
                  {lockActive ? (
                    <Lock className="h-3.5 w-3.5" style={{ color: 'var(--accent-emerald)' }} />
                  ) : (
                    <Unlock className="h-3.5 w-3.5" style={{ color: 'var(--text-muted)' }} />
                  )}
                  <span>{isVi ? 'Khóa bàn lạc quan 409' : 'Optimistic 409 Seat Lock'}</span>
                </span>
                <span className="font-mono-num text-[10px] font-bold">
                  {lockActive ? currentLock.holderTerminal : 'FREE'}
                </span>
              </div>
              {props.lastLockConflict && !props.lastLockConflict.ok && (
                <div
                  data-testid="lock-409-alert"
                  className="mt-1.5 flex items-start gap-1.5 rounded-lg p-1.5 font-mono-num text-[10px] font-bold"
                  style={{ backgroundColor: 'rgba(191,59,59,0.12)', color: 'var(--accent-rose)' }}
                >
                  <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>
                    HTTP {props.lastLockConflict.httpStatus} {props.lastLockConflict.code}:{' '}
                    {isVi ? props.lastLockConflict.messageVi : props.lastLockConflict.messageEn}
                  </span>
                </div>
              )}
              <div className="mt-2 flex items-center gap-1">
                <button
                  type="button"
                  data-testid="btn-acquire-lock"
                  onClick={() => props.onAcquireSeatLock(selectedTable.id)}
                  className="flex-1 cursor-pointer rounded-lg border px-2 py-1 text-[10.5px] font-bold"
                  style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--bg-surface)' }}
                >
                  {isVi ? 'Giữ khóa' : 'Hold Lock'}
                </button>
                <button
                  type="button"
                  data-testid="btn-test-409-lock"
                  onClick={() => props.onSimulate409Lock(selectedTable.id)}
                  className="flex-1 cursor-pointer rounded-lg px-2 py-1 text-[10.5px] font-bold text-white"
                  style={{ backgroundColor: 'var(--accent-rose)' }}
                >
                  {isVi ? 'Thử 409' : 'Test 409'}
                </button>
                {lockActive && (
                  <button
                    type="button"
                    onClick={() => props.onReleaseSeatLock(selectedTable.id)}
                    className="cursor-pointer rounded-lg border px-2 py-1 text-[10.5px] font-bold"
                    style={{ borderColor: 'var(--border-strong)' }}
                  >
                    {isVi ? 'Mở' : 'Free'}
                  </button>
                )}
              </div>
            </div>

            <div>
              <div
                className="mb-1.5 text-[10.5px] font-bold uppercase tracking-wider"
                style={{ color: 'var(--text-muted)' }}
              >
                {isVi ? 'Thêm nhanh món chủ lực' : 'Quick-Add Signature Items'}
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {quickMenu.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => props.onQuickAddItem(item)}
                    className="pos-touch-tile flex cursor-pointer items-center justify-between gap-1 rounded-xl px-2 py-1.5 text-left"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-[11px] font-bold">{item.name[language]}</div>
                      <div className="font-mono-num text-[10px]" style={{ color: 'var(--accent-amber)' }}>
                        {formatMoney(item.priceVnd, currency)}
                      </div>
                    </div>
                    <Plus className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent-amber)' }} />
                  </button>
                ))}
              </div>
            </div>

            <div className="receipt-docket rounded-xl p-2.5">
              <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold">
                <span>{isVi ? 'Phiếu gọi món' : 'Active Ticket'}</span>
                {selectedTable.lines.length > 0 && (
                  <button
                    type="button"
                    onClick={props.onClearTicket}
                    className="flex cursor-pointer items-center gap-1 text-[10px]"
                    style={{ color: 'var(--accent-rose)' }}
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>{isVi ? 'Xóa' : 'Clear'}</span>
                  </button>
                )}
              </div>
              {selectedTable.lines.length === 0 ? (
                <div className="py-4 text-center text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  {isVi ? 'Chạm món phía trên để mở phiếu bàn.' : 'Tap any signature item above to build ticket.'}
                </div>
              ) : (
                <div className="max-h-[148px] space-y-1.5 overflow-y-auto pr-0.5">
                  {selectedTable.lines.map((line) => (
                    <div key={line.lineId} className="flex items-center justify-between gap-1.5 text-[11px]">
                      <div className="min-w-0 flex-1 truncate font-semibold">{line.name[language]}</div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => props.onChangeLineQuantity(line.lineId, -1)}
                          className="h-5 w-5 cursor-pointer rounded border font-mono-num text-[11px] font-bold"
                          style={{ borderColor: 'var(--border-strong)' }}
                        >
                          -
                        </button>
                        <span className="w-4 text-center font-mono-num font-bold">{line.quantity}</span>
                        <button
                          type="button"
                          onClick={() => props.onChangeLineQuantity(line.lineId, 1)}
                          className="h-5 w-5 cursor-pointer rounded border font-mono-num text-[11px] font-bold"
                          style={{ borderColor: 'var(--border-strong)' }}
                        >
                          +
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div
                className="mt-2.5 flex items-center justify-between border-t pt-2 text-xs font-bold"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <span>{isVi ? 'Tổng cộng' : 'Total'}</span>
                <span className="font-mono-num text-sm" style={{ color: 'var(--accent-amber)' }}>
                  {formatMoney(pricing.grandTotalVnd, currency)}
                </span>
              </div>

              <div className="mt-2 grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  disabled={selectedTable.lines.length === 0}
                  onClick={props.onOpenSplitBill}
                  className="flex cursor-pointer items-center justify-center gap-1 rounded-lg border py-1.5 text-[10.5px] font-bold disabled:opacity-40"
                  style={{ borderColor: 'var(--border-strong)' }}
                >
                  <Split className="h-3 w-3" />
                  <span>{isVi ? 'Tách' : 'Split'}</span>
                </button>
                <button
                  type="button"
                  disabled={selectedTable.lines.length === 0}
                  onClick={props.onFireKds}
                  className="flex cursor-pointer items-center justify-center gap-1 rounded-lg py-1.5 text-[10.5px] font-bold text-white disabled:opacity-40"
                  style={{ backgroundColor: 'var(--accent-emerald)' }}
                >
                  <Send className="h-3 w-3" />
                  <span>{isVi ? 'Gửi KDS' : 'Fire KDS'}</span>
                </button>
                <button
                  type="button"
                  disabled={selectedTable.lines.length === 0}
                  onClick={props.onFireAndPay}
                  className="btn-terracotta flex cursor-pointer items-center justify-center gap-1 rounded-lg py-1.5 text-[10.5px] font-bold disabled:opacity-40"
                >
                  <CreditCard className="h-3 w-3" />
                  <span>{isVi ? 'Thu tiền' : 'Pay'}</span>
                </button>
              </div>
            </div>
          </>
        )}

        {activeTab === 'kds' && (
          <div className="space-y-2.5">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={props.onTriggerRushBurst}
                className="btn-terracotta flex-1 cursor-pointer rounded-lg px-2.5 py-1.5 text-[11px] font-bold"
              >
                {isVi ? 'Đẩy cao điểm +3 đơn' : 'Rush Burst +3'}
              </button>
              <button
                type="button"
                onClick={props.onSimulateDelivery}
                className="flex-1 cursor-pointer rounded-lg border px-2.5 py-1.5 text-[11px] font-bold"
                style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--bg-elevated)' }}
              >
                {isVi ? '+ Đơn GrabFood' : '+ GrabFood'}
              </button>
            </div>

            {activeTickets.length === 0 ? (
              <div
                className="rounded-xl border p-5 text-center text-xs"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
              >
                {isVi ? 'Quầy bar đang trống vé KDS.' : 'Bar pass clear — no active KDS tickets.'}
              </div>
            ) : (
              activeTickets.slice(0, 6).map((tk) => {
                const nextStatus: KdsStatus =
                  tk.status === 'queued'
                    ? 'preparing'
                    : tk.status === 'preparing'
                      ? 'ready'
                      : 'served';
                return (
                  <div
                    key={tk.id}
                    className="rounded-xl border p-2.5"
                    style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="flex items-center justify-between text-[11px] font-bold">
                      <span className="font-mono-num">
                        {tk.orderCode} · {tk.tableId}
                      </span>
                      <span
                        className="rounded px-1.5 py-0.5 font-mono-num text-[9.5px] uppercase"
                        style={{
                          backgroundColor:
                            tk.status === 'ready'
                              ? 'var(--accent-emerald-soft)'
                              : 'var(--accent-amber-soft)',
                          color:
                            tk.status === 'ready' ? 'var(--accent-emerald)' : 'var(--accent-amber)',
                        }}
                      >
                        {tk.status}
                      </span>
                    </div>
                    <div className="mt-1 space-y-0.5 text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                      {tk.items.slice(0, 3).map((it) => (
                        <div key={it.lineId} className="truncate">
                          {it.quantity}x {it.name[language]}
                        </div>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => props.onAdvanceKds(tk.id, nextStatus)}
                      className="mt-2 w-full cursor-pointer rounded-lg py-1 text-[11px] font-bold text-white"
                      style={{
                        backgroundColor:
                          tk.status === 'ready' ? 'var(--accent-emerald)' : 'var(--accent-amber)',
                      }}
                    >
                      {tk.status === 'queued'
                        ? isVi
                          ? 'Bắt đầu pha chế'
                          : 'Start Brewing'
                        : tk.status === 'preparing'
                          ? isVi
                            ? 'Xong món (Ready)'
                            : 'Mark Ready'
                          : isVi
                            ? 'Trả khách (Serve)'
                            : 'Mark Served'}
                    </button>
                  </div>
                );
              })
            )}
          </div>
        )}

        {activeTab === 'pnl' && (
          <div className="space-y-3" data-testid="shift-pnl-rail">
            <div className="grid grid-cols-2 gap-2">
              <div
                className="rounded-xl border p-2.5"
                style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
              >
                <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                  {isVi ? 'Doanh thu ca' : 'Shift Revenue'}
                </div>
                <div className="mt-0.5 font-mono-num text-sm font-bold" style={{ color: 'var(--accent-amber)' }}>
                  {formatMoney(analytics.totalRevenueVnd, currency)}
                </div>
              </div>
              <div
                className="rounded-xl border p-2.5"
                style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
              >
                <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                  {isVi ? 'Đạt chuẩn SLA' : 'SLA Attainment'}
                </div>
                <div className="mt-0.5 font-mono-num text-sm font-bold" style={{ color: 'var(--accent-emerald)' }}>
                  {analytics.slaAttainmentPercent.toFixed(1)}%
                </div>
              </div>
              <div
                className="rounded-xl border p-2.5"
                style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
              >
                <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                  {isVi ? 'Số đơn ca' : 'Shift Orders'}
                </div>
                <div className="mt-0.5 font-mono-num text-sm font-bold">
                  {analytics.totalOrders} ({paidOrders.length} live)
                </div>
              </div>
              <div
                className="rounded-xl border p-2.5"
                style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
              >
                <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                  {isVi ? 'Giá trị TB/đơn' : 'Avg Ticket'}
                </div>
                <div className="mt-0.5 font-mono-num text-sm font-bold">
                  {formatMoney(analytics.avgTicketVnd, currency)}
                </div>
              </div>
            </div>

            <div
              className="rounded-xl border p-2.5 text-[11px]"
              style={{
                backgroundColor:
                  lowStockItems.length > 0 ? 'var(--accent-caramel-soft)' : 'var(--accent-emerald-soft)',
                borderColor: lowStockItems.length > 0 ? 'var(--accent-caramel)' : 'var(--accent-emerald)',
              }}
            >
              <div className="flex items-center justify-between font-bold">
                <span className="flex items-center gap-1.5">
                  {lowStockItems.length > 0 ? (
                    <AlertTriangle className="h-3.5 w-3.5" style={{ color: 'var(--accent-caramel)' }} />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5" style={{ color: 'var(--accent-emerald)' }} />
                  )}
                  <span>
                    {lowStockItems.length > 0
                      ? `${lowStockItems.length} ${isVi ? 'nguyên liệu sắp hết' : 'low BOM SKUs'}`
                      : isVi
                        ? 'Kho BOM đầy đủ'
                        : 'BOM Inventory Healthy'}
                  </span>
                </span>
                {lowStockItems.length > 0 && (
                  <button
                    type="button"
                    onClick={props.onRestockAllLow}
                    className="flex cursor-pointer items-center gap-1 rounded px-2 py-0.5 text-[10px] font-bold text-white"
                    style={{ backgroundColor: 'var(--accent-amber)' }}
                  >
                    <RefreshCw className="h-3 w-3" />
                    <span>{isVi ? 'Nhập kho' : 'Restock'}</span>
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <div
                className="text-[10.5px] font-bold uppercase tracking-wider"
                style={{ color: 'var(--text-muted)' }}
              >
                {branch.name[language]} · {isVi ? 'Xuất báo cáo chốt ca' : 'Shift Close-Out Exports'}
              </div>
              <button
                type="button"
                data-testid="export-shift-pdf"
                onClick={props.onPrintShiftPdf}
                className="btn-terracotta flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>{isVi ? 'In Báo Cáo P&L A4 (PDF)' : 'Print Branded A4 Shift P&L (PDF)'}</span>
              </button>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  data-testid="export-shift-csv"
                  onClick={props.onExportCsv}
                  className="flex cursor-pointer items-center justify-center gap-1 rounded-xl border py-1.5 text-[11px] font-bold"
                  style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--bg-elevated)' }}
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>UTF-8 CSV</span>
                </button>
                <button
                  type="button"
                  data-testid="export-shift-json"
                  onClick={props.onExportJson}
                  className="flex cursor-pointer items-center justify-center gap-1 rounded-xl border py-1.5 text-[11px] font-bold"
                  style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--bg-elevated)' }}
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Shift JSON</span>
                </button>
              </div>
            </div>
          </div>
        )}
        {activeTab === 'plan' && (
          <FloorplanInteractive2D
            language={language}
            tables={tables}
            kdsTickets={kdsTickets}
            selectedTableId={selectedTable.id}
            nowMs={nowMs}
            fireCodeCapacity={props.fireCodeCapacity}
            onSelectTable={props.onSelectTable}
            onMoveTable={props.onMoveTable}
            onAddTable={props.onAddTable}
            onUpdateSeats={props.onUpdateSeats}
            onRemoveTable={props.onRemoveTable}
            onOpenFullModal={props.onOpenFloorplanModal}
          />
        )}

        {activeTab === 'queue' && (
          <QueueLabPanel
            language={language}
            baristaCount={props.baristaCount}
            onBaristaCountChange={props.onBaristaCountChange}
            queueOrdersPerHour={props.queueOrdersPerHour}
            onQueueOrdersPerHourChange={props.onQueueOrdersPerHourChange}
            exactErlangResult={props.exactErlangResult}
          />
        )}

        {activeTab === 'lab' && (
          <BrewAndNewsvendorPanel
            language={language}
            currency={currency}
            darcyInput={props.darcyInput}
            onDarcyInputChange={props.onDarcyInputChange}
            darcyResult={props.darcyResult}
            newsvendorInput={props.newsvendorInput}
            onNewsvendorInputChange={props.onNewsvendorInputChange}
            newsvendorResult={props.newsvendorResult}
          />
        )}
      </div>
    </aside>
  );
});
