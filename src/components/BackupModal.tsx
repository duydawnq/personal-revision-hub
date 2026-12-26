import { useRef, useState } from 'react';
import { Download, Sparkles, Trash2, Upload, X } from 'lucide-react';
import type { BackupPayload } from '../types';
import { buildBackupPayload, restoreBackupPayload } from '../lib/db';
import { downloadTextFile } from '../lib/utils';

interface BackupModalProps {
  counts: {
    subjects: number;
    notes: number;
    problems: number;
    errorLogs: number;
    studyPlanTasks: number;
  };
  onClose: () => void;
  onDataChanged: (message: string) => Promise<void>;
  onLoadSamples: () => Promise<void>;
  onClearAll: () => Promise<void>;
}

export function BackupModal({
  counts,
  onClose,
  onDataChanged,
  onLoadSamples,
  onClearAll,
}: BackupModalProps) {
  const [includeAttachments, setIncludeAttachments] = useState(true);
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleExport = async () => {
    setBusy(true);
    setError('');
    try {
      const payload = await buildBackupPayload(includeAttachments);
      const stamp = new Date().toISOString().slice(0, 10);
      downloadTextFile(
        `revision-hub-backup-${stamp}.json`,
        JSON.stringify(payload, null, 2),
      );
      await onDataChanged(
        `Exported backup (${payload.subjects.length} subjects, ${payload.notes.length} notes, ${payload.problems.length} problems).`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to export backup.');
    } finally {
      setBusy(false);
    }
  };

  const handleImportFile = async (file: File) => {
    setBusy(true);
    setError('');
    try {
      const raw = await file.text();
      const parsed = JSON.parse(raw) as BackupPayload;
      if (!parsed || !Array.isArray(parsed.subjects) || !Array.isArray(parsed.notes)) {
        throw new Error('Invalid backup file format. Expected a Revision Hub JSON backup.');
      }
      const result = await restoreBackupPayload(parsed, importMode);
      await onDataChanged(
        `Imported ${result.counts.subjects} subjects, ${result.counts.notes} notes, and ${result.counts.problems} problems (${importMode}).`,
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to import backup.');
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className="modal-panel" onMouseDown={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Backup & Local Data</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <div className="card card-pad" style={{ background: 'var(--bg-subtle)' }}>
            <div className="small secondary" style={{ marginBottom: 8 }}>
              All data is stored locally in your browser&apos;s <strong>IndexedDB</strong> (including uploaded PDFs and images).
            </div>
            <div className="row-wrap" style={{ gap: 14 }}>
              <span className="badge">
                <strong>{counts.subjects}</strong> subjects
              </span>
              <span className="badge">
                <strong>{counts.notes}</strong> notes
              </span>
              <span className="badge">
                <strong>{counts.problems}</strong> problems
              </span>
              <span className="badge">
                <strong>{counts.errorLogs}</strong> error entries
              </span>
              <span className="badge">
                <strong>{counts.studyPlanTasks}</strong> plan tasks
              </span>
            </div>
          </div>

          <div className="card card-pad stack" style={{ gap: 10 }}>
            <div>
              <h3 style={{ fontSize: 14.5, fontWeight: 630 }}>Export Backup</h3>
              <p className="small muted">Download a single portable JSON snapshot of your entire hub.</p>
            </div>
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={includeAttachments}
                onChange={(e) => setIncludeAttachments(e.target.checked)}
              />
              Include uploaded PDF & image attachments (base64 embedded)
            </label>
            <button
              type="button"
              className="btn btn-primary"
              style={{ alignSelf: 'flex-start' }}
              disabled={busy}
              onClick={handleExport}
            >
              <Download size={15} />
              Export JSON Backup
            </button>
          </div>

          <div className="card card-pad stack" style={{ gap: 10 }}>
            <div>
              <h3 style={{ fontSize: 14.5, fontWeight: 630 }}>Import Backup</h3>
              <p className="small muted">Restore a previously exported Revision Hub backup file.</p>
            </div>
            <div className="pill-switch" role="group" aria-label="Import mode">
              <button
                type="button"
                className={importMode === 'merge' ? 'active' : ''}
                onClick={() => setImportMode('merge')}
              >
                Merge with existing
              </button>
              <button
                type="button"
                className={importMode === 'replace' ? 'active' : ''}
                onClick={() => setImportMode('replace')}
              >
                Replace everything
              </button>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept=".json,application/json"
              style={{ display: 'none' }}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleImportFile(file);
              }}
            />
            <button
              type="button"
              className="btn btn-secondary"
              style={{ alignSelf: 'flex-start' }}
              disabled={busy}
              onClick={() => fileRef.current?.click()}
            >
              <Upload size={15} />
              Choose Backup File…
            </button>
          </div>

          <div className="card card-pad stack" style={{ gap: 10 }}>
            <h3 style={{ fontSize: 14.5, fontWeight: 630 }}>Workspace Utilities</h3>
            <div className="row-wrap">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  await onLoadSamples();
                  setBusy(false);
                  onClose();
                }}
              >
                <Sparkles size={14} />
                Load Example Subjects
              </button>
              {!confirmClear ? (
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  disabled={busy}
                  onClick={() => setConfirmClear(true)}
                >
                  <Trash2 size={14} />
                  Clear All Data
                </button>
              ) : (
                <div className="row">
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      await onClearAll();
                      setBusy(false);
                      onClose();
                    }}
                  >
                    Confirm Wipe Everything
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setConfirmClear(false)}
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </div>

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
      </div>
    </div>
  );
}
