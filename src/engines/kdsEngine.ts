import type {
  BilingualText,
  BranchId,
  KdsSource,
  KdsStatus,
  KdsTicket,
  OrderLine,
  PaidOrderRecord,
  SlaTier,
  TableKind,
} from '../types/pos';

export const SLA_WARNING_SECONDS = 180; // 3 minutes
export const SLA_CRITICAL_SECONDS = 360; // 6 minutes

export function getElapsedSeconds(
  createdAtMs: number,
  nowMs: number,
  completedAtMs?: number | null
): number {
  const end = completedAtMs ?? nowMs;
  return Math.max(0, Math.floor((end - createdAtMs) / 1000));
}

export function formatElapsedTimer(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

export function getSlaTier(elapsedSeconds: number): SlaTier {
  if (elapsedSeconds >= SLA_CRITICAL_SECONDS) return 'critical';
  if (elapsedSeconds >= SLA_WARNING_SECONDS) return 'warning';
  return 'normal';
}

export interface CreateKdsTicketInput {
  orderCode: string;
  branchId: BranchId;
  tableId: string;
  tableLabel: BilingualText;
  channel: TableKind;
  source?: KdsSource;
  lines: OrderLine[];
  nowMs: number;
  isPaid: boolean;
  priority?: 'normal' | 'rush';
}

export function createKdsTicketFromOrder(input: CreateKdsTicketInput): KdsTicket {
  return {
    id: `kds-${input.orderCode.toLowerCase()}-${input.nowMs.toString(36)}`,
    orderCode: input.orderCode,
    branchId: input.branchId,
    tableId: input.tableId,
    tableLabel: input.tableLabel,
    channel: input.channel,
    source: input.source ?? (input.channel === 'delivery' ? 'delivery' : 'pos'),
    status: 'queued',
    createdAtMs: input.nowMs,
    startedAtMs: null,
    readyAtMs: null,
    servedAtMs: null,
    priority: input.priority ?? (input.channel === 'delivery' ? 'rush' : 'normal'),
    isPaid: input.isPaid,
    items: input.lines.map((line) => ({
      lineId: line.lineId,
      menuItemId: line.menuItemId,
      sku: line.sku,
      name: line.name,
      station: line.station,
      quantity: line.quantity,
      modifiers: line.modifiers.map((m) => m.label),
      note: line.note,
      completed: false,
    })),
  };
}

export function transitionKdsTicket(
  ticket: KdsTicket,
  nextStatus: KdsStatus,
  nowMs: number
): KdsTicket {
  if (ticket.status === nextStatus) return ticket;

  if (nextStatus === 'preparing') {
    return {
      ...ticket,
      status: 'preparing',
      startedAtMs: ticket.startedAtMs ?? nowMs,
    };
  }

  if (nextStatus === 'ready') {
    return {
      ...ticket,
      status: 'ready',
      startedAtMs: ticket.startedAtMs ?? nowMs,
      readyAtMs: nowMs,
      items: ticket.items.map((item) => ({ ...item, completed: true })),
    };
  }

  if (nextStatus === 'served') {
    return {
      ...ticket,
      status: 'served',
      startedAtMs: ticket.startedAtMs ?? nowMs,
      readyAtMs: ticket.readyAtMs ?? nowMs,
      servedAtMs: nowMs,
      items: ticket.items.map((item) => ({ ...item, completed: true })),
    };
  }

  return {
    ...ticket,
    status: nextStatus,
  };
}

export function toggleKdsItemComplete(ticket: KdsTicket, lineId: string): KdsTicket {
  return {
    ...ticket,
    items: ticket.items.map((item) =>
      item.lineId === lineId ? { ...item, completed: !item.completed } : item
    ),
  };
}

export interface KdsTelemetry {
  queuedCount: number;
  preparingCount: number;
  readyCount: number;
  activeCount: number;
  avgPrepSeconds: number;
  ordersPerHour: number;
}

export function computeKdsTelemetry(
  tickets: KdsTicket[],
  paidOrders: PaidOrderRecord[],
  shiftHoursElapsed = 7.5
): KdsTelemetry {
  const queuedCount = tickets.filter((t) => t.status === 'queued').length;
  const preparingCount = tickets.filter((t) => t.status === 'preparing').length;
  const readyCount = tickets.filter((t) => t.status === 'ready').length;

  const prepDurations: number[] = [];

  for (const ticket of tickets) {
    if (ticket.readyAtMs !== null) {
      prepDurations.push(Math.max(15, Math.floor((ticket.readyAtMs - ticket.createdAtMs) / 1000)));
    }
  }

  for (const order of paidOrders) {
    if (order.prepDurationSeconds !== null) {
      prepDurations.push(order.prepDurationSeconds);
    }
  }

  const avgPrepSeconds =
    prepDurations.length > 0
      ? Math.round(prepDurations.reduce((a, b) => a + b, 0) / prepDurations.length)
      : 185;

  const totalHandled = tickets.length + paidOrders.length + 148;
  const ordersPerHour = Math.round(totalHandled / Math.max(1, shiftHoursElapsed));

  return {
    queuedCount,
    preparingCount,
    readyCount,
    activeCount: queuedCount + preparingCount + readyCount,
    avgPrepSeconds,
    ordersPerHour,
  };
}
