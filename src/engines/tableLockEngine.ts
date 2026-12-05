/**
 * Optimistic Concurrency HTTP 409 Table-Seat Lock Engine.
 * Mirrors PulsePos.Api POST /api/v1/branches/{branchId}/tables/{tableId}/lock
 * so multi-terminal POS/Host seating conflicts fail atomically with HTTP 409 TABLE_SEAT_LOCKED.
 */

export interface TableSeatLock {
  readonly lockId: string;
  readonly tableId: string;
  readonly branchId: string;
  readonly holderTerminal: string;
  readonly guestName: string;
  readonly partySize: number;
  readonly version: number;
  readonly acquiredAtMs: number;
  readonly expiresAtMs: number;
}

export interface TableLockAttemptInput {
  readonly branchId: string;
  readonly tableId: string;
  readonly terminalId: string;
  readonly guestName: string;
  readonly partySize: number;
  readonly expectedVersion?: number;
  readonly ttlSeconds?: number;
  readonly nowMs: number;
}

export interface TableLockAttemptResult {
  readonly ok: boolean;
  readonly httpStatus: 200 | 409;
  readonly code: 'LOCK_ACQUIRED' | 'TABLE_SEAT_LOCKED' | 'VERSION_CONFLICT';
  readonly lock: TableSeatLock;
  readonly locksByTable: Record<string, TableSeatLock>;
  readonly messageEn: string;
  readonly messageVi: string;
}

export interface TableLockReleaseResult {
  readonly released: boolean;
  readonly httpStatus: 200 | 404 | 409;
  readonly locksByTable: Record<string, TableSeatLock>;
}

export const DEFAULT_TABLE_LOCK_TTL_SECONDS = 900; // 15-minute reservation/seating hold

export function pruneExpiredTableLocks(
  locksByTable: Readonly<Record<string, TableSeatLock>>,
  nowMs: number,
): Record<string, TableSeatLock> {
  const next: Record<string, TableSeatLock> = {};
  for (const [id, lock] of Object.entries(locksByTable)) {
    if (lock.expiresAtMs > nowMs) {
      next[id] = lock;
    }
  }
  return next;
}

export function acquireTableSeatLock(
  locksByTable: Readonly<Record<string, TableSeatLock>>,
  input: TableLockAttemptInput,
): TableLockAttemptResult {
  const active = pruneExpiredTableLocks(locksByTable, input.nowMs);
  const existing = active[input.tableId];
  const ttlSec = Math.max(60, Math.min(3600, Math.round(input.ttlSeconds ?? DEFAULT_TABLE_LOCK_TTL_SECONDS)));

  if (existing && existing.holderTerminal !== input.terminalId) {
    return {
      ok: false,
      httpStatus: 409,
      code: 'TABLE_SEAT_LOCKED',
      lock: existing,
      locksByTable: active,
      messageEn: `HTTP 409 Conflict: ${input.tableId} is locked by ${existing.holderTerminal} (${existing.guestName}, v${existing.version}).`,
      messageVi: `HTTP 409 Xung đột: ${input.tableId} đang bị khóa bởi ${existing.holderTerminal} (${existing.guestName}, v${existing.version}).`,
    };
  }

  const currentVersion = existing ? existing.version : 0;
  if (input.expectedVersion !== undefined && input.expectedVersion !== currentVersion) {
    return {
      ok: false,
      httpStatus: 409,
      code: 'VERSION_CONFLICT',
      lock: existing ?? {
        lockId: 'none',
        tableId: input.tableId,
        branchId: input.branchId,
        holderTerminal: '',
        guestName: '',
        partySize: 0,
        version: currentVersion,
        acquiredAtMs: input.nowMs,
        expiresAtMs: input.nowMs,
      },
      locksByTable: active,
      messageEn: `HTTP 409 Conflict: Optimistic version mismatch (expected v${input.expectedVersion}, actual v${currentVersion}).`,
      messageVi: `HTTP 409 Xung đột: Sai lệch phiên bản lạc quan (kỳ vọng v${input.expectedVersion}, thực tế v${currentVersion}).`,
    };
  }

  const nextVersion = currentVersion + 1;
  const nextLock: TableSeatLock = {
    lockId: `LK-${input.tableId}-V${nextVersion}`,
    tableId: input.tableId,
    branchId: input.branchId,
    holderTerminal: input.terminalId,
    guestName: input.guestName.trim() || 'Walk-in Guest',
    partySize: Math.max(1, Math.min(10, Math.round(input.partySize))),
    version: nextVersion,
    acquiredAtMs: input.nowMs,
    expiresAtMs: input.nowMs + ttlSec * 1000,
  };

  const nextMap: Record<string, TableSeatLock> = {
    ...active,
    [input.tableId]: nextLock,
  };

  return {
    ok: true,
    httpStatus: 200,
    code: 'LOCK_ACQUIRED',
    lock: nextLock,
    locksByTable: nextMap,
    messageEn: `Seat lock ${nextLock.lockId} acquired on ${input.tableId} (${nextLock.partySize} guests).`,
    messageVi: `Đã khóa chỗ ${nextLock.lockId} tại ${input.tableId} (${nextLock.partySize} khách).`,
  };
}

export function releaseTableSeatLock(
  locksByTable: Readonly<Record<string, TableSeatLock>>,
  tableId: string,
  terminalId?: string,
): TableLockReleaseResult {
  const existing = locksByTable[tableId];
  if (!existing) {
    return { released: false, httpStatus: 404, locksByTable: { ...locksByTable } };
  }
  if (terminalId && existing.holderTerminal !== terminalId) {
    return { released: false, httpStatus: 409, locksByTable: { ...locksByTable } };
  }
  const next = { ...locksByTable };
  delete next[tableId];
  return { released: true, httpStatus: 200, locksByTable: next };
}
