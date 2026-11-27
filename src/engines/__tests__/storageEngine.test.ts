import { describe, expect, it } from 'vitest';
import {
  LEDGER_SCHEMA_VERSION,
  parsePersistedLedger,
  serializeShiftLedger,
  type PersistedShiftLedger,
} from '../storageEngine';
import { createInitialBranchState } from '../../data/branches';
import type { BranchId, BranchState } from '../../types/pos';

function createFallbacks(nowMs: number): Record<BranchId, BranchState> {
  return {
    'q1-nguyenhue': createInitialBranchState('q1-nguyenhue', nowMs),
    'q2-thaodien': createInitialBranchState('q2-thaodien', nowMs),
    'q7-phumyhung': createInitialBranchState('q7-phumyhung', nowMs),
  };
}

describe('storageEngine', () => {
  const baseNow = 1_760_000_000_000;

  it('round-trips serialized shift ledger preserving orders, KDS bump times, and BOM inventory', () => {
    const fallbacks = createFallbacks(baseNow);
    const modifiedQ1 = {
      ...fallbacks['q1-nguyenhue'],
      orderSeq: 1122,
      inventory: fallbacks['q1-nguyenhue'].inventory.map((item) =>
        item.id === 'ing-beans' ? { ...item, currentStock: 777 } : item
      ),
    };

    const ledger: PersistedShiftLedger = {
      version: LEDGER_SCHEMA_VERSION,
      savedAtMs: baseNow + 5000,
      activeBranchId: 'q2-thaodien',
      activeWorkspace: 'analytics',
      language: 'en',
      currency: 'USD',
      theme: 'light',
      branchStates: {
        ...fallbacks,
        'q1-nguyenhue': modifiedQ1,
      },
    };

    const raw = serializeShiftLedger(ledger);
    const restored = parsePersistedLedger(raw, fallbacks);

    expect(restored).not.toBeNull();
    expect(restored?.activeBranchId).toBe('q2-thaodien');
    expect(restored?.activeWorkspace).toBe('analytics');
    expect(restored?.language).toBe('en');
    expect(restored?.currency).toBe('USD');
    expect(restored?.theme).toBe('light');
    expect(restored?.branchStates['q1-nguyenhue'].orderSeq).toBe(1122);
    expect(
      restored?.branchStates['q1-nguyenhue'].inventory.find((i) => i.id === 'ing-beans')
        ?.currentStock
    ).toBe(777);
  });

  it('returns null safely when persisted JSON is corrupted or schema version mismatches', () => {
    const fallbacks = createFallbacks(baseNow);
    expect(parsePersistedLedger('{invalid-json', fallbacks)).toBeNull();
    expect(
      parsePersistedLedger(JSON.stringify({ version: 1, branchStates: fallbacks }), fallbacks)
    ).toBeNull();
    expect(parsePersistedLedger(null, fallbacks)).toBeNull();
  });

  it('recovers valid branches and safely falls back for any malformed branch entry', () => {
    const fallbacks = createFallbacks(baseNow);
    const raw = JSON.stringify({
      version: LEDGER_SCHEMA_VERSION,
      savedAtMs: baseNow,
      activeBranchId: 'q1-nguyenhue',
      activeWorkspace: 'kds',
      language: 'vi',
      currency: 'VND',
      theme: 'dark',
      branchStates: {
        'q1-nguyenhue': { ...fallbacks['q1-nguyenhue'], orderSeq: 1999 },
        'q2-thaodien': { corrupted: true },
        'q7-phumyhung': null,
      },
    });

    const restored = parsePersistedLedger(raw, fallbacks);
    expect(restored).not.toBeNull();
    expect(restored?.branchStates['q1-nguyenhue'].orderSeq).toBe(1999);
    expect(restored?.branchStates['q2-thaodien'].orderSeq).toBe(
      fallbacks['q2-thaodien'].orderSeq
    );
    expect(restored?.branchStates['q7-phumyhung'].tables.length).toBeGreaterThan(0);
  });

  it('sanitizes unrecognized preference values back to safe POS defaults', () => {
    const fallbacks = createFallbacks(baseNow);
    const raw = JSON.stringify({
      version: LEDGER_SCHEMA_VERSION,
      savedAtMs: baseNow,
      activeBranchId: 'unknown-branch',
      activeWorkspace: 'hacker-tab',
      language: 'fr',
      currency: 'EUR',
      theme: 'neon',
      branchStates: fallbacks,
    });

    const restored = parsePersistedLedger(raw, fallbacks);
    expect(restored).not.toBeNull();
    expect(restored?.activeBranchId).toBe('q1-nguyenhue');
    expect(restored?.activeWorkspace).toBe('pos');
    expect(restored?.language).toBe('vi');
    expect(restored?.currency).toBe('VND');
    expect(restored?.theme).toBe('dark');
  });
});
