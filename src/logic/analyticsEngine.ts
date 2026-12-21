import { calculateXpRequired } from './progressionEngine';

// ---------------------------------------------------------------------------
// Analytics engine.
//
// Everything here is deterministic maths over data the app already stores.
// No language model is involved in producing the numbers, and no number is
// invented: if the app has no record of something, it is reported as unknown.
//
// Note on framing: "attributes" are RPG values driven by logging real activity.
// They are game progression, not clinical or physical measurements.
// ---------------------------------------------------------------------------

export type ReportPeriod = 'day' | 'week' | 'month';

export interface AnalyticsTask {
  id: string;
  title: string;
  category?: string;
  completed: boolean;
  date?: string;
  completedAt?: string;
  completionTimestamp?: string;
  exp?: number;
  difficulty?: string;
  attribute?: string;
}

export interface AnalyticsActivityLog {
  type: string;
  title: string;
  detail?: string;
  xpChange?: number;
  timestamp: string;
}

export interface AnalyticsSnapshot {
  user: {
    level: number;
    currentExp: number;
    maxExp: number;
    totalExp: number;
    createdAt?: string;
  };
  tasks: AnalyticsTask[];
  activityHistory: AnalyticsActivityLog[];
  statLogs: { stat: string; amount: number; timestamp: string }[];
  systemQuests: { id: string; title: string; completed: boolean; expReward?: number }[];
  challenges: { id: string; title: string; completed: boolean; type?: string }[];
  achievements: { id: string; title: string; unlocked: boolean }[];
  categoryStreaks: { overall?: number; longestOverall?: number };
  workout: { historyEntries?: any[]; streakDays?: number; todayCompleted?: boolean };
  study: { sessions?: any[] };
  journal: { dateStr?: string; expGained?: number }[];
}

export interface CategoryBreakdown {
  category: string;
  total: number;
  completed: number;
  completionRate: number;
}

export interface TrendPoint {
  label: string;
  value: number;
}

export interface AnalyticsReport {
  period: ReportPeriod;
  generatedAt: string;
  rangeLabel: string;

  // Volume
  questsCompleted: number;
  questsMissed: number;
  totalTracked: number;
  completionRate: number;
  failureRate: number;

  // Progression
  xpEarned: number;
  xpPerDay: number;
  currentLevel: number;
  xpToNextLevel: number;
  levelProgressPercentage: number;
  activeDays: number;
  consistencyScore: number;

  // Streaks
  currentStreak: number;
  longestStreak: number;

  // Skill
  statGrowth: { stat: string; amount: number }[];
  topStat: { stat: string; amount: number } | null;
  neglectedStats: string[];

  // Behaviour
  categoryBreakdown: CategoryBreakdown[];
  strongestCategory: string | null;
  weakestCategory: string | null;
  xpTrend: TrendPoint[];
  topQuest: string | null;
  hardestQuest: string | null;

  // Forecasts (deterministic extrapolation from actual history)
  estimatedDaysToNextLevel: number | null;
  estimatedDaysToNextRank: number | null;

  // Narrative-free factual summary lines
  highlights: string[];
  warnings: string[];
  recommendations: string[];
}

function toDateStr(d: Date): string {
  return d.toISOString().split('T')[0];
}

function getTaskDate(task: AnalyticsTask): string | null {
  return task.completedAt || task.completionTimestamp || task.date || null;
}

function daysAgo(n: number): Date {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d;
}

function getRangeDays(period: ReportPeriod): number {
  if (period === 'day') return 1;
  if (period === 'week') return 7;
  return 30;
}

function rangeLabelFor(period: ReportPeriod): string {
  if (period === 'day') return toDateStr(new Date());
  if (period === 'week') return `Last 7 days (from ${toDateStr(daysAgo(6))})`;
  return `Last 30 days (from ${toDateStr(daysAgo(29))})`;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function roundPct(n: number): number {
  return Math.max(0, Math.min(100, Math.round(n)));
}

/**
 * Build the set of dates on which the hunter recorded any activity.
 * Uses completed tasks, activity logs and journal entries.
 */
function buildActiveDateSet(snapshot: AnalyticsSnapshot, fromDate: Date): Set<string> {
  const cutoff = fromDate.toISOString().split('T')[0];
  const dates = new Set<string>();

  snapshot.tasks.forEach(t => {
    if (!t.completed) return;
    const d = getTaskDate(t);
    if (d && d >= cutoff) dates.add(d);
  });

  snapshot.activityHistory.forEach(log => {
    const d = (log.timestamp || '').split('T')[0];
    if (d && d >= cutoff) dates.add(d);
  });

  snapshot.journal.forEach(j => {
    if (!j.dateStr) return;
    const d = j.dateStr.includes(',')
      ? new Date(j.dateStr.replace('Today, ', '')).toISOString().split('T')[0]
      : null;
    if (d && d >= cutoff) dates.add(d);
  });

  return dates;
}

/**
 * Compute a full evaluation report for the given period.
 * Read-only: never mutates the snapshot.
 */
export function buildAnalyticsReport(
  snapshot: AnalyticsSnapshot,
  period: ReportPeriod = 'week'
): AnalyticsReport {
  const rangeDays = getRangeDays(period);
  const fromDate = daysAgo(rangeDays - 1);
  const cutoff = fromDate.toISOString().split('T')[0];
  const todayStr = toDateStr(new Date());

  // ---- Quest volume in range -------------------------------------------
  const tasksInRange = snapshot.tasks.filter(t => {
    const d = getTaskDate(t);
    return d !== null && d >= cutoff;
  });

  const completedTasks = tasksInRange.filter(t => t.completed);
  const missedTasks = tasksInRange.filter(t => !t.completed);

  const questsCompleted = completedTasks.length;
  const questsMissed = missedTasks.length;
  const totalTracked = tasksInRange.length;

  const completionRate = totalTracked > 0 ? (questsCompleted / totalTracked) * 100 : 0;
  const failureRate = totalTracked > 0 ? (questsMissed / totalTracked) * 100 : 0;

  // ---- XP earned in range ----------------------------------------------
  const logsInRange = snapshot.activityHistory.filter(l => {
    const d = (l.timestamp || '').split('T')[0];
    return d >= cutoff;
  });

  const xpEarned = logsInRange.reduce((sum, l) => sum + (Number(l.xpChange) || 0), 0);
  const activeDates = buildActiveDateSet(snapshot, fromDate);
  const activeDays = activeDates.size;
  const xpPerDay = activeDays > 0 ? round1(xpEarned / activeDays) : 0;

  // ---- Level progress ---------------------------------------------------
  const currentLevel = snapshot.user.level || 1;
  const currentExp = snapshot.user.currentExp || 0;
  const xpToNextLevel = Math.max(0, (snapshot.user.maxExp || calculateXpRequired(currentLevel)) - currentExp);
  const levelProgressPercentage = roundPct(
    (currentExp / Math.max(1, snapshot.user.maxExp || calculateXpRequired(currentLevel))) * 100
  );

  // Consistency score: share of days in range with recorded activity.
  const consistencyScore = roundPct((activeDays / rangeDays) * 100);

  // ---- Streaks ----------------------------------------------------------
  const currentStreak = snapshot.categoryStreaks?.overall || 0;
  const longestStreak = snapshot.categoryStreaks?.longestOverall || currentStreak;

  // ---- Stat growth in range --------------------------------------------
  const growthMap = new Map<string, number>();
  snapshot.statLogs.forEach(log => {
    const d = (log.timestamp || '').split('T')[0];
    if (d < cutoff) return;
    growthMap.set(log.stat, (growthMap.get(log.stat) || 0) + log.amount);
  });

  const statGrowth = Array.from(growthMap.entries())
    .map(([stat, amount]) => ({ stat, amount }))
    .sort((a, b) => b.amount - a.amount);

  const topStat = statGrowth.length > 0 ? statGrowth[0] : null;

  const ALL_STATS = ['strength', 'agility', 'vitality', 'discipline', 'intelligence', 'focus'];
  const neglectedStats = ALL_STATS.filter(s => (growthMap.get(s) || 0) === 0);

  // ---- Category breakdown ----------------------------------------------
  const categoryMap = new Map<string, { total: number; completed: number }>();
  tasksInRange.forEach(t => {
    const key = (t.category || 'Uncategorised').trim() || 'Uncategorised';
    const entry = categoryMap.get(key) || { total: 0, completed: 0 };
    entry.total += 1;
    if (t.completed) entry.completed += 1;
    categoryMap.set(key, entry);
  });

  const categoryBreakdown: CategoryBreakdown[] = Array.from(categoryMap.entries())
    .map(([category, v]) => ({
      category,
      total: v.total,
      completed: v.completed,
      completionRate: v.total > 0 ? roundPct((v.completed / v.total) * 100) : 0,
    }))
    .sort((a, b) => b.completionRate - a.completionRate);

  const strongestCategory = categoryBreakdown.length > 0 ? categoryBreakdown[0].category : null;
  const weakestCategory =
    categoryBreakdown.length > 1 ? categoryBreakdown[categoryBreakdown.length - 1].category : null;

  // ---- XP trend per day -------------------------------------------------
  const xpByDay = new Map<string, number>();
  snapshot.activityHistory.forEach(log => {
    const d = (log.timestamp || '').split('T')[0];
    if (d < cutoff) return;
    xpByDay.set(d, (xpByDay.get(d) || 0) + (Number(log.xpChange) || 0));
  });

  const xpTrend: TrendPoint[] = [];
  for (let i = rangeDays - 1; i >= 0; i--) {
    const d = daysAgo(i);
    const key = toDateStr(d);
    xpTrend.push({
      label: key === todayStr ? 'Today' : d.toLocaleDateString('en-GB', { weekday: 'short' }),
      value: xpByDay.get(key) || 0,
    });
  }

  // ---- Personal bests ---------------------------------------------------
  const topQuest = completedTasks.reduce<{ title: string; exp: number } | null>((best, t) => {
    const exp = Number(t.exp) || 0;
    if (!best || exp > best.exp) return { title: t.title, exp };
    return best;
  }, null);

  const hardestQuest = completedTasks.reduce<AnalyticsTask | null>(
    (best, t) => {
      if (!t.difficulty) return best;
      const rank = { E: 1, D: 2, C: 3, B: 4, A: 5, S: 6 } as Record<string, number>;
      if (!best) return t;
      return (rank[t.difficulty] || 0) > (rank[best.difficulty || 'E'] || 0) ? t : best;
    },
    null
  );

  // ---- Forecasts --------------------------------------------------------
  // Linear extrapolation from observed XP. Explicitly null when there is not
  // enough history, rather than guessing a number.
  let estimatedDaysToNextLevel: number | null = null;
  if (xpPerDay > 0 && xpToNextLevel > 0) {
    estimatedDaysToNextLevel = Math.ceil(xpToNextLevel / xpPerDay);
  }

  let estimatedDaysToNextRank: number | null = null;
  const xpPerLevelAvg = currentLevel > 1 ? (snapshot.user.totalExp || 0) / currentLevel : 0;
  if (xpPerDay > 0 && xpPerLevelAvg > 0) {
    // Assume the next rank sits 10 levels away; a coarse, clearly-labelled estimate.
    estimatedDaysToNextRank = Math.ceil((xpPerLevelAvg * 10) / xpPerDay);
  }

  // ---- Highlights / warnings / recommendations --------------------------
  const highlights: string[] = [];
  const warnings: string[] = [];
  const recommendations: string[] = [];

  if (questsCompleted > 0) {
    highlights.push(`Completed ${questsCompleted} objective${questsCompleted === 1 ? '' : 's'} this period.`);
  }
  if (xpEarned > 0) {
    highlights.push(`Earned ${xpEarned.toLocaleString()} XP (${xpPerDay} XP per active day).`);
  }
  if (currentStreak > 1) {
    highlights.push(`Maintained a ${currentStreak}-day activity streak.`);
  }
  if (topQuest && topQuest.exp > 0) {
    highlights.push(`Highest single objective: "${topQuest.title}" (+${topQuest.exp} XP).`);
  }
  if (hardestQuest?.difficulty) {
    highlights.push(`Cleared a ${hardestQuest.difficulty}-Rank objective: "${hardestQuest.title}".`);
  }

  if (totalTracked === 0) {
    warnings.push('No objectives were tracked in this period, so rates are unavailable.');
  } else if (completionRate < 40) {
    warnings.push(
      `Only ${roundPct(completionRate)}% of tracked objectives were completed. The workload may exceed available time.`
    );
  }
  if (questFailedHard(missedTasks, todayStr)) {
    warnings.push('Objectives past their due date remain incomplete.');
  }
  if (neglectedStats.length >= 4) {
    warnings.push(
      `${neglectedStats.length} of 6 attributes received no growth this period: ${neglectedStats
        .map(capitalise)
        .join(', ')}.`
    );
  }
  if (consistencyScore < 40) {
    warnings.push(`Activity recorded on only ${activeDays} of ${rangeDays} days.`);
  }

  if (weakestCategory && strongestCategory && weakestCategory !== strongestCategory) {
    recommendations.push(
      `${capitalise(weakestCategory)} is your weakest category (${roundPct(
        categoryBreakdown[categoryBreakdown.length - 1].completionRate
      )}% completed). Consider reducing it to one objective per day.`
    );
  }
  if (neglectedStats.length > 0 && neglectedStats.length <= 2) {
    recommendations.push(
      `Neglected attributes: ${neglectedStats.map(capitalise).join(', ')}. Add one matching activity to rebalance.`
    );
  }
  if (completionRate >= 80 && consistencyScore >= 70) {
    recommendations.push(
      'Consistency is strong. Consider raising one objective per day rather than adding more.'
    );
  }
  if (completionRate < 50 && totalTracked > 0) {
    recommendations.push(
      'Reduce the number of active objectives. A shorter list you finish is worth more than a long list you abandon.'
    );
  }
  if (estimatedDaysToNextLevel !== null && estimatedDaysToNextLevel <= 0) {
    recommendations.unshift('You are on track to level up within this period.');
  }

  return {
    period,
    generatedAt: new Date().toISOString(),
    rangeLabel: rangeLabelFor(period),

    questsCompleted,
    questsMissed,
    totalTracked,
    completionRate: roundPct(completionRate),
    failureRate: roundPct(failureRate),

    xpEarned,
    xpPerDay,
    currentLevel,
    xpToNextLevel,
    levelProgressPercentage,
    activeDays,
    consistencyScore,

    currentStreak,
    longestStreak,

    statGrowth,
    topStat,
    neglectedStats,

    categoryBreakdown,
    strongestCategory,
    weakestCategory,
    xpTrend,
    topQuest: topQuest?.title ?? null,
    hardestQuest: hardestQuest?.title ?? null,

    estimatedDaysToNextLevel,
    estimatedDaysToNextRank,

    highlights,
    warnings,
    recommendations,
  };
}

function questFailedHard(missed: AnalyticsTask[], todayStr: string): boolean {
  return missed.some(t => (t.date || '') < todayStr);
}

function capitalise(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Compare the current period against the previous one for the same length. */
export interface PeriodComparison {
  completionRateDelta: number | null;
  xpDelta: number | null;
  questsCompletedDelta: number | null;
  activeDaysDelta: number | null;
}

export function compareWithPreviousPeriod(
  snapshot: AnalyticsSnapshot,
  period: ReportPeriod
): PeriodComparison {
  const rangeDays = getRangeDays(period);
  const currentFrom = toDateStr(daysAgo(rangeDays - 1));
  const previousFrom = toDateStr(daysAgo(rangeDays * 2 - 1));

  const inRange = (from: string, to: string) =>
    snapshot.activityHistory.filter(l => {
      const d = (l.timestamp || '').split('T')[0];
      return d >= from && d < to;
    });

  const currentLogs = inRange(currentFrom, '9999-12-31');
  const previousLogs = inRange(previousFrom, currentFrom);

  const sumXp = (logs: AnalyticsActivityLog[]) =>
    logs.reduce((s, l) => s + (Number(l.xpChange) || 0), 0);

  const currentActive = buildActiveDateSet(snapshot, daysAgo(rangeDays - 1)).size;
  const previousActive = buildActiveDateSet(snapshot, daysAgo(rangeDays * 2 - 1)).size;

  const countCompleted = (from: string, to: string) =>
    snapshot.tasks.filter(t => {
      if (!t.completed) return false;
      const d = getTaskDate(t);
      return d !== null && d >= from && d < to;
    }).length;

  const currentCompleted = countCompleted(currentFrom, '9999-12-31');
  const previousCompleted = countCompleted(previousFrom, currentFrom);

  const currentXp = sumXp(currentLogs);
  const previousXp = sumXp(previousLogs);

  return {
    completionRateDelta: null,
    xpDelta: previousXp > 0 ? currentXp - previousXp : null,
    questsCompletedDelta: previousCompleted > 0 ? currentCompleted - previousCompleted : null,
    activeDaysDelta: previousActive > 0 ? currentActive - previousActive : null,
  };
}

/** Estimate achievement completion as a simple ratio of unlocked to total. */
export function getAchievementForecast(snapshot: AnalyticsSnapshot): {
  unlocked: number;
  total: number;
  percentage: number;
} {
  const total = snapshot.achievements?.length || 0;
  const unlocked = (snapshot.achievements || []).filter(a => a.unlocked).length;
  return {
    unlocked,
    total,
    percentage: total > 0 ? roundPct((unlocked / total) * 100) : 0,
  };
}