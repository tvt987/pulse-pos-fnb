import overviewDoc from '../../docs/01-project-overview.md?raw';
import userGuideDoc from '../../docs/02-user-guide.md?raw';
import techArchDoc from '../../docs/03-tech-architecture.md?raw';
import skillsDoc from '../../docs/04-engineering-skills.md?raw';

export type ProjectDocId =
  | 'project-overview'
  | 'user-guide'
  | 'tech-architecture'
  | 'engineering-skills';

export interface ProjectDocEntry {
  readonly index: number;
  readonly id: ProjectDocId;
  readonly filename: string;
  readonly tabLabelVi: string;
  readonly tabLabelEn: string;
  readonly titleVi: string;
  readonly titleEn: string;
  readonly markdown: string;
}

export const PROJECT_DOCS_CATALOG: readonly ProjectDocEntry[] = [
  {
    index: 0,
    id: 'project-overview',
    filename: 'docs/01-project-overview.md',
    tabLabelVi: '01 Tổng Quan',
    tabLabelEn: '01 Overview',
    titleVi: 'Tổng Quan Dự Án & Sàn Sống Động 3D',
    titleEn: 'Project Overview & Living World Twin',
    markdown: overviewDoc,
  },
  {
    index: 1,
    id: 'user-guide',
    filename: 'docs/02-user-guide.md',
    tabLabelVi: '02 Hướng Dẫn',
    tabLabelEn: '02 User Guide',
    titleVi: 'Hướng Dẫn Sử Dụng Từng Bước',
    titleEn: 'Interactive User Guide & Workflows',
    markdown: userGuideDoc,
  },
  {
    index: 2,
    id: 'tech-architecture',
    filename: 'docs/03-tech-architecture.md',
    tabLabelVi: '03 Công Nghệ',
    tabLabelEn: '03 Tech Stack',
    titleVi: 'Công Nghệ Bên Trong & Kiến Trúc 60 FPS',
    titleEn: 'Tech Stack, .NET 10 Parity & 60 FPS Runtime',
    markdown: techArchDoc,
  },
  {
    index: 3,
    id: 'engineering-skills',
    filename: 'docs/04-engineering-skills.md',
    tabLabelVi: '04 Kỹ Năng',
    tabLabelEn: '04 Skills',
    titleVi: 'Ma Trận Kỹ Năng Kỹ Thuật',
    titleEn: 'Engineering & Solution Architect Skills',
    markdown: skillsDoc,
  },
] as const;

export interface DocHeadingAnchor {
  readonly id: string;
  readonly level: number;
  readonly text: string;
}

export type MarkdownInlineToken =
  | { readonly kind: 'text'; readonly value: string }
  | { readonly kind: 'strong'; readonly value: string }
  | { readonly kind: 'em'; readonly value: string }
  | { readonly kind: 'code'; readonly value: string }
  | { readonly kind: 'link'; readonly label: string; readonly href: string };

export type MarkdownBlock =
  | { readonly kind: 'heading'; readonly level: 1 | 2 | 3 | 4; readonly id: string; readonly text: string }
  | { readonly kind: 'paragraph'; readonly text: string }
  | { readonly kind: 'blockquote'; readonly lines: readonly string[] }
  | { readonly kind: 'hr' }
  | { readonly kind: 'code'; readonly lang: string; readonly code: string }
  | { readonly kind: 'ul'; readonly items: readonly string[] }
  | { readonly kind: 'ol'; readonly items: readonly string[] }
  | {
      readonly kind: 'table';
      readonly headers: readonly string[];
      readonly rows: readonly (readonly string[])[];
    };

export function slugifyHeading(raw: string, fallbackIndex: number): string {
  const normalized = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return normalized.length > 0 ? normalized : `section-${fallbackIndex}`;
}

export function isSafeHref(rawHref: string): boolean {
  const trimmed = rawHref.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('#')) return true;
  if (/^https?:\/\//i.test(trimmed)) return true;
  return false;
}

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((cell) => cell.trim());
}

function isTableSeparatorLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes('|')) return false;
  const cells = splitTableRow(trimmed);
  return cells.length > 0 && cells.every((c) => /^:?-{3,}:?$/.test(c));
}

export function parseMarkdownBlocks(markdown: string): MarkdownBlock[] {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const blocks: MarkdownBlock[] = [];
  const usedIds = new Map<string, number>();

  const uniqueSlug = (text: string): string => {
    const base = slugifyHeading(text, blocks.length);
    const seen = usedIds.get(base) ?? 0;
    usedIds.set(base, seen + 1);
    return seen === 0 ? base : `${base}-${seen}`;
  };

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Fenced code block
    const fenceMatch = /^```([a-zA-Z0-9_-]*)\s*$/.exec(trimmed);
    if (fenceMatch) {
      const lang = fenceMatch[1] || 'text';
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      blocks.push({ kind: 'code', lang, code: codeLines.join('\n') });
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({ kind: 'hr' });
      i += 1;
      continue;
    }

    // Headings (# to ####)
    const headingMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      const level = headingMatch[1].length as 1 | 2 | 3 | 4;
      const text = headingMatch[2].trim();
      blocks.push({ kind: 'heading', level, id: uniqueSlug(text), text });
      i += 1;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        const cleaned = lines[i].trim().replace(/^>\s?/, '');
        if (cleaned.length > 0) {
          quoteLines.push(cleaned);
        }
        i += 1;
      }
      if (quoteLines.length > 0) {
        blocks.push({ kind: 'blockquote', lines: quoteLines });
      }
      continue;
    }

    // GFM Table
    if (trimmed.includes('|') && i + 1 < lines.length && isTableSeparatorLine(lines[i + 1])) {
      const headers = splitTableRow(line);
      const rows: string[][] = [];
      i += 2;
      while (i < lines.length && lines[i].trim().includes('|') && !lines[i].trim().startsWith('#')) {
        const rowCells = splitTableRow(lines[i]);
        if (rowCells.some((c) => c.length > 0)) {
          rows.push(rowCells);
        }
        i += 1;
      }
      blocks.push({ kind: 'table', headers, rows });
      continue;
    }

    // Unordered list (- or *)
    if (/^[-*]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*]\s+/, '').trim());
        i += 1;
      }
      blocks.push({ kind: 'ul', items });
      continue;
    }

    // Ordered list (1. 2. ...)
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+\.\s+/, '').trim());
        i += 1;
      }
      blocks.push({ kind: 'ol', items });
      continue;
    }

    // Paragraph (coalesce consecutive plain lines)
    const paraLines: string[] = [trimmed];
    i += 1;
    while (i < lines.length) {
      const next = lines[i].trim();
      if (
        !next ||
        next.startsWith('#') ||
        next.startsWith('>') ||
        next.startsWith('```') ||
        /^[-*]\s+/.test(next) ||
        /^\d+\.\s+/.test(next) ||
        /^(-{3,}|\*{3,}|_{3,})$/.test(next) ||
        (next.includes('|') && i + 1 < lines.length && isTableSeparatorLine(lines[i + 1]))
      ) {
        break;
      }
      paraLines.push(next);
      i += 1;
    }
    blocks.push({ kind: 'paragraph', text: paraLines.join(' ') });
  }

  return blocks;
}

export function extractMarkdownHeadings(blocks: readonly MarkdownBlock[]): DocHeadingAnchor[] {
  const headings: DocHeadingAnchor[] = [];
  for (const block of blocks) {
    if (block.kind === 'heading' && (block.level === 2 || block.level === 3)) {
      headings.push({
        id: block.id,
        level: block.level,
        text: block.text.replace(/[`*]/g, ''),
      });
    }
  }
  return headings;
}

const INLINE_TOKEN_REGEX =
  /(`[^`]+`|\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\)|\*[^*\n]+\*)/g;

export function parseInlineSegments(text: string): MarkdownInlineToken[] {
  const tokens: MarkdownInlineToken[] = [];
  let cursor = 0;

  INLINE_TOKEN_REGEX.lastIndex = 0;
  let match = INLINE_TOKEN_REGEX.exec(text);

  while (match !== null) {
    if (match.index > cursor) {
      tokens.push({ kind: 'text', value: text.slice(cursor, match.index) });
    }

    const raw = match[0];
    if (raw.startsWith('`') && raw.endsWith('`')) {
      tokens.push({ kind: 'code', value: raw.slice(1, -1) });
    } else if (raw.startsWith('**') && raw.endsWith('**')) {
      tokens.push({ kind: 'strong', value: raw.slice(2, -2) });
    } else if (raw.startsWith('[') && raw.includes('](') && raw.endsWith(')')) {
      const splitIdx = raw.indexOf('](');
      const label = raw.slice(1, splitIdx);
      const href = raw.slice(splitIdx + 2, -1).trim();
      if (isSafeHref(href)) {
        tokens.push({ kind: 'link', label, href });
      } else {
        tokens.push({ kind: 'text', value: label });
      }
    } else if (raw.startsWith('*') && raw.endsWith('*') && raw.length > 2) {
      tokens.push({ kind: 'em', value: raw.slice(1, -1) });
    } else {
      tokens.push({ kind: 'text', value: raw });
    }

    cursor = match.index + raw.length;
    match = INLINE_TOKEN_REGEX.exec(text);
  }

  if (cursor < text.length) {
    tokens.push({ kind: 'text', value: text.slice(cursor) });
  }

  return tokens;
}
