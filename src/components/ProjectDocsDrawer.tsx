import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  Check,
  Compass,
  Copy,
  Cpu,
  FileText,
  ListTree,
  X,
} from 'lucide-react';
import type { Language } from '../types/pos';
import {
  PROJECT_DOCS_CATALOG,
  extractMarkdownHeadings,
  parseInlineSegments,
  parseMarkdownBlocks,
  type MarkdownBlock,
  type ProjectDocEntry,
} from '../docs/projectDocsCatalog';

export interface ProjectDocsDrawerProps {
  open: boolean;
  onClose: () => void;
  language: Language;
  initialTabIndex?: number;
}

const TAB_ICONS = [BookOpen, Compass, Cpu, Award] as const;

function renderInlineJsx(text: string, keyPrefix: string) {
  const tokens = parseInlineSegments(text);
  return tokens.map((token, idx) => {
    const key = `${keyPrefix}-${idx}`;
    if (token.kind === 'code') {
      return (
        <code
          key={key}
          className="font-mono-num rounded px-1.5 py-0.5 text-[0.86em] font-semibold"
          style={{
            backgroundColor: 'var(--bg-inset)',
            color: 'var(--accent-amber)',
            border: '1px solid var(--border-subtle)',
          }}
        >
          {token.value}
        </code>
      );
    }
    if (token.kind === 'strong') {
      return (
        <strong key={key} className="font-bold" style={{ color: 'var(--text-primary)' }}>
          {renderInlineJsx(token.value, `${key}-b`)}
        </strong>
      );
    }
    if (token.kind === 'em') {
      return (
        <em key={key} className="italic" style={{ color: 'var(--text-secondary)' }}>
          {renderInlineJsx(token.value, `${key}-em`)}
        </em>
      );
    }
    if (token.kind === 'link') {
      const isExternal = /^https?:\/\//i.test(token.href);
      return (
        <a
          key={key}
          href={token.href}
          target={isExternal ? '_blank' : undefined}
          rel={isExternal ? 'noopener noreferrer' : undefined}
          className="font-semibold underline decoration-dotted underline-offset-2 transition hover:opacity-80"
          style={{ color: 'var(--accent-sky)' }}
        >
          {token.label}
        </a>
      );
    }
    return <Fragment key={key}>{token.value}</Fragment>;
  });
}

function renderMarkdownBlock(block: MarkdownBlock, idx: number) {
  const key = `blk-${idx}`;

  if (block.kind === 'hr') {
    return (
      <hr
        key={key}
        className="my-5 border-0 border-t"
        style={{ borderColor: 'var(--border-subtle)' }}
      />
    );
  }

  if (block.kind === 'heading') {
    if (block.level === 1) {
      return (
        <h1
          key={key}
          id={block.id}
          className="font-display mb-3 text-xl font-bold tracking-tight sm:text-2xl"
          style={{ color: 'var(--text-primary)' }}
        >
          {renderInlineJsx(block.text, key)}
        </h1>
      );
    }
    if (block.level === 2) {
      return (
        <h2
          key={key}
          id={block.id}
          className="font-display mt-6 mb-2.5 scroll-mt-4 border-b pb-1.5 text-base font-bold sm:text-lg"
          style={{ color: 'var(--text-primary)', borderColor: 'var(--border-subtle)' }}
        >
          {renderInlineJsx(block.text, key)}
        </h2>
      );
    }
    if (block.level === 3) {
      return (
        <h3
          key={key}
          id={block.id}
          className="mt-4 mb-1.5 scroll-mt-4 text-sm font-bold sm:text-[15px]"
          style={{ color: 'var(--accent-amber)' }}
        >
          {renderInlineJsx(block.text, key)}
        </h3>
      );
    }
    return (
      <h4
        key={key}
        id={block.id}
        className="mt-3 mb-1 text-xs font-bold tracking-wide uppercase"
        style={{ color: 'var(--text-secondary)' }}
      >
        {renderInlineJsx(block.text, key)}
      </h4>
    );
  }

  if (block.kind === 'paragraph') {
    return (
      <p
        key={key}
        className="my-2.5 text-[13.5px] leading-relaxed"
        style={{ color: 'var(--text-secondary)' }}
      >
        {renderInlineJsx(block.text, key)}
      </p>
    );
  }

  if (block.kind === 'blockquote') {
    return (
      <blockquote
        key={key}
        className="my-3.5 space-y-1.5 rounded-r-xl border-l-4 px-3.5 py-2.5 text-[13px] leading-relaxed"
        style={{
          borderColor: 'var(--accent-amber)',
          backgroundColor: 'var(--bg-elevated)',
          color: 'var(--text-secondary)',
        }}
      >
        {block.lines.map((line, lIdx) => (
          <div key={`${key}-q-${lIdx}`}>{renderInlineJsx(line, `${key}-q-${lIdx}`)}</div>
        ))}
      </blockquote>
    );
  }

  if (block.kind === 'code') {
    return (
      <div
        key={key}
        className="my-3.5 overflow-hidden rounded-xl border"
        style={{
          borderColor: 'var(--border-strong)',
          backgroundColor: '#1b1411',
        }}
      >
        <div
          className="flex items-center justify-between border-b px-3 py-1 font-mono-num text-[10px] font-bold tracking-wider uppercase"
          style={{
            borderColor: 'rgba(247, 243, 236, 0.12)',
            backgroundColor: '#241b17',
            color: '#f2cc92',
          }}
        >
          <span>{block.lang}</span>
        </div>
        <pre className="m-0 overflow-x-auto p-3.5 font-mono-num text-[11.5px] leading-relaxed text-[#f7f2eb]">
          <code>{block.code}</code>
        </pre>
      </div>
    );
  }

  if (block.kind === 'ul') {
    return (
      <ul
        key={key}
        className="my-2.5 list-disc space-y-1.5 pl-5 text-[13.5px] leading-relaxed"
        style={{ color: 'var(--text-secondary)' }}
      >
        {block.items.map((item, iIdx) => (
          <li key={`${key}-li-${iIdx}`} className="marker:text-[var(--accent-amber)]">
            {renderInlineJsx(item, `${key}-li-${iIdx}`)}
          </li>
        ))}
      </ul>
    );
  }

  if (block.kind === 'ol') {
    return (
      <ol
        key={key}
        className="my-2.5 list-decimal space-y-1.5 pl-5 text-[13.5px] leading-relaxed"
        style={{ color: 'var(--text-secondary)' }}
      >
        {block.items.map((item, iIdx) => (
          <li key={`${key}-ol-${iIdx}`} className="marker:font-bold marker:text-[var(--accent-amber)]">
            {renderInlineJsx(item, `${key}-ol-${iIdx}`)}
          </li>
        ))}
      </ol>
    );
  }

  if (block.kind === 'table') {
    return (
      <div
        key={key}
        className="my-4 overflow-x-auto rounded-xl border"
        style={{ borderColor: 'var(--border-strong)' }}
      >
        <table className="w-full border-collapse text-left text-[12.5px]">
          <thead>
            <tr
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderBottom: '1px solid var(--border-strong)',
              }}
            >
              {block.headers.map((header, hIdx) => (
                <th
                  key={`${key}-th-${hIdx}`}
                  className="px-3 py-2 font-bold whitespace-nowrap"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {renderInlineJsx(header, `${key}-th-${hIdx}`)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {block.rows.map((row, rIdx) => (
              <tr
                key={`${key}-tr-${rIdx}`}
                style={{
                  backgroundColor: rIdx % 2 === 1 ? 'var(--bg-elevated)' : 'var(--bg-surface)',
                  borderTop: '1px solid var(--border-subtle)',
                }}
              >
                {row.map((cell, cIdx) => (
                  <td
                    key={`${key}-td-${rIdx}-${cIdx}`}
                    className="px-3 py-2 align-top leading-snug"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {renderInlineJsx(cell, `${key}-td-${rIdx}-${cIdx}`)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return null;
}

export function ProjectDocsDrawer({
  open,
  onClose,
  language,
  initialTabIndex = 0,
}: ProjectDocsDrawerProps) {
  const [activeTabIndex, setActiveTabIndex] = useState<number>(() =>
    Math.min(PROJECT_DOCS_CATALOG.length - 1, Math.max(0, initialTabIndex)),
  );
  const [copied, setCopied] = useState(false);
  const scrollBodyRef = useRef<HTMLDivElement | null>(null);

  const isVi = language === 'vi';
  const activeDoc: ProjectDocEntry = PROJECT_DOCS_CATALOG[activeTabIndex] ?? PROJECT_DOCS_CATALOG[0];

  const blocks = useMemo(() => parseMarkdownBlocks(activeDoc.markdown), [activeDoc.markdown]);
  const headings = useMemo(() => extractMarkdownHeadings(blocks), [blocks]);

  // Pause background WebGL so reading docs consumes 0% GPU
  useEffect(() => {
    window.dispatchEvent(new CustomEvent('tvt:pause-bg-webgl', { detail: { paused: open } }));
    return () => {
      if (open) {
        window.dispatchEvent(new CustomEvent('tvt:pause-bg-webgl', { detail: { paused: false } }));
      }
    };
  }, [open]);

  // Close cleanly on Escape key
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  const handleSelectTab = useCallback((idx: number) => {
    setActiveTabIndex(idx);
    setCopied(false);
    if (scrollBodyRef.current) {
      scrollBodyRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const handleJumpToSection = useCallback((headingId: string) => {
    const container = scrollBodyRef.current;
    if (!container) return;
    const el = container.querySelector<HTMLElement>(`#${CSS.escape(headingId)}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  const handleCopyMarkdown = useCallback(() => {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(activeDoc.markdown).then(() => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
      });
    }
  }, [activeDoc.markdown]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 print:hidden"
      style={{ backgroundColor: 'rgba(18, 13, 11, 0.72)' }}
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={isVi ? 'Tài liệu kỹ thuật dự án PulsePOS' : 'PulsePOS Technical Documentation'}
        data-testid="project-docs-drawer"
        onClick={(e) => e.stopPropagation()}
        className="flex h-[90vh] max-h-[860px] w-full max-w-[1080px] flex-col overflow-hidden rounded-2xl border"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
          boxShadow: 'var(--shadow-modal)',
          color: 'var(--text-primary)',
        }}
      >
        {/* Top Espresso Dossier Header */}
        <div
          className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3"
          style={{
            backgroundColor: 'var(--bg-header)',
            borderColor: 'var(--bg-header-border)',
            color: 'var(--header-ink)',
          }}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl"
              style={{ backgroundColor: '#c85a32', color: '#ffffff' }}
            >
              <BookOpen className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="font-display truncate text-sm font-bold text-[#faf6f0] sm:text-base">
                  {isVi ? 'Hồ Sơ Tài Liệu & Kiến Trúc PulsePOS v6.0' : 'PulsePOS v6.0 Engineering Dossier'}
                </h2>
                <span
                  className="hidden rounded px-1.5 py-0.5 font-mono-num text-[10px] font-bold sm:inline-block"
                  style={{
                    backgroundColor: 'rgba(212, 166, 106, 0.18)',
                    color: '#f2cc92',
                    border: '1px solid rgba(212, 166, 106, 0.34)',
                  }}
                >
                  4 DOCS
                </span>
              </div>
              <div className="truncate font-mono-num text-[10.5px] text-[#cbb8a6]">
                {activeDoc.filename} · {isVi ? activeDoc.titleVi : activeDoc.titleEn}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              data-testid="project-docs-copy"
              onClick={handleCopyMarkdown}
              className="flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold text-[#faf6f0] transition hover:bg-white/10"
              style={{
                backgroundColor: copied ? 'rgba(45, 106, 79, 0.45)' : 'var(--bg-header-elevated)',
                borderColor: copied ? 'rgba(110, 231, 183, 0.55)' : 'var(--bg-header-border)',
              }}
            >
              {copied ? <Check className="h-3.5 w-3.5 text-[#86efac]" /> : <Copy className="h-3.5 w-3.5 text-[#f2cc92]" />}
              <span>{copied ? (isVi ? 'Đã chép' : 'Copied') : (isVi ? 'Chép MD' : 'Copy MD')}</span>
            </button>

            <button
              type="button"
              data-testid="project-docs-close"
              onClick={onClose}
              aria-label={isVi ? 'Đóng tài liệu' : 'Close documentation'}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border text-[#faf6f0] transition hover:bg-white/10"
              style={{
                backgroundColor: 'var(--bg-header-elevated)',
                borderColor: 'var(--bg-header-border)',
              }}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* 4 Clickable Document Tabs */}
        <div
          role="tablist"
          aria-label={isVi ? 'Danh mục tài liệu dự án' : 'Project documentation tabs'}
          className="flex items-center gap-1.5 overflow-x-auto border-b px-3 py-2 sm:px-4"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          {PROJECT_DOCS_CATALOG.map((doc, idx) => {
            const Icon = TAB_ICONS[idx] ?? FileText;
            const isSelected = idx === activeTabIndex;
            return (
              <button
                key={doc.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                data-testid={`project-docs-tab-${idx}`}
                onClick={() => handleSelectTab(idx)}
                className="flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-1.5 text-xs font-bold transition"
                style={{
                  backgroundColor: isSelected ? 'var(--accent-amber)' : 'var(--bg-surface)',
                  borderColor: isSelected ? 'var(--accent-amber)' : 'var(--border-subtle)',
                  color: isSelected ? '#ffffff' : 'var(--text-primary)',
                }}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{isVi ? doc.tabLabelVi : doc.tabLabelEn}</span>
              </button>
            );
          })}
        </div>

        {/* Main Body: Quick Section Outline Rail + Scrollable Pure JSX Markdown Reader */}
        <div className="flex min-h-0 flex-1 overflow-hidden">
          {headings.length > 0 && (
            <aside
              aria-label={isVi ? 'Mục lục nhanh' : 'Quick section jump'}
              className="hidden w-[236px] shrink-0 overflow-y-auto border-r p-3 md:block"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div
                className="mb-2 flex items-center gap-1.5 px-2 text-[10.5px] font-bold tracking-wider uppercase"
                style={{ color: 'var(--text-muted)' }}
              >
                <ListTree className="h-3.5 w-3.5" />
                <span>{isVi ? 'Chuyển nhanh mục' : 'On This Page'}</span>
              </div>
              <nav className="space-y-0.5">
                {headings.map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => handleJumpToSection(h.id)}
                    className={`block w-full cursor-pointer truncate rounded-lg py-1.5 text-left text-[11.5px] transition hover:bg-[var(--bg-hover)] ${
                      h.level === 3 ? 'pl-5 pr-2 font-medium' : 'px-2 font-semibold'
                    }`}
                    style={{
                      color: h.level === 3 ? 'var(--text-muted)' : 'var(--text-secondary)',
                    }}
                    title={h.text}
                  >
                    {h.text}
                  </button>
                ))}
              </nav>
            </aside>
          )}

          <div
            ref={scrollBodyRef}
            className="scroll-contain min-w-0 flex-1 overflow-y-auto px-4 py-5 sm:px-7 sm:py-6"
            style={{ backgroundColor: 'var(--bg-surface)' }}
          >
            {/* Mobile Compact Section Jump Strip */}
            {headings.length > 0 && (
              <div className="mb-4 flex items-center gap-1.5 overflow-x-auto pb-1 md:hidden">
                {headings
                  .filter((h) => h.level === 2)
                  .map((h) => (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => handleJumpToSection(h.id)}
                      className="shrink-0 cursor-pointer whitespace-nowrap rounded-lg border px-2 py-1 text-[10.5px] font-semibold"
                      style={{
                        borderColor: 'var(--border-subtle)',
                        backgroundColor: 'var(--bg-elevated)',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      {h.text}
                    </button>
                  ))}
              </div>
            )}

            <article className="mx-auto max-w-[760px]">
              {blocks.map((block, idx) => renderMarkdownBlock(block, idx))}
            </article>
          </div>
        </div>

        {/* Subtle Footer Status Bar */}
        <div
          className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-2 font-mono-num text-[10.5px]"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-muted)',
          }}
        >
          <span>
            {activeDoc.filename} · {activeDoc.markdown.length.toLocaleString()} chars · Pure React JSX (Zero innerHTML)
          </span>
          <span>
            {isVi ? 'WebGL nền đã tạm dừng (0% GPU) · Nhấn ESC để đóng' : 'Background WebGL paused (0% GPU) · Press ESC to close'}
          </span>
        </div>
      </div>
    </div>
  );
}
