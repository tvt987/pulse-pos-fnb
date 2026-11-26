import { useCallback, useEffect, useMemo, useState } from 'react';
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
import {
  computeKdsTelemetry,
  createKdsTicketFromOrder,
  toggleKdsItemComplete,
  transitionKdsTicket,
} from '../engines/kdsEngine';
import {
  deductInventoryForOrder,
  getLowStockAlerts,
  restockInventoryItem,
} from '../engines/inventoryEngine';
import { computeShiftAnalytics } from '../engines/analyticsEngine';

export interface ToastMessage {
  id: string;
  tone: 'emerald' | 'amber' | 'sky' | 'rose';
  title: string;
  detail?: string;
}

export function usePulseStore() {
  const [initNow] = useState(() => Date.now());
  const [nowMs, setNowMs] = useState<number>(initNow);

  const [language, setLanguage] = useState<Language>('vi');
  const [currency, setCurrency] = useState<Currency>('VND');
  const [theme, setTheme] = useState<ThemeMode>('dark');
  const [activeWorkspace, setActiveWorkspace] = useState<WorkspaceId>('pos');
  const [activeBranchId, setActiveBranchId] = useState<BranchId>('q1-nguyenhue');
  const [selectedTableId, setSelectedTableId] = useState<string>('T01');
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const [branchStates, setBranchStates] = useState<Record<BranchId, BranchState>>(() => ({
    'q1-nguyenhue': createInitialBranchState('q1-nguyenhue', initNow),
    'q2-thaodien': createInitialBranchState('q2-thaodien', initNow),
    'q7-phumyhung': createInitialBranchState('q7-phumyhung', initNow),
  }));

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

          let nextLines = [...table.lines];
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
            guestCount: table.guestCount > 0 ? table.guestCount : Math.min(2, Math.max(1, table.seats)),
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

  /**
   * Fires the active table's order immediately into Workspace 2 (KDS)
   * and deducts BOM ingredients from Workspace 3 (Inventory).
   * Returns the generated or existing orderCode (`POS-XXXX`).
   */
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

  /**
   * Completes checkout settlement: ensures ticket is in KDS + BOM deducted, marks KDS paid,
   * logs PaidOrderRecord to live Analytics ledger, releases table, and returns receipt record.
   */
  const settleActiveOrder = useCallback(
    (paymentMethod: PaymentMethod, amountTenderedVnd: number): PaidOrderRecord | null => {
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

      let nextKdsTickets = state.kdsTickets;
      let nextInventory = state.inventory;

      if (!alreadyFired) {
        const newTicket = createKdsTicketFromOrder({
          orderCode,
          branchId: activeBranchId,
          tableId: table.id,
          tableLabel: table.label,
          channel: table.kind,
          lines: table.lines,
          nowMs: stamp,
          isPaid: true,
        });
        nextKdsTickets = [newTicket, ...state.kdsTickets];
        nextInventory = deductInventoryForOrder(state.inventory, table.lines, MENU_MAP)
          .updatedInventory;
      } else {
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
        prepDurationSeconds: 165,
        slaMet: true,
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
          ? 'Doanh thu ca, Bếp KDS và Tồn kho đã đồng bộ tức thì'
          : 'Shift revenue, KDS ticket & inventory synced live'
      );

      return paidRecord;
    },
    [
      activeBranchId,
      branchStates,
      currentBranch.cashierName,
      language,
      selectedTableId,
      showToast,
      updateBranchState,
    ]
  );

  const advanceKdsStatus = useCallback(
    (ticketId: string, nextStatus: KdsStatus) => {
      const stamp = Date.now();
      updateBranchState((prev) => ({
        ...prev,
        kdsTickets: prev.kdsTickets.map((ticket) =>
          ticket.id === ticketId ? transitionKdsTicket(ticket, nextStatus, stamp) : ticket
        ),
      }));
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
          ? 'Định mức nguyên liệu chi nhánh đã cập nhật tức thì'
          : 'Branch stock balance updated immediately'
      );
    },
    [language, showToast, updateBranchState]
  );

  return {
    nowMs,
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
    restockIngredient,
  };
}
