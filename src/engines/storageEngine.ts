import type {
  BranchId,
  BranchState,
  Currency,
  Language,
  ThemeMode,
  WorkspaceId,
} from '../types/pos';

export const LEDGER_STORAGE_KEY = 'pulsepos_v2_shift_ledger';
export const LEDGER_SCHEMA_VERSION = 2;

const IDB_NAME = 'PulsePOS_ShiftLedger_DB';
const IDB_STORE = 'snapshots';
const IDB_RECORD_KEY = 'active-ledger';

export interface PersistedShiftLedger {
  version: number;
  savedAtMs: number;
  activeBranchId: BranchId;
  activeWorkspace: WorkspaceId;
  language: Language;
  currency: Currency;
  theme: ThemeMode;
  branchStates: Record<BranchId, BranchState>;
}

const VALID_BRANCH_IDS: BranchId[] = ['q1-nguyenhue', 'q2-thaodien', 'q7-phumyhung'];

function isValidBranchState(candidate: unknown, expectedId: BranchId): candidate is BranchState {
  if (!candidate || typeof candidate !== 'object') return false;
  const obj = candidate as Partial<BranchState>;
  return (
    obj.branchId === expectedId &&
    Array.isArray(obj.tables) &&
    obj.tables.length > 0 &&
    Array.isArray(obj.kdsTickets) &&
    Array.isArray(obj.paidOrders) &&
    Array.isArray(obj.inventory) &&
    obj.inventory.length > 0 &&
    typeof obj.orderSeq === 'number' &&
    Number.isFinite(obj.orderSeq)
  );
}

/**
 * Parses and strictly validates a persisted shift ledger JSON string.
 * Merges fallback defaults for any missing/invalid branch so corrupted storage never breaks POS boot.
 */
export function parsePersistedLedger(
  rawJson: string | null,
  fallbackBranches: Record<BranchId, BranchState>
): PersistedShiftLedger | null {
  if (!rawJson) return null;

  try {
    const parsed = JSON.parse(rawJson) as Partial<PersistedShiftLedger>;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      parsed.version !== LEDGER_SCHEMA_VERSION ||
      !parsed.branchStates ||
      typeof parsed.branchStates !== 'object'
    ) {
      return null;
    }

    const hydratedBranches: Record<BranchId, BranchState> = {
      'q1-nguyenhue': fallbackBranches['q1-nguyenhue'],
      'q2-thaodien': fallbackBranches['q2-thaodien'],
      'q7-phumyhung': fallbackBranches['q7-phumyhung'],
    };

    let validBranchCount = 0;
    for (const id of VALID_BRANCH_IDS) {
      const candidate = (parsed.branchStates as Record<string, unknown>)[id];
      if (isValidBranchState(candidate, id)) {
        hydratedBranches[id] = candidate;
        validBranchCount += 1;
      }
    }

    if (validBranchCount === 0) return null;

    const activeBranchId: BranchId = VALID_BRANCH_IDS.includes(parsed.activeBranchId as BranchId)
      ? (parsed.activeBranchId as BranchId)
      : 'q1-nguyenhue';

    const activeWorkspace: WorkspaceId =
      parsed.activeWorkspace === 'pos' ||
      parsed.activeWorkspace === 'kds' ||
      parsed.activeWorkspace === 'analytics' ||
      parsed.activeWorkspace === 'menu-lab' ||
      parsed.activeWorkspace === 'queue-lab'
        ? parsed.activeWorkspace
        : 'pos';

    const language: Language = parsed.language === 'en' ? 'en' : 'vi';
    const currency: Currency = parsed.currency === 'USD' ? 'USD' : 'VND';
    const theme: ThemeMode = parsed.theme === 'light' ? 'light' : 'dark';

    return {
      version: LEDGER_SCHEMA_VERSION,
      savedAtMs: typeof parsed.savedAtMs === 'number' ? parsed.savedAtMs : Date.now(),
      activeBranchId,
      activeWorkspace,
      language,
      currency,
      theme,
      branchStates: hydratedBranches,
    };
  } catch {
    return null;
  }
}

export function serializeShiftLedger(ledger: PersistedShiftLedger): string {
  return JSON.stringify(ledger);
}

export function loadShiftLedgerSync(
  fallbackBranches: Record<BranchId, BranchState>
): PersistedShiftLedger | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(LEDGER_STORAGE_KEY);
    return parsePersistedLedger(raw, fallbackBranches);
  } catch {
    return null;
  }
}

function openLedgerDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      if (typeof window === 'undefined' || !('indexedDB' in window) || !window.indexedDB) {
        resolve(null);
        return;
      }
      const req = window.indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function loadShiftLedgerFromIdb(
  fallbackBranches: Record<BranchId, BranchState>
): Promise<PersistedShiftLedger | null> {
  const db = await openLedgerDb();
  if (!db) return null;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(IDB_RECORD_KEY);
      req.onsuccess = () => {
        const val = req.result;
        db.close();
        if (typeof val === 'string') {
          resolve(parsePersistedLedger(val, fallbackBranches));
        } else {
          resolve(null);
        }
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

export function persistShiftLedger(ledger: PersistedShiftLedger): void {
  const serialized = serializeShiftLedger(ledger);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(LEDGER_STORAGE_KEY, serialized);
    }
  } catch {
    // Ignore storage quota errors cleanly
  }

  void openLedgerDb().then((db) => {
    if (!db) return;
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(serialized, IDB_RECORD_KEY);
      tx.oncomplete = () => db.close();
      tx.onerror = () => db.close();
    } catch {
      db.close();
    }
  });
}

export function clearPersistedShiftLedger(): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(LEDGER_STORAGE_KEY);
    }
  } catch {
    // Ignore
  }

  void openLedgerDb().then((db) => {
    if (!db) return;
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(IDB_RECORD_KEY);
      tx.oncomplete = () => db.close();
      tx.onerror = () => db.close();
    } catch {
      db.close();
    }
  });
}
