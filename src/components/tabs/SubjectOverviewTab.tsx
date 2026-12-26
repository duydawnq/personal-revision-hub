import {
  AlertTriangle,
  CalendarClock,
  FileText,
  Play,
  Sparkles,
  Target,
  Upload,
} from 'lucide-react';
import type {
  ErrorLogEntry,
  PracticeProblem,
  ReviewEvent,
  StudyNote,
  Subject,
} from '../../types';
import { computeSubjectStats, computeWeakTopics } from '../../lib/srs';
import { formatDaysUntil, formatRelativeTime } from '../../lib/utils';

interface SubjectOverviewTabProps {
  subject: Subject;
  notes: StudyNote[];
  problems: PracticeProblem[];
  errorLogs: ErrorLogEntry[];
  reviewEvents: ReviewEvent[];
  onStartTopicPractice: (topic: string) => void;
  onStartDuePractice: () => void;
  onOpenNote: (noteId: string) => void;
  onUploadNote: () => void;
  onGenerateProblems: () => void;
  onGoToErrors: () => void;
  onEditSubject: () => void;
}

export function SubjectOverviewTab({
  subject,
  notes,
  problems,
  errorLogs,
  reviewEvents,
  onStartTopicPractice,
  onStartDuePractice,
  onOpenNote,
  onUploadNote,
  onGenerateProblems,
  onGoToErrors,
  onEditSubject,
}: SubjectOverviewTabProps) {
  const stats = computeSubjectStats(subject, notes, problems, errorLogs, reviewEvents);
  const weakTopics = computeWeakTopics(problems, 5);
  const recentUploads = [...notes].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 5);
  const targetCountdown = formatDaysUntil(subject.targetDate);
  const openErrors = errorLogs.filter((e) => e.status !== 'Resolved').slice(0, 3);

  const totalP = Math.max(1, stats.problemCount);

  return (
    <div className="stack" style={{ gap: 18 }}>
      {/* Mastery Progress Card */}
      <section className="card card-pad stack" style={{ gap: 12 }}>
        <div className="row-between" style={{ flexWrap: 'wrap' }}>
          <div>
            <h2 style={{ fontSize: 15.5, fontWeight: 650 }}>Overall Mastery</h2>
            <p className="small muted">
              {stats.problemCount === 0
                ? 'Upload notes and generate practice problems to start tracking mastery.'
                : `${stats.masteredCount} mastered · ${stats.learningCount} learning · ${stats.needsReviewCount} needs review · ${stats.newCount} new`}
            </p>
          </div>
          <div style={{ fontSize: 28, fontWeight: 700, letterSpacing: '-0.03em', color: subject.color }}>
            {stats.masteryPercent}%
          </div>
        </div>

        <div className="segmented-bar" aria-label="Mastery breakdown">
          <div
            className="seg-mastered"
            style={{ width: `${(stats.masteredCount / totalP) * 100}%` }}
            title={`Mastered: ${stats.masteredCount}`}
          />
          <div
            className="seg-learning"
            style={{ width: `${(stats.learningCount / totalP) * 100}%` }}
            title={`Learning: ${stats.learningCount}`}
          />
          <div
            className="seg-review"
            style={{ width: `${(stats.needsReviewCount / totalP) * 100}%` }}
            title={`Needs Review: ${stats.needsReviewCount}`}
          />
          <div
            className="seg-new"
            style={{ width: `${(stats.newCount / totalP) * 100}%` }}
            title={`New: ${stats.newCount}`}
          />
        </div>

        <div className="row-wrap" style={{ gap: 14 }}>
          <span className="xs secondary row" style={{ gap: 5 }}>
            <span className="nav-subject-dot seg-mastered" style={{ width: 8, height: 8 }} /> Mastered ({stats.masteredCount})
          </span>
          <span className="xs secondary row" style={{ gap: 5 }}>
            <span className="nav-subject-dot seg-learning" style={{ width: 8, height: 8 }} /> Learning ({stats.learningCount})
          </span>
          <span className="xs secondary row" style={{ gap: 5 }}>
            <span className="nav-subject-dot seg-review" style={{ width: 8, height: 8 }} /> Needs Review ({stats.needsReviewCount})
          </span>
          <span className="xs secondary row" style={{ gap: 5 }}>
            <span className="nav-subject-dot seg-new" style={{ width: 8, height: 8 }} /> New ({stats.newCount})
          </span>
        </div>
      </section>

      <div className="overview-grid">
        {/* Left: Weak Topics + Recent Uploads */}
        <div className="stack" style={{ gap: 16 }}>
          <section className="card card-pad stack" style={{ gap: 8 }}>
            <div className="row-between">
              <div className="row" style={{ gap: 7 }}>
                <AlertTriangle size={15} color="var(--bad)" />
                <h3 style={{ fontSize: 14.5, fontWeight: 650 }}>Weak Topics</h3>
              </div>
              <span className="xs muted">Sorted by review urgency</span>
            </div>

            {weakTopics.length === 0 ? (
              <div className="small muted" style={{ padding: '12px 0' }}>
                {stats.problemCount === 0
                  ? 'No topics yet — generate or add practice problems first.'
                  : 'Nice work! Every topic is currently at strong mastery.'}
              </div>
            ) : (
              <div>
                {weakTopics.map((topic) => (
                  <div key={topic.topic} className="topic-row">
                    <div className="row-between">
                      <div>
                        <div className="small" style={{ fontWeight: 600 }}>{topic.topic}</div>
                        <div className="xs muted">
                          {topic.needsReview} needs review · {topic.isNew} new · {topic.total} total
                        </div>
                      </div>
                      <div className="row">
                        <span className="mono xs secondary">{topic.masteryPercent}%</span>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => onStartTopicPractice(topic.topic)}
                        >
                          <Play size={11} /> Drill
                        </button>
                      </div>
                    </div>
                    <div className="progress-track">
                      <div
                        className="progress-fill"
                        style={{
                          width: `${topic.masteryPercent}%`,
                          background: topic.masteryPercent < 40 ? 'var(--bad)' : topic.masteryPercent < 75 ? 'var(--warn)' : 'var(--ok)',
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="card card-pad stack" style={{ gap: 10 }}>
            <div className="row-between">
              <div className="row" style={{ gap: 7 }}>
                <FileText size={15} color="var(--accent)" />
                <h3 style={{ fontSize: 14.5, fontWeight: 650 }}>Recent Uploads</h3>
              </div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={onUploadNote}>
                <Upload size={13} /> Upload
              </button>
            </div>
            {recentUploads.length === 0 ? (
              <div className="small muted" style={{ padding: '8px 0' }}>
                No notes uploaded in {subject.name} yet.
              </div>
            ) : (
              <div className="stack" style={{ gap: 4 }}>
                {recentUploads.map((note) => (
                  <button
                    key={note.id}
                    type="button"
                    className="nav-item"
                    style={{ padding: '8px 10px' }}
                    onClick={() => onOpenNote(note.id)}
                  >
                    <span className="badge badge-format">{note.format}</span>
                    <div style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
                      <div className="small" style={{ color: 'var(--text-primary)', fontWeight: 560, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {note.title}
                      </div>
                      <div className="xs muted">{note.chapter}</div>
                    </div>
                    <span className="xs muted">{formatRelativeTime(note.updatedAt)}</span>
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right: Upcoming Review Targets & Open Error Snapshot */}
        <div className="stack" style={{ gap: 16 }}>
          <section className="card card-pad stack" style={{ gap: 12 }}>
            <div className="row-between">
              <div className="row" style={{ gap: 7 }}>
                <Target size={15} color={subject.color} />
                <h3 style={{ fontSize: 14.5, fontWeight: 650 }}>Review Targets</h3>
              </div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={onEditSubject}>
                Plan &amp; Date
              </button>
            </div>

            <div className="stack" style={{ gap: 6 }}>
              <div className="row-between small">
                <span className="secondary">Today&apos;s Goal</span>
                <strong className="mono">
                  {stats.reviewedToday} / {subject.dailyReviewGoal}
                </strong>
              </div>
              <div className="progress-track lg">
                <div
                  className="progress-fill"
                  style={{
                    width: `${stats.goalProgressPercent}%`,
                    background: stats.goalProgressPercent >= 100 ? 'var(--ok)' : subject.color,
                  }}
                />
              </div>
              <span className="xs muted">
                {stats.dueCount > 0
                  ? `${stats.dueCount} problem${stats.dueCount === 1 ? '' : 's'} due right now.`
                  : 'All caught up on scheduled reviews!'}
              </span>
            </div>

            {targetCountdown ? (
              <div
                className="row-between"
                style={{
                  padding: '10px 12px',
                  borderRadius: 10,
                  background: 'var(--bg-subtle)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <div className="row" style={{ gap: 8 }}>
                  <CalendarClock size={16} color={targetCountdown.urgent ? 'var(--bad)' : 'var(--accent)'} />
                  <div>
                    <div className="small" style={{ fontWeight: 600 }}>
                      {subject.targetLabel || 'Upcoming Milestone'}
                    </div>
                    <div className="xs muted">{subject.targetDate}</div>
                  </div>
                </div>
                <span className={`badge ${targetCountdown.urgent ? 'badge-hard' : 'badge-info'}`}>
                  {targetCountdown.label}
                </span>
              </div>
            ) : (
              <div className="xs muted">
                No exam or milestone date set yet — click <strong>Edit</strong> to add one.
              </div>
            )}

            <div className="row-wrap">
              <button
                type="button"
                className="btn btn-primary btn-sm"
                style={{ flex: 1 }}
                disabled={stats.problemCount === 0}
                onClick={onStartDuePractice}
              >
                <Play size={13} />
                {stats.dueCount > 0 ? `Review Due (${stats.dueCount})` : 'Practice All'}
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={notes.length === 0}
                onClick={onGenerateProblems}
              >
                <Sparkles size={13} /> Generate
              </button>
            </div>
          </section>

          <section className="card card-pad stack" style={{ gap: 10 }}>
            <div className="row-between">
              <h3 style={{ fontSize: 14.5, fontWeight: 650 }}>Recent Error Log</h3>
              <button type="button" className="btn btn-ghost btn-sm" onClick={onGoToErrors}>
                View all
              </button>
            </div>
            {openErrors.length === 0 ? (
              <div className="small muted">No unresolved errors in this subject.</div>
            ) : (
              <div className="stack" style={{ gap: 8 }}>
                {openErrors.map((err) => (
                  <div
                    key={err.id}
                    style={{
                      padding: '9px 11px',
                      borderRadius: 8,
                      background: 'var(--bg-subtle)',
                      borderLeft: '3px solid var(--bad)',
                      cursor: 'pointer',
                    }}
                    onClick={onGoToErrors}
                  >
                    <div className="small" style={{ fontWeight: 600 }}>{err.title}</div>
                    <div className="xs muted">{err.mistakeType} · {err.topic}</div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
