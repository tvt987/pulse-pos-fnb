import { describe, expect, it } from 'vitest';
import {
  computeSyncLatencyMs,
  createSyncTabId,
  isValidPosSyncMessage,
  PosSyncBus,
  pruneStalePeersMap,
  PULSEPOS_SYNC_CHANNEL,
  shouldApplyRemoteState,
  type PeerTabInfo,
  type PosSyncStateMessage,
  type SyncChannelLike,
} from '../posSyncEngine';
import { createInitialBranchState } from '../../data/branches';

/**
 * Deterministic in-memory BroadcastChannel hub that mimics the browser BroadcastChannel spec:
 * messages posted on one channel instance are delivered synchronously to all OTHER instances
 * attached to the same channel name.
 */
function createMockBroadcastHub() {
  const channels = new Map<string, Set<SyncChannelLike>>();

  const factory = (name: string): SyncChannelLike => {
    let set = channels.get(name);
    if (!set) {
      set = new Set();
      channels.set(name, set);
    }

    const instance: SyncChannelLike = {
      onmessage: null,
      postMessage(message: unknown) {
        const snapshot = structuredClone(message);
        for (const peer of channels.get(name) ?? []) {
          if (peer !== instance && peer.onmessage) {
            peer.onmessage({ data: snapshot });
          }
        }
      },
      close() {
        channels.get(name)?.delete(instance);
      },
    };

    set.add(instance);
    return instance;
  };

  return { factory };
}

describe('posSyncEngine — Multi-Tab BroadcastChannel POS <-> KDS Sync', () => {
  it('uses canonical pulsepos_fnb_live_v3 channel name and generates unique tab IDs', () => {
    expect(PULSEPOS_SYNC_CHANNEL).toBe('pulsepos_fnb_live_v3');
    const a = createSyncTabId(1_700_000_000_000, 'abc111');
    const b = createSyncTabId(1_700_000_000_000, 'xyz999');
    expect(a).not.toBe(b);
    expect(a.startsWith('tab-')).toBe(true);
  });

  it('discovers peer tabs automatically via HELLO + HEARTBEAT handshake', () => {
    const hub = createMockBroadcastHub();
    let now = 10_000;
    let tab1Count = 0;
    let tab2Count = 0;

    const tab1 = new PosSyncBus({
      tabId: 'tab-pos-1',
      initialWorkspace: 'pos',
      initialBranchId: 'q1-nguyenhue',
      channelFactory: hub.factory,
      now: () => now,
      onRemoteStateSync: () => {},
      onPeersChange: (count) => {
        tab1Count = count;
      },
    });

    expect(tab1Count).toBe(1);

    now += 15;
    const tab2 = new PosSyncBus({
      tabId: 'tab-kds-2',
      initialWorkspace: 'kds',
      initialBranchId: 'q1-nguyenhue',
      channelFactory: hub.factory,
      now: () => now,
      onRemoteStateSync: () => {},
      onPeersChange: (count) => {
        tab2Count = count;
      },
    });

    expect(tab1Count).toBe(2);
    expect(tab2Count).toBe(2);
    expect(tab1.getPeers()[0]?.workspace).toBe('kds');
    expect(tab2.getPeers()[0]?.workspace).toBe('pos');

    tab1.dispose();
    tab2.dispose();
  });

  it('decrements connected tab count immediately when a peer disposes and sends GOODBYE', () => {
    const hub = createMockBroadcastHub();
    let tab1Count = 0;

    const tab1 = new PosSyncBus({
      tabId: 'tab-pos-1',
      initialWorkspace: 'pos',
      initialBranchId: 'q1-nguyenhue',
      channelFactory: hub.factory,
      onRemoteStateSync: () => {},
      onPeersChange: (count) => {
        tab1Count = count;
      },
    });

    const tab2 = new PosSyncBus({
      tabId: 'tab-kds-2',
      initialWorkspace: 'kds',
      initialBranchId: 'q1-nguyenhue',
      channelFactory: hub.factory,
      onRemoteStateSync: () => {},
      onPeersChange: () => {},
    });

    expect(tab1Count).toBe(2);
    tab2.dispose();
    expect(tab1Count).toBe(1);
    tab1.dispose();
  });

  it('pushes ORDER_FIRED branch state from Tab 1 POS into Tab 2 KDS with measured latency', () => {
    const hub = createMockBroadcastHub();
    let clock = 1_750_000_000_000;
    const receivedOnKds: Array<{ msg: PosSyncStateMessage; latencyMs: number }> = [];

    const posTab = new PosSyncBus({
      tabId: 'tab-pos',
      initialWorkspace: 'pos',
      initialBranchId: 'q1-nguyenhue',
      channelFactory: hub.factory,
      now: () => clock,
      onRemoteStateSync: () => {},
      onPeersChange: () => {},
    });

    const kdsTab = new PosSyncBus({
      tabId: 'tab-kds',
      initialWorkspace: 'kds',
      initialBranchId: 'q1-nguyenhue',
      channelFactory: hub.factory,
      now: () => clock + 8, // 8ms propagation
      onRemoteStateSync: (msg, latencyMs) => {
        receivedOnKds.push({ msg, latencyMs });
      },
      onPeersChange: () => {},
    });

    const state = createInitialBranchState('q1-nguyenhue', clock);
    posTab.publishStateSync({
      branchId: 'q1-nguyenhue',
      branchState: state,
      reason: 'ORDER_FIRED',
      summary: {
        orderCode: 'POS-1049',
        tableCode: 'T01',
        tableLabel: { vi: 'Bàn 01', en: 'Table 01' },
      },
    });

    expect(receivedOnKds).toHaveLength(1);
    expect(receivedOnKds[0].msg.reason).toBe('ORDER_FIRED');
    expect(receivedOnKds[0].msg.summary?.orderCode).toBe('POS-1049');
    expect(receivedOnKds[0].latencyMs).toBe(8);
    expect(receivedOnKds[0].msg.branchState.orderSeq).toBe(state.orderSeq);

    posTab.dispose();
    kdsTab.dispose();
  });

  it('pushes KDS_READY bump from Tab 2 KDS back to Tab 1 Cashier immediately', () => {
    const hub = createMockBroadcastHub();
    const receivedOnCashier: PosSyncStateMessage[] = [];

    const posTab = new PosSyncBus({
      tabId: 'tab-pos',
      initialWorkspace: 'pos',
      initialBranchId: 'q2-thaodien',
      channelFactory: hub.factory,
      onRemoteStateSync: (msg) => {
        receivedOnCashier.push(msg);
      },
      onPeersChange: () => {},
    });

    const kdsTab = new PosSyncBus({
      tabId: 'tab-kds',
      initialWorkspace: 'kds',
      initialBranchId: 'q2-thaodien',
      channelFactory: hub.factory,
      onRemoteStateSync: () => {},
      onPeersChange: () => {},
    });

    const state = createInitialBranchState('q2-thaodien', Date.now());
    kdsTab.publishStateSync({
      branchId: 'q2-thaodien',
      branchState: state,
      reason: 'KDS_READY',
      summary: {
        orderCode: 'POS-2032',
        tableLabel: { vi: 'Bàn 02', en: 'Table 02' },
        kdsStatus: 'ready',
      },
    });

    expect(receivedOnCashier).toHaveLength(1);
    expect(receivedOnCashier[0].reason).toBe('KDS_READY');
    expect(receivedOnCashier[0].summary?.kdsStatus).toBe('ready');
    expect(receivedOnCashier[0].summary?.orderCode).toBe('POS-2032');

    posTab.dispose();
    kdsTab.dispose();
  });

  it('ignores self-originated messages to guarantee zero echo loops', () => {
    let selfSyncCalls = 0;
    let rawHandler: ((event: { data: unknown }) => void) | null = null;

    const bus = new PosSyncBus({
      tabId: 'tab-solo',
      initialWorkspace: 'pos',
      initialBranchId: 'q1-nguyenhue',
      channelFactory: () => ({
        postMessage: () => {},
        close: () => {},
        get onmessage() {
          return rawHandler;
        },
        set onmessage(fn) {
          rawHandler = fn;
        },
      }),
      onRemoteStateSync: () => {
        selfSyncCalls += 1;
      },
      onPeersChange: () => {},
    });

    const state = createInitialBranchState('q1-nguyenhue', Date.now());
    rawHandler?.({
      data: {
        type: 'STATE_SYNC',
        channel: PULSEPOS_SYNC_CHANNEL,
        senderTabId: 'tab-solo',
        seq: 1,
        sentAtMs: Date.now(),
        branchId: 'q1-nguyenhue',
        branchState: state,
        reason: 'ORDER_FIRED',
      },
    });

    expect(selfSyncCalls).toBe(0);
    expect(bus.getConnectedTabs()).toBe(1);
    bus.dispose();
  });

  it('rejects stale out-of-order state snapshots via shouldApplyRemoteState', () => {
    const tracker: Record<string, number> = { 'q1-nguyenhue': 50_000 };
    expect(shouldApplyRemoteState(tracker, 'q1-nguyenhue', 49_999)).toBe(false);
    expect(shouldApplyRemoteState(tracker, 'q1-nguyenhue', 50_000)).toBe(true);
    expect(shouldApplyRemoteState(tracker, 'q1-nguyenhue', 50_020)).toBe(true);
    expect(shouldApplyRemoteState(tracker, 'q2-thaodien', 10_000)).toBe(true);
  });

  it('validates message schema and safely rejects malformed payloads', () => {
    expect(isValidPosSyncMessage(null)).toBe(false);
    expect(isValidPosSyncMessage({ type: 'HELLO', channel: 'wrong-channel' })).toBe(false);
    expect(
      isValidPosSyncMessage({
        type: 'STATE_SYNC',
        channel: PULSEPOS_SYNC_CHANNEL,
        senderTabId: 't1',
        seq: 1,
        sentAtMs: 123,
        branchId: 'q1-nguyenhue',
        reason: 'ORDER_FIRED',
        branchState: { tables: 'broken' },
      })
    ).toBe(false);

    expect(computeSyncLatencyMs(1000, 1024)).toBe(24);
    expect(computeSyncLatencyMs(2000, 1990)).toBe(0);
  });

  it('prunes unresponsive peers exceeding TTL cleanly', () => {
    const peers = new Map<string, PeerTabInfo>([
      [
        'tab-fresh',
        { tabId: 'tab-fresh', workspace: 'kds', branchId: 'q1-nguyenhue', lastSeenAtMs: 95_000 },
      ],
      [
        'tab-stale',
        { tabId: 'tab-stale', workspace: 'analytics', branchId: 'q1-nguyenhue', lastSeenAtMs: 70_000 },
      ],
    ]);

    const pruned = pruneStalePeersMap(peers, 100_000, 12_000);
    expect(pruned.size).toBe(1);
    expect(pruned.has('tab-fresh')).toBe(true);
    expect(pruned.has('tab-stale')).toBe(false);
  });

  it('degrades gracefully when BroadcastChannel is unavailable', () => {
    let observedCount = 0;
    const bus = new PosSyncBus({
      tabId: 'tab-offline',
      initialWorkspace: 'pos',
      initialBranchId: 'q1-nguyenhue',
      channelFactory: () => null,
      onRemoteStateSync: () => {},
      onPeersChange: (count) => {
        observedCount = count;
      },
    });

    expect(bus.isSupported).toBe(false);
    expect(observedCount).toBe(1);
    expect(
      bus.publishStateSync({
        branchId: 'q1-nguyenhue',
        branchState: createInitialBranchState('q1-nguyenhue', Date.now()),
        reason: 'ORDER_FIRED',
      })
    ).toBeNull();
    bus.dispose();
  });
});
