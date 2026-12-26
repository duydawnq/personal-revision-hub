import DOMPurify from 'dompurify';
import hljs from 'highlight.js';
import katex from 'katex';
import { Marked, type Tokens } from 'marked';
import { escapeHtml, normalizeTags, slugify } from './utils';

export interface NoteHeading {
  level: number;
  text: string;
  slug: string;
}

const MATH_TOKEN_PREFIX = '%%REVHUB_MATH_';
const MATH_TOKEN_SUFFIX = '_END%%';

/**
 * Safely renders Markdown with GFM tables/task lists, LaTeX math ($$, $, \[, \(),
 * and highlight.js syntax highlighting. Code blocks/spans are shielded from math
 * extraction, and markdown HTML is sanitized with DOMPurify before KaTeX HTML is
 * restored (with trust: false so KaTeX cannot emit unsafe HTML).
 */
export function renderMarkdownWithMath(rawSource: string): string {
  if (!rawSource) return '';
  const source = stripFrontmatter(rawSource).body;

  const mathFragments: string[] = [];
  const stashMath = (expr: string, displayMode: boolean): string => {
    const rendered = katex.renderToString(expr.trim(), {
      displayMode,
      throwOnError: false,
      strict: 'ignore',
      trust: false,
    });
    const idx = mathFragments.length;
    mathFragments.push(
      displayMode
        ? `<div class="katex-block-wrap">${rendered}</div>`
        : `<span class="katex-inline-wrap">${rendered}</span>`,
    );
    return `${MATH_TOKEN_PREFIX}${idx}${MATH_TOKEN_SUFFIX}`;
  };

  // Shield fenced code blocks and inline code spans before math replacement
  const codeShield: string[] = [];
  const shieldCode = (segment: string) => {
    const idx = codeShield.length;
    codeShield.push(segment);
    return `%%REVHUB_CODE_${idx}_END%%`;
  };

  let working = source.replace(/(^|\n)(```|~~~)[^\n]*\n[\s\S]*?\n\2[ \t]*(?=\n|$)/g, (m) =>
    shieldCode(m),
  );
  working = working.replace(/`[^`\n]+`/g, (m) => shieldCode(m));

  // Display math: $$...$$ and \[...\]
  working = working.replace(/\$\$([\s\S]+?)\$\$/g, (_, expr: string) => stashMath(expr, true));
  working = working.replace(/\\\[([\s\S]+?)\\\]/g, (_, expr: string) => stashMath(expr, true));

  // Inline math: \(...\)
  working = working.replace(/\\\((.+?)\\\)/g, (_, expr: string) => stashMath(expr, false));

  // Inline math: $...$ (skip currency like "$50" or "$5 and $10", avoid spaces right inside $)
  working = working.replace(
    /(^|[^\\$])\$(?!\s)((?:\\\$|[^\n$])+?)(?<!\s)\$(?!\d)/g,
    (full, prefix: string, expr: string) => {
      // Avoid matching pure numbers / monetary prose like "$100 to $200"
      if (/^\d[\d.,]*(\s+(to|and|or|-)\s+)?$/i.test(expr)) return full;
      return `${prefix}${stashMath(expr, false)}`;
    },
  );

  // Restore code blocks/spans before marked parses Markdown
  working = working.replace(/%%REVHUB_CODE_(\d+)_END%%/g, (_, idx: string) => codeShield[Number(idx)] ?? '');

  const seenSlugs = new Map<string, number>();
  const markedInstance = new Marked({
    gfm: true,
    breaks: false,
    renderer: {
      heading(token: Tokens.Heading) {
        const rawText = token.text;
        const base = slugify(rawText.replace(/[*_`~]/g, ''));
        const count = seenSlugs.get(base) ?? 0;
        seenSlugs.set(base, count + 1);
        const slug = count === 0 ? base : `${base}-${count}`;
        const inner = this.parser.parseInline(token.tokens);
        return `<h${token.depth} id="${slug}" data-heading-slug="${slug}">${inner}</h${token.depth}>\n`;
      },
      code(token: Tokens.Code) {
        const lang = (token.lang || '').trim().split(/\s+/)[0].toLowerCase();
        let highlighted: string;
        let displayLang = lang || 'code';
        try {
          if (lang && hljs.getLanguage(lang)) {
            highlighted = hljs.highlight(token.text, { language: lang }).value;
          } else {
            highlighted = escapeHtml(token.text);
          }
        } catch {
          highlighted = escapeHtml(token.text);
        }
        return `<div class="code-block-shell" data-lang="${escapeHtml(displayLang)}">
  <div class="code-block-header">
    <span class="code-lang-badge">${escapeHtml(displayLang)}</span>
  </div>
  <pre><code class="hljs language-${escapeHtml(displayLang)}">${highlighted}</code></pre>
</div>\n`;
      },
      link(token: Tokens.Link) {
        const href = token.href || '#';
        const inner = this.parser.parseInline(token.tokens);
        const isExternal = /^https?:\/\//i.test(href);
        if (isExternal) {
          return `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${inner}</a>`;
        }
        return `<a href="${escapeHtml(href)}">${inner}</a>`;
      },
    },
  });

  const rawHtml = markedInstance.parse(working, { async: false });

  const sanitized = DOMPurify.sanitize(rawHtml, {
    ADD_ATTR: ['id', 'data-heading-slug', 'data-lang', 'target', 'rel', 'checked', 'disabled'],
    USE_PROFILES: { html: true },
  });

  // Restore KaTeX fragments AFTER DOMPurify so MathML tags are preserved intact
  return sanitized.replace(
    /%%REVHUB_MATH_(\d+)_END%%/g,
    (_, idx: string) => mathFragments[Number(idx)] ?? '',
  );
}

export function stripFrontmatter(raw: string): {
  body: string;
  meta: Record<string, string>;
} {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!match) return { body: raw, meta: {} };
  const meta: Record<string, string> = {};
  for (const line of match[1].split(/\r?\n/)) {
    const idx = line.indexOf(':');
    if (idx > 0) {
      const key = line.slice(0, idx).trim().toLowerCase();
      const val = line.slice(idx + 1).trim();
      meta[key] = val.replace(/^\[|\]$/g, '').replace(/^['"]|['"]$/g, '');
    }
  }
  return { body: raw.slice(match[0].length), meta };
}

export function stripDuplicateLeadingH1(rawSource: string, title: string): string {
  const { body } = stripFrontmatter(rawSource);
  const match = body.match(/^\s*#\s+(.+?)\s*#*\s*\r?\n+/);
  if (!match) return rawSource;
  const headingClean = match[1].replace(/\*\*|\*|`/g, '').trim().toLowerCase();
  if (headingClean === title.trim().toLowerCase()) {
    return body.slice(match[0].length);
  }
  return rawSource;
}

export function extractHeadings(rawSource: string): NoteHeading[] {
  const body = stripFrontmatter(rawSource).body;
  const headings: NoteHeading[] = [];
  const seen = new Map<string, number>();
  let inFence = false;

  for (const line of body.split(/\r?\n/)) {
    if (/^(```|~~~)/.test(line.trim())) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const match = line.match(/^(#{1,4})\s+(.+?)\s*#*$/);
    if (match) {
      const level = match[1].length;
      const text = match[2].replace(/\*\*|`|(?<!\w)\*|\*(?!\w)/g, '').trim();
      const base = slugify(text);
      const count = seen.get(base) ?? 0;
      seen.set(base, count + 1);
      headings.push({
        level,
        text,
        slug: count === 0 ? base : `${base}-${count}`,
      });
    }
  }
  return headings;
}

export function autoExtractNoteMetadata(
  content: string,
  fileName: string,
): { title: string; chapter: string; tags: string[] } {
  const { body, meta } = stripFrontmatter(content);
  const headings = extractHeadings(body);
  const cleanName = fileName
    .replace(/\.(md|markdown|txt|pdf|png|jpe?g|webp|gif|svg|bmp)$/i, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const title =
    meta.title ||
    headings.find((h) => h.level === 1)?.text ||
    cleanName ||
    'Untitled Note';

  let chapter = meta.chapter || meta.unit || meta.module || '';
  if (!chapter) {
    const chMatch = `${fileName} ${headings[0]?.text ?? ''}`.match(
      /(chapter|ch|unit|lecture|lec|module|week|section)\s*[-_.:#]?\s*(\d+(?:\.\d+)?)/i,
    );
    if (chMatch) {
      const label = chMatch[1][0].toUpperCase() + chMatch[1].slice(1).toLowerCase();
      chapter = `${label === 'Ch' ? 'Chapter' : label === 'Lec' ? 'Lecture' : label} ${chMatch[2]}`;
    } else if (headings.length > 0) {
      chapter = headings[0].text.slice(0, 42);
    } else {
      chapter = 'General';
    }
  }

  const tagSet: string[] = [];
  if (meta.tags) tagSet.push(...normalizeTags(meta.tags));
  // Inline hashtags outside code blocks (e.g., #calculus #exam-prep)
  const hashtagMatches = body
    .replace(/```[\s\S]*?```/g, '')
    .match(/(?:^|\s)#([a-zA-Z][a-zA-Z0-9_-]{2,24})\b/g);
  if (hashtagMatches) {
    for (const h of hashtagMatches) {
      const t = h.trim().slice(1);
      if (!tagSet.includes(t)) tagSet.push(t);
    }
  }
  // Auto-detect helpful content tags
  if (/\$\$|\\\[|\\frac|\\int|\\sum|\\matrix|\\begin\{/.test(body)) tagSet.push('formulas');
  if (/```(c|cpp|python|py|js|ts|java|rust|go)/i.test(body)) tagSet.push('code');
  if (headings.length > 1 && tagSet.length < 2) {
    const sub = headings[1].text
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '')
      .trim()
      .slice(0, 24);
    if (sub && sub.split(/\s+/).length <= 3) tagSet.push(sub);
  }

  return {
    title: title.slice(0, 120),
    chapter: chapter.slice(0, 60) || 'General',
    tags: normalizeTags(tagSet).slice(0, 6),
  };
}
