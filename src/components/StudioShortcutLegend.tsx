export interface StudioShortcutItem {
  keys: string;
  labelEn: string;
  labelVi: string;
}

interface StudioShortcutLegendProps {
  language: 'en' | 'vi';
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
  items: readonly StudioShortcutItem[];
}

export function StudioShortcutLegend({
  language,
  open,
  onClose,
  items,
}: StudioShortcutLegendProps) {
  const isVi = language === 'vi';
  if (!open) return null;

  return (
    <div className="fixed top-14 right-4 z-50 flex max-w-[calc(100vw-24px)] flex-col items-end gap-2 print:hidden">
      <div
        role="dialog"
        aria-label={isVi ? 'Phím tắt điều khiển Studio' : 'Studio Keyboard Shortcuts'}
        data-testid="studio-shortcut-dialog"
        className="pulse-panel w-[285px] max-w-[calc(100vw-24px)] rounded-2xl border p-3.5 backdrop-blur-md"
        style={{
          borderColor: 'var(--border-strong)',
          backgroundColor: 'var(--bg-surface)',
          boxShadow: 'var(--shadow-modal)',
          color: 'var(--text-primary)',
        }}
      >
        <div
          className="mb-2 flex items-center justify-between gap-2 border-b pb-1.5"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <span
            className="font-mono-num text-[10px] font-extrabold tracking-[0.12em] uppercase"
            style={{ color: 'var(--accent-amber)' }}
          >
            {isVi ? 'PHÍM TẮT POS STUDIO' : 'POS STUDIO SHORTCUTS'}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label={isVi ? 'Đóng bảng phím tắt' : 'Close shortcuts'}
            className="font-mono-num cursor-pointer rounded-lg border px-1.5 py-0.5 text-[9.5px] font-bold transition-colors"
            style={{
              borderColor: 'var(--border-strong)',
              color: 'var(--text-muted)',
            }}
          >
            ESC
          </button>
        </div>

        <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
          {items.map((item) => (
            <li
              key={item.keys}
              className="flex items-center justify-between gap-2 text-[11px]"
            >
              <span style={{ color: 'var(--text-secondary)' }}>
                {isVi ? item.labelVi : item.labelEn}
              </span>
              <kbd
                className="font-mono-num shrink-0 rounded-md border px-1.5 py-0.5 text-[10px] font-bold"
                style={{
                  borderColor: 'var(--border-strong)',
                  backgroundColor: 'var(--bg-elevated)',
                  color: 'var(--text-primary)',
                }}
              >
                {item.keys}
              </kbd>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
