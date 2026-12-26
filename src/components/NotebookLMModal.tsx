import { useRef, useState } from 'react';
import {
  BookOpen,
  ClipboardPaste,
  CloudDownload,
  ExternalLink,
  FileUp,
  Info,
  Loader2,
  X,
} from 'lucide-react';
import type { StudyNote, Subject } from '../types';
import {
  getRemoteSource,
  listRemoteNotebooks,
  listRemoteSources,
  loadNotebookLMConfig,
  parseNotebookLMFiles,
  parsePastedNotebookLMNotes,
  remoteSourceToStudyNote,
  requestNotebookAccessToken,
  saveNotebookLMConfig,
  type ParsedTransferNote,
  type RemoteNotebook,
  type RemoteSource,
} from '../lib/notebooklm';
import { autoExtractNoteMetadata } from '../lib/markdown';
import { normalizeTags, pickNextSubjectColor, uid } from '../lib/utils';

interface NotebookLMModalProps {
  subjects: Subject[];
  defaultSubjectId?: string;
  onClose: () => void;
  onCreateSubject: (subject: Subject) => Promise<void>;
  onImportNotes: (notes: StudyNote[], targetSubjectId: string, generateAfter: boolean) => Promise<void>;
}

export function NotebookLMModal({
  subjects,
  defaultSubjectId,
  onClose,
  onCreateSubject,
  onImportNotes,
}: NotebookLMModalProps) {
  const initialConfig = loadNotebookLMConfig();
  const [tab, setTab] = useState<'transfer' | 'oauth'>('transfer');
  const [targetSubjectId, setTargetSubjectId] = useState(
    defaultSubjectId || subjects[0]?.id || '__new__',
  );
  const [newSubjectName, setNewSubjectName] = useState('');
  const [defaultChapter, setDefaultChapter] = useState('');
  const [generateAfter, setGenerateAfter] = useState(true);

  // Transfer (export/paste) state
  const [rawPaste, setRawPaste] = useState('');
  const [splitByDivider, setSplitByDivider] = useState(true);
  const [parsedDrafts, setParsedDrafts] = useState<ParsedTransferNote[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);

  // Official Gemini Notebook API (OAuth 2.0) state
  const [clientId, setClientId] = useState(initialConfig.clientId);
  const [projectId, setProjectId] = useState(initialConfig.projectId);
  const [accessToken, setAccessToken] = useState('');
  const [notebooks, setNotebooks] = useState<RemoteNotebook[]>([]);
  const [selectedNotebook, setSelectedNotebook] = useState<RemoteNotebook | null>(null);
  const [sources, setSources] = useState<RemoteSource[]>([]);
  const [selectedSourceNames, setSelectedSourceNames] = useState<string[]>([]);

  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [error, setError] = useState('');

  const ensureTargetSubject = async (fallbackName: string): Promise<string> => {
    if (targetSubjectId !== '__new__') return targetSubjectId;
    const name = (newSubjectName.trim() || fallbackName || 'NotebookLM Imports').slice(0, 60);
    const now = Date.now();
    const subject: Subject = {
      id: uid('subj'),
      name,
      description: 'Imported from Google NotebookLM / Gemini Notebook.',
      color: pickNextSubjectColor(subjects.map((s) => s.color)),
      icon: 'book',
      archived: false,
      dailyReviewGoal: 8,
      createdAt: now,
      updatedAt: now,
    };
    await onCreateSubject(subject);
    return subject.id;
  };

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setError('');
    setBusy(true);
    try {
      const parsed = await parseNotebookLMFiles(Array.from(fileList), defaultChapter);
      setParsedDrafts((prev) => [...prev, ...parsed]);
      setStatusMsg(`Parsed ${parsed.length} file${parsed.length === 1 ? '' : 's'} — review titles below before importing.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to parse selected files.');
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleParsePaste = () => {
    setError('');
    const parsed = parsePastedNotebookLMNotes(rawPaste, defaultChapter, splitByDivider);
    if (parsed.length === 0) {
      setError('Paste one or more notes copied from NotebookLM first.');
      return;
    }
    setParsedDrafts((prev) => [...prev, ...parsed]);
    setRawPaste('');
    setStatusMsg(`Added ${parsed.length} parsed note${parsed.length === 1 ? '' : 's'} to the import preview.`);
  };

  const handleImportParsed = async () => {
    const chosen = parsedDrafts.filter((d) => d.selected && d.content.trim());
    if (chosen.length === 0) {
      setError('Select at least one note to transfer.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const subjId = await ensureTargetSubject(chosen[0].chapter || 'NotebookLM Notes');
      const now = Date.now();
      const notes: StudyNote[] = chosen.map((d) => {
        const meta = autoExtractNoteMetadata(d.content, d.fileName);
        return {
          id: uid('note'),
          subjectId: subjId,
          title: d.title.trim() || meta.title,
          format: 'markdown',
          fileName: d.fileName,
          mimeType: 'text/markdown',
          fileSize: new Blob([d.content]).size,
          content: d.content,
          chapter: d.chapter.trim() || meta.chapter || 'NotebookLM Import',
          tags: normalizeTags(['notebooklm', ...meta.tags]),
          createdAt: now,
          updatedAt: now,
        };
      });
      await onImportNotes(notes, subjId, generateAfter);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to import notes.');
    } finally {
      setBusy(false);
    }
  };

  const handleConnectOAuth = async () => {
    setError('');
    setStatusMsg('');
    setBusy(true);
    try {
      saveNotebookLMConfig({ clientId, projectId });
      const token = accessToken.trim() || (await requestNotebookAccessToken(clientId));
      setAccessToken(token);
      setStatusMsg('Connected — loading notebooks…');
      const list = await listRemoteNotebooks(token, projectId);
      setNotebooks(list);
      setSelectedNotebook(null);
      setSources([]);
      setSelectedSourceNames([]);
      setStatusMsg(`Found ${list.length} notebook${list.length === 1 ? '' : 's'} on your Google account.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not connect to Gemini Notebook API.');
      setStatusMsg('');
    } finally {
      setBusy(false);
    }
  };

  const handleSelectNotebook = async (nb: RemoteNotebook) => {
    setSelectedNotebook(nb);
    setSources([]);
    setSelectedSourceNames([]);
    setError('');
    setBusy(true);
    try {
      const list = await listRemoteSources(nb.name, accessToken, projectId);
      setSources(list);
      setSelectedSourceNames(list.map((s) => s.name));
      if (!newSubjectName && targetSubjectId === '__new__') {
        setNewSubjectName(nb.displayName || 'NotebookLM Imports');
      }
      setStatusMsg(`Loaded ${list.length} source${list.length === 1 ? '' : 's'} from "${nb.displayName}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load notebook sources.');
    } finally {
      setBusy(false);
    }
  };

  const handleImportRemoteSources = async () => {
    if (!selectedNotebook || selectedSourceNames.length === 0) {
      setError('Choose a notebook and select at least one source.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const subjId = await ensureTargetSubject(selectedNotebook.displayName);
      const fetched: StudyNote[] = [];
      for (const name of selectedSourceNames) {
        let full = sources.find((s) => s.name === name);
        try {
          full = await getRemoteSource(name, accessToken, projectId);
        } catch {
          // keep list entry metadata if detail fetch fails
        }
        if (full) {
          fetched.push(remoteSourceToStudyNote(full, selectedNotebook.displayName, subjId));
        }
      }
      await onImportNotes(fetched, subjId, generateAfter);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to transfer selected sources.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className="modal-panel wide" onMouseDown={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="row" style={{ gap: 12, flexWrap: 'wrap' }}>
            <h2>Import from NotebookLM</h2>
            <div className="pill-switch">
              <button
                type="button"
                className={tab === 'transfer' ? 'active' : ''}
                onClick={() => {
                  setTab('transfer');
                  setError('');
                }}
              >
                <ClipboardPaste size={13} /> Export / Paste Transfer
              </button>
              <button
                type="button"
                className={tab === 'oauth' ? 'active' : ''}
                onClick={() => {
                  setTab('oauth');
                  setError('');
                }}
              >
                <CloudDownload size={13} /> Connect Account (API)
              </button>
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          {/* Shared Destination Picker */}
          <div className="grid-2">
            <div className="field">
              <label className="field-label">Destination Subject Space</label>
              <select
                className="select"
                value={targetSubjectId}
                onChange={(e) => setTargetSubjectId(e.target.value)}
              >
                {subjects
                  .filter((s) => !s.archived)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                <option value="__new__">+ Create new subject space…</option>
              </select>
            </div>
            {targetSubjectId === '__new__' ? (
              <div className="field">
                <label className="field-label">New Subject Name</label>
                <input
                  className="input"
                  value={newSubjectName}
                  onChange={(e) => setNewSubjectName(e.target.value)}
                  placeholder="e.g., Microeconomics (NotebookLM)"
                />
              </div>
            ) : (
              <div className="field">
                <label className="field-label">Chapter / Notebook Label (optional)</label>
                <input
                  className="input"
                  value={defaultChapter}
                  onChange={(e) => setDefaultChapter(e.target.value)}
                  placeholder="Defaults to notebook / heading name"
                />
              </div>
            )}
          </div>

          {tab === 'transfer' ? (
            <div className="stack" style={{ gap: 14 }}>
              <div className="row-between card card-pad" style={{ background: 'var(--bg-subtle)', padding: '10px 14px' }}>
                <span className="xs secondary">
                  Works immediately in your browser &amp; on GitHub Pages — upload NotebookLM / Google Takeout exports (<code>.md</code>, <code>.txt</code>, <code>.html</code>, <code>.json</code>) or paste Studio notes directly.
                </span>
                <a
                  href="https://notebooklm.google.com/"
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-ghost btn-sm"
                >
                  Open NotebookLM <ExternalLink size={12} />
                </a>
              </div>

              <input
                ref={fileRef}
                type="file"
                multiple
                accept=".md,.markdown,.txt,.html,.htm,.json"
                style={{ display: 'none' }}
                onChange={(e) => void handleFilesSelected(e.target.files)}
              />

              <button
                type="button"
                className="dropzone"
                style={{ padding: '18px 16px' }}
                onClick={() => fileRef.current?.click()}
              >
                <FileUp size={22} color="var(--text-muted)" />
                <strong style={{ fontSize: 13.5 }}>Select exported NotebookLM / Takeout files</strong>
                <span className="xs muted">
                  HTML exports from Google Docs / Takeout are converted cleanly into Markdown
                </span>
              </button>

              <div className="field">
                <div className="field-label">
                  <span>Or paste copied NotebookLM notes / study guide</span>
                  <label className="checkbox-row xs">
                    <input
                      type="checkbox"
                      checked={splitByDivider}
                      onChange={(e) => setSplitByDivider(e.target.checked)}
                    />
                    Split notes by <code>---</code>
                  </label>
                </div>
                <textarea
                  className="textarea mono"
                  style={{ minHeight: 120 }}
                  value={rawPaste}
                  onChange={(e) => setRawPaste(e.target.value)}
                  placeholder={`# Study Guide: Key Concepts\n\n**Concept**: Explanation copied from NotebookLM...\n\n---\n\n# Second Note Title\n\n...`}
                />
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ alignSelf: 'flex-start' }}
                  disabled={!rawPaste.trim()}
                  onClick={handleParsePaste}
                >
                  Add Pasted Notes to Queue
                </button>
              </div>

              {parsedDrafts.length > 0 && (
                <div className="stack" style={{ gap: 8 }}>
                  <div className="field-label">
                    <span>Ready to import ({parsedDrafts.filter((d) => d.selected).length} selected)</span>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      style={{ height: 22, fontSize: 11.5 }}
                      onClick={() => setParsedDrafts([])}
                    >
                      Clear queue
                    </button>
                  </div>
                  <div className="notebooklm-list">
                    {parsedDrafts.map((draft) => (
                      <div key={draft.tempId} className="draft-card" style={{ padding: 10, gap: 6 }}>
                        <div className="row" style={{ gap: 8 }}>
                          <input
                            type="checkbox"
                            checked={draft.selected}
                            onChange={(e) =>
                              setParsedDrafts((prev) =>
                                prev.map((d) =>
                                  d.tempId === draft.tempId ? { ...d, selected: e.target.checked } : d,
                                ),
                              )
                            }
                            style={{ accentColor: 'var(--accent)' }}
                          />
                          <input
                            className="input input-sm"
                            value={draft.title}
                            onChange={(e) =>
                              setParsedDrafts((prev) =>
                                prev.map((d) =>
                                  d.tempId === draft.tempId ? { ...d, title: e.target.value } : d,
                                ),
                              )
                            }
                          />
                          <input
                            className="input input-sm"
                            style={{ maxWidth: 180 }}
                            value={draft.chapter}
                            placeholder="Chapter"
                            onChange={(e) =>
                              setParsedDrafts((prev) =>
                                prev.map((d) =>
                                  d.tempId === draft.tempId ? { ...d, chapter: e.target.value } : d,
                                ),
                              )
                            }
                          />
                        </div>
                        <span className="xs muted" style={{ paddingLeft: 24 }}>
                          {draft.content.slice(0, 140).replace(/\s+/g, ' ')}…
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="stack" style={{ gap: 14 }}>
              <div
                className="hint-box"
                style={{ background: 'var(--info-soft)', borderLeftColor: 'var(--info)' }}
              >
                <div className="row" style={{ gap: 6, fontWeight: 620, marginBottom: 3 }}>
                  <Info size={14} /> About Google&apos;s Gemini Notebook API (Public Preview)
                </div>
                <div className="xs secondary">
                  Uses <code>notebook.googleapis.com/v1</code> with read-only OAuth scope (<code>notebook.readonly</code>) for <strong>personal Google Accounts</strong>. Your credentials stay strictly in this browser. Currently Google&apos;s API exposes notebooks and sources (not Studio chat/audio notes), and some browser origins may hit CORS restrictions — if blocked, switch to the <strong>Export / Paste Transfer</strong> tab.
                </div>
              </div>

              <div className="grid-2">
                <div className="field">
                  <label className="field-label">Google Cloud OAuth Web Client ID</label>
                  <input
                    className="input input-sm mono"
                    value={clientId}
                    onChange={(e) => setClientId(e.target.value)}
                    placeholder="123456-xxx.apps.googleusercontent.com"
                  />
                </div>
                <div className="field">
                  <label className="field-label">Google Cloud Project ID (quota header)</label>
                  <input
                    className="input input-sm mono"
                    value={projectId}
                    onChange={(e) => setProjectId(e.target.value)}
                    placeholder="my-notebook-project"
                  />
                </div>
              </div>

              <div className="field">
                <label className="field-label">
                  Optional: Paste Temporary OAuth Access Token <span className="muted">(skip popup)</span>
                </label>
                <input
                  type="password"
                  className="input input-sm mono"
                  value={accessToken}
                  onChange={(e) => setAccessToken(e.target.value)}
                  placeholder="ya29.a0..."
                  autoComplete="off"
                />
              </div>

              <button
                type="button"
                className="btn btn-primary btn-sm"
                style={{ alignSelf: 'flex-start' }}
                disabled={busy || (!clientId.trim() && !accessToken.trim())}
                onClick={() => void handleConnectOAuth()}
              >
                {busy ? <Loader2 size={14} className="spin" /> : <CloudDownload size={14} />}
                {accessToken.trim() ? 'Load My Notebooks' : 'Sign in with Google & Load Notebooks'}
              </button>

              {notebooks.length > 0 && (
                <div className="grid-2">
                  <div className="field">
                    <span className="field-label">Your Notebooks ({notebooks.length})</span>
                    <div className="card notebooklm-list" style={{ padding: 6 }}>
                      {notebooks.map((nb) => (
                        <button
                          key={nb.name}
                          type="button"
                          className={`nav-item ${selectedNotebook?.name === nb.name ? 'active' : ''}`}
                          onClick={() => void handleSelectNotebook(nb)}
                        >
                          <BookOpen size={14} />
                          <span className="nav-subject-name">{nb.displayName || nb.name}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="field">
                    <span className="field-label">
                      Sources ({selectedSourceNames.length}/{sources.length} selected)
                    </span>
                    <div className="card notebooklm-list" style={{ padding: 6 }}>
                      {sources.length === 0 ? (
                        <div className="xs muted" style={{ padding: 10 }}>
                          {selectedNotebook ? 'No sources found in this notebook.' : 'Pick a notebook on the left.'}
                        </div>
                      ) : (
                        sources.map((src) => {
                          const checked = selectedSourceNames.includes(src.name);
                          return (
                            <label
                              key={src.name}
                              className="checkbox-row"
                              style={{ padding: '6px 8px', borderRadius: 6 }}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() =>
                                  setSelectedSourceNames((prev) =>
                                    prev.includes(src.name)
                                      ? prev.filter((n) => n !== src.name)
                                      : [...prev, src.name],
                                  )
                                }
                              />
                              <div style={{ minWidth: 0 }}>
                                <div className="small" style={{ color: 'var(--text-primary)', fontWeight: 540 }}>
                                  {src.displayName || 'Untitled source'}
                                </div>
                                <div className="xs muted">{src.mimeType || src.state || 'source'}</div>
                              </div>
                            </label>
                          );
                        })
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={generateAfter}
              onChange={(e) => setGenerateAfter(e.target.checked)}
            />
            Open Problem Generator right after transferring notes
          </label>

          {statusMsg && (
            <div className="xs" style={{ color: 'var(--ok)' }}>
              {statusMsg}
            </div>
          )}
          {error && (
            <div
              className="small"
              style={{
                padding: '9px 12px',
                borderRadius: 8,
                background: 'var(--bad-soft)',
                color: 'var(--bad)',
              }}
            >
              {error}
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          {tab === 'transfer' ? (
            <button
              type="button"
              className="btn btn-primary"
              disabled={busy || parsedDrafts.filter((d) => d.selected).length === 0}
              onClick={() => void handleImportParsed()}
            >
              Transfer {parsedDrafts.filter((d) => d.selected).length} Note{parsedDrafts.filter((d) => d.selected).length === 1 ? '' : 's'}
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-primary"
              disabled={busy || selectedSourceNames.length === 0}
              onClick={() => void handleImportRemoteSources()}
            >
              Transfer {selectedSourceNames.length} Source{selectedSourceNames.length === 1 ? '' : 's'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
