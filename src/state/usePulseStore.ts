import { startTransition, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  BranchId,
  BranchState,
  Currency,
  KdsStatus,
  Language,
  MenuItem,
  ModifierOption,
  PaidOrderRecord,
  PaymentMethod,
  ThemeMode,
  WorkspaceId,
} from '../types/pos';
import { BRANCH_PROFILES, createInitialBranchState } from '../data/branches';
import { DRINK_ADDON_MODIFIERS, DRINK_SIZE_MODIFIERS, MENU_MAP } from '../data/menu';
import { I18N } from '../data/i18n';
import {
  calculateTicketPricing,
  createOrderLine,
  getLineSignature,
  updateOrderLineQuantity,
} from '../engines/pricingEngine';
import { calculateCashChange, formatOrderCode } from '../engines/paymentEngine';
import { buildAutoFillOrderMemo } from '../engines/vietQrMemo';
import {
  computeKdsTelemetry,
  createKdsTicketFromOrder,
  SLA_CRITICAL_SECONDS,
  toggleKdsItemComplete,
  transitionKdsTicket,
} from '../engines/kdsEngine';
import {
  buildRestockPurchaseOrder,
  deductInventoryForOrder,
  getLowStockAlerts,
  restockAllLowStockItems,
  restockInventoryItem,
} from '../engines/inventoryEngine';
import { computeShiftAnalytics } from '../engines/analyticsEngine';
import {
  clearPersistedShiftLedger,
  LEDGER_SCHEMA_VERSION,
  loadShiftLedgerFromIdb,
  loadShiftLedgerSync,
  persistShiftLedger,
} from '../engines/storageEngine';
import {
  HEARTBEAT_INTERVAL_MS,
  PosSyncBus,
  type PosSyncReason,
  type PosSyncSummary,
} from '../engines/posSyncEngine';
import {
  addFloorplanTable,
  computeFireCodeCapacity,
  moveFloorplanTable,
  removeFloorplanTable,
  reorderFloorplanTable,
  updateFloorplanTable,
  type FloorplanMutationResult,
  type NewTableDraft,
  type TableUpdatePatch,
} from '../engines/floorplanEditorEngine';
import {
  evaluateDarcyEspresso,
  evaluateExactErlangC,
  evaluateNewsvendorPastryPar,
  type DarcyEspressoInput,
  type NewsvendorPastryInput,
} from '../engines/roasteryPhysicsEngine';
import {
  acquireTableSeatLock,
  releaseTableSeatLock,
  type TableLockAttemptResult,
  type TableSeatLock,
} from '../engines/tableLockEngine';
import { resolveApiTransportMode } from '../engines/apiClient';
import {
  BARISTA_ORDER_SHARE,
  BARISTA_SERVICE_RATE_PER_HOUR,
  DEFAULT_ROASTERY_BARISTAS,
  MAX_ROASTERY_BARISTAS,
  MIN_ROASTERY_BARISTAS,
  type CameraMode,
} from '../engines/roasteryCoreConstants';

export interface ToastMessage {
  id: string;
  tone: 'emerald' | 'amber' | 'sky' | 'rose';
  title: string;
  detail?: string;
}

export interface TableQrOrderInput {
  tableId: string;
  items: Array<{ item: MenuItem; quantity: number }>;
  guestNote: string;
  prepaidVietQr: boolean;
}

export interface TableQrOrderResult {
  orderCode: string;
  orderMemo: string;
  grandTotalVnd: number;
  prepaid: boolean;
  lowStockTriggered: number;
}

function createFreshBranches(nowMs: number): Record<BranchId, BranchState> {
  return {
    'q1-nguyenhue': createInitialBranchState('q1-nguyenhue', nowMs),
    'q2-thaodien': createInitialBranchState('q2-thaodien', nowMs),
    'q7-phumyhung': createInitialBranchState('q7-phumyhung', nowMs),
  };
}

function readWorkspaceFromUrl(): WorkspaceId | null {
  try {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    const w = params.get('workspace');
    if (
      w === 'pos' ||
      w === 'kds' ||
      w === 'analytics' ||
      w === 'menu-lab' ||
      w === 'queue-lab'
    ) {
      return w;
    }
    return null;
  } catch {
    return null;
  }
}

export function usePulseStore() {
  const [bootBundle] = useState(() => {
    const bootNow = Date.now();
    const fresh = createFreshBranches(bootNow);
    const hydrated = loadShiftLedgerSync(fresh);
    const urlWorkspace = readWorkspaceFromUrl();
    return { bootNow, fresh, hydrated, urlWorkspace };
  });

  const [nowMs, setNowMs] = useState<number>(bootBundle.bootNow);
  const [lastSavedAtMs, setLastSavedAtMs] = useState<number>(
    bootBundle.hydrated?.savedAtMs ?? bootBundle.bootNow
  );
  const [storageHydratedFromIdb, setStorageHydratedFromIdb] = useState<boolean>(
    Boolean(bootBundle.hydrated)
  );

  const [language, setLanguage] = useState<Language>(bootBundle.hydrated?.language ?? 'vi');
  const [currency, setCurrency] = useState<Currency>(bootBundle.hydrated?.currency ?? 'VND');
  const [theme, setTheme] = useState<ThemeMode>(bootBundle.hydrated?.theme ?? 'light');
  const [activeWorkspace, setActiveWorkspace] = useState<WorkspaceId>(
    bootBundle.urlWorkspace ?? bootBundle.hydrated?.activeWorkspace ?? 'pos'
  );
  const [activeBranchId, setActiveBranchId] = useState<BranchId>(
    bootBundle.hydrated?.activeBranchId ?? 'q1-nguyenhue'
  );
  const [selectedTableId, setSelectedTableId] = useState<string>('T01');
  const [toast, setToast] = useState<ToastMessage | null>(null);

  // Wave 11 Spatial Twin & Operations Physics shared state (coupled live to 3D Roastery Stage)
  const [diurnalHour, setDiurnalHour] = useState<number>(9.5); // 09:30 Morning Rush hero default
  const [cameraMode, setCameraMode] = useState<CameraMode>('overview');
  const [baristaCount, setBaristaCountRaw] = useState<number>(DEFAULT_ROASTERY_BARISTAS);
  const [rushActive, setRushActive] = useState<boolean>(false);
  const [queueOrdersPerHour, setQueueOrdersPerHour] = useState<number>(64);
  const [darcyInput, setDarcyInput] = useState<DarcyEspressoInput>({
    doseGrams: 18.5,
    yieldGrams: 37.0,
    pressureBar: 9.0,
    brewTempC: 93.4,
    grindMicrons: 280,
    shotTimeSec: 28,
  });
  const [newsvendorInput, setNewsvendorInput] = useState<NewsvendorPastryInput>({
    sellingPriceVnd: 58000,
    unitCostVnd: 17500,
    salvageValueVnd: 8000,
    meanDemand: 48,
    stdDevDemand: 11,
  });
  const [tableLocks, setTableLocks] = useState<Record<string, TableSeatLock>>({});
  const [lastLockConflict, setLastLockConflict] = useState<TableLockAttemptResult | null>(null);
  const [apiTransportMode] = useState(() => resolveApiTransportMode());

  const setBaristaCount = useCallback((next: number | ((prev: number) => number)) => {
    setBaristaCountRaw((prev) => {
      const val = typeof next === 'function' ? next(prev) : next;
      return Math.max(MIN_ROASTERY_BARISTAS, Math.min(MAX_ROASTERY_BARISTAS, Math.round(val)));
    });
  }, []);

  const [connectedTabs, setConnectedTabs] = useState<number>(1);
  const [lastSyncLatencyMs, setLastSyncLatencyMs] = useState<number | null>(null);

  const [branchStates, setBranchStates] = useState<Record<BranchId, BranchState>>(
    () => bootBundle.hydrated?.branchStates ?? bootBundle.fresh
  );

  const branchStatesRef = useRef(branchStates);
  branchStatesRef.current = branchStates;

  const languageRef = useRef(language);
  languageRef.current = language;

  const activeWorkspaceRef = useRef(activeWorkspace);
  activeWorkspaceRef.current = activeWorkspace;

  const activeBranchIdRef = useRef(activeBranchId);
  activeBranchIdRef.current = activeBranchId;

  const syncBusRef = useRef<PosSyncBus | null>(null);

  // If localStorage had no snapshot, check durable IndexedDB backup once on boot
  const idbCheckedRef = useRef(false);
  useEffect(() => {
    if (bootBundle.hydrated || idbCheckedRef.current) return;
    idbCheckedRef.current = true;
    void loadShiftLedgerFromIdb(bootBundle.fresh).then((idbLedger) => {
      if (!idbLedger) return;
      setBranchStates(idbLedger.branchStates);
      setActiveBranchId(idbLedger.activeBranchId);
      if (!bootBundle.urlWorkspace) {
        setActiveWorkspace(idbLedger.activeWorkspace);
      }
      setLanguage(idbLedger.language);
      setCurrency(idbLedger.currency);
      setTheme(idbLedger.theme);
      setLastSavedAtMs(idbLedger.savedAtMs);
      setStorageHydratedFromIdb(true);
    });
  }, [bootBundle]);

  // Debounce persistence to localStorage + IndexedDB so tab/slider clicks never stall on JSON serialization
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const savedAtMs = Date.now();
      persistShiftLedger({
        version: LEDGER_SCHEMA_VERSION,
        savedAtMs,
        activeBranchId,
        activeWorkspace,
        language,
        currency,
        theme,
        branchStates,
      });
      startTransition(() => {
        setLastSavedAtMs(savedAtMs);
      });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [branchStates, activeBranchId, activeWorkspace, language, currency, theme]);

  // Low-priority live clock for KDS SLA elapsed timers and topbar shift telemetry
  useEffect(() => {
    const timer = window.setInterval(() => {
      startTransition(() => {
        setNowMs(Date.now());
      });
    }, 3000);
    return () => window.clearInterval(timer);
  }, []);

  // Sync HTML theme attribute
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  // Auto-dismiss toasts cleanly
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 4600);
    return () => window.clearTimeout(t);
  }, [toast]);

  const showToast = useCallback((tone: ToastMessage['tone'], title: string, detail?: string) => {
    setToast({ id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, tone, title, detail });
  }, []);

  // Real Multi-Tab BroadcastChannel('pulsepos_fnb_live_v3') Live POS <-> KDS Sync Bus
  useEffect(() => {
    const bus = new PosSyncBus({
      initialWorkspace: activeWorkspaceRef.current,
      initialBranchId: activeBranchIdRef.current,
      onPeersChange: (count) => {
        setConnectedTabs(count);
      },
      onRemoteStateSync: (message, latencyMs) => {
        setLastSyncLatencyMs(latencyMs);

        if (message.reason === 'SHIFT_RESET' && message.allBranchStates) {
          setBranchStates(message.allBranchStates);
        } else {
          setBranchStates((prev) => ({
            ...prev,
            [message.branchId]: message.branchState,
          }));
        }

        const lang = languageRef.current;
        const dict = I18N[lang];
        const summary = message.summary;

        if (message.reason === 'KDS_READY') {
          const orderPart = summary?.orderCode ? ` · ${summary.orderCode}` : '';
          const tablePart = summary?.tableLabel ? ` (${summary.tableLabel[lang]})` : '';
          showToast(
            'emerald',
            `${dict.liveSync.cashierReadyTitle}${orderPart}`,
            `${dict.liveSync.cashierReadyDetail}${tablePart}`
          );
        } else if (
          message.reason === 'ORDER_FIRED' ||
          message.reason === 'TABLE_QR_ORDER' ||
          message.reason === 'DELIVERY_ORDER'
        ) {
          const orderPart = summary?.orderCode ? ` · ${summary.orderCode}` : '';
          const tablePart = summary?.tableLabel ? `${summary.tableLabel[lang]} · ` : '';
          showToast(
            'amber',
            `${dict.liveSync.kdsOrderTitle}${orderPart}`,
            `${tablePart}${dict.liveSync.kdsOrderDetail} (${latencyMs}ms)`
          );
        } else if (message.reason === 'FLOORPLAN_UPDATED') {
          showToast(
            'sky',
            dict.liveSync.floorplanSyncedTitle,
            `${dict.liveSync.floorplanSyncedDetail} (${latencyMs}ms)`
          );
        }
      },
    });

    syncBusRef.current = bus;

    const heartbeatId = window.setInterval(() => {
      bus.sendHeartbeat();
      bus.pruneStalePeers();
    }, HEARTBEAT_INTERVAL_MS);

    const onBeforeUnload = () => {
      bus.dispose();
    };
    window.addEventListener('beforeunload', onBeforeUnload);

    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      window.clearInterval(heartbeatId);
      bus.dispose();
      syncBusRef.current = null;
    };
  }, [showToast]);

  // Announce workspace / branch changes to connected peer tabs
  useEffect(() => {
    syncBusRef.current?.updateLocalContext(activeWorkspace, activeBranchId);
  }, [activeWorkspace, activeBranchId]);

  const currentBranch = BRANCH_PROFILES[activeBranchId];
  const currentState = branchStates[activeBranchId];

  const selectedTable = useMemo(
    () => currentState.tables.find((t) => t.id === selectedTableId) ?? currentState.tables[0],
    [currentState.tables, selectedTableId]
  );

  const selectedTablePricing = useMemo(
    () =>
      calculateTicketPricing(
        selectedTable.lines,
        selectedTable.promoCode,
        selectedTable.vatEnabled
      ),
    [selectedTable.lines, selectedTable.promoCode, selectedTable.vatEnabled]
  );

  const kdsTelemetry = useMemo(
    () => computeKdsTelemetry(currentState.kdsTickets, currentState.paidOrders),
    [currentState.kdsTickets, currentState.paidOrders]
  );

  const analytics = useMemo(
    () =>
      computeShiftAnalytics(
        currentBranch,
        currentState.paidOrders,
        currentState.kdsTickets,
        currentState.inventory
      ),
    [currentBranch, currentState.paidOrders, currentState.kdsTickets, currentState.inventory]
  );

  const lowStockAlerts = useMemo(
    () => getLowStockAlerts(currentState.inventory),
    [currentState.inventory]
  );

  const purchaseOrder = useMemo(
    () => buildRestockPurchaseOrder(currentBranch, currentState.inventory, lastSavedAtMs),
    [currentBranch, currentState.inventory, lastSavedAtMs]
  );

  const activeTableCount = useMemo(
    () => currentState.tables.filter((t) => t.status !== 'available' || t.lines.length > 0).length,
    [currentState.tables]
  );

  const fireCodeCapacity = useMemo(
    () => computeFireCodeCapacity(currentState.tables),
    [currentState.tables]
  );

  const darcyResult = useMemo(() => evaluateDarcyEspresso(darcyInput), [darcyInput]);
  const newsvendorResult = useMemo(
    () => evaluateNewsvendorPastryPar(newsvendorInput),
    [newsvendorInput]
  );
  const exactErlangResult = useMemo(
    () =>
      evaluateExactErlangC({
        lambdaPerHour: queueOrdersPerHour * BARISTA_ORDER_SHARE * (rushActive ? 1.45 : 1.0),
        muPerHour: BARISTA_SERVICE_RATE_PER_HOUR,
        servers: baristaCount,
        slaMinutes: 7.0,
      }),
    [queueOrdersPerHour, rushActive, baristaCount]
  );

  const commitBranchMutation = useCallback(
    (
      updater: (prev: BranchState) => BranchState,
      syncMeta?: { reason: PosSyncReason; summary?: PosSyncSummary }
    ) => {
      const current = branchStatesRef.current[activeBranchId];
      const next = updater(current);
      const nextAll: Record<BranchId, BranchState> = {
        ...branchStatesRef.current,
        [activeBranchId]: next,
      };
      branchStatesRef.current = nextAll;
      startTransition(() => {
        setBranchStates(nextAll);
      });

      if (syncMeta) {
        syncBusRef.current?.publishStateSync({
          branchId: activeBranchId,
          branchState: next,
          reason: syncMeta.reason,
          summary: syncMeta.summary,
        });
      }
      return next;
    },
    [activeBranchId]
  );

  const switchBranch = useCallback((branchId: BranchId) => {
    const firstTableId = branchStatesRef.current[branchId]?.tables[0]?.id ?? 'T01';
    startTransition(() => {
      setActiveBranchId(branchId);
      setSelectedTableId(firstTableId);
    });
  }, []);

  const addItemToTable = useCallback(
    (
      item: MenuItem,
      quantity = 1,
      modifiers: ModifierOption[] = [],
      note = '',
      targetTableId?: string
    ) => {
      const tId = targetTableId ?? selectedTableId;
      const sig = getLineSignature(item.id, modifiers, note);
      const stamp = Date.now();

      commitBranchMutation((prev) => ({
        ...prev,
        tables: prev.tables.map((table) => {
          if (table.id !== tId) return table;
          const existingIdx = table.lines.findIndex(
            (l) => getLineSignature(l.menuItemId, l.modifiers, l.note) === sig
          );

          const nextLines = [...table.lines];
          if (existingIdx >= 0) {
            const updated = updateOrderLineQuantity(
              nextLines[existingIdx],
              nextLines[existingIdx].quantity + quantity
            );
            if (updated) nextLines[existingIdx] = updated;
          } else {
            nextLines.push(createOrderLine(item, quantity, modifiers, note));
          }

          return {
            ...table,
            lines: nextLines,
            status: table.status === 'available' ? 'serving' : table.status,
            seatedAtMs: table.seatedAtMs ?? stamp,
            guestCount:
              table.guestCount > 0 ? table.guestCount : Math.min(2, Math.max(1, table.seats)),
          };
        }),
      }));
    },
    [selectedTableId, commitBranchMutation]
  );

  const changeLineQuantity = useCallback(
    (lineId: string, delta: number) => {
      commitBranchMutation((prev) => ({
        ...prev,
        tables: prev.tables.map((table) => {
          if (table.id !== selectedTableId) return table;
          const nextLines = table.lines
            .map((line) =>
              line.lineId === lineId ? updateOrderLineQuantity(line, line.quantity + delta) : line
            )
            .filter((line): line is NonNullable<typeof line> => line !== null);

          const isEmpty = nextLines.length === 0;
          return {
            ...table,
            lines: nextLines,
            status: isEmpty && !table.firedToKdsOrderCode ? 'available' : table.status,
            seatedAtMs: isEmpty && !table.firedToKdsOrderCode ? null : table.seatedAtMs,
            promoCode: isEmpty ? '' : table.promoCode,
          };
        }),
      }));
    },
    [selectedTableId, commitBranchMutation]
  );

  const clearActiveTicket = useCallback(() => {
    commitBranchMutation((prev) => ({
      ...prev,
      tables: prev.tables.map((table) =>
        table.id === selectedTableId
          ? {
              ...table,
              lines: [],
              promoCode: '',
              status: 'available',
              seatedAtMs: null,
              guestCount: 0,
              firedToKdsOrderCode: null,
            }
          : table
      ),
    }));
  }, [selectedTableId, commitBranchMutation]);

  const setActivePromoCode = useCallback(
    (code: string) => {
      commitBranchMutation((prev) => ({
        ...prev,
        tables: prev.tables.map((table) =>
          table.id === selectedTableId ? { ...table, promoCode: code.toUpperCase() } : table
        ),
      }));
    },
    [selectedTableId, commitBranchMutation]
  );

  const toggleActiveVat = useCallback(() => {
    commitBranchMutation((prev) => ({
      ...prev,
      tables: prev.tables.map((table) =>
        table.id === selectedTableId ? { ...table, vatEnabled: !table.vatEnabled } : table
      ),
    }));
  }, [selectedTableId, commitBranchMutation]);

  const fireActiveTableToKds = useCallback((): string | null => {
    const state = branchStatesRef.current[activeBranchId];
    const table = state.tables.find((t) => t.id === selectedTableId);
    if (!table || table.lines.length === 0) return null;

    if (table.firedToKdsOrderCode) {
      return table.firedToKdsOrderCode;
    }

    const stamp = Date.now();
    const nextSeq = state.orderSeq + 1;
    const orderCode = formatOrderCode(nextSeq);

    const kdsTicket = createKdsTicketFromOrder({
      orderCode,
      branchId: activeBranchId,
      tableId: table.id,
      tableLabel: table.label,
      channel: table.kind,
      source: 'pos',
      lines: table.lines,
      nowMs: stamp,
      isPaid: false,
    });

    const { updatedInventory } = deductInventoryForOrder(state.inventory, table.lines, MENU_MAP);

    commitBranchMutation(
      (prev) => ({
        ...prev,
        orderSeq: nextSeq,
        kdsTickets: [kdsTicket, ...prev.kdsTickets],
        inventory: updatedInventory,
        tables: prev.tables.map((t) =>
          t.id === selectedTableId
            ? {
                ...t,
                status: 'awaiting-payment',
                firedToKdsOrderCode: orderCode,
              }
            : t
        ),
      }),
      {
        reason: 'ORDER_FIRED',
        summary: {
          orderCode,
          tableCode: table.code,
          tableLabel: table.label,
          itemCount: table.lines.reduce((sum, l) => sum + l.quantity, 0),
        },
      }
    );

    showToast(
      'amber',
      language === 'vi'
        ? `Đã đẩy ${orderCode} sang Bếp KDS`
        : `Fired ${orderCode} to Kitchen Display`,
      language === 'vi'
        ? `${table.label.vi} · Đã tự động khấu trừ định mức kho`
        : `${table.label.en} · Recipe BOM stock auto-deducted`
    );

    return orderCode;
  }, [activeBranchId, language, selectedTableId, showToast, commitBranchMutation]);

  const settleActiveOrder = useCallback(
    (
      paymentMethod: PaymentMethod,
      amountTenderedVnd: number,
      customOrderMemo?: string
    ): PaidOrderRecord | null => {
      const state = branchStatesRef.current[activeBranchId];
      const table = state.tables.find((t) => t.id === selectedTableId);
      if (!table || table.lines.length === 0) return null;

      const pricing = calculateTicketPricing(table.lines, table.promoCode, table.vatEnabled);
      const tendered =
        paymentMethod === 'cash' ? amountTenderedVnd : pricing.grandTotalVnd;
      const changeInfo = calculateCashChange(pricing.grandTotalVnd, tendered);
      if (!changeInfo.valid) return null;

      const stamp = Date.now();
      const alreadyFired = Boolean(table.firedToKdsOrderCode);
      const nextSeq = alreadyFired ? state.orderSeq : state.orderSeq + 1;
      const orderCode = table.firedToKdsOrderCode ?? formatOrderCode(nextSeq);
      const orderMemo =
        customOrderMemo && customOrderMemo.trim().length > 0
          ? customOrderMemo.trim()
          : buildAutoFillOrderMemo(currentBranch.shortCode, orderCode, table.code);

      let nextKdsTickets = state.kdsTickets;
      let nextInventory = state.inventory;
      let prepDurationSeconds = 165;

      if (!alreadyFired) {
        const newTicket = createKdsTicketFromOrder({
          orderCode,
          branchId: activeBranchId,
          tableId: table.id,
          tableLabel: table.label,
          channel: table.kind,
          source: 'pos',
          lines: table.lines,
          nowMs: stamp,
          isPaid: true,
        });
        nextKdsTickets = [newTicket, ...state.kdsTickets];
        nextInventory = deductInventoryForOrder(state.inventory, table.lines, MENU_MAP)
          .updatedInventory;
      } else {
        const matchedKds = state.kdsTickets.find((t) => t.orderCode === orderCode);
        if (matchedKds && matchedKds.readyAtMs !== null) {
          prepDurationSeconds = Math.max(
            15,
            Math.floor((matchedKds.readyAtMs - matchedKds.createdAtMs) / 1000)
          );
        }
        nextKdsTickets = state.kdsTickets.map((t) =>
          t.orderCode === orderCode ? { ...t, isPaid: true } : t
        );
      }

      const currentHour = Math.min(14, Math.max(7, new Date(stamp).getHours()));
      const paidRecord: PaidOrderRecord = {
        orderCode,
        branchId: activeBranchId,
        tableId: table.id,
        tableLabel: table.label,
        channel: table.kind,
        cashierName: currentBranch.cashierName,
        paidAtMs: stamp,
        hourBucket: currentHour,
        lines: table.lines,
        pricing,
        paymentMethod,
        amountTenderedVnd: changeInfo.tenderedVnd,
        changeDueVnd: changeInfo.changeDueVnd,
        prepDurationSeconds,
        slaMet: prepDurationSeconds <= SLA_CRITICAL_SECONDS,
        orderMemo,
      };

      commitBranchMutation(
        (prev) => ({
          ...prev,
          orderSeq: nextSeq,
          kdsTickets: nextKdsTickets,
          inventory: nextInventory,
          paidOrders: [paidRecord, ...prev.paidOrders],
          tables: prev.tables.map((t) =>
            t.id === selectedTableId
              ? {
                  ...t,
                  lines: [],
                  promoCode: '',
                  status: 'available',
                  seatedAtMs: null,
                  guestCount: 0,
                  firedToKdsOrderCode: null,
                }
              : t
          ),
        }),
        {
          reason: 'ORDER_SETTLED',
          summary: {
            orderCode,
            tableCode: table.code,
            tableLabel: table.label,
          },
        }
      );

      showToast(
        'emerald',
        language === 'vi'
          ? `Thanh toán thành công ${orderCode}`
          : `Payment Settled · ${orderCode}`,
        language === 'vi'
          ? 'Doanh thu ca, Bếp KDS, Tồn kho & Sổ cái đã lưu tự động'
          : 'Shift revenue, KDS ticket, BOM stock & ledger persisted'
      );

      return paidRecord;
    },
    [
      activeBranchId,
      currentBranch.cashierName,
      currentBranch.shortCode,
      language,
      selectedTableId,
      showToast,
      commitBranchMutation,
    ]
  );

  const advanceKdsStatus = useCallback(
    (ticketId: string, nextStatus: KdsStatus) => {
      const stamp = Date.now();
      const targetBefore = branchStatesRef.current[activeBranchId].kdsTickets.find(
        (t) => t.id === ticketId
      );

      commitBranchMutation(
        (prev) => {
          const target = prev.kdsTickets.find((t) => t.id === ticketId);
          const updatedTickets = prev.kdsTickets.map((ticket) =>
            ticket.id === ticketId ? transitionKdsTicket(ticket, nextStatus, stamp) : ticket
          );

          let updatedPaidOrders = prev.paidOrders;
          if (target && nextStatus === 'ready') {
            const bumpSeconds = Math.max(15, Math.floor((stamp - target.createdAtMs) / 1000));
            updatedPaidOrders = prev.paidOrders.map((order) =>
              order.orderCode === target.orderCode
                ? {
                    ...order,
                    prepDurationSeconds: bumpSeconds,
                    slaMet: bumpSeconds <= SLA_CRITICAL_SECONDS,
                  }
                : order
            );
          }

          return {
            ...prev,
            kdsTickets: updatedTickets,
            paidOrders: updatedPaidOrders,
          };
        },
        {
          reason: nextStatus === 'ready' ? 'KDS_READY' : 'KDS_UPDATED',
          summary: targetBefore
            ? {
                orderCode: targetBefore.orderCode,
                tableLabel: targetBefore.tableLabel,
                kdsStatus: nextStatus,
              }
            : undefined,
        }
      );
    },
    [activeBranchId, commitBranchMutation]
  );

  const toggleKdsTicketItem = useCallback(
    (ticketId: string, lineId: string) => {
      commitBranchMutation(
        (prev) => ({
          ...prev,
          kdsTickets: prev.kdsTickets.map((ticket) =>
            ticket.id === ticketId ? toggleKdsItemComplete(ticket, lineId) : ticket
          ),
        }),
        { reason: 'KDS_UPDATED' }
      );
    },
    [commitBranchMutation]
  );

  const simulateIncomingDelivery = useCallback(() => {
    const stamp = Date.now();
    const state = branchStatesRef.current[activeBranchId];
    const nextSeq = state.orderSeq + 1;
    const orderCode = formatOrderCode(nextSeq);
    const grabRef = 900 + (nextSeq % 95);

    const sizeL = DRINK_SIZE_MODIFIERS.find((m) => m.id === 'size-l')!;
    const oatMod = DRINK_ADDON_MODIFIERS.find((m) => m.id === 'addon-oat')!;

    const lines = [
      createOrderLine(MENU_MAP['item-dirty-matcha'], 1, [sizeL, oatMod], 'Ít đá'),
      createOrderLine(MENU_MAP['item-salmon-tartine'], 1, [], 'Tách sốt riêng'),
      createOrderLine(MENU_MAP['item-croissant'], 1, [], 'Làm nóng'),
    ];

    const tableLabel = { vi: `GrabFood #GF-${grabRef}`, en: `GrabFood #GF-${grabRef}` };
    const newTicket = createKdsTicketFromOrder({
      orderCode,
      branchId: activeBranchId,
      tableId: 'DELIVERY',
      tableLabel,
      channel: 'delivery',
      source: 'delivery',
      lines,
      nowMs: stamp,
      isPaid: true,
      priority: 'rush',
    });

    const { updatedInventory } = deductInventoryForOrder(state.inventory, lines, MENU_MAP);

    commitBranchMutation(
      (prev) => ({
        ...prev,
        orderSeq: nextSeq,
        kdsTickets: [newTicket, ...prev.kdsTickets],
        inventory: updatedInventory,
      }),
      {
        reason: 'DELIVERY_ORDER',
        summary: {
          orderCode,
          tableLabel,
        },
      }
    );

    showToast(
      'sky',
      language === 'vi'
        ? `Đơn GrabFood mới ${orderCode}`
        : `Incoming GrabFood ${orderCode}`,
      language === 'vi'
        ? 'Đã thêm vào hàng đợi Bếp KDS & trừ kho nguyên liệu'
        : 'Added to KDS queue & BOM ingredients deducted'
    );
  }, [activeBranchId, language, showToast, commitBranchMutation]);

  const submitTableQrOrder = useCallback(
    (input: TableQrOrderInput): TableQrOrderResult | null => {
      const validItems = input.items.filter((entry) => entry.quantity > 0);
      if (validItems.length === 0) return null;

      const state = branchStatesRef.current[activeBranchId];
      const table = state.tables.find((t) => t.id === input.tableId);
      if (!table) return null;

      const stamp = Date.now();
      const nextSeq = state.orderSeq + 1;
      const orderCode = formatOrderCode(nextSeq);
      const orderMemo = buildAutoFillOrderMemo(currentBranch.shortCode, orderCode, table.code);
      const cleanNote = input.guestNote.trim().slice(0, 120);

      const newLines = validItems.map((entry, idx) =>
        createOrderLine(
          entry.item,
          entry.quantity,
          [],
          idx === 0 ? cleanNote : '',
          `qr-${orderCode}-${entry.item.id}-${stamp.toString(36)}`
        )
      );

      const pricing = calculateTicketPricing(newLines, '', true);

      const kdsTicket = createKdsTicketFromOrder({
        orderCode,
        branchId: activeBranchId,
        tableId: table.id,
        tableLabel: table.label,
        channel: table.kind,
        source: 'table-qr',
        lines: newLines,
        nowMs: stamp,
        isPaid: input.prepaidVietQr,
        priority: 'normal',
      });

      const deduction = deductInventoryForOrder(state.inventory, newLines, MENU_MAP);
      const currentHour = Math.min(14, Math.max(7, new Date(stamp).getHours()));

      const paidRecord: PaidOrderRecord | null = input.prepaidVietQr
        ? {
            orderCode,
            branchId: activeBranchId,
            tableId: table.id,
            tableLabel: {
              vi: `${table.label.vi} (QR Self-Order)`,
              en: `${table.label.en} (QR Self-Order)`,
            },
            channel: table.kind,
            cashierName: 'Table QR Self-Order',
            paidAtMs: stamp,
            hourBucket: currentHour,
            lines: newLines,
            pricing,
            paymentMethod: 'vietqr',
            amountTenderedVnd: pricing.grandTotalVnd,
            changeDueVnd: 0,
            prepDurationSeconds: 150,
            slaMet: true,
            orderMemo,
          }
        : null;

      commitBranchMutation(
        (prev) => ({
          ...prev,
          orderSeq: nextSeq,
          kdsTickets: [kdsTicket, ...prev.kdsTickets],
          inventory: deduction.updatedInventory,
          paidOrders: paidRecord ? [paidRecord, ...prev.paidOrders] : prev.paidOrders,
          tables: prev.tables.map((t) => {
            if (t.id !== table.id) return t;
            if (input.prepaidVietQr) {
              return {
                ...t,
                status: t.status === 'available' ? 'serving' : t.status,
                seatedAtMs: t.seatedAtMs ?? stamp,
                guestCount: t.guestCount > 0 ? t.guestCount : Math.min(2, Math.max(1, t.seats)),
              };
            }
            return {
              ...t,
              lines: [...t.lines, ...newLines],
              status: 'awaiting-payment',
              seatedAtMs: t.seatedAtMs ?? stamp,
              guestCount: t.guestCount > 0 ? t.guestCount : Math.min(2, Math.max(1, t.seats)),
              firedToKdsOrderCode: orderCode,
            };
          }),
        }),
        {
          reason: 'TABLE_QR_ORDER',
          summary: {
            orderCode,
            tableCode: table.code,
            tableLabel: table.label,
            itemCount: pricing.itemCount,
          },
        }
      );

      showToast(
        'emerald',
        language === 'vi'
          ? `Đơn QR Tại Bàn ${orderCode} đã đẩy thẳng tới Bếp KDS`
          : `Table QR Order ${orderCode} pushed straight to KDS`,
        language === 'vi'
          ? `${table.label.vi} · ${pricing.itemCount} món · Kho BOM đã khấu trừ`
          : `${table.label.en} · ${pricing.itemCount} items · BOM stock auto-deducted`
      );

      return {
        orderCode,
        orderMemo,
        grandTotalVnd: pricing.grandTotalVnd,
        prepaid: input.prepaidVietQr,
        lowStockTriggered: deduction.lowStockAlerts.length,
      };
    },
    [activeBranchId, currentBranch.shortCode, language, showToast, commitBranchMutation]
  );

  // Interactive Floorplan Table Designer mutations
  const addTableToFloorplan = useCallback(
    (draft: NewTableDraft): FloorplanMutationResult => {
      const state = branchStatesRef.current[activeBranchId];
      const result = addFloorplanTable(state.tables, draft);
      if (!result.ok) return result;

      commitBranchMutation(
        (prev) => ({
          ...prev,
          tables: result.tables,
        }),
        {
          reason: 'FLOORPLAN_UPDATED',
          summary: result.affectedTable
            ? {
                tableCode: result.affectedTable.code,
                tableLabel: result.affectedTable.label,
              }
            : undefined,
        }
      );

      const dict = I18N[language];
      showToast(
        'emerald',
        `${dict.floorplanDesigner.addedToast}${result.affectedTable ? ` · ${result.affectedTable.code}` : ''}`
      );
      return result;
    },
    [activeBranchId, commitBranchMutation, language, showToast]
  );

  const updateTableInFloorplan = useCallback(
    (tableId: string, patch: TableUpdatePatch): FloorplanMutationResult => {
      const state = branchStatesRef.current[activeBranchId];
      const result = updateFloorplanTable(state.tables, tableId, patch);
      if (!result.ok) return result;

      commitBranchMutation(
        (prev) => ({
          ...prev,
          tables: result.tables,
        }),
        { reason: 'FLOORPLAN_UPDATED' }
      );
      return result;
    },
    [activeBranchId, commitBranchMutation]
  );

  const reorderTableInFloorplan = useCallback(
    (tableId: string, direction: 'up' | 'down'): FloorplanMutationResult => {
      const state = branchStatesRef.current[activeBranchId];
      const result = reorderFloorplanTable(state.tables, tableId, direction);
      if (!result.ok) return result;

      commitBranchMutation(
        (prev) => ({
          ...prev,
          tables: result.tables,
        }),
        { reason: 'FLOORPLAN_UPDATED' }
      );
      return result;
    },
    [activeBranchId, commitBranchMutation]
  );

  const removeTableFromFloorplan = useCallback(
    (tableId: string): FloorplanMutationResult => {
      const state = branchStatesRef.current[activeBranchId];
      const result = removeFloorplanTable(state.tables, tableId);
      if (!result.ok) return result;

      commitBranchMutation(
        (prev) => ({
          ...prev,
          tables: result.tables,
        }),
        { reason: 'FLOORPLAN_UPDATED' }
      );

      if (selectedTableId === tableId && result.tables.length > 0) {
        setSelectedTableId(result.tables[0].id);
      }

      const dict = I18N[language];
      showToast(
        'sky',
        `${dict.floorplanDesigner.removedToast}${result.affectedTable ? ` · ${result.affectedTable.code}` : ''}`
      );
      return result;
    },
    [activeBranchId, commitBranchMutation, language, selectedTableId, showToast]
  );

  const moveTableOnFloorplan = useCallback(
    (tableId: string, floorX: number, floorZ: number): FloorplanMutationResult => {
      const state = branchStatesRef.current[activeBranchId];
      const result = moveFloorplanTable(state.tables, tableId, floorX, floorZ);
      if (!result.ok) return result;
      commitBranchMutation(
        (prev) => ({
          ...prev,
          tables: result.tables,
        }),
        { reason: 'FLOORPLAN_UPDATED' }
      );
      return result;
    },
    [activeBranchId, commitBranchMutation]
  );

  const acquireSeatLock = useCallback(
    (tableId: string, guestName = 'Walk-in VIP', partySize = 2, terminalId = 'POS-BAR-01') => {
      const res = acquireTableSeatLock(tableLocks, {
        branchId: activeBranchId,
        tableId,
        terminalId,
        guestName,
        partySize,
        nowMs: Date.now(),
      });
      setTableLocks(res.locksByTable);
      if (!res.ok) {
        setLastLockConflict(res);
        showToast(
          'rose',
          `HTTP 409 · ${res.code}`,
          language === 'vi' ? res.messageVi : res.messageEn
        );
      } else {
        setLastLockConflict(null);
        showToast(
          'emerald',
          `${res.lock.lockId} · ${tableId}`,
          language === 'vi' ? res.messageVi : res.messageEn
        );
      }
      return res;
    },
    [activeBranchId, language, showToast, tableLocks]
  );

  const simulateContending409Lock = useCallback(
    (tableId: string) => {
      let currentLocks = tableLocks;
      if (!currentLocks[tableId]) {
        const seed = acquireTableSeatLock(currentLocks, {
          branchId: activeBranchId,
          tableId,
          terminalId: 'POS-BAR-01',
          guestName: 'VIP Booth Hold',
          partySize: 2,
          nowMs: Date.now(),
        });
        currentLocks = seed.locksByTable;
      }
      const conflict = acquireTableSeatLock(currentLocks, {
        branchId: activeBranchId,
        tableId,
        terminalId: 'HOST-IPAD-02',
        guestName: 'Contending Party',
        partySize: 4,
        nowMs: Date.now() + 2000,
      });
      setTableLocks(conflict.locksByTable);
      setLastLockConflict(conflict);
      showToast(
        'rose',
        `HTTP 409 CONFLICT · ${tableId}`,
        language === 'vi' ? conflict.messageVi : conflict.messageEn
      );
      return conflict;
    },
    [activeBranchId, language, showToast, tableLocks]
  );

  const releaseSeatLock = useCallback(
    (tableId: string) => {
      const res = releaseTableSeatLock(tableLocks, tableId);
      setTableLocks(res.locksByTable);
      setLastLockConflict(null);
      if (res.released) {
        showToast(
          'sky',
          language === 'vi' ? `Đã mở khóa chỗ ${tableId}` : `Released seat lock on ${tableId}`
        );
      }
      return res;
    },
    [language, showToast, tableLocks]
  );

  const restockIngredient = useCallback(
    (ingredientId: string) => {
      commitBranchMutation(
        (prev) => ({
          ...prev,
          inventory: restockInventoryItem(prev.inventory, ingredientId),
        }),
        { reason: 'INVENTORY_UPDATED' }
      );

      showToast(
        'emerald',
        language === 'vi' ? 'Đã nhập bổ sung tồn kho' : 'Inventory restocked',
        language === 'vi'
          ? 'Định mức nguyên liệu chi nhánh đã cập nhật & lưu sổ cái'
          : 'Branch stock balance updated & persisted to ledger'
      );
    },
    [language, showToast, commitBranchMutation]
  );

  const restockAllLowStock = useCallback(() => {
    commitBranchMutation(
      (prev) => ({
        ...prev,
        inventory: restockAllLowStockItems(prev.inventory),
      }),
      { reason: 'INVENTORY_UPDATED' }
    );

    showToast(
      'emerald',
      language === 'vi' ? 'Đã nhập đủ toàn bộ mã dưới ngưỡng' : 'Restocked all low-stock SKUs',
      language === 'vi'
        ? 'Tất cả nguyên liệu đã phục hồi trạng thái Ổn Định'
        : 'All branch ingredients restored to healthy threshold'
    );
  }, [language, showToast, commitBranchMutation]);

  const fireQuickOrderFromRoastery = useCallback(
    (
      tableId: string,
      menuItemId: string
    ):
      | { ok: true; httpStatus: 200; orderCode: string; item: MenuItem }
      | { ok: false; httpStatus: 409; blockingIngredientId: string } => {
      const state = branchStatesRef.current[activeBranchId];
      const table = state.tables.find((t) => t.id === tableId);
      const item = MENU_MAP[menuItemId];
      if (!table || !item) {
        return { ok: false, httpStatus: 409, blockingIngredientId: 'unknown' };
      }

      // Atomic stock availability check (mirrors .NET 10 HTTP 409 Conflict lock)
      const invById = new Map(state.inventory.map((ing) => [ing.id, ing]));
      for (const req of item.recipe) {
        const stock = invById.get(req.ingredientId);
        if (!stock || stock.currentStock < req.amount) {
          showToast(
            'rose',
            `409 OUT OF STOCK · ${item.sku}`,
            language === 'vi'
              ? `${stock?.name.vi ?? req.ingredientId} đã hết tồn kho · Chạm Nhập Kho để mở khóa`
              : `${stock?.name.en ?? req.ingredientId} hit 0 stock · Atomic inventory lock active`
          );
          return { ok: false, httpStatus: 409, blockingIngredientId: req.ingredientId };
        }
      }

      const stamp = Date.now();
      const nextSeq = state.orderSeq + 1;
      const orderCode = formatOrderCode(nextSeq);
      const line = createOrderLine(
        item,
        1,
        [],
        '',
        `r3d-${orderCode}-${item.id}-${stamp.toString(36)}`
      );

      const kdsTicket = createKdsTicketFromOrder({
        orderCode,
        branchId: activeBranchId,
        tableId: table.id,
        tableLabel: table.label,
        channel: table.kind,
        source: 'pos',
        lines: [line],
        nowMs: stamp,
        isPaid: false,
        priority: 'normal',
      });

      const { updatedInventory } = deductInventoryForOrder(state.inventory, [line], MENU_MAP);

      commitBranchMutation(
        (prev) => ({
          ...prev,
          orderSeq: nextSeq,
          kdsTickets: [kdsTicket, ...prev.kdsTickets],
          inventory: updatedInventory,
          tables: prev.tables.map((t) => {
            if (t.id !== table.id) return t;
            const existingIdx = t.lines.findIndex(
              (l) => getLineSignature(l.menuItemId, l.modifiers, l.note) === getLineSignature(item.id, [], '')
            );
            const nextLines = [...t.lines];
            if (existingIdx >= 0) {
              const updated = updateOrderLineQuantity(
                nextLines[existingIdx],
                nextLines[existingIdx].quantity + 1
              );
              if (updated) nextLines[existingIdx] = updated;
            } else {
              nextLines.push(line);
            }
            return {
              ...t,
              lines: nextLines,
              status: 'serving',
              seatedAtMs: t.seatedAtMs ?? stamp,
              guestCount: t.guestCount > 0 ? t.guestCount : Math.min(2, Math.max(1, t.seats)),
              firedToKdsOrderCode: orderCode,
            };
          }),
        }),
        {
          reason: 'ORDER_FIRED',
          summary: {
            orderCode,
            tableCode: table.code,
            tableLabel: table.label,
            itemCount: 1,
          },
        }
      );

      showToast(
        'amber',
        language === 'vi'
          ? `${table.code} -> Bếp KDS · ${orderCode}`
          : `${table.code} -> Espresso KDS · ${orderCode}`,
        language === 'vi'
          ? `${item.name.vi} · Đồng bộ BroadcastChannel & trừ kho BOM`
          : `${item.name.en} · BroadcastChannel KDS synced & stock deducted`
      );

      return { ok: true, httpStatus: 200, orderCode, item };
    },
    [activeBranchId, language, showToast, commitBranchMutation]
  );

  const triggerRushHourOrderBurst = useCallback(
    (
      specs: Array<{ tableId: string; menuItemId: string; quantity: number }>
    ): Array<{ tableId: string; orderCode: string; menuItemId: string }> => {
      const state = branchStatesRef.current[activeBranchId];
      const stamp = Date.now();
      let seqCursor = state.orderSeq;
      let rollingInventory = state.inventory;
      const newTickets: BranchState['kdsTickets'] = [];
      const tableLinesByTableId = new Map<string, { line: ReturnType<typeof createOrderLine>; orderCode: string }>();
      const fired: Array<{ tableId: string; orderCode: string; menuItemId: string }> = [];

      for (let i = 0; i < specs.length; i++) {
        const spec = specs[i];
        const table = state.tables.find((t) => t.id === spec.tableId);
        const item = MENU_MAP[spec.menuItemId];
        if (!table || !item) continue;

        // Ensure we don't dip below 0 on limited items during burst
        const invMap = new Map(rollingInventory.map((ing) => [ing.id, ing]));
        const hasStock = item.recipe.every((r) => (invMap.get(r.ingredientId)?.currentStock ?? 0) >= r.amount * spec.quantity);
        const resolvedItem = hasStock ? item : MENU_MAP['item-citrus-coldbrew'];

        seqCursor += 1;
        const orderCode = formatOrderCode(seqCursor);
        const line = createOrderLine(
          resolvedItem,
          spec.quantity,
          [],
          'Rush Hour',
          `rush-${orderCode}-${resolvedItem.id}-${i}`
        );

        const ticket = createKdsTicketFromOrder({
          orderCode,
          branchId: activeBranchId,
          tableId: table.id,
          tableLabel: table.label,
          channel: table.kind,
          source: 'pos',
          lines: [line],
          nowMs: stamp - i * 18_000,
          isPaid: false,
          priority: 'rush',
        });

        newTickets.push({
          ...ticket,
          status: i % 2 === 0 ? 'preparing' : 'queued',
          startedAtMs: i % 2 === 0 ? stamp - i * 10_000 : null,
        });
        rollingInventory = deductInventoryForOrder(rollingInventory, [line], MENU_MAP).updatedInventory;
        tableLinesByTableId.set(table.id, { line, orderCode });
        fired.push({ tableId: table.id, orderCode, menuItemId: resolvedItem.id });
      }

      if (fired.length === 0) return [];

      commitBranchMutation(
        (prev) => ({
          ...prev,
          orderSeq: seqCursor,
          kdsTickets: [...newTickets, ...prev.kdsTickets],
          inventory: rollingInventory,
          tables: prev.tables.map((t) => {
            const added = tableLinesByTableId.get(t.id);
            if (!added) return t;
            return {
              ...t,
              lines: [...t.lines, added.line],
              status: 'serving',
              seatedAtMs: t.seatedAtMs ?? stamp,
              guestCount: t.guestCount > 0 ? t.guestCount : Math.min(2, Math.max(1, t.seats)),
              firedToKdsOrderCode: added.orderCode,
            };
          }),
        }),
        {
          reason: 'ORDER_FIRED',
          summary: {
            orderCode: fired[0].orderCode,
            tableCode: 'T01-T08',
            tableLabel: { vi: 'Cao Điểm 8 Bàn', en: '8-Table Rush Surge' },
            itemCount: fired.length,
          },
        }
      );

      showToast(
        'amber',
        language === 'vi'
          ? `CAO ĐIỂM +3x · ${fired.length} phiếu đồng loạt tới Bar KDS`
          : `RUSH HOUR SURGE (+3x) · ${fired.length} tickets fired to KDS`,
        language === 'vi'
          ? 'Tải Barista tăng vọt >94% · Thêm +1 Barista hoặc Bump KDS để giải tỏa'
          : 'Barista utilization spiked 94%+ · Add +1 Barista or Bump KDS to clear'
      );

      return fired;
    },
    [activeBranchId, language, showToast, commitBranchMutation]
  );

  const bumpNextKdsPassTicket = useCallback((): {
    orderCode: string;
    tableId: string;
    nextStatus: 'ready' | 'served';
  } | null => {
    const state = branchStatesRef.current[activeBranchId];
    const preparing = state.kdsTickets
      .filter((t) => t.status === 'preparing')
      .sort((a, b) => a.createdAtMs - b.createdAtMs);
    const queued = state.kdsTickets
      .filter((t) => t.status === 'queued')
      .sort((a, b) => a.createdAtMs - b.createdAtMs);
    const ready = state.kdsTickets
      .filter((t) => t.status === 'ready')
      .sort((a, b) => a.createdAtMs - b.createdAtMs);

    const pick =
      preparing.length > 0
        ? { ticket: preparing[0], nextStatus: 'ready' as const }
        : queued.length > 0
          ? { ticket: queued[0], nextStatus: 'ready' as const }
          : ready.length > 0
            ? { ticket: ready[0], nextStatus: 'served' as const }
            : null;

    if (!pick) return null;

    advanceKdsStatus(pick.ticket.id, pick.nextStatus);
    showToast(
      'emerald',
      language === 'vi'
        ? `Bump KDS · ${pick.ticket.orderCode} -> ${pick.nextStatus === 'ready' ? 'SẴN SÀNG' : 'ĐÃ RA MÓN'}`
        : `KDS Pass Bumped · ${pick.ticket.orderCode} -> ${pick.nextStatus.toUpperCase()}`,
      language === 'vi'
        ? `${pick.ticket.tableLabel.vi} · Đã đồng bộ BroadcastChannel`
        : `${pick.ticket.tableLabel.en} · Synced live across terminals`
    );

    return {
      orderCode: pick.ticket.orderCode,
      tableId: pick.ticket.tableId,
      nextStatus: pick.nextStatus,
    };
  }, [activeBranchId, advanceKdsStatus, language, showToast]);

  const resetShiftDemo = useCallback(() => {
    const freshNow = Date.now();
    const fresh = createFreshBranches(freshNow);
    clearPersistedShiftLedger();
    branchStatesRef.current = fresh;
    setBranchStates(fresh);
    setSelectedTableId('T01');
    syncBusRef.current?.publishStateSync({
      branchId: activeBranchId,
      branchState: fresh[activeBranchId],
      allBranchStates: fresh,
      reason: 'SHIFT_RESET',
    });
    showToast(
      'sky',
      language === 'vi' ? 'Đã đặt lại ca làm việc mẫu' : 'Shift demo state reset',
      language === 'vi'
        ? 'Sổ cái IndexedDB & localStorage đã khởi tạo lại dữ liệu gốc'
        : 'IndexedDB & localStorage ledger restored to clean shift baseline'
    );
  }, [activeBranchId, language, showToast]);

  return {
    nowMs,
    lastSavedAtMs,
    storageHydratedFromIdb,
    connectedTabs,
    lastSyncLatencyMs,
    language,
    setLanguage,
    currency,
    setCurrency,
    theme,
    setTheme,
    activeWorkspace,
    setActiveWorkspace,
    activeBranchId,
    switchBranch,
    currentBranch,
    currentState,
    selectedTableId,
    setSelectedTableId,
    selectedTable,
    selectedTablePricing,
    kdsTelemetry,
    analytics,
    lowStockAlerts,
    purchaseOrder,
    activeTableCount,
    toast,
    setToast,
    addItemToTable,
    changeLineQuantity,
    clearActiveTicket,
    setActivePromoCode,
    toggleActiveVat,
    fireActiveTableToKds,
    settleActiveOrder,
    advanceKdsStatus,
    toggleKdsTicketItem,
    simulateIncomingDelivery,
    submitTableQrOrder,
    addTableToFloorplan,
    updateTableInFloorplan,
    moveTableOnFloorplan,
    reorderTableInFloorplan,
    removeTableFromFloorplan,
    fireCodeCapacity,
    diurnalHour,
    setDiurnalHour,
    cameraMode,
    setCameraMode,
    baristaCount,
    setBaristaCount,
    rushActive,
    setRushActive,
    queueOrdersPerHour,
    setQueueOrdersPerHour,
    exactErlangResult,
    darcyInput,
    setDarcyInput,
    darcyResult,
    newsvendorInput,
    setNewsvendorInput,
    newsvendorResult,
    tableLocks,
    lastLockConflict,
    acquireSeatLock,
    simulateContending409Lock,
    releaseSeatLock,
    apiTransportMode,
    restockIngredient,
    restockAllLowStock,
    fireQuickOrderFromRoastery,
    triggerRushHourOrderBurst,
    bumpNextKdsPassTicket,
    resetShiftDemo,
  };
}
