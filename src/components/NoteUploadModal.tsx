import { useRef, useState, type DragEvent, type FormEvent } from 'react';
import { ClipboardPaste, FileText, FileUp, Image as ImageIcon, Loader2, X } from 'lucide-react';
import type { NoteFormat, StudyNote } from '../types';
import { autoExtractNoteMetadata } from '../lib/markdown';
import { extractTextFromPdf } from '../lib/pdf';
import { formatBytes, inferFormatFromFile, normalizeTags, uid } from '../lib/utils';

interface NoteUploadModalProps {
  subjectId: string;
  existingChapters: string[];
  onClose: () => void;
  onSaveNote: (note: StudyNote, blob?: Blob) => Promise<void>;
}

export function NoteUploadModal({
  subjectId,
  existingChapters,
  onClose,
  onSaveNote,
}: NoteUploadModalProps) {
  const [mode, setMode] = useState<'file' | 'paste'>('file');
  const [dragging, setDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [format, setFormat] = useState<NoteFormat>('markdown');
  const [title, setTitle] = useState('');
  const [chapter, setChapter] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [content, setContent] = useState('');
  const [pageCount, setPageCount] = useState<number | undefined>();
  const [extracting, setExtracting] = useState(false);
  const [extractHint, setExtractHint] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChosen = async (file: File) => {
    const inferred = inferFormatFromFile(file);
    if (!inferred) {
      setError('Unsupported file type. Upload .md, .txt, .pdf, or image files (PNG/JPG/WebP/GIF/SVG).');
      return;
    }
    setError('');
    setExtractHint('');
    setSelectedFile(file);
    setFormat(inferred);
    setPageCount(undefined);

    if (inferred === 'markdown' || inferred === 'text') {
      const text = await file.text();
      setContent(text);
      const meta = autoExtractNoteMetadata(text, file.name);
      setTitle(meta.title);
      setChapter(meta.chapter);
      setTagsText(meta.tags.join(', '));
      setExtractHint(`Loaded ${text.length.toLocaleString()} characters and auto-suggested chapter/tags.`);
    } else if (inferred === 'pdf') {
      const meta = autoExtractNoteMetadata('', file.name);
      setTitle(meta.title);
      setChapter(meta.chapter);
      setTagsText(normalizeTags([...meta.tags, 'pdf']).join(', '));
      setExtracting(true);
      try {
        const res = await extractTextFromPdf(file);
        setPageCount(res.pageCount);
        setContent(res.text);
        if (res.hasTextLayer) {
          const updatedMeta = autoExtractNoteMetadata(res.text, file.name);
          if (!chapter) setChapter(updatedMeta.chapter);
          setExtractHint(
            `Extracted text from ${res.pageCount} page${res.pageCount === 1 ? '' : 's'} for search & problem generation.`,
          );
        } else {
          setExtractHint(
            `PDF loaded (${res.pageCount} pages). No embedded text layer detected (scanned PDF) — add a brief summary below if you want to generate practice problems from it.`,
          );
        }
      } catch {
        setContent('');
        setExtractHint(
          'PDF saved for inline viewing, though automatic text extraction failed. You can paste a summary below for problem generation.',
        );
      } finally {
        setExtracting(false);
      }
    } else if (inferred === 'image') {
      const meta = autoExtractNoteMetadata('', file.name);
      setTitle(meta.title);
      setChapter(meta.chapter);
      setTagsText(normalizeTags([...meta.tags, 'screenshot']).join(', '));
      setContent('');
      setExtractHint(
        'Screenshot attached. Optionally add a transcript, formulas, or key takeaways below so problems can be generated from it.',
      );
    }
  };

  const handleDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void handleFileChosen(file);
  };

  const handlePasteEvent = (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of Array.from(items)) {
      if (item.type.startsWith('image/')) {
        const blob = item.getAsFile();
        if (blob) {
          e.preventDefault();
          const named = new File([blob], `screenshot-${Date.now()}.png`, { type: blob.type });
          setMode('file');
          void handleFileChosen(named);
          return;
        }
      }
    }
  };

  const handleAutoOrganize = () => {
    const meta = autoExtractNoteMetadata(content, selectedFile?.name || title || 'note');
    if (!title.trim()) setTitle(meta.title);
    setChapter(meta.chapter);
    setTagsText(meta.tags.join(', '));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const isFileBinary = mode === 'file' && (format === 'pdf' || format === 'image');
    if (mode === 'file' && !selectedFile) {
      setError('Choose a file to upload, or switch to Paste Raw Text.');
      return;
    }
    if (!isFileBinary && !content.trim()) {
      setError('Please enter or upload some note content.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      const now = Date.now();
      const noteId = uid('note');
      const finalTitle =
        title.trim() ||
        autoExtractNoteMetadata(content, selectedFile?.name || 'Untitled Note').title;
      const finalChapter = chapter.trim() || 'General';
      const finalTags = normalizeTags(tagsText);
      const blob = isFileBinary && selectedFile ? selectedFile : undefined;
      const blobKey = blob ? `blob_${noteId}` : undefined;

      const note: StudyNote = {
        id: noteId,
        subjectId,
        title: finalTitle,
        format: mode === 'paste' ? 'pasted' : format,
        fileName:
          mode === 'paste'
            ? `${finalTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'pasted-note'}.md`
            : selectedFile?.name || 'note.md',
        mimeType:
          mode === 'paste'
            ? 'text/markdown'
            : selectedFile?.type || (format === 'markdown' ? 'text/markdown' : 'text/plain'),
        fileSize:
          mode === 'paste'
            ? new Blob([content]).size
            : selectedFile?.size ?? new Blob([content]).size,
        content,
        blobKey,
        pageCount,
        chapter: finalChapter,
        tags: finalTags,
        createdAt: now,
        updatedAt: now,
      };

      await onSaveNote(note, blob);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save note.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <form
        className="modal-panel wide"
        onMouseDown={(e) => e.stopPropagation()}
        onPaste={handlePasteEvent}
        onSubmit={handleSubmit}
      >
        <div className="modal-header">
          <h2>Add Study Note</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <div className="row-between" style={{ flexWrap: 'wrap' }}>
            <div className="pill-switch" role="tablist">
              <button
                type="button"
                className={mode === 'file' ? 'active' : ''}
                onClick={() => setMode('file')}
              >
                <FileUp size={14} />
                Upload File
              </button>
              <button
                type="button"
                className={mode === 'paste' ? 'active' : ''}
                onClick={() => {
                  setMode('paste');
                  setFormat('pasted');
                }}
              >
                <ClipboardPaste size={14} />
                Paste Raw Text / Markdown
              </button>
            </div>
            <span className="xs muted">Tip: Press Ctrl+V anywhere here to attach a screenshot.</span>
          </div>

          {mode === 'file' && (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept=".md,.markdown,.txt,.pdf,image/*"
                style={{ display: 'none' }}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleFileChosen(file);
                }}
              />
              <div
                className={`dropzone ${dragging ? 'dragging' : ''}`}
                role="button"
                tabIndex={0}
                onClick={() => fileInputRef.current?.click()}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={handleDrop}
              >
                {extracting ? (
                  <>
                    <Loader2 size={24} className="spin" />
                    <span className="small">Extracting PDF text locally…</span>
                  </>
                ) : selectedFile ? (
                  <>
                    {format === 'image' ? (
                      <ImageIcon size={24} color="var(--accent)" />
                    ) : (
                      <FileText size={24} color="var(--accent)" />
                    )}
                    <strong style={{ fontSize: 14 }}>{selectedFile.name}</strong>
                    <span className="xs muted">
                      {format.toUpperCase()} · {formatBytes(selectedFile.size)}
                      {pageCount ? ` · ${pageCount} pages` : ''} · Click to replace
                    </span>
                  </>
                ) : (
                  <>
                    <FileUp size={26} color="var(--text-muted)" />
                    <strong style={{ fontSize: 14 }}>Drop a note file here, or click to browse</strong>
                    <span className="xs muted">
                      Supports Markdown (.md), Plain Text (.txt), PDF (.pdf), and Images/Screenshots
                    </span>
                  </>
                )}
              </div>
              {extractHint && (
                <div
                  className="xs"
                  style={{
                    padding: '8px 11px',
                    borderRadius: 7,
                    background: 'var(--info-soft)',
                    color: 'var(--text-primary)',
                  }}
                >
                  {extractHint}
                </div>
              )}
            </>
          )}

          <div className="grid-2">
            <div className="field">
              <label className="field-label" htmlFor="note-title">
                Title
              </label>
              <input
                id="note-title"
                className="input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Integration by Parts"
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="note-chapter">
                <span>Chapter / Unit</span>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  style={{ height: 20, padding: '0 6px', fontSize: 11 }}
                  onClick={handleAutoOrganize}
                >
                  Auto-detect
                </button>
              </label>
              <input
                id="note-chapter"
                list="chapter-suggestions"
                className="input"
                value={chapter}
                onChange={(e) => setChapter(e.target.value)}
                placeholder="e.g., Chapter 4: Integration"
              />
              <datalist id="chapter-suggestions">
                {existingChapters.map((ch) => (
                  <option key={ch} value={ch} />
                ))}
              </datalist>
            </div>
          </div>

          <div className="field">
            <label className="field-label" htmlFor="note-tags">
              Tags <span className="muted">(comma-separated)</span>
            </label>
            <input
              id="note-tags"
              className="input"
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              placeholder="formulas, midterm, review"
            />
          </div>

          <div className="field">
            <label className="field-label" htmlFor="note-content">
              <span>
                {format === 'image'
                  ? 'Caption / OCR Notes (optional — powers problem generation)'
                  : format === 'pdf'
                    ? 'Extracted Text (editable — powers search & problem generation)'
                    : 'Content (Markdown, LaTeX $...$ / $$...$$, and fenced code supported)'}
              </span>
            </label>
            <textarea
              id="note-content"
              className="textarea mono"
              style={{ minHeight: mode === 'paste' ? 230 : 140 }}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={
                format === 'image'
                  ? 'Paste key equations, definitions, or transcript from this screenshot…'
                  : `# Heading\n\n**Term**: Clear definition or explanation.\n\n$$\\int u\\,dv = uv - \\int v\\,du$$`
              }
            />
          </div>

          {error && (
            <div className="small" style={{ color: 'var(--bad)' }}>
              {error}
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving || extracting}>
            {saving ? 'Saving…' : 'Save Note'}
          </button>
        </div>
      </form>
    </div>
  );
}
