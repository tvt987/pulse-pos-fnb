import { memo } from 'react';
import {
  Activity,
  BarChart3,
  BookOpen,
  Building2,
  ChefHat,
  Compass,
  LayoutGrid,
  Moon,
  PanelRightClose,
  PanelRightOpen,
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
import type { ApiTransportMode } from '../engines/apiClient';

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
  apiTransportMode: ApiTransportMode;
  inspectorOpen: boolean;
  onToggleInspector: () => void;
  onOpenTableQr: () => void;
  onWarmDocs?: () => void;
  onOpenDocs: () => void;
}

export const TopBar = memo(function TopBar({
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
  apiTransportMode,
  inspectorOpen,
  onToggleInspector,
  onOpenTableQr,
  onWarmDocs,
  onOpenDocs,
}: TopBarProps) {
  const isVi = language === 'vi';

  const tabs: Array<{
    id: WorkspaceId;
    label: string;
    badge: number;
    badgeTone: 'amber' | 'rose' | 'emerald';
    icon: typeof LayoutGrid;
  }> = [
    {
      id: 'pos',
      label: isVi ? 'POS' : 'POS',
      badge: activeTableCount,
      badgeTone: 'amber',
      icon: LayoutGrid,
    },
    {
      id: 'kds',
      label: isVi ? 'Bếp KDS' : 'KDS',
      badge: kdsActiveCount,
      badgeTone: kdsActiveCount > 0 ? 'emerald' : 'amber',
      icon: ChefHat,
    },
    {
      id: 'menu-lab',
      label: isVi ? 'Thực đơn' : 'Menu BCG',
      badge: 0,
      badgeTone: 'amber',
      icon: Compass,
    },
    {
      id: 'queue-lab',
      label: isVi ? 'Hàng đợi' : 'Erlang-C',
      badge: 0,
      badgeTone: 'emerald',
      icon: Activity,
    },
    {
      id: 'analytics',
      label: isVi ? 'Báo cáo' : 'Shift P&L',
      badge: lowStockCount,
      badgeTone: lowStockCount > 0 ? 'rose' : 'emerald',
      icon: BarChart3,
    },
  ];

  return (
    <header
      className="sticky top-0 z-40 border-b"
      style={{
        backgroundColor: 'var(--bg-header)',
        borderColor: 'var(--bg-header-border)',
        color: 'var(--header-ink)',
        boxShadow: '0 2px 12px rgba(20, 14, 11, 0.22)',
      }}
    >
      <div className="mx-auto flex h-[50px] max-w-[1680px] items-center justify-between gap-2 px-3 sm:px-4">
        {/* Left: Compact Brand Mark + Truncation-Safe Branch Picker */}
        <div className="flex min-w-0 shrink-0 items-center gap-2">
          <div
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
            style={{
              backgroundColor: '#C85A32',
              boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.22)',
            }}
          >
            <svg viewBox="0 0 28 28" className="h-4 w-4" fill="none" aria-hidden="true">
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
          <span className="font-display text-[15px] font-bold tracking-tight whitespace-nowrap text-[#FAF6F0]">
            PulsePOS
          </span>
          <span
            className="hidden shrink-0 rounded px-1.5 py-0.5 font-mono-num text-[9px] font-bold tracking-wider uppercase sm:inline-block"
            style={{
              backgroundColor: 'rgba(212, 166, 106, 0.16)',
              color: '#f2cc92',
              border: '1px solid rgba(212, 166, 106, 0.28)',
            }}
          >
            v6.0
          </span>

          {/* Fixed-width Branch Selector (eliminates old navbar overlap bug) */}
          <div
            className="hidden items-center gap-1 rounded-lg border px-2 py-1 md:flex"
            style={{
              backgroundColor: 'var(--bg-header-elevated)',
              borderColor: 'var(--bg-header-border)',
            }}
          >
            <Building2 className="h-3.5 w-3.5 shrink-0 text-[#E8926E]" />
            <label htmlFor="branch-selector" className="sr-only">
              {dict.branchLabel}
            </label>
            <select
              id="branch-selector"
              value={activeBranchId}
              onChange={(e) => onBranchChange(e.target.value as BranchId)}
              className="max-w-[138px] cursor-pointer truncate bg-transparent text-[11.5px] font-semibold text-[#FAF6F0] outline-none"
            >
              {BRANCH_LIST.map((b) => (
                <option
                  key={b.id}
                  value={b.id}
                  style={{ backgroundColor: '#231915', color: '#FAF6F0' }}
                >
                  {b.name[language]}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Center: Non-Colliding Single-Row Workspace Tabs (Desktop >= 1024px) */}
        <nav
          aria-label="Workspaces"
          className="hidden min-w-0 items-center gap-1 rounded-xl border p-0.5 lg:flex"
          style={{
            backgroundColor: 'rgba(255, 255, 255, 0.05)',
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
                className="flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1 text-[11.5px] font-bold transition"
                style={{
                  backgroundColor: isActive ? '#C85A32' : 'transparent',
                  color: isActive ? '#FFFFFF' : '#E5D9CE',
                }}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{tab.label}</span>
                {tab.badge > 0 && (
                  <span
                    className="rounded-full px-1.5 py-0.2 font-mono-num text-[10px] font-bold"
                    style={{
                      backgroundColor: isActive
                        ? 'rgba(0,0,0,0.24)'
                        : tab.badgeTone === 'rose'
                          ? 'rgba(239, 68, 68, 0.25)'
                          : tab.badgeTone === 'emerald'
                            ? 'rgba(52, 211, 153, 0.22)'
                            : 'rgba(245, 158, 11, 0.22)',
                      color: isActive
                        ? '#FFFFFF'
                        : tab.badgeTone === 'rose'
                          ? '#fca5a5'
                          : tab.badgeTone === 'emerald'
                            ? '#6ee7b7'
                            : '#fcd34d',
                    }}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Right: Mode Badge + Quick Utilities + Rail Toggle */}
        <div className="flex shrink-0 items-center gap-1.5">
          <span
            data-testid="api-transport-badge"
            className="hidden items-center gap-1.5 rounded-lg border px-2 py-1 font-mono-num text-[10px] font-bold tracking-wide uppercase xl:inline-flex"
            style={{
              backgroundColor:
                apiTransportMode === 'live'
                  ? 'rgba(45, 106, 79, 0.24)'
                  : 'rgba(212, 166, 106, 0.14)',
              borderColor:
                apiTransportMode === 'live'
                  ? 'rgba(110, 231, 183, 0.4)'
                  : 'rgba(212, 166, 106, 0.35)',
              color: apiTransportMode === 'live' ? '#86efac' : '#f3d5a5',
            }}
          >
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{
                backgroundColor: apiTransportMode === 'live' ? '#34d399' : '#d4a66a',
              }}
            />
            <span>{apiTransportMode === 'live' ? 'LIVE API' : 'DETERMINISTIC TWIN'}</span>
          </span>

          <button
            type="button"
            data-testid="project-docs-launcher"
            onPointerEnter={onWarmDocs}
            onFocus={onWarmDocs}
            onClick={onOpenDocs}
            aria-label={isVi ? 'Mở tài liệu dự án và kiến trúc' : 'Open project docs and architecture'}
            className="flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border px-2 py-1 text-[11px] font-bold transition hover:brightness-110"
            style={{
              backgroundColor: 'rgba(212, 166, 106, 0.16)',
              borderColor: 'rgba(212, 166, 106, 0.45)',
              color: '#f6dfb8',
            }}
          >
            <BookOpen className="h-3.5 w-3.5 shrink-0 text-[#f2cc92]" />
            <span className="xl:hidden">{isVi ? 'Docs' : 'Docs'}</span>
            <span className="hidden xl:inline">{isVi ? 'Tài Liệu' : 'Docs & Tech'}</span>
          </button>

          <button
            type="button"
            data-testid="open-table-qr-btn"
            onClick={onOpenTableQr}
            className="flex cursor-pointer items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-bold text-[#FAF6F0] transition hover:bg-white/10"
            style={{
              backgroundColor: 'var(--bg-header-elevated)',
              borderColor: 'var(--bg-header-border)',
            }}
          >
            <QrCode className="h-3.5 w-3.5 text-[#d4a66a]" />
            <span className="hidden sm:inline">QR</span>
          </button>

          <button
            type="button"
            data-testid="currency-toggle"
            onClick={() => onCurrencyChange(currency === 'VND' ? 'USD' : 'VND')}
            className="cursor-pointer rounded-lg border px-2 py-1 font-mono-num text-[11px] font-bold text-[#FAF6F0] hover:bg-white/10"
            style={{
              backgroundColor: 'var(--bg-header-elevated)',
              borderColor: 'var(--bg-header-border)',
            }}
          >
            {currency === 'VND' ? 'VNĐ' : 'USD'}
          </button>

          <button
            type="button"
            data-testid="lang-toggle"
            onClick={() => onLanguageChange(language === 'vi' ? 'en' : 'vi')}
            className="cursor-pointer rounded-lg border px-2 py-1 font-mono-num text-[11px] font-bold text-[#FAF6F0] hover:bg-white/10"
            style={{
              backgroundColor: 'var(--bg-header-elevated)',
              borderColor: 'var(--bg-header-border)',
            }}
          >
            {language.toUpperCase()}
          </button>

          <button
            type="button"
            data-testid="theme-toggle"
            onClick={() => onThemeChange(theme === 'light' ? 'dark' : 'light')}
            aria-label={theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border text-[#FAF6F0] hover:bg-white/10"
            style={{
              backgroundColor: 'var(--bg-header-elevated)',
              borderColor: 'var(--bg-header-border)',
            }}
          >
            {theme === 'light' ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5 text-[#fcd34d]" />}
          </button>

          <button
            type="button"
            data-testid="toggle-inspector-rail"
            onClick={onToggleInspector}
            aria-label={inspectorOpen ? 'Collapse inspector rail' : 'Expand inspector rail'}
            className="hidden h-7 w-7 cursor-pointer items-center justify-center rounded-lg border text-[#f3d5a5] hover:bg-white/10 lg:flex"
            style={{
              backgroundColor: 'var(--bg-header-elevated)',
              borderColor: 'var(--bg-header-border)',
            }}
          >
            {inspectorOpen ? (
              <PanelRightClose className="h-3.5 w-3.5" />
            ) : (
              <PanelRightOpen className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Compact Scrollable Tab Strip (zero horizontal body overflow at 390px) */}
      <nav
        aria-label="Mobile workspaces"
        className="flex items-center gap-1 overflow-x-auto border-t px-2.5 py-1.5 lg:hidden"
        style={{ borderColor: 'var(--bg-header-border)' }}
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeWorkspace === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onWorkspaceChange(tab.id)}
              className="flex shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-1 text-[11px] font-bold"
              style={{
                backgroundColor: isActive ? '#C85A32' : 'rgba(255,255,255,0.07)',
                color: '#FAF6F0',
              }}
            >
              <Icon className="h-3 w-3 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </header>
  );
});
