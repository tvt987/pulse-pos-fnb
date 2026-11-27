import type {
  BilingualText,
  BranchId,
  BranchState,
  KdsStatus,
  WorkspaceId,
} from '../types/pos';

export const PULSEPOS_SYNC_CHANNEL = 'pulsepos_fnb_live_v3';
export const PEER_STALE_TTL_MS = 12_000;
export const HEARTBEAT_INTERVAL_MS = 4_000;

export type PosSyncReason =
  | 'ORDER_FIRED'
  | 'ORDER_SETTLED'
  | 'KDS_UPDATED'
  | 'KDS_READY'
  | 'TABLE_QR_ORDER'
  | 'DELIVERY_ORDER'
  | 'FLOORPLAN_UPDATED'
  | 'INVENTORY_UPDATED'
  | 'SHIFT_RESET';

export interface PosSyncSummary {
  orderCode?: string;
  tableCode?: string;
  tableLabel?: BilingualText;
  kdsStatus?: KdsStatus;
  itemCount?: number;
}

export interface PeerTabInfo {
  tabId: string;
  workspace: WorkspaceId;
  branchId: BranchId;
  lastSeenAtMs: number;
}

export interface PosSyncHelloMessage {
  type: 'HELLO';
  channel: typeof PULSEPOS_SYNC_CHANNEL;
  senderTabId: string;
  workspace: WorkspaceId;
  branchId: BranchId;
  sentAtMs: number;
}

export interface PosSyncHeartbeatMessage {
  type: 'HEARTBEAT';
  channel: typeof PULSEPOS_SYNC_CHANNEL;
  senderTabId: string;
  workspace: WorkspaceId;
  branchId: BranchId;
  sentAtMs: number;
}

export interface PosSyncGoodbyeMessage {
  type: 'GOODBYE';
  channel: typeof PULSEPOS_SYNC_CHANNEL;
  senderTabId: string;
  sentAtMs: number;
}

export interface PosSyncStateMessage {
  type: 'STATE_SYNC';
  channel: typeof PULSEPOS_SYNC_CHANNEL;
  senderTabId: string;
  seq: number;
  sentAtMs: number;
  branchId: BranchId;
  branchState: BranchState;
  allBranchStates?: Record<BranchId, BranchState>;
  reason: PosSyncReason;
  summary?: PosSyncSummary;
}

export type PosSyncMessage =
  | PosSyncHelloMessage
  | PosSyncHeartbeatMessage
  | PosSyncGoodbyeMessage
  | PosSyncStateMessage;

export interface SyncChannelLike {
  postMessage: (message: unknown) => void;
  close: () => void;
  onmessage: ((event: { data: unknown }) => void) | null;
}

export type SyncChannelFactory = (channelName: string) => SyncChannelLike | null;

export function createSyncTabId(nowMs = Date.now(), randomSuffix?: string): string {
  const suffix =
    randomSuffix ??
    Math.random().toString(36).slice(2, 8);
  return `tab-${nowMs.toString(36)}-${suffix}`;
}

export function isValidPosSyncMessage(candidate: unknown): candidate is PosSyncMessage {
  if (!candidate || typeof candidate !== 'object') return false;
  const msg = candidate as Record<string, unknown>;
  if (msg.channel !== PULSEPOS_SYNC_CHANNEL) return false;
  if (typeof msg.senderTabId !== 'string' || msg.senderTabId.length === 0) return false;
  if (typeof msg.sentAtMs !== 'number' || !Number.isFinite(msg.sentAtMs)) return false;

  if (msg.type === 'HELLO' || msg.type === 'HEARTBEAT') {
    return typeof msg.workspace === 'string' && typeof msg.branchId === 'string';
  }
  if (msg.type === 'GOODBYE') {
    return true;
  }
  if (msg.type === 'STATE_SYNC') {
    const branchState = msg.branchState as Partial<BranchState> | undefined;
    return (
      typeof msg.branchId === 'string' &&
      typeof msg.reason === 'string' &&
      typeof msg.seq === 'number' &&
      Boolean(branchState) &&
      typeof branchState === 'object' &&
      Array.isArray(branchState.tables) &&
      Array.isArray(branchState.kdsTickets) &&
      Array.isArray(branchState.paidOrders) &&
      Array.isArray(branchState.inventory)
    );
  }
  return false;
}

export function computeSyncLatencyMs(sentAtMs: number, receivedAtMs: number): number {
  return Math.max(0, Math.min(60_000, Math.round(receivedAtMs - sentAtMs)));
}

export function shouldApplyRemoteState(
  lastAppliedByBranch: Record<string, number>,
  branchId: BranchId,
  incomingSentAtMs: number
): boolean {
  const prev = lastAppliedByBranch[branchId] ?? 0;
  return incomingSentAtMs >= prev;
}

export function pruneStalePeersMap(
  peers: Map<string, PeerTabInfo>,
  nowMs: number,
  ttlMs = PEER_STALE_TTL_MS
): Map<string, PeerTabInfo> {
  const next = new Map<string, PeerTabInfo>();
  for (const [id, info] of peers.entries()) {
    if (nowMs - info.lastSeenAtMs <= ttlMs) {
      next.set(id, info);
    }
  }
  return next;
}

export function getConnectedTabCount(peers: Map<string, PeerTabInfo>): number {
  return 1 + peers.size;
}

function defaultBroadcastChannelFactory(channelName: string): SyncChannelLike | null {
  try {
    if (typeof globalThis === 'undefined' || typeof globalThis.BroadcastChannel === 'undefined') {
      return null;
    }
    return new globalThis.BroadcastChannel(channelName) as unknown as SyncChannelLike;
  } catch {
    return null;
  }
}

export interface PosSyncBusOptions {
  tabId?: string;
  initialWorkspace: WorkspaceId;
  initialBranchId: BranchId;
  channelFactory?: SyncChannelFactory;
  now?: () => number;
  onRemoteStateSync: (message: PosSyncStateMessage, latencyMs: number) => void;
  onPeersChange: (connectedTabs: number, peers: PeerTabInfo[]) => void;
}

/**
 * Real-time multi-tab POS <-> Kitchen KDS BroadcastChannel bus.
 * Zero external servers required for local terminal-to-KDS pairing (<50ms latency).
 */
export class PosSyncBus {
  readonly tabId: string;
  readonly isSupported: boolean;
  private channel: SyncChannelLike | null;
  private workspace: WorkspaceId;
  private branchId: BranchId;
  private peers: Map<string, PeerTabInfo> = new Map();
  private lastAppliedByBranch: Record<string, number> = {};
  private seq = 0;
  private disposed = false;
  private readonly now: () => number;
  private readonly onRemoteStateSync: (message: PosSyncStateMessage, latencyMs: number) => void;
  private readonly onPeersChange: (connectedTabs: number, peers: PeerTabInfo[]) => void;

  constructor(options: PosSyncBusOptions) {
    this.now = options.now ?? (() => Date.now());
    this.tabId = options.tabId ?? createSyncTabId(this.now());
    this.workspace = options.initialWorkspace;
    this.branchId = options.initialBranchId;
    this.onRemoteStateSync = options.onRemoteStateSync;
    this.onPeersChange = options.onPeersChange;

    const factory = options.channelFactory ?? defaultBroadcastChannelFactory;
    this.channel = factory(PULSEPOS_SYNC_CHANNEL);
    this.isSupported = this.channel !== null;

    if (this.channel) {
      this.channel.onmessage = (event) => {
        this.handleRawMessage(event.data);
      };
      this.sendHello();
    }

    this.emitPeers();
  }

  getConnectedTabs(): number {
    return getConnectedTabCount(this.peers);
  }

  getPeers(): PeerTabInfo[] {
    return Array.from(this.peers.values());
  }

  updateLocalContext(workspace: WorkspaceId, branchId: BranchId): void {
    this.workspace = workspace;
    this.branchId = branchId;
    this.sendHeartbeat();
  }

  sendHello(): void {
    if (!this.channel || this.disposed) return;
    const msg: PosSyncHelloMessage = {
      type: 'HELLO',
      channel: PULSEPOS_SYNC_CHANNEL,
      senderTabId: this.tabId,
      workspace: this.workspace,
      branchId: this.branchId,
      sentAtMs: this.now(),
    };
    this.safePost(msg);
  }

  sendHeartbeat(): void {
    if (!this.channel || this.disposed) return;
    const msg: PosSyncHeartbeatMessage = {
      type: 'HEARTBEAT',
      channel: PULSEPOS_SYNC_CHANNEL,
      senderTabId: this.tabId,
      workspace: this.workspace,
      branchId: this.branchId,
      sentAtMs: this.now(),
    };
    this.safePost(msg);
  }

  publishStateSync(input: {
    branchId: BranchId;
    branchState: BranchState;
    allBranchStates?: Record<BranchId, BranchState>;
    reason: PosSyncReason;
    summary?: PosSyncSummary;
  }): PosSyncStateMessage | null {
    if (!this.channel || this.disposed) return null;
    this.seq += 1;
    const sentAtMs = this.now();
    this.lastAppliedByBranch[input.branchId] = Math.max(
      this.lastAppliedByBranch[input.branchId] ?? 0,
      sentAtMs
    );
    const msg: PosSyncStateMessage = {
      type: 'STATE_SYNC',
      channel: PULSEPOS_SYNC_CHANNEL,
      senderTabId: this.tabId,
      seq: this.seq,
      sentAtMs,
      branchId: input.branchId,
      branchState: input.branchState,
      allBranchStates: input.allBranchStates,
      reason: input.reason,
      summary: input.summary,
    };
    this.safePost(msg);
    return msg;
  }

  pruneStalePeers(ttlMs = PEER_STALE_TTL_MS): number {
    const before = this.peers.size;
    this.peers = pruneStalePeersMap(this.peers, this.now(), ttlMs);
    if (this.peers.size !== before) {
      this.emitPeers();
    }
    return this.getConnectedTabs();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    if (this.channel) {
      const goodbye: PosSyncGoodbyeMessage = {
        type: 'GOODBYE',
        channel: PULSEPOS_SYNC_CHANNEL,
        senderTabId: this.tabId,
        sentAtMs: this.now(),
      };
      this.safePost(goodbye);
      this.channel.onmessage = null;
      try {
        this.channel.close();
      } catch {
        // Ignore close errors
      }
      this.channel = null;
    }
    this.peers.clear();
  }

  private safePost(msg: PosSyncMessage): void {
    try {
      this.channel?.postMessage(msg);
    } catch {
      // Ignore postMessage failures when tab is closing
    }
  }

  private emitPeers(): void {
    this.onPeersChange(this.getConnectedTabs(), this.getPeers());
  }

  private handleRawMessage(raw: unknown): void {
    if (this.disposed) return;
    if (!isValidPosSyncMessage(raw)) return;
    if (raw.senderTabId === this.tabId) return;

    const receivedAtMs = this.now();

    if (raw.type === 'GOODBYE') {
      if (this.peers.delete(raw.senderTabId)) {
        this.emitPeers();
      }
      return;
    }

    if (raw.type === 'HELLO') {
      this.peers.set(raw.senderTabId, {
        tabId: raw.senderTabId,
        workspace: raw.workspace,
        branchId: raw.branchId,
        lastSeenAtMs: receivedAtMs,
      });
      this.emitPeers();
      // Immediately reply so the newly opened tab discovers us in <15ms
      this.sendHeartbeat();
      return;
    }

    if (raw.type === 'HEARTBEAT') {
      const prevSize = this.peers.size;
      const existing = this.peers.get(raw.senderTabId);
      const changed =
        !existing ||
        existing.workspace !== raw.workspace ||
        existing.branchId !== raw.branchId;
      this.peers.set(raw.senderTabId, {
        tabId: raw.senderTabId,
        workspace: raw.workspace,
        branchId: raw.branchId,
        lastSeenAtMs: receivedAtMs,
      });
      if (changed || this.peers.size !== prevSize) {
        this.emitPeers();
      }
      return;
    }

    if (raw.type === 'STATE_SYNC') {
      const existing = this.peers.get(raw.senderTabId);
      this.peers.set(raw.senderTabId, {
        tabId: raw.senderTabId,
        workspace: existing?.workspace ?? 'pos',
        branchId: raw.branchId,
        lastSeenAtMs: receivedAtMs,
      });
      if (!existing) {
        this.emitPeers();
      }

      if (!shouldApplyRemoteState(this.lastAppliedByBranch, raw.branchId, raw.sentAtMs)) {
        return;
      }

      this.lastAppliedByBranch[raw.branchId] = raw.sentAtMs;
      const latencyMs = computeSyncLatencyMs(raw.sentAtMs, receivedAtMs);
      this.onRemoteStateSync(raw, latencyMs);
    }
  }
}
