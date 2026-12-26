import { useEffect, useMemo, useRef } from 'react';
import { renderMarkdownWithMath } from '../lib/markdown';
import { slugify } from '../lib/utils';

interface MarkdownViewProps {
  content: string;
  compact?: boolean;
  className?: string;
  scrollToSection?: string;
}

export function MarkdownView({
  content,
  compact = false,
  className = '',
  scrollToSection,
}: MarkdownViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  const html = useMemo(() => renderMarkdownWithMath(content || ''), [content]);

  useEffect(() => {
    if (!scrollToSection || !containerRef.current) return;
    const root = containerRef.current;
    const targetSlug = slugify(scrollToSection);
    let el: Element | null = root.querySelector(`[data-heading-slug="${targetSlug}"]`);
    if (!el) {
      // Fallback: find heading whose text contains the section label
      const needle = scrollToSection.toLowerCase();
      const prefix = needle.split(':')[0]?.trim() || needle;
      const headings = Array.from(root.querySelectorAll('h1, h2, h3, h4'));
      el =
        headings.find((h) => (h.textContent ?? '').toLowerCase().includes(needle)) ??
        headings.find((h) => needle.includes((h.textContent ?? '').toLowerCase())) ??
        headings.find((h) => prefix.length >= 4 && (h.textContent ?? '').toLowerCase().includes(prefix)) ??
        null;
    }
    if (el instanceof HTMLElement) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      el.classList.remove('md-heading-flash');
      void el.offsetWidth;
      el.classList.add('md-heading-flash');
    }
  }, [scrollToSection, html]);

  return (
    <div
      ref={containerRef}
      className={`md-content ${compact ? 'compact' : ''} ${className}`.trim()}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
