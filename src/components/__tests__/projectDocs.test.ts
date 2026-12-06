import { describe, expect, it } from 'vitest';
import {
  PROJECT_DOCS_CATALOG,
  extractMarkdownHeadings,
  isSafeHref,
  parseInlineSegments,
  parseMarkdownBlocks,
} from '../../docs/projectDocsCatalog';

const FORBIDDEN_EMOJI_OR_DINGBAT_REGEX = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
const FORBIDDEN_HTML_INJECTION_REGEX =
  /<\s*(script|iframe|object|embed|style|svg|img|link|meta)\b|javascript:|on(?:error|load|click|mouseover)\s*=/i;

describe('PulsePOS Project Documentation Dossier (Wave 18)', () => {
  it('1. loads all 4 standalone markdown docs non-empty with matching metadata', () => {
    expect(PROJECT_DOCS_CATALOG).toHaveLength(4);
    expect(PROJECT_DOCS_CATALOG.map((d) => d.filename)).toEqual([
      'docs/01-project-overview.md',
      'docs/02-user-guide.md',
      'docs/03-tech-architecture.md',
      'docs/04-engineering-skills.md',
    ]);

    for (const doc of PROJECT_DOCS_CATALOG) {
      expect(doc.markdown.trim().length).toBeGreaterThan(2000);
      expect(doc.tabLabelVi.length).toBeGreaterThan(3);
      expect(doc.tabLabelEn.length).toBeGreaterThan(3);
    }
  });

  it('2. enforces zero UI emojis, zero dingbats, and zero raw HTML/XSS injection across all 4 docs', () => {
    for (const doc of PROJECT_DOCS_CATALOG) {
      expect(FORBIDDEN_EMOJI_OR_DINGBAT_REGEX.test(doc.markdown)).toBe(false);
      expect(FORBIDDEN_EMOJI_OR_DINGBAT_REGEX.test(doc.tabLabelVi)).toBe(false);
      expect(FORBIDDEN_EMOJI_OR_DINGBAT_REGEX.test(doc.tabLabelEn)).toBe(false);
      expect(FORBIDDEN_EMOJI_OR_DINGBAT_REGEX.test(doc.titleVi)).toBe(false);
      expect(FORBIDDEN_EMOJI_OR_DINGBAT_REGEX.test(doc.titleEn)).toBe(false);
      expect(FORBIDDEN_HTML_INJECTION_REGEX.test(doc.markdown)).toBe(false);
    }
  });

  it('3. verifies factual codebase grounding across all 4 documentation pillars', () => {
    const [overview, guide, arch, skills] = PROJECT_DOCS_CATALOG.map((d) => d.markdown);

    // 01 Project Overview
    expect(overview).toContain('PulsePOS');
    expect(overview).toContain('Erlang-C');
    expect(overview).toContain('Darcy');
    expect(overview).toContain('Newsvendor');
    expect(overview).toContain('livingRoasteryActors.ts');
    expect(overview).toContain('roasteryActivityDirector.ts');

    // 02 User Guide (Living World phases + POS 409 lock + KDS Queue)
    expect(guide).toContain('Morning Roast');
    expect(guide).toContain('Espresso Pull');
    expect(guide).toContain('NFC Rush');
    expect(guide).toContain('Table Service');
    expect(guide).toContain('HTTP 409 TABLE_SEAT_LOCKED');
    expect(guide).toContain('BroadcastChannel');
    expect(guide).toContain('KDS');

    // 03 Tech Architecture (exact versions, 60 FPS SwiftShader anti-lag, 0 PointLights, CSP)
    expect(arch).toContain('^19.0.0');
    expect(arch).toContain('^0.187.0');
    expect(arch).toContain('.NET 10');
    expect(arch).toContain('PointLight');
    expect(arch).toContain('SwiftShader');
    expect(arch).toContain('tvt:pause-bg-webgl');
    expect(arch).toContain('Content-Security-Policy');

    // 04 Engineering Skills Matrix
    expect(skills).toContain('Clean Architecture');
    expect(skills).toContain('golden_vectors.json');
    expect(skills).toContain('CRC-16/CCITT-FALSE');
    expect(skills).toContain('Sobel');
    expect(skills).toContain('fenceSync');
  });

  it('4. parses structured markdown blocks (headings, tables, lists, code blocks) cleanly for every doc', () => {
    for (const doc of PROJECT_DOCS_CATALOG) {
      const blocks = parseMarkdownBlocks(doc.markdown);
      const headings = extractMarkdownHeadings(blocks);
      expect(blocks.some((b) => b.kind === 'heading' && b.level === 1)).toBe(true);
      expect(headings.length).toBeGreaterThanOrEqual(4);
      expect(blocks.some((b) => b.kind === 'table')).toBe(true);
    }

    const archBlocks = parseMarkdownBlocks(PROJECT_DOCS_CATALOG[2].markdown);
    expect(archBlocks.some((b) => b.kind === 'code')).toBe(true);
  });

  it('5. sanitizes markdown inline links and blocks unsafe javascript/data schemes', () => {
    expect(isSafeHref('https://tvt987.github.io/pulse-pos-fnb/')).toBe(true);
    expect(isSafeHref('#section-1')).toBe(true);
    expect(isSafeHref('javascript:alert(1)')).toBe(false);
    expect(isSafeHref('data:text/html,<script>alert(1)</script>')).toBe(false);

    const safeInline = parseInlineSegments(
      'Check **bold** and `code` and [safe](https://example.com) and [bad](javascript:alert(1))',
    );
    expect(safeInline.some((t) => t.kind === 'strong' && t.value === 'bold')).toBe(true);
    expect(safeInline.some((t) => t.kind === 'code' && t.value === 'code')).toBe(true);
    expect(safeInline.some((t) => t.kind === 'link' && t.href === 'https://example.com')).toBe(true);
    expect(safeInline.some((t) => t.kind === 'link' && t.href.includes('javascript'))).toBe(false);
  });
});
