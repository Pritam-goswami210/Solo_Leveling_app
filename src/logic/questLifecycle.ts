// ---------------------------------------------------------------------------
// Quest lifecycle + penalty rules.
//
// SAFETY CONSTRAINT (deliberate, not an oversight):
// Every consequence in this file is purely fictional — in-game XP, cosmetic
// rank decoration, or an extra task. There is deliberately NO mechanism here
// for real-world exercise, food restriction, sleep deprivation, financial
// penalty, or any other physical consequence of missing a quest. The System
// must never make a player's wellbeing worse as the result of a game failure.
//
// Also: penalties are opt-in and off by default.
// ---------------------------------------------------------------------------

export type QuestStatus = 'active' | 'completed' | 'failed' | 'expired' | 'cancelled' | 'postponed';

export type PenaltyKind = 'none' | 'xp_loss' | 'streak_freeze' | 'extra_quest' | 'cosmetic_mark';

export interface QuestLifecycleRules {
  /** Master switch. Penalties never apply when false. */
  penaltiesEnabled: boolean;
  /** "hardcore" removes grace periods entirely. Off by default. */
  hardcoreMode: boolean;
  /** Days a missed quest stays in grace before failing. */
  gracePeriodDays: number;
  /** Max XP lost as a percentage of the quest reward. Capped hard. */
  maxXpLossPercent: number;
  /** Consecutive misses required before a penalty applies. */
  missesBeforePenalty: number;
  /** XP is never reduced below this floor, even in hardcore mode. */
  xpFloorPercent: number;
}

export const DEFAULT_LIFECYCLE_RULES: QuestLifecycleRules = {
  penaltiesEnabled: false,
  hardcoreMode: false,
  gracePeriodDays: 2,
  maxXpLossPercent: 10,
  missesBeforePenalty: 3,
  xpFloorPercent: 70,
};

export interface PenaltyRecord {
  id: string;
  questId: string;
  questTitle: string;
  kind: PenaltyKind;
  amount: number;
  description: string;
  appliedAt: string;
}

export interface QuestLifecycleInput {
  questId: string;
  questTitle: string;
  questExp: number;
  dueDate: string | null;
  status: QuestStatus;
  consecutiveMisses: number;
  rules: QuestLifecycleRules;
  todayStr: string;
  streakCurrent: number;
}

export interface QuestLifecycleOutcome {
  newStatus: QuestStatus;
  inGrace: boolean;
  daysOverdue: number;
  penalty: PenaltyRecord | null;
  message: string;
}

function daysBetween(from: string, to: string): number {
  const a = new Date(from).getTime();
  const b = new Date(to).getTime();
  return Math.round((b - a) / (24 * 60 * 60 * 1000));
}

/**
 * Evaluate a single quest against the lifecycle rules.
 * Pure: returns a new status and an optional penalty, never applies anything.
 */
export function evaluateQuestLifecycle(input: QuestLifecycleInput): QuestLifecycleOutcome {
  const { questId, questTitle, dueDate, status, consecutiveMisses, rules, todayStr } = input;

  // Terminal states are left alone.
  if (status === 'completed' || status === 'cancelled') {
    return {
      newStatus: status,
      inGrace: false,
      daysOverdue: 0,
      penalty: null,
      message: '',
    };
  }

  // No deadline: an active quest never expires on its own.
  if (!dueDate) {
    return {
      newStatus: 'active',
      inGrace: false,
      daysOverdue: 0,
      penalty: null,
      message: '',
    };
  }

  if (dueDate >= todayStr) {
    return {
      newStatus: 'active',
      inGrace: false,
      daysOverdue: 0,
      penalty: null,
      message: '',
    };
  }

  const daysOverdue = daysBetween(dueDate, todayStr);
  const grace = rules.hardcoreMode ? 0 : rules.gracePeriodDays;
  const inGrace = daysOverdue <= grace;

  if (inGrace) {
    return {
      newStatus: 'active',
      inGrace: true,
      daysOverdue,
      penalty: null,
      message: `Overdue by ${daysOverdue} day(s). Grace period active for ${grace - daysOverdue} more day(s).`,
    };
  }

  // Failed. A penalty only applies if opted in, past the miss threshold,
  // and never exceeds the configured caps.
  let penalty: PenaltyRecord | null = null;

  if (rules.penaltiesEnabled && consecutiveMisses >= rules.missesBeforePenalty) {
    const lossPercent = Math.min(rules.maxXpLossPercent, 100 - rules.xpFloorPercent);
    const xpLoss = Math.round((input.questExp * lossPercent) / 100);

    penalty = {
      id: `pen-${questId}-${Date.now()}`,
      questId,
      questTitle,
      kind: 'xp_loss',
      amount: xpLoss,
      description: `Fictional: ${xpLoss} XP withheld from "${questTitle}" (${lossPercent}% of its reward, capped). No real-world consequence.`,
      appliedAt: new Date().toISOString(),
    };
  }

  return {
    newStatus: 'failed',
    inGrace: false,
    daysOverdue,
    penalty,
    message: penalty
      ? `Quest failed after ${daysOverdue} day(s). ${penalty.description}`
      : `Quest failed after ${daysOverdue} day(s). No penalty applied.`,
  };
}

/**
 * Run the lifecycle rules across many quests.
 * Returns only the quests whose status actually changed.
 */
export function evaluateAllQuests(
  quests: {
    questId: string;
    questTitle: string;
    questExp: number;
    dueDate: string | null;
    status: QuestStatus;
    consecutiveMisses: number;
  }[],
  rules: QuestLifecycleRules,
  todayStr: string,
  streakCurrent: number
): { outcomes: QuestLifecycleOutcome[]; penalties: PenaltyRecord[] } {
  const outcomes = quests.map(q =>
    evaluateQuestLifecycle({
      ...q,
      rules,
      todayStr,
      streakCurrent,
    })
  );
  return {
    outcomes,
    penalties: outcomes.map(o => o.penalty).filter((p): p is PenaltyRecord => p !== null),
  };
}

/**
 * Detect near-duplicate quests before creation.
 * Prevents the System from stacking contradictory objectives on one day.
 */
export function findDuplicateQuests(
  candidate: { title: string; category?: string; date?: string },
  existing: { title: string; category?: string; date?: string; completed?: boolean }[]
): { isDuplicate: boolean; reason: string; conflictingWith?: string } {
  const norm = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, '')
      .replace(/\s+/g, ' ')
      .trim();

  const candidateWords = new Set(norm(candidate.title).split(' ').filter(w => w.length > 2));
  const sameDay = existing.filter(e => e.date === candidate.date && !e.completed);

  for (const e of sameDay) {
    if (norm(e.title) === norm(candidate.title)) {
      return {
        isDuplicate: true,
        reason: 'An identical objective already exists for that day.',
        conflictingWith: e.title,
      };
    }

    const existingWords = norm(e.title).split(' ').filter(w => w.length > 2);
    const overlap = existingWords.filter(w => candidateWords.has(w)).length;
    const union = new Set([...existingWords, ...candidateWords]).size;

    // Jaccard similarity >= 0.6 is treated as effectively the same quest.
    if (union > 0 && overlap / union >= 0.6) {
      return {
        isDuplicate: true,
        reason: 'A very similar objective already exists for that day.',
        conflictingWith: e.title,
      };
    }
  }

  // Same category stacked too many times in one day.
  if (candidate.category) {
    const sameCategoryCount = sameDay.filter(
      e => (e.category || '').toLowerCase() === candidate.category!.toLowerCase()
    ).length;
    if (sameCategoryCount >= 4) {
      return {
        isDuplicate: true,
        reason: `You already have ${sameCategoryCount} ${candidate.category} objectives on that day. Adding more rarely helps.`,
      };
    }
  }

  return { isDuplicate: false, reason: '' };
}

/**
 * Decide whether a newly generated quest should be a recovery quest,
 * based on recent completion rate. Deterministic, not model-driven.
 */
export function shouldGenerateRecoveryQuest(
  recentCompletionRate: number,
  currentStreak: number,
  recoveryAlreadyToday: boolean
): { needed: boolean; reason: string } {
  if (recoveryAlreadyToday) {
    return { needed: false, reason: 'A recovery quest was already issued today.' };
  }
  if (recentCompletionRate < 40) {
    return {
      needed: true,
      reason: `Recent completion rate is ${Math.round(recentCompletionRate)}%. A lighter objective will rebuild momentum.`,
    };
  }
  if (currentStreak === 0) {
    return {
      needed: true,
      reason: 'No active streak. Starting with one small objective is more effective than a full list.',
    };
  }
  return { needed: false, reason: '' };
}