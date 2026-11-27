import {
  BarChart3,
  Building2,
  ChefHat,
  Command,
  LayoutGrid,
  Moon,
  QrCode,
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
  nowMs: number;
  onOpenCommandPalette: () => void;
  onOpenTableQr: () => void;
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
  nowMs,
  onOpenCommandPalette,
  onOpenTableQr,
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
  ];

  return (
    <header
      className="sticky top-0 z-40 border-b backdrop-blur-md"
      style={{
        backgroundColor:
          theme === 'dark' ? 'rgba(13, 16, 23, 0.92)' : 'rgba(255, 255, 255, 0.92)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div className="mx-auto max-w-[1600px] px-3 sm:px-5">
        {/* Primary Top Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 py-2.5 lg:flex-nowrap lg:gap-4">
          {/* Brand + Branch Switcher */}
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <div className="flex items-center gap-2.5">
              <div
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-strong)',
                }}
              >
                <svg
                  viewBox="0 0 28 28"
                  className="h-5 w-5"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M3 16.5H8.2L11 7.5L15 20.5L18.2 12.5L20.4 16.5H25"
                    stroke="var(--accent-amber)"
                    strokeWidth="2.3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <circle cx="24.5" cy="16.5" r="2" fill="var(--accent-emerald)" />
                </svg>
              </div>
              <div className="leading-tight">
                <div className="flex items-center gap-1.5">
                  <span className="text-sm font-extrabold tracking-tight sm:text-[15px]">
                    PulsePOS
                  </span>
                  <span
                    className="hidden rounded px-1.5 py-0.5 font-mono-num text-[10px] font-semibold tracking-wider uppercase sm:inline-block"
                    style={{
                      backgroundColor: 'var(--accent-amber-soft)',
                      color: 'var(--accent-amber)',
                    }}
                  >
                    Cloud F&amp;B
                  </span>
                </div>
                <div
                  className="hidden items-center gap-1.5 whitespace-nowrap text-[11px] xl:flex"
                  style={{ color: 'var(--text-muted)' }}
                >
                  <span
                    className="inline-block h-1.5 w-1.5 shrink-0 rounded-full"
                    style={{ backgroundColor: 'var(--accent-emerald)' }}
                  />
                  <span>{dict.shiftActive}</span>
                  <span className="font-mono-num">· {clockStr}</span>
                </div>
              </div>
            </div>

            {/* Branch Switcher */}
            <div
              className="flex items-center gap-1.5 rounded-lg border px-2 py-1"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <Building2
                className="h-3.5 w-3.5 shrink-0"
                style={{ color: 'var(--accent-amber)' }}
              />
              <label htmlFor="branch-selector" className="sr-only">
                {dict.branchLabel}
              </label>
              <select
                id="branch-selector"
                value={activeBranchId}
                onChange={(e) => onBranchChange(e.target.value as BranchId)}
                className="cursor-pointer bg-transparent pr-1 text-xs font-semibold outline-none sm:text-[13px]"
                style={{ color: 'var(--text-primary)' }}
              >
                {BRANCH_LIST.map((b) => (
                  <option
                    key={b.id}
                    value={b.id}
                    style={{
                      backgroundColor: theme === 'dark' ? '#11151d' : '#ffffff',
                      color: theme === 'dark' ? '#f4f6fa' : '#11151b',
                    }}
                  >
                    {b.name[language]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Center Workspace Switcher (Desktop) */}
          <nav
            aria-label="Workspaces"
            className="hidden items-center gap-1 rounded-xl border p-1 lg:flex"
            style={{
              backgroundColor: 'var(--bg-inset)',
              borderColor: 'var(--border-subtle)',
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
                  className="flex shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-all xl:px-3.5 xl:text-[13px]"
                  style={{
                    backgroundColor: isActive ? 'var(--bg-surface)' : 'transparent',
                    color: isActive ? 'var(--text-primary)' : 'var(--text-secondary)',
                    boxShadow: isActive ? '0 1px 4px rgba(0,0,0,0.22)' : 'none',
                    border: isActive
                      ? '1px solid var(--border-strong)'
                      : '1px solid transparent',
                  }}
                >
                  <Icon
                    className="h-3.5 w-3.5"
                    style={{
                      color: isActive ? 'var(--accent-amber)' : 'var(--text-muted)',
                    }}
                  />
                  <span>{tab.label}</span>
                  {tab.badge > 0 && (
                    <span
                      className="rounded-md px-1.5 py-0.5 font-mono-num text-[10px] font-bold leading-none"
                      style={{
                        backgroundColor:
                          tab.badgeTone === 'rose'
                            ? 'var(--accent-rose-soft)'
                            : tab.badgeTone === 'emerald'
                              ? 'var(--accent-emerald-soft)'
                              : 'var(--accent-amber-soft)',
                        color:
                          tab.badgeTone === 'rose'
                            ? 'var(--accent-rose)'
                            : tab.badgeTone === 'emerald'
                              ? 'var(--accent-emerald)'
                              : 'var(--accent-amber)',
                      }}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right Utilities: Table QR, Cmd+K, Currency, Lang, Theme */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenTableQr}
              data-testid="open-table-qr-btn"
              className="flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border px-2 py-1.5 text-xs font-bold transition-colors hover:opacity-90 sm:px-2.5"
              style={{
                backgroundColor: 'var(--accent-sky-soft)',
                borderColor: 'var(--accent-sky)',
                color: 'var(--accent-sky)',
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
              className="flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border px-2 py-1.5 text-xs font-medium transition-colors hover:opacity-90 sm:px-2.5"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
              aria-label={dict.searchShortcut}
            >
              <Command className="h-3.5 w-3.5" style={{ color: 'var(--accent-amber)' }} />
              <span className="hidden 2xl:inline">{dict.searchShortcut}</span>
              <kbd
                className="rounded border px-1 py-0.5 font-mono-num text-[10px] font-semibold"
                style={{
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-muted)',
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
              className="cursor-pointer rounded-lg border px-2 py-1.5 font-mono-num text-xs font-bold transition-colors"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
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
              className="cursor-pointer rounded-lg border px-2 py-1.5 font-mono-num text-xs font-bold uppercase transition-colors"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
              title="Toggle Language VI / EN"
            >
              {language === 'vi' ? 'VI' : 'EN'}
            </button>

            {/* Theme Switch */}
            <button
              type="button"
              data-testid="theme-toggle"
              onClick={() => onThemeChange(theme === 'dark' ? 'light' : 'dark')}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border transition-colors"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--accent-amber)',
              }}
              aria-label="Toggle Dark / Light Counter Mode"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile / Tablet Workspace Switcher Row */}
        <nav
          aria-label="Mobile Workspaces"
          className="grid grid-cols-3 gap-1 pb-2 lg:hidden"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeWorkspace === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                data-testid={`mobile-tab-${tab.id}`}
                onClick={() => onWorkspaceChange(tab.id)}
                className="flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition-all"
                style={{
                  backgroundColor: isActive ? 'var(--accent-amber-soft)' : 'var(--bg-elevated)',
                  borderColor: isActive ? 'var(--accent-amber)' : 'var(--border-subtle)',
                  color: isActive ? 'var(--accent-amber)' : 'var(--text-secondary)',
                }}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{tab.shortLabel}</span>
                {tab.badge > 0 && (
                  <span className="font-mono-num text-[10px] font-bold">({tab.badge})</span>
                )}
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
