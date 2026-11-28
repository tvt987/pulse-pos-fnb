import {
  Activity,
  BarChart3,
  Building2,
  ChefHat,
  Command,
  Compass,
  LayoutGrid,
  Moon,
  QrCode,
  Radio,
  Sun,
} from 'lucide-react';
import type {
  BranchId,
  Currency,
  Language,
  ThemeMode,
  WorkspaceId,
} from '../types/pos';
import { BRANCH_LIST } from '../data/branches';
import type { Dictionary } from '../data/i18n';

interface TopBarProps {
  dict: Dictionary;
  language: Language;
  onLanguageChange: (lang: Language) => void;
  currency: Currency;
  onCurrencyChange: (c: Currency) => void;
  theme: ThemeMode;
  onThemeChange: (t: ThemeMode) => void;
  activeBranchId: BranchId;
  onBranchChange: (b: BranchId) => void;
  activeWorkspace: WorkspaceId;
  onWorkspaceChange: (w: WorkspaceId) => void;
  activeTableCount: number;
  kdsActiveCount: number;
  lowStockCount: number;
  connectedTabs: number;
  lastSyncLatencyMs: number | null;
  nowMs: number;
  onOpenCommandPalette: () => void;
  onOpenTableQr: () => void;
  onOpenPairedKdsTab: () => void;
}

export function TopBar({
  dict,
  language,
  onLanguageChange,
  currency,
  onCurrencyChange,
  theme,
  onThemeChange,
  activeBranchId,
  onBranchChange,
  activeWorkspace,
  onWorkspaceChange,
  activeTableCount,
  kdsActiveCount,
  lowStockCount,
  connectedTabs,
  lastSyncLatencyMs,
  nowMs,
  onOpenCommandPalette,
  onOpenTableQr,
  onOpenPairedKdsTab,
}: TopBarProps) {
  const clockStr = new Date(nowMs).toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  const tabs: Array<{
    id: WorkspaceId;
    label: string;
    shortLabel: string;
    badge: number;
    badgeTone: 'amber' | 'rose' | 'emerald';
    icon: typeof LayoutGrid;
  }> = [
    {
      id: 'pos',
      label: dict.workspaces.pos,
      shortLabel: dict.workspaces.posShort,
      badge: activeTableCount,
      badgeTone: 'amber',
      icon: LayoutGrid,
    },
    {
      id: 'kds',
      label: dict.workspaces.kds,
      shortLabel: dict.workspaces.kdsShort,
      badge: kdsActiveCount,
      badgeTone: kdsActiveCount > 0 ? 'emerald' : 'amber',
      icon: ChefHat,
    },
    {
      id: 'analytics',
      label: dict.workspaces.analytics,
      shortLabel: dict.workspaces.analyticsShort,
      badge: lowStockCount,
      badgeTone: lowStockCount > 0 ? 'rose' : 'emerald',
      icon: BarChart3,
    },
    {
      id: 'menu-lab',
      label: dict.workspaces.menuLab,
      shortLabel: dict.workspaces.menuLabShort,
      badge: 0,
      badgeTone: 'amber',
      icon: Compass,
    },
    {
      id: 'queue-lab',
      label: dict.workspaces.queueLab,
      shortLabel: dict.workspaces.queueLabShort,
      badge: 0,
      badgeTone: 'emerald',
      icon: Activity,
    },
  ];

  return (
    <header
      className="sticky top-0 z-40 border-b"
      style={{
        backgroundColor: 'var(--bg-header)',
        borderColor: 'var(--bg-header-border)',
        color: 'var(--header-ink)',
        boxShadow: '0 4px 16px rgba(35, 25, 21, 0.18)',
      }}
    >
      <div className="mx-auto max-w-[1600px] px-3 sm:px-5">
        {/* Primary Deep-Espresso Counter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 py-2.5 lg:flex-nowrap lg:gap-4">
          {/* Brand + Branch Switcher */}
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <div className="flex items-center gap-2.5">
              <div
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                style={{
                  backgroundColor: '#C85A32',
                  boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.22), 0 2px 6px rgba(0,0,0,0.25)',
                }}
              >
                <svg
                  viewBox="0 0 28 28"
                  className="h-5 w-5"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M3.5 16.5H8.2L11 8L15 20L18.2 12.5L20.4 16.5H24.5"
                    stroke="#FAF6F0"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <circle cx="24.2" cy="16.5" r="2.1" fill="#A7E3C1" />
                </svg>
              </div>
              <div className="leading-tight">
                <div className="flex items-center gap-2">
                  <span className="font-display text-base font-bold tracking-tight text-[#FAF6F0] sm:text-[17px]">
                    PulsePOS
                  </span>
                  <span
                    className="hidden shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 font-mono-num text-[9.5px] font-bold tracking-wider uppercase sm:inline-block"
                    style={{
                      backgroundColor: 'rgba(250, 246, 240, 0.12)',
                      color: '#F3D5C5',
                      border: '1px solid rgba(250, 246, 240, 0.16)',
                    }}
                  >
                    v5.0
                  </span>
                </div>
                <div
                  className="hidden items-center gap-1.5 whitespace-nowrap text-[11px] xl:flex"
                  style={{ color: 'var(--header-muted)' }}
                >
                  <span
                    className="inline-block h-1.5 w-1.5 shrink-0 rounded-full"
                    style={{ backgroundColor: '#6AD09D' }}
                  />
                  <span>{dict.shiftActive}</span>
                  <span className="font-mono-num">· {clockStr}</span>
                </div>
              </div>
            </div>

            {/* Branch Switcher */}
            <div
              className="flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5"
              style={{
                backgroundColor: 'var(--bg-header-elevated)',
                borderColor: 'var(--bg-header-border)',
              }}
            >
              <Building2
                className="h-3.5 w-3.5 shrink-0"
                style={{ color: '#E8926E' }}
              />
              <label htmlFor="branch-selector" className="sr-only">
                {dict.branchLabel}
              </label>
              <select
                id="branch-selector"
                value={activeBranchId}
                onChange={(e) => onBranchChange(e.target.value as BranchId)}
                className="cursor-pointer bg-transparent pr-1 text-xs font-semibold text-[#FAF6F0] outline-none sm:text-[13px]"
              >
                {BRANCH_LIST.map((b) => (
                  <option
                    key={b.id}
                    value={b.id}
                    style={{
                      backgroundColor: '#231915',
                      color: '#FAF6F0',
                    }}
                  >
                    {b.name[language]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Center Workspace Switcher (Desktop >= 1280px) */}
          <nav
            aria-label="Workspaces"
            className="hidden items-center gap-1 rounded-2xl border p-1 xl:flex"
            style={{
              backgroundColor: 'rgba(255, 255, 255, 0.06)',
              borderColor: 'var(--bg-header-border)',
            }}
          >
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeWorkspace === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={`tab-${tab.id}`}
                  onClick={() => onWorkspaceChange(tab.id)}
                  className="flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-1.5 text-xs font-bold transition-all 2xl:px-3.5 2xl:text-[13px]"
                  style={{
                    backgroundColor: isActive ? '#FAF6F0' : 'transparent',
                    color: isActive ? '#231915' : '#D4C7BC',
                    boxShadow: isActive ? '0 2px 8px rgba(0, 0, 0, 0.28)' : 'none',
                  }}
                >
                  <Icon
                    className="h-3.5 w-3.5"
                    style={{
                      color: isActive ? '#C85A32' : '#B7A698',
                    }}
                  />
                  <span>{tab.label}</span>
                  {tab.badge > 0 && (
                    <span
                      className="rounded-full px-1.5 py-0.5 font-mono-num text-[10px] font-extrabold leading-none"
                      style={{
                        backgroundColor: isActive
                          ? tab.badgeTone === 'rose'
                            ? '#FCEAEA'
                            : tab.badgeTone === 'emerald'
                              ? '#E6F2EC'
                              : '#FAEAE3'
                          : tab.badgeTone === 'rose'
                            ? 'rgba(236, 100, 100, 0.24)'
                            : tab.badgeTone === 'emerald'
                              ? 'rgba(106, 208, 157, 0.22)'
                              : 'rgba(232, 146, 110, 0.22)',
                        color: isActive
                          ? tab.badgeTone === 'rose'
                            ? '#BF3B3B'
                            : tab.badgeTone === 'emerald'
                              ? '#2D6A4F'
                              : '#C85A32'
                          : tab.badgeTone === 'rose'
                            ? '#FCA5A5'
                            : tab.badgeTone === 'emerald'
                              ? '#8FE0B6'
                              : '#F5B59B',
                      }}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right Utilities: Live Sync, Table QR, Cmd+K, Currency, Lang, Theme */}
          <div className="flex flex-nowrap items-center gap-1 sm:gap-1.5">
            {/* Multi-Tab BroadcastChannel Live Sync Pill */}
            <button
              type="button"
              onClick={onOpenPairedKdsTab}
              data-testid="live-sync-pill"
              className="flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-1 text-[10.5px] font-bold transition-colors hover:opacity-95 sm:px-2.5 sm:text-[11px]"
              style={{
                backgroundColor:
                  connectedTabs > 1
                    ? 'rgba(45, 106, 79, 0.34)'
                    : 'rgba(250, 246, 240, 0.08)',
                borderColor:
                  connectedTabs > 1
                    ? 'rgba(143, 224, 182, 0.5)'
                    : 'rgba(250, 246, 240, 0.18)',
                color: connectedTabs > 1 ? '#A7E3C1' : '#E7DDD3',
              }}
              title={
                lastSyncLatencyMs !== null
                  ? `${dict.liveSync.openKdsHint} (${lastSyncLatencyMs}ms)`
                  : dict.liveSync.openKdsHint
              }
            >
              <span
                className={`inline-block h-2 w-2 shrink-0 rounded-full ${
                  connectedTabs > 1 ? 'sla-critical-dot' : ''
                }`}
                style={{
                  backgroundColor: connectedTabs > 1 ? '#6AD09D' : '#E8926E',
                }}
              />
              <Radio className="hidden h-3 w-3 shrink-0 xl:inline" />
              <span className="font-mono-num">
                {dict.liveSync.label} · {connectedTabs}{' '}
                {connectedTabs === 1
                  ? dict.liveSync.tabSingular
                  : dict.liveSync.tabPlural}
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenTableQr}
              data-testid="open-table-qr-btn"
              className="flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border px-2 py-1.5 text-xs font-bold transition-colors hover:opacity-95 sm:px-2.5"
              style={{
                backgroundColor: '#2D6A4F',
                borderColor: 'rgba(167, 227, 193, 0.35)',
                color: '#FAF6F0',
              }}
              title={dict.tableQr.title}
              aria-label={dict.tableQr.triggerBtn}
            >
              <QrCode className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">{dict.tableQr.triggerBtn}</span>
            </button>

            <button
              type="button"
              onClick={onOpenCommandPalette}
              data-testid="cmd-k-trigger"
              className="flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border px-2 py-1.5 text-xs font-semibold transition-colors hover:opacity-90 sm:px-2.5"
              style={{
                backgroundColor: 'var(--bg-header-elevated)',
                borderColor: 'var(--bg-header-border)',
                color: '#E7DDD3',
              }}
              aria-label={dict.searchShortcut}
            >
              <Command className="h-3.5 w-3.5" style={{ color: '#E8926E' }} />
              <span className="hidden 2xl:inline">{dict.searchShortcut}</span>
              <kbd
                className="rounded border px-1 py-0.5 font-mono-num text-[10px] font-semibold"
                style={{
                  borderColor: 'rgba(250, 246, 240, 0.2)',
                  color: '#C7B8AB',
                }}
              >
                ⌘K
              </kbd>
            </button>

            {/* Currency Switch */}
            <button
              type="button"
              data-testid="currency-toggle"
              onClick={() => onCurrencyChange(currency === 'VND' ? 'USD' : 'VND')}
              className="cursor-pointer rounded-xl border px-2 py-1.5 font-mono-num text-xs font-bold text-[#FAF6F0] transition-colors hover:opacity-90"
              style={{
                backgroundColor: 'var(--bg-header-elevated)',
                borderColor: 'var(--bg-header-border)',
              }}
              title="Toggle Currency VND / USD"
            >
              {currency === 'VND' ? 'VNĐ' : 'USD'}
            </button>

            {/* Language Switch */}
            <button
              type="button"
              data-testid="language-toggle"
              onClick={() => onLanguageChange(language === 'vi' ? 'en' : 'vi')}
              className="cursor-pointer rounded-xl border px-2 py-1.5 font-mono-num text-xs font-bold uppercase text-[#FAF6F0] transition-colors hover:opacity-90"
              style={{
                backgroundColor: 'var(--bg-header-elevated)',
                borderColor: 'var(--bg-header-border)',
              }}
              title="Toggle Language VI / EN"
            >
              {language === 'vi' ? 'VI' : 'EN'}
            </button>

            {/* Daylight / Evening Counter Theme Switch */}
            <button
              type="button"
              data-testid="theme-toggle"
              onClick={() => onThemeChange(theme === 'dark' ? 'light' : 'dark')}
              className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-xl border transition-colors hover:opacity-90"
              style={{
                backgroundColor: 'var(--bg-header-elevated)',
                borderColor: 'var(--bg-header-border)',
                color: '#F3C7A4',
              }}
              aria-label="Toggle Daylight / Evening Roastery Mode"
              title={
                theme === 'light'
                  ? 'Switch to Evening Roastery Mode'
                  : 'Switch to Daylight Specialty Café Mode'
              }
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile / Tablet Workspace Switcher Rows (0px overflow at 390px) */}
        <nav aria-label="Mobile Workspaces" className="space-y-1.5 pb-2.5 xl:hidden">
          <div className="grid grid-cols-3 gap-1.5">
            {tabs.slice(0, 3).map((tab) => {
              const Icon = tab.icon;
              const isActive = activeWorkspace === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={`mobile-tab-${tab.id}`}
                  onClick={() => onWorkspaceChange(tab.id)}
                  className="flex cursor-pointer items-center justify-center gap-1 rounded-xl border px-1.5 py-1.5 text-[10.5px] font-bold transition-all"
                  style={{
                    backgroundColor: isActive ? '#FAF6F0' : 'var(--bg-header-elevated)',
                    borderColor: isActive ? '#FAF6F0' : 'var(--bg-header-border)',
                    color: isActive ? '#231915' : '#D4C7BC',
                  }}
                >
                  <Icon
                    className="h-3 w-3 shrink-0"
                    style={{ color: isActive ? '#C85A32' : '#B7A698' }}
                  />
                  <span className="truncate">{tab.shortLabel}</span>
                  {tab.badge > 0 && (
                    <span className="shrink-0 font-mono-num text-[10px] font-extrabold">
                      ({tab.badge})
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {tabs.slice(3).map((tab) => {
              const Icon = tab.icon;
              const isActive = activeWorkspace === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={`mobile-tab-${tab.id}`}
                  onClick={() => onWorkspaceChange(tab.id)}
                  className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-2 py-1.5 text-[10.5px] font-bold transition-all"
                  style={{
                    backgroundColor: isActive ? '#FAF6F0' : 'var(--bg-header-elevated)',
                    borderColor: isActive ? '#FAF6F0' : 'var(--bg-header-border)',
                    color: isActive ? '#231915' : '#D4C7BC',
                  }}
                >
                  <Icon
                    className="h-3 w-3 shrink-0"
                    style={{ color: isActive ? '#C85A32' : '#E8926E' }}
                  />
                  <span className="truncate">{tab.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>
    </header>
  );
}
