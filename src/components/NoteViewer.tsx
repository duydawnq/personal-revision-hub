import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Columns2,
  Download,
  Edit3,
  ExternalLink,
  FileText,
  Save,
  Sparkles,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { StudyNote } from '../types';
import { getNoteBlob } from '../lib/db';
import { extractHeadings, renderMarkdownWithMath, stripDuplicateLeadingH1 } from '../lib/markdown';
import { formatBytes, formatDate, normalizeTags } from '../lib/utils';
import { MarkdownView } from './MarkdownView';

interface NoteViewerProps {
  note: StudyNote;
  linkedProblemCount: number;
  compact?: boolean;
  scrollToSection?: string;
  onBack?: () => void;
  onUpdateNote?: (updated: StudyNote) => Promise<void>;
  onDeleteNote?: (note: StudyNote) => void;
  onGenerateProblems?: (note: StudyNote) => void;
  onPracticeSideBySide?: (note: StudyNote) => void;
}

export function NoteViewer({
  note,
  linkedProblemCount,
  compact = false,
  scrollToSection,
  onBack,
  onUpdateNote,
  onDeleteNote,
  onGenerateProblems,
  onPracticeSideBySide,
}: NoteViewerProps) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [pdfViewMode, setPdfViewMode] = useState<'document' | 'text'>('document');
  const [zoom, setZoom] = useState(100);
  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(note.title);
  const [draftChapter, setDraftChapter] = useState(note.chapter);
  const [draftTags, setDraftTags] = useState(note.tags.join(', '));
  const [draftContent, setDraftContent] = useState(note.content);
  const [activeSection, setActiveSection] = useState<string | undefined>(scrollToSection);

  useEffect(() => {
    setDraftTitle(note.title);
    setDraftChapter(note.chapter);
    setDraftTags(note.tags.join(', '));
    setDraftContent(note.content);
    setEditing(false);
    setPdfViewMode('document');
    setZoom(100);
    setActiveSection(scrollToSection);
  }, [note.id, note.title, note.chapter, note.tags, note.content, scrollToSection]);

  useEffect(() => {
    let url: string | null = null;
    let cancelled = false;
    if (note.blobKey && (note.format === 'pdf' || note.format === 'image')) {
      getNoteBlob(note.blobKey)
        .then((rec) => {
          if (cancelled || !rec) return;
          url = URL.createObjectURL(rec.blob);
          setBlobUrl(url);
        })
        .catch(() => {
          if (!cancelled) setBlobUrl(null);
        });
    } else {
      setBlobUrl(null);
    }
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [note.blobKey, note.format]);

  const displayContent = useMemo(
    () => (note.content ? stripDuplicateLeadingH1(note.content, note.title) : ''),
    [note.content, note.title],
  );

  const headings = useMemo(
    () => (displayContent ? extractHeadings(displayContent) : []),
    [displayContent],
  );

  const handleSaveEdit = async () => {
    if (!onUpdateNote) return;
    await onUpdateNote({
      ...note,
      title: draftTitle.trim() || note.title,
      chapter: draftChapter.trim() || 'General',
      tags: normalizeTags(draftTags),
      content: draftContent,
      fileSize: note.blobKey ? note.fileSize : new Blob([draftContent]).size,
      updatedAt: Date.now(),
    });
    setEditing(false);
  };

  if (compact) {
    return (
      <div className="stack" style={{ gap: 12 }}>
        <div className="row-wrap" style={{ gap: 6 }}>
          <span className="badge badge-format">{note.format}</span>
          <span className="badge">{note.chapter}</span>
          {note.tags.slice(0, 3).map((t) => (
            <span key={t} className="tag-chip">#{t}</span>
          ))}
        </div>

        {note.format === 'pdf' && blobUrl && (
          <div className="row-between">
            <div className="pill-switch">
              <button
                type="button"
                className={pdfViewMode === 'document' ? 'active' : ''}
                onClick={() => setPdfViewMode('document')}
              >
                PDF
              </button>
              <button
                type="button"
                className={pdfViewMode === 'text' ? 'active' : ''}
                onClick={() => setPdfViewMode('text')}
              >
                Text
              </button>
            </div>
            <a href={blobUrl} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm">
              <ExternalLink size={13} /> Open
            </a>
          </div>
        )}

        {note.format === 'pdf' && pdfViewMode === 'document' && blobUrl ? (
          <iframe src={blobUrl} title={note.title} className="pdf-frame" style={{ height: '65vh' }} />
        ) : note.format === 'image' && blobUrl ? (
          <div className="stack">
            <div className="image-viewer-stage" style={{ maxHeight: '55vh' }}>
              <img src={blobUrl} alt={note.title} style={{ maxWidth: '100%', height: 'auto' }} />
            </div>
            {note.content && <MarkdownView content={note.content} compact />}
          </div>
        ) : note.content ? (
          <MarkdownView content={displayContent} compact scrollToSection={activeSection} />
        ) : (
          <div className="small muted">No text preview available for this note.</div>
        )}
      </div>
    );
  }

  const showToc = !editing && headings.length >= 2 && (note.format !== 'pdf' || pdfViewMode === 'text');

  return (
    <div className="note-viewer-shell">
      <div className="row-between" style={{ flexWrap: 'wrap' }}>
        <div className="row" style={{ gap: 8 }}>
          {onBack && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={onBack}>
              <ArrowLeft size={15} />
              All Notes
            </button>
          )}
          <span className="badge badge-format">{note.format}</span>
          <span className="small muted">
            {note.chapter} · {formatBytes(note.fileSize)} · Updated {formatDate(note.updatedAt)}
          </span>
        </div>

        <div className="row-wrap">
          {onPracticeSideBySide && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onPracticeSideBySide(note)}
            >
              <Columns2 size={14} />
              Practice Side-by-Side
              {linkedProblemCount > 0 ? ` (${linkedProblemCount})` : ''}
            </button>
          )}
          {onGenerateProblems && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => onGenerateProblems(note)}
            >
              <Sparkles size={14} />
              Generate Problems
            </button>
          )}
          {onUpdateNote && !editing && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditing(true)}>
              <Edit3 size={14} />
              Edit
            </button>
          )}
          {blobUrl && (
            <a
              href={blobUrl}
              download={note.fileName}
              className="icon-btn bordered"
              title="Download original file"
              aria-label="Download original file"
            >
              <Download size={15} />
            </a>
          )}
          {onDeleteNote && (
            <button
              type="button"
              className="icon-btn bordered danger"
              title="Delete note"
              aria-label="Delete note"
              onClick={() => onDeleteNote(note)}
            >
              <Trash2 size={15} />
            </button>
          )}
        </div>
      </div>

      <div className={`note-viewer-layout ${showToc ? '' : 'no-toc'}`}>
        <div className="card card-pad stack" style={{ gap: 16 }}>
          {editing ? (
            <div className="stack">
              <div className="grid-2">
                <div className="field">
                  <label className="field-label">Title</label>
                  <input
                    className="input"
                    value={draftTitle}
                    onChange={(e) => setDraftTitle(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label className="field-label">Chapter / Unit</label>
                  <input
                    className="input"
                    value={draftChapter}
                    onChange={(e) => setDraftChapter(e.target.value)}
                  />
                </div>
              </div>
              <div className="field">
                <label className="field-label">Tags (comma-separated)</label>
                <input
                  className="input"
                  value={draftTags}
                  onChange={(e) => setDraftTags(e.target.value)}
                />
              </div>
              <div className="field">
                <label className="field-label">
                  {note.format === 'image' ? 'Image Notes / Transcript' : 'Markdown / LaTeX Content'}
                </label>
                <textarea
                  className="textarea mono"
                  style={{ minHeight: 360 }}
                  value={draftContent}
                  onChange={(e) => setDraftContent(e.target.value)}
                />
              </div>
              <div className="row" style={{ justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setEditing(false)}>
                  Cancel
                </button>
                <button type="button" className="btn btn-primary" onClick={() => void handleSaveEdit()}>
                  <Save size={14} />
                  Save Note
                </button>
              </div>
            </div>
          ) : (
            <>
              <div>
                <h2 style={{ fontSize: 21, fontWeight: 700, letterSpacing: '-0.02em' }}>
                  {note.title}
                </h2>
                <div className="row-wrap" style={{ marginTop: 8, gap: 6 }}>
                  <span className="badge">{note.chapter}</span>
                  {note.tags.map((tag) => (
                    <span key={tag} className="tag-chip">#{tag}</span>
                  ))}
                  {note.pageCount ? <span className="badge">{note.pageCount} pages</span> : null}
                </div>
              </div>

              {note.format === 'pdf' && (
                <div className="row-between" style={{ flexWrap: 'wrap' }}>
                  <div className="pill-switch">
                    <button
                      type="button"
                      className={pdfViewMode === 'document' ? 'active' : ''}
                      onClick={() => setPdfViewMode('document')}
                    >
                      PDF Preview
                    </button>
                    <button
                      type="button"
                      className={pdfViewMode === 'text' ? 'active' : ''}
                      onClick={() => setPdfViewMode('text')}
                    >
                      <FileText size={13} />
                      Extracted Text
                    </button>
                  </div>
                  {blobUrl && (
                    <a
                      href={blobUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="btn btn-ghost btn-sm"
                    >
                      <ExternalLink size={14} />
                      Open in New Tab
                    </a>
                  )}
                </div>
              )}

              {note.format === 'pdf' && pdfViewMode === 'document' ? (
                blobUrl ? (
                  <iframe src={blobUrl} title={note.title} className="pdf-frame" />
                ) : (
                  <div className="empty-state">
                    <p>PDF attachment binary not found (may have been exported without attachments).</p>
                    {note.content && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setPdfViewMode('text')}
                      >
                        View Extracted Text
                      </button>
                    )}
                  </div>
                )
              ) : note.format === 'image' ? (
                <div className="stack" style={{ gap: 14 }}>
                  <div className="row" style={{ justifyContent: 'flex-end' }}>
                    <button
                      type="button"
                      className="icon-btn bordered"
                      onClick={() => setZoom((z) => Math.max(40, z - 20))}
                      aria-label="Zoom out"
                    >
                      <ZoomOut size={15} />
                    </button>
                    <span className="xs mono muted" style={{ minWidth: 42, textAlign: 'center' }}>
                      {zoom}%
                    </span>
                    <button
                      type="button"
                      className="icon-btn bordered"
                      onClick={() => setZoom((z) => Math.min(220, z + 20))}
                      aria-label="Zoom in"
                    >
                      <ZoomIn size={15} />
                    </button>
                  </div>
                  {blobUrl ? (
                    <div className="image-viewer-stage">
                      <img
                        src={blobUrl}
                        alt={note.title}
                        style={{ width: `${zoom}%`, maxWidth: zoom <= 100 ? '100%' : 'none' }}
                      />
                    </div>
                  ) : (
                    <div className="empty-state">
                      <p>Image binary unavailable. You can still review or edit the attached notes below.</p>
                    </div>
                  )}
                  {note.content ? (
                    <div>
                      <div className="field-label" style={{ marginBottom: 8 }}>
                        Attached Notes / Transcript
                      </div>
                      <MarkdownView content={note.content} />
                    </div>
                  ) : (
                    <div className="small muted">
                      Click <strong>Edit</strong> to attach a caption, transcript, or key formulas so you can generate practice problems from this screenshot.
                    </div>
                  )}
                </div>
              ) : (
                <MarkdownView content={displayContent} scrollToSection={activeSection} />
              )}
            </>
          )}
        </div>

        {showToc && (
          <aside className="card note-toc">
            <div className="xs muted" style={{ fontWeight: 650, letterSpacing: '0.05em', textTransform: 'uppercase', padding: '0 6px 4px' }}>
              Outline
            </div>
            {headings.map((h) => (
              <button
                key={h.slug}
                type="button"
                className={`toc-link lvl-${h.level}`}
                onClick={() => setActiveSection(`${h.text}`)}
              >
                {h.text.includes('$') ? (
                  <span dangerouslySetInnerHTML={{ __html: renderMarkdownWithMath(h.text).replace(/^<p>|<\/p>\s*$/g, '') }} />
                ) : (
                  h.text
                )}
              </button>
            ))}
          </aside>
        )}
      </div>
    </div>
  );
}
