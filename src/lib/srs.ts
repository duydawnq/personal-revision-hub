import type {
  ConfidenceRating,
  ErrorLogEntry,
  MasteryStatus,
  PracticeProblem,
  ReviewEvent,
  StudyNote,
  Subject,
} from '../types';
import { clamp, startOfDay } from './utils';

const MINUTE_MS = 60_000;
const DAY_MS = 86_400_000;

export interface ScheduleUpdate {
  mastery: MasteryStatus;
  reps: number;
  lapses: number;
  ease: number;
  intervalDays: number;
  dueAt: number;
  lastReviewedAt: number;
  lastRating: ConfidenceRating;
}

export function computeNextSchedule(
  problem: Pick<PracticeProblem, 'reps' | 'lapses' | 'ease' | 'intervalDays'>,
  rating: ConfidenceRating,
  now = Date.now(),
): ScheduleUpdate {
  let { reps, lapses, ease, intervalDays } = problem;
  let mastery: MasteryStatus = 'Learning';

  if (rating === 'Again') {
    lapses += 1;
    reps = 0;
    ease = clamp(ease - 0.2, 1.3, 3.0);
    intervalDays = 10 / (24 * 60); // 10 minutes
    mastery = 'Needs Review';
  } else if (rating === 'Hard') {
    ease = clamp(ease - 0.12, 1.3, 3.0);
    if (reps === 0) {
      intervalDays = 0.5; // 12 hours
      mastery = 'Needs Review';
    } else {
      intervalDays = Math.max(1, Math.round(Math.max(1, intervalDays) * 1.2));
      mastery = reps >= 2 ? 'Learning' : 'Needs Review';
    }
    reps = Math.max(1, reps);
  } else if (rating === 'Good') {
    reps += 1;
    ease = clamp(ease, 1.3, 3.0);
    if (reps === 1) {
      intervalDays = 1;
    } else if (reps === 2) {
      intervalDays = 3;
    } else {
      intervalDays = Math.max(4, Math.round(Math.max(1, intervalDays) * ease));
    }
    mastery = reps >= 3 || intervalDays >= 7 ? 'Mastered' : 'Learning';
  } else {
    // Easy
    reps += 1;
    ease = clamp(ease + 0.15, 1.3, 3.0);
    if (reps === 1) {
      intervalDays = 4;
    } else if (reps === 2) {
      intervalDays = 7;
    } else {
      intervalDays = Math.max(8, Math.round(Math.max(2, intervalDays) * ease * 1.3));
    }
    mastery = reps >= 2 || intervalDays >= 6 ? 'Mastered' : 'Learning';
  }

  const dueAt = intervalDays < 0.05 ? now + 10 * MINUTE_MS : now + Math.round(intervalDays * DAY_MS);

  return {
    mastery,
    reps,
    lapses,
    ease: Number(ease.toFixed(2)),
    intervalDays: Number(intervalDays.toFixed(4)),
    dueAt,
    lastReviewedAt: now,
    lastRating: rating,
  };
}

export function formatIntervalLabel(intervalDays: number): string {
  if (intervalDays < 1 / 24) {
    const mins = Math.max(1, Math.round(intervalDays * 24 * 60));
    return `${mins}m`;
  }
  if (intervalDays < 1) {
    const hrs = Math.max(1, Math.round(intervalDays * 24));
    return `${hrs}h`;
  }
  if (intervalDays < 30) {
    return `${Math.round(intervalDays)}d`;
  }
  const months = intervalDays / 30;
  return months < 12 ? `${months.toFixed(1).replace(/\.0$/, '')}mo` : `${(months / 12).toFixed(1)}y`;
}

export function previewInterval(problem: PracticeProblem, rating: ConfidenceRating): string {
  const next = computeNextSchedule(problem, rating);
  return formatIntervalLabel(next.intervalDays);
}

export function isProblemDue(problem: PracticeProblem, now = Date.now()): boolean {
  return problem.mastery === 'New' || problem.mastery === 'Needs Review' || problem.dueAt <= now;
}

export interface TopicStat {
  topic: string;
  total: number;
  mastered: number;
  learning: number;
  needsReview: number;
  isNew: number;
  due: number;
  lapses: number;
  masteryPercent: number;
  weaknessScore: number; // higher = weaker
}

export function computeTopicStats(problems: PracticeProblem[], now = Date.now()): TopicStat[] {
  const map = new Map<string, TopicStat>();
  for (const p of problems) {
    const topic = p.topic.trim() || 'General';
    let entry = map.get(topic);
    if (!entry) {
      entry = {
        topic,
        total: 0,
        mastered: 0,
        learning: 0,
        needsReview: 0,
        isNew: 0,
        due: 0,
        lapses: 0,
        masteryPercent: 0,
        weaknessScore: 0,
      };
      map.set(topic, entry);
    }
    entry.total += 1;
    entry.lapses += p.lapses;
    if (p.mastery === 'Mastered') entry.mastered += 1;
    else if (p.mastery === 'Learning') entry.learning += 1;
    else if (p.mastery === 'Needs Review') entry.needsReview += 1;
    else entry.isNew += 1;
    if (isProblemDue(p, now)) entry.due += 1;
  }

  return Array.from(map.values()).map((entry) => {
    const weighted = entry.mastered * 1 + entry.learning * 0.55 + entry.needsReview * 0.15;
    entry.masteryPercent = entry.total > 0 ? Math.round((weighted / entry.total) * 100) : 0;
    entry.weaknessScore =
      entry.needsReview * 3 +
      entry.lapses * 1.4 +
      entry.isNew * 0.6 +
      (100 - entry.masteryPercent) * 0.05;
    return entry;
  });
}

export function computeWeakTopics(problems: PracticeProblem[], limit = 4): TopicStat[] {
  return computeTopicStats(problems)
    .filter((t) => t.masteryPercent < 85 || t.needsReview > 0 || t.lapses > 0)
    .sort((a, b) => b.weaknessScore - a.weaknessScore)
    .slice(0, limit);
}

export interface SubjectStats {
  noteCount: number;
  problemCount: number;
  masteredCount: number;
  learningCount: number;
  needsReviewCount: number;
  newCount: number;
  dueCount: number;
  openErrorCount: number;
  reviewedToday: number;
  masteryPercent: number;
  goalProgressPercent: number;
}

export function computeSubjectStats(
  subject: Subject,
  notes: StudyNote[],
  problems: PracticeProblem[],
  errorLogs: ErrorLogEntry[],
  reviewEvents: ReviewEvent[],
  now = Date.now(),
): SubjectStats {
  const sNotes = notes.filter((n) => n.subjectId === subject.id);
  const sProblems = problems.filter((p) => p.subjectId === subject.id);
  const sErrors = errorLogs.filter((e) => e.subjectId === subject.id && e.status !== 'Resolved');
  const todayStart = startOfDay(now);
  const reviewedToday = reviewEvents.filter(
    (e) => e.subjectId === subject.id && e.reviewedAt >= todayStart,
  ).length;

  let masteredCount = 0;
  let learningCount = 0;
  let needsReviewCount = 0;
  let newCount = 0;
  let dueCount = 0;

  for (const p of sProblems) {
    if (p.mastery === 'Mastered') masteredCount += 1;
    else if (p.mastery === 'Learning') learningCount += 1;
    else if (p.mastery === 'Needs Review') needsReviewCount += 1;
    else newCount += 1;
    if (isProblemDue(p, now)) dueCount += 1;
  }

  const weighted = masteredCount * 1 + learningCount * 0.55 + needsReviewCount * 0.15;
  const masteryPercent = sProblems.length > 0 ? Math.round((weighted / sProblems.length) * 100) : 0;
  const goal = Math.max(1, subject.dailyReviewGoal || 10);
  const goalProgressPercent = Math.min(100, Math.round((reviewedToday / goal) * 100));

  return {
    noteCount: sNotes.length,
    problemCount: sProblems.length,
    masteredCount,
    learningCount,
    needsReviewCount,
    newCount,
    dueCount,
    openErrorCount: sErrors.length,
    reviewedToday,
    masteryPercent,
    goalProgressPercent,
  };
}

export function computeReviewStreak(reviewEvents: ReviewEvent[], now = Date.now()): number {
  if (reviewEvents.length === 0) return 0;
  const days = new Set(reviewEvents.map((e) => startOfDay(e.reviewedAt)));
  let cursor = startOfDay(now);
  if (!days.has(cursor)) {
    cursor -= DAY_MS;
    if (!days.has(cursor)) return 0;
  }
  let streak = 0;
  while (days.has(cursor)) {
    streak += 1;
    cursor -= DAY_MS;
  }
  return streak;
}

export function computeLastNDaysActivity(
  reviewEvents: ReviewEvent[],
  days = 7,
  now = Date.now(),
): Array<{ label: string; count: number; dayStart: number }> {
  const today = startOfDay(now);
  const buckets = new Map<number, number>();
  for (const e of reviewEvents) {
    const key = startOfDay(e.reviewedAt);
    buckets.set(key, (buckets.get(key) ?? 0) + 1);
  }
  const result = [];
  for (let i = days - 1; i >= 0; i--) {
    const dayStart = today - i * DAY_MS;
    const label = new Date(dayStart).toLocaleDateString(undefined, { weekday: 'short' });
    result.push({ label, count: buckets.get(dayStart) ?? 0, dayStart });
  }
  return result;
}
