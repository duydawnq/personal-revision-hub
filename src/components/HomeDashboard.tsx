import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CalendarClock,
  Check,
  CheckCircle2,
  Flame,
  Layers,
  Play,
  Plus,
  Sparkles,
} from 'lucide-react';
import type {
  ErrorLogEntry,
  PracticeProblem,
  ReviewEvent,
  StudyNote,
  StudyPlanTask,
  Subject,
} from '../types';
import {
  computeLastNDaysActivity,
  computeReviewStreak,
  computeSubjectStats,
  computeWeakTopics,
} from '../lib/srs';
import { todayIsoDate } from '../lib/studyPlanner';
import { formatDaysUntil, formatRelativeTime, hexToRgba, startOfDay } from '../lib/utils';
import { SubjectIcon } from './SubjectIcon';

interface HomeDashboardProps {
  subjects: Subject[];
  notes: StudyNote[];
  problems: PracticeProblem[];
  errorLogs: ErrorLogEntry[];
  reviewEvents: ReviewEvent[];
  studyPlanTasks: StudyPlanTask[];
  onOpenSubject: (subjectId: string, tab?: 'overview' | 'plan' | 'notes' | 'practice' | 'errors') => void;
  onStartSubjectPractice: (subjectId: string, onlyDue: boolean) => void;
  onOpenNote: (subjectId: string, noteId: string) => void;
  onToggleTask: (task: StudyPlanTask) => Promise<void>;
  onNewSubject: () => void;
  onLoadSamples: () => Promise<void>;
}

export function HomeDashboard({
  subjects,
  notes,
  problems,
  errorLogs,
  reviewEvents,
  studyPlanTasks,
  onOpenSubject,
  onStartSubjectPractice,
  onOpenNote,
  onToggleTask,
  onNewSubject,
  onLoadSamples,
}: HomeDashboardProps) {
  const activeSubjects = subjects.filter((s) => !s.archived);
  const activeIds = new Set(activeSubjects.map((s) => s.id));
  const activeProblems = problems.filter((p) => activeIds.has(p.subjectId));
  const activeNotes = notes.filter((n) => activeIds.has(n.subjectId));
  const activeErrors = errorLogs.filter((e) => activeIds.has(e.subjectId) && e.status !== 'Resolved');

  const todayStart = startOfDay(Date.now());
  const reviewsToday = reviewEvents.filter((e) => e.reviewedAt >= todayStart).length;
  const streak = computeReviewStreak(reviewEvents);
  const activity = computeLastNDaysActivity(reviewEvents, 7);
  const maxBar = Math.max(1, ...activity.map((a) => a.count));

  const perSubject = activeSubjects.map((subject) => ({
    subject,
    stats: computeSubjectStats(subject, notes, problems, errorLogs, reviewEvents),
  }));

  const totalDue = perSubject.reduce((sum, entry) => sum + entry.stats.dueCount, 0);
  const totalMastered = activeProblems.filter((p) => p.mastery === 'Mastered').length;
  const overallMastery =
    activeProblems.length > 0 ? Math.round((totalMastered / activeProblems.length) * 100) : 0;

  const recentNotes = [...activeNotes]
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, 5);

  const crossWeakTopics = activeSubjects
    .flatMap((subject) =>
      computeWeakTopics(
        problems.filter((p) => p.subjectId === subject.id),
        2,
      ).map((t) => ({ subject, ...t })),
    )
    .sort((a, b) => b.weaknessScore - a.weaknessScore)
    .slice(0, 5);

  const todayIso = todayIsoDate();
  const todayTasks = studyPlanTasks
    .filter((t) => activeIds.has(t.subjectId) && t.date <= todayIso && (!t.completed || t.date === todayIso))
    .slice(0, 6);

  const upcomingTargets = activeSubjects
    .filter((s) => s.targetDate)
    .map((s) => ({ subject: s, due: formatDaysUntil(s.targetDate) }))
    .filter((x): x is { subject: Subject; due: { label: string; urgent: boolean } } => Boolean(x.due))
    .sort((a, b) => String(a.subject.targetDate).localeCompare(String(b.subject.targetDate)))
    .slice(0, 4);

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1 className="page-title">Revision Dashboard</h1>
          <p className="page-subtitle">
            {activeSubjects.length === 0
              ? 'Create your first subject space to begin organizing notes and generating practice sets.'
              : `${activeSubjects.length} active space${activeSubjects.length === 1 ? '' : 's'} · ${totalDue} review${totalDue === 1 ? '' : 's'} ready across your subjects.`}
          </p>
        </div>
        <div className="row-wrap">
          <button type="button" className="btn btn-primary" onClick={onNewSubject}>
            <Plus size={15} />
            New Subject Space
          </button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="kpi-grid">
        <div className="card kpi-card">
          <div className="kpi-label">
            <span>Due for Review</span>
            <Layers size={15} color="var(--accent)" />
          </div>
          <div className="kpi-value">{totalDue}</div>
          <div className="kpi-meta">across {activeProblems.length} total problems</div>
        </div>
        <div className="card kpi-card">
          <div className="kpi-label">
            <span>Mastered</span>
            <CheckCircle2 size={15} color="var(--ok)" />
          </div>
          <div className="kpi-value">{overallMastery}%</div>
          <div className="kpi-meta">
            {totalMastered} of {activeProblems.length} mastered
          </div>
        </div>
        <div className="card kpi-card">
          <div className="kpi-label">
            <span>Study Streak</span>
            <Flame size={15} color="var(--warn)" />
          </div>
          <div className="kpi-value">
            {streak} <span className="small muted" style={{ fontWeight: 500 }}>day{streak === 1 ? '' : 's'}</span>
          </div>
          <div className="kpi-meta">{reviewsToday} rated today</div>
        </div>
        <div className="card kpi-card">
          <div className="kpi-label">
            <span>Open Errors</span>
            <AlertTriangle size={15} color="var(--bad)" />
          </div>
          <div className="kpi-value">{activeErrors.length}</div>
          <div className="kpi-meta">{activeNotes.length} notes uploaded</div>
        </div>
      </div>

      {activeSubjects.length === 0 ? (
        <div className="card empty-state" style={{ padding: '58px 24px' }}>
          <div className="empty-icon">
            <BookOpen size={24} />
          </div>
          <h3>Your Revision Hub is ready</h3>
          <p>
            Create custom subjects freely — Calculus, Linear Algebra, C Programming, IELTS, Mandarin, or anything else you&apos;re studying. Or load example spaces to explore immediately.
          </p>
          <div className="row-wrap" style={{ marginTop: 8, justifyContent: 'center' }}>
            <button type="button" className="btn btn-primary" onClick={onNewSubject}>
              <Plus size={15} /> Create First Subject
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => void onLoadSamples()}
            >
              <Sparkles size={15} /> Load Example Spaces
            </button>
          </div>
        </div>
      ) : (
        <div className="dashboard-split">
          {/* Left column: subject spaces grid */}
          <div className="stack" style={{ gap: 14 }}>
            <div className="row-between">
              <h2 style={{ fontSize: 15.5, fontWeight: 650 }}>Subject Spaces</h2>
              <span className="xs muted">Click a space to open its isolated workspace</span>
            </div>

            <div className="subjects-grid">
              {perSubject.map(({ subject, stats }) => (
                <article
                  key={subject.id}
                  className="card card-hover subject-card"
                  style={{ '--subject-color': subject.color } as React.CSSProperties}
                  onClick={() => onOpenSubject(subject.id, 'overview')}
                >
                  <div className="subject-card-head">
                    <div className="row" style={{ gap: 10, minWidth: 0 }}>
                      <div
                        className="subject-icon-box"
                        style={{
                          background: hexToRgba(subject.color, 0.14),
                          color: subject.color,
                        }}
                      >
                        <SubjectIcon name={subject.icon} size={18} />
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <h3 className="subject-card-title">{subject.name}</h3>
                        <div className="xs muted">
                          {stats.noteCount} note{stats.noteCount === 1 ? '' : 's'} · {stats.problemCount} problem{stats.problemCount === 1 ? '' : 's'}
                        </div>
                      </div>
                    </div>
                    {stats.dueCount > 0 && (
                      <span className="badge badge-info">{stats.dueCount} due</span>
                    )}
                  </div>

                  {subject.description && (
                    <p className="subject-card-desc">{subject.description}</p>
                  )}

                  <div className="stack" style={{ gap: 6 }}>
                    <div className="subject-card-stats">
                      <span>Mastery</span>
                      <strong className="mono">{stats.masteryPercent}%</strong>
                    </div>
                    <div className="progress-track">
                      <div
                        className="progress-fill"
                        style={{
                          width: `${stats.masteryPercent}%`,
                          background: subject.color,
                        }}
                      />
                    </div>
                  </div>

                  <div className="row-between" style={{ paddingTop: 4 }}>
                    <span className="xs muted">
                      {stats.openErrorCount > 0
                        ? `${stats.openErrorCount} open error${stats.openErrorCount === 1 ? '' : 's'}`
                        : `Today: ${stats.reviewedToday}/${subject.dailyReviewGoal}`}
                    </span>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={stats.problemCount === 0}
                      onClick={(e) => {
                        e.stopPropagation();
                        onStartSubjectPractice(subject.id, stats.dueCount > 0);
                      }}
                    >
                      <Play size={12} />
                      {stats.dueCount > 0 ? 'Review' : 'Practice'}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </div>

          {/* Right column: Activity, Weak Spots, Upcoming Targets, Recent Uploads */}
          <div className="stack" style={{ gap: 14 }}>
            <section className="card card-pad stack" style={{ gap: 8 }}>
              <div className="row-between">
                <h2 style={{ fontSize: 14.5, fontWeight: 650 }}>7-Day Review Activity</h2>
                <span className="xs muted">{activity.reduce((s, a) => s + a.count, 0)} total</span>
              </div>
              <div className="activity-bars">
                {activity.map((day) => (
                  <div key={day.dayStart} className="activity-col" title={`${day.label}: ${day.count} reviews`}>
                    <div className="activity-bar-wrap">
                      <div
                        className={`activity-bar ${day.count === 0 ? 'zero' : ''}`}
                        style={{
                          height: day.count === 0 ? 5 : Math.max(10, Math.round((day.count / maxBar) * 100)) + '%',
                        }}
                      />
                    </div>
                    <span className="activity-day">{day.label}</span>
                  </div>
                ))}
              </div>
            </section>

            {todayTasks.length > 0 && (
              <section className="card card-pad stack" style={{ gap: 8 }}>
                <div className="row-between">
                  <div className="row" style={{ gap: 7 }}>
                    <CalendarClock size={15} color="var(--ok)" />
                    <h2 style={{ fontSize: 14.5, fontWeight: 650 }}>Today&apos;s Study Plan</h2>
                  </div>
                  <span className="xs muted">
                    {todayTasks.filter((t) => t.completed).length}/{todayTasks.length} done
                  </span>
                </div>
                {todayTasks.map((task) => {
                  const subj = activeSubjects.find((s) => s.id === task.subjectId);
                  return (
                    <div
                      key={task.id}
                      className="row"
                      style={{ gap: 9, padding: '5px 0', borderBottom: '1px solid var(--border-subtle)', opacity: task.completed ? 0.6 : 1 }}
                    >
                      <button
                        type="button"
                        className={`plan-check ${task.completed ? 'checked' : ''}`}
                        style={
                          task.completed && subj
                            ? { background: subj.color, borderColor: subj.color }
                            : undefined
                        }
                        aria-label={task.completed ? 'Mark incomplete' : 'Mark complete'}
                        onClick={() => void onToggleTask({ ...task, completed: !task.completed, updatedAt: Date.now() })}
                      >
                        {task.completed && <Check size={11} color="#fff" strokeWidth={3} />}
                      </button>
                      <div
                        style={{ flex: 1, minWidth: 0, cursor: 'pointer' }}
                        onClick={() => subj && onOpenSubject(subj.id, 'plan')}
                      >
                        <div
                          className="small"
                          style={{
                            fontWeight: 560,
                            textDecoration: task.completed ? 'line-through' : 'none',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {task.title}
                        </div>
                        <div className="xs muted">
                          {subj?.name} · ~{task.estimatedMinutes}m
                          {task.date < todayIso ? ' · Overdue' : ''}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </section>
            )}

            {upcomingTargets.length > 0 && (
              <section className="card card-pad stack" style={{ gap: 10 }}>
                <div className="row" style={{ gap: 7 }}>
                  <CalendarClock size={15} color="var(--accent)" />
                  <h2 style={{ fontSize: 14.5, fontWeight: 650 }}>Upcoming Test Dates</h2>
                </div>
                {upcomingTargets.map(({ subject, due }) => (
                  <div
                    key={subject.id}
                    className="row-between"
                    style={{ cursor: 'pointer', padding: '4px 0' }}
                    onClick={() => onOpenSubject(subject.id, 'plan')}
                  >
                    <div className="row" style={{ gap: 8, minWidth: 0 }}>
                      <span className="nav-subject-dot" style={{ background: subject.color }} />
                      <div style={{ minWidth: 0 }}>
                        <div className="small" style={{ fontWeight: 560 }}>{subject.name}</div>
                        <div className="xs muted">{subject.targetLabel || 'Target date'}</div>
                      </div>
                    </div>
                    <span className={`badge ${due.urgent ? 'badge-hard' : ''}`}>{due.label}</span>
                  </div>
                ))}
              </section>
            )}

            {crossWeakTopics.length > 0 && (
              <section className="card card-pad stack" style={{ gap: 8 }}>
                <div className="row" style={{ gap: 7 }}>
                  <AlertTriangle size={15} color="var(--bad)" />
                  <h2 style={{ fontSize: 14.5, fontWeight: 650 }}>Weak Spots to Revisit</h2>
                </div>
                {crossWeakTopics.map((item) => (
                  <div
                    key={`${item.subject.id}-${item.topic}`}
                    className="row-between"
                    style={{ cursor: 'pointer', padding: '5px 0', borderBottom: '1px solid var(--border-subtle)' }}
                    onClick={() => onOpenSubject(item.subject.id, 'practice')}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div className="small" style={{ fontWeight: 560 }}>{item.topic}</div>
                      <div className="xs muted">
                        {item.subject.name} · {item.needsReview} to review · {item.lapses} lapse{item.lapses === 1 ? '' : 's'}
                      </div>
                    </div>
                    <span className="mono xs secondary">{item.masteryPercent}%</span>
                  </div>
                ))}
              </section>
            )}

            {recentNotes.length > 0 && (
              <section className="card card-pad stack" style={{ gap: 8 }}>
                <h2 style={{ fontSize: 14.5, fontWeight: 650 }}>Recent Uploads</h2>
                {recentNotes.map((note) => {
                  const subj = activeSubjects.find((s) => s.id === note.subjectId);
                  return (
                    <button
                      key={note.id}
                      type="button"
                      className="nav-item"
                      style={{ padding: '7px 8px' }}
                      onClick={() => onOpenNote(note.subjectId, note.id)}
                    >
                      <span
                        className="nav-subject-dot"
                        style={{ background: subj?.color ?? 'var(--accent)' }}
                      />
                      <div style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
                        <div className="small" style={{ color: 'var(--text-primary)', fontWeight: 550, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {note.title}
                        </div>
                        <div className="xs muted">
                          {subj?.name} · {formatRelativeTime(note.updatedAt)}
                        </div>
                      </div>
                      <ArrowRight size={13} color="var(--text-muted)" />
                    </button>
                  );
                })}
              </section>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
