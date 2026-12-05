import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Plus, Search, X } from 'lucide-react';
import type { Currency, Language, MenuItem, TableSlot, WorkspaceId } from '../types/pos';
import type { Dictionary } from '../data/i18n';
import { MENU_ITEMS } from '../data/menu';
import { formatMoney } from '../engines/pricingEngine';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  dict: Dictionary;
  language: Language;
  currency: Currency;
  tables: TableSlot[];
  onQuickAddItem: (item: MenuItem) => void;
  onSelectTable: (tableId: string) => void;
  onSelectWorkspace: (ws: WorkspaceId) => void;
}

export function CommandPalette({
  open,
  onClose,
  dict,
  language,
  currency,
  tables,
  onQuickAddItem,
  onSelectTable,
  onSelectWorkspace,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      window.setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 20);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const q = query.trim().toLowerCase();

  const matchedMenu = useMemo(() => {
    if (!q) return MENU_ITEMS.slice(0, 5);
    return MENU_ITEMS.filter(
      (item) =>
        item.name.vi.toLowerCase().includes(q) ||
        item.name.en.toLowerCase().includes(q) ||
        item.sku.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
    ).slice(0, 6);
  }, [q]);

  const matchedTables = useMemo(() => {
    if (!q) return tables.slice(0, 4);
    return tables
      .filter(
        (t) =>
          t.code.toLowerCase().includes(q) ||
          t.label.vi.toLowerCase().includes(q) ||
          t.label.en.toLowerCase().includes(q)
      )
      .slice(0, 5);
  }, [q, tables]);

  const workspaces: Array<{ id: WorkspaceId; label: string }> = [
    { id: 'pos', label: dict.workspaces.pos },
    { id: 'kds', label: dict.workspaces.kds },
    { id: 'analytics', label: dict.workspaces.analytics },
    { id: 'menu-lab', label: dict.workspaces.menuLab },
    { id: 'queue-lab', label: dict.workspaces.queueLab },
  ];

  const matchedWorkspaces = useMemo(() => {
    if (!q) return workspaces;
    return workspaces.filter(
      (w) => w.label.toLowerCase().includes(q) || w.id.includes(q)
    );
  }, [q, workspaces]);

  if (!open) return null;

  const hasResults =
    matchedMenu.length > 0 || matchedTables.length > 0 || matchedWorkspaces.length > 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-[#231915]/50 px-3 pt-16-[3px] sm:pt-24"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={dict.commandPalette.title}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl border"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
          boxShadow: 'var(--shadow-modal)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center gap-3 border-b px-4 py-3.5"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <Search className="h-4 w-4 shrink-0" style={{ color: 'var(--accent-amber)' }} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={dict.searchPlaceholder}
            className="w-full bg-transparent text-sm font-medium outline-none"
            style={{ color: 'var(--text-primary)' }}
          />
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border"
            style={{
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
            aria-label="Close search"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[65vh] overflow-y-auto p-3">
          {!hasResults ? (
            <div
              className="py-10 text-center text-sm"
              style={{ color: 'var(--text-muted)' }}
            >
              {dict.commandPalette.empty}
            </div>
          ) : (
            <div className="space-y-4">
              {matchedMenu.length > 0 && (
                <div>
                  <div
                    className="mb-1.5 px-2 text-[11px] font-bold tracking-wider uppercase"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {dict.commandPalette.menuGroup}
                  </div>
                  <div className="space-y-1">
                    {matchedMenu.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          onQuickAddItem(item);
                          onSelectWorkspace('pos');
                          onClose();
                        }}
                        className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-2.5 py-2 text-left transition-colors"
                        style={{ backgroundColor: 'var(--bg-elevated)' }}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <img loading="lazy"
                            src={item.image}
                            alt={item.name[language]}
                            decoding="async"
                            className="h-9 w-9 shrink-0 rounded-lg object-cover"
                          />
                          <div className="min-w-0">
                            <div className="truncate text-sm font-semibold">
                              {item.name[language]}
                            </div>
                            <div
                              className="font-mono-num text-[11px]"
                              style={{ color: 'var(--text-muted)' }}
                            >
                              {item.sku} · {formatMoney(item.priceVnd, currency, language)}
                            </div>
                          </div>
                        </div>
                        <span
                          className="flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold"
                          style={{
                            backgroundColor: 'var(--accent-amber-soft)',
                            color: 'var(--accent-amber)',
                          }}
                        >
                          <Plus className="h-3.5 w-3.5" />
                          {dict.commandPalette.addHint}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {matchedTables.length > 0 && (
                <div>
                  <div
                    className="mb-1.5 px-2 text-[11px] font-bold tracking-wider uppercase"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {dict.commandPalette.tableGroup}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {matchedTables.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          onSelectTable(t.id);
                          onSelectWorkspace('pos');
                          onClose();
                        }}
                        className="flex cursor-pointer items-center justify-between rounded-xl border px-3 py-2 text-left text-xs font-semibold"
                        style={{
                          backgroundColor: 'var(--bg-elevated)',
                          borderColor: 'var(--border-subtle)',
                        }}
                      >
                        <span>
                          {t.code} · {t.label[language]}
                        </span>
                        <ArrowRight
                          className="h-3.5 w-3.5"
                          style={{ color: 'var(--text-muted)' }}
                        />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {matchedWorkspaces.length > 0 && (
                <div>
                  <div
                    className="mb-1.5 px-2 text-[11px] font-bold tracking-wider uppercase"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {dict.commandPalette.workspaceGroup}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {matchedWorkspaces.map((w) => (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => {
                          onSelectWorkspace(w.id);
                          onClose();
                        }}
                        className="flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold"
                        style={{
                          backgroundColor: 'var(--bg-elevated)',
                          borderColor: 'var(--border-subtle)',
                        }}
                      >
                        <span>{w.label}</span>
                        <ArrowRight className="h-3 w-3" style={{ color: 'var(--accent-amber)' }} />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
