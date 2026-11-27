import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import {
  calculateTicketPricing,
  createOrderLine,
  getLineSignature,
  updateOrderLineQuantity,
} from '../engines/pricingEngine';
import { calculateCashChange, formatOrderCode } from '../engines/paymentEngine';
import { buildAutoFillOrderMemo } from '../engines/vietQrEngine';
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

export function usePulseStore() {
  const [bootBundle] = useState(() => {
    const bootNow = Date.now();
    const fresh = createFreshBranches(bootNow);
    const hydrated = loadShiftLedgerSync(fresh);
    return { bootNow, fresh, hydrated };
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
    bootBundle.hydrated?.activeWorkspace ?? 'pos'
  );
  const [activeBranchId, setActiveBranchId] = useState<BranchId>(
    bootBundle.hydrated?.activeBranchId ?? 'q1-nguyenhue'
  );
  const [selectedTableId, setSelectedTableId] = useState<string>('T01');
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const [branchStates, setBranchStates] = useState<Record<BranchId, BranchState>>(
    () => bootBundle.hydrated?.branchStates ?? bootBundle.fresh
  );

  // If localStorage had no snapshot, check durable IndexedDB backup once on boot
  const idbCheckedRef = useRef(false);
  useEffect(() => {
    if (bootBundle.hydrated || idbCheckedRef.current) return;
    idbCheckedRef.current = true;
    void loadShiftLedgerFromIdb(bootBundle.fresh).then((idbLedger) => {
      if (!idbLedger) return;
      setBranchStates(idbLedger.branchStates);
      setActiveBranchId(idbLedger.activeBranchId);
      setActiveWorkspace(idbLedger.activeWorkspace);
      setLanguage(idbLedger.language);
      setCurrency(idbLedger.currency);
      setTheme(idbLedger.theme);
      setLastSavedAtMs(idbLedger.savedAtMs);
      setStorageHydratedFromIdb(true);
    });
  }, [bootBundle]);

  // Persist every shift ledger & preference mutation cleanly to localStorage + IndexedDB
  useEffect(() => {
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
    setLastSavedAtMs(savedAtMs);
  }, [branchStates, activeBranchId, activeWorkspace, language, currency, theme]);

  // 1-second live clock for KDS SLA elapsed timers and topbar shift telemetry
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Sync HTML theme attribute
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  // Auto-dismiss toasts cleanly
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(t);
  }, [toast]);

  const showToast = useCallback((tone: ToastMessage['tone'], title: string, detail?: string) => {
    setToast({ id: `${Date.now()}`, tone, title, detail });
  }, []);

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

  const updateBranchState = useCallback(
    (updater: (prev: BranchState) => BranchState) => {
      setBranchStates((prevAll) => ({
        ...prevAll,
        [activeBranchId]: updater(prevAll[activeBranchId]),
      }));
    },
    [activeBranchId]
  );

  const switchBranch = useCallback((branchId: BranchId) => {
    setActiveBranchId(branchId);
    setSelectedTableId('T01');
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

      updateBranchState((prev) => ({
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
    [selectedTableId, updateBranchState]
  );

  const changeLineQuantity = useCallback(
    (lineId: string, delta: number) => {
      updateBranchState((prev) => ({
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
    [selectedTableId, updateBranchState]
  );

  const clearActiveTicket = useCallback(() => {
    updateBranchState((prev) => ({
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
  }, [selectedTableId, updateBranchState]);

  const setActivePromoCode = useCallback(
    (code: string) => {
      updateBranchState((prev) => ({
        ...prev,
        tables: prev.tables.map((table) =>
          table.id === selectedTableId ? { ...table, promoCode: code.toUpperCase() } : table
        ),
      }));
    },
    [selectedTableId, updateBranchState]
  );

  const toggleActiveVat = useCallback(() => {
    updateBranchState((prev) => ({
      ...prev,
      tables: prev.tables.map((table) =>
        table.id === selectedTableId ? { ...table, vatEnabled: !table.vatEnabled } : table
      ),
    }));
  }, [selectedTableId, updateBranchState]);

  const fireActiveTableToKds = useCallback((): string | null => {
    const state = branchStates[activeBranchId];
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

    updateBranchState((prev) => ({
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
    }));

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
  }, [activeBranchId, branchStates, language, selectedTableId, showToast, updateBranchState]);

  const settleActiveOrder = useCallback(
    (
      paymentMethod: PaymentMethod,
      amountTenderedVnd: number,
      customOrderMemo?: string
    ): PaidOrderRecord | null => {
      const state = branchStates[activeBranchId];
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

      updateBranchState((prev) => ({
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
      }));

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
      branchStates,
      currentBranch.cashierName,
      currentBranch.shortCode,
      language,
      selectedTableId,
      showToast,
      updateBranchState,
    ]
  );

  const advanceKdsStatus = useCallback(
    (ticketId: string, nextStatus: KdsStatus) => {
      const stamp = Date.now();
      updateBranchState((prev) => {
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
      });
    },
    [updateBranchState]
  );

  const toggleKdsTicketItem = useCallback(
    (ticketId: string, lineId: string) => {
      updateBranchState((prev) => ({
        ...prev,
        kdsTickets: prev.kdsTickets.map((ticket) =>
          ticket.id === ticketId ? toggleKdsItemComplete(ticket, lineId) : ticket
        ),
      }));
    },
    [updateBranchState]
  );

  const simulateIncomingDelivery = useCallback(() => {
    const stamp = Date.now();
    const state = branchStates[activeBranchId];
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

    const newTicket = createKdsTicketFromOrder({
      orderCode,
      branchId: activeBranchId,
      tableId: 'DELIVERY',
      tableLabel: { vi: `GrabFood #GF-${grabRef}`, en: `GrabFood #GF-${grabRef}` },
      channel: 'delivery',
      source: 'delivery',
      lines,
      nowMs: stamp,
      isPaid: true,
      priority: 'rush',
    });

    const { updatedInventory } = deductInventoryForOrder(state.inventory, lines, MENU_MAP);

    updateBranchState((prev) => ({
      ...prev,
      orderSeq: nextSeq,
      kdsTickets: [newTicket, ...prev.kdsTickets],
      inventory: updatedInventory,
    }));

    showToast(
      'sky',
      language === 'vi'
        ? `Đơn GrabFood mới ${orderCode}`
        : `Incoming GrabFood ${orderCode}`,
      language === 'vi'
        ? 'Đã thêm vào hàng đợi Bếp KDS & trừ kho nguyên liệu'
        : 'Added to KDS queue & BOM ingredients deducted'
    );
  }, [activeBranchId, branchStates, language, showToast, updateBranchState]);

  /**
   * Processes a Guest Mobile Table QR Self-Order:
   * - Pushes a real-time ticket directly into Workspace 2 (KDS New Queue)
   * - Deducts BOM recipe ingredients from Inventory
   * - Attaches lines to the Table POS ticket (or records immediate VietQR settlement if pre-paid)
   */
  const submitTableQrOrder = useCallback(
    (input: TableQrOrderInput): TableQrOrderResult | null => {
      const validItems = input.items.filter((entry) => entry.quantity > 0);
      if (validItems.length === 0) return null;

      const state = branchStates[activeBranchId];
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

      updateBranchState((prev) => ({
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
      }));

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
    [activeBranchId, branchStates, currentBranch.shortCode, language, showToast, updateBranchState]
  );

  const restockIngredient = useCallback(
    (ingredientId: string) => {
      updateBranchState((prev) => ({
        ...prev,
        inventory: restockInventoryItem(prev.inventory, ingredientId),
      }));

      showToast(
        'emerald',
        language === 'vi' ? 'Đã nhập bổ sung tồn kho' : 'Inventory restocked',
        language === 'vi'
          ? 'Định mức nguyên liệu chi nhánh đã cập nhật & lưu sổ cái'
          : 'Branch stock balance updated & persisted to ledger'
      );
    },
    [language, showToast, updateBranchState]
  );

  const restockAllLowStock = useCallback(() => {
    updateBranchState((prev) => ({
      ...prev,
      inventory: restockAllLowStockItems(prev.inventory),
    }));

    showToast(
      'emerald',
      language === 'vi' ? 'Đã nhập đủ toàn bộ mã dưới ngưỡng' : 'Restocked all low-stock SKUs',
      language === 'vi'
        ? 'Tất cả nguyên liệu đã phục hồi trạng thái Ổn Định'
        : 'All branch ingredients restored to healthy threshold'
    );
  }, [language, showToast, updateBranchState]);

  const resetShiftDemo = useCallback(() => {
    const freshNow = Date.now();
    clearPersistedShiftLedger();
    setBranchStates(createFreshBranches(freshNow));
    setSelectedTableId('T01');
    showToast(
      'sky',
      language === 'vi' ? 'Đã đặt lại ca làm việc mẫu' : 'Shift demo state reset',
      language === 'vi'
        ? 'Sổ cái IndexedDB & localStorage đã khởi tạo lại dữ liệu gốc'
        : 'IndexedDB & localStorage ledger restored to clean shift baseline'
    );
  }, [language, showToast]);

  return {
    nowMs,
    lastSavedAtMs,
    storageHydratedFromIdb,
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
    restockIngredient,
    restockAllLowStock,
    resetShiftDemo,
  };
}
