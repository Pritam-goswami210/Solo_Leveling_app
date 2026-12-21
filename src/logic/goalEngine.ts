import { Goal, GoalMilestone } from '../types/system';

// ---------------------------------------------------------------------------
// Long-term goal engine.
//
// Turns a flat goal counter into a milestone plan with honest pacing.
// Everything is deterministic maths over the goal itself. Nothing is invented
// about the player's real-world ability or schedule.
// ---------------------------------------------------------------------------

export interface GoalPacing {
  goalId: string;
  /** 0-100 */
  progressPercentage: number;
  daysRemaining: number | null;
  /** Units per day required to finish on time. */
  requiredPacePerDay: number | null;
  /** Units per day actually achieved so far. */
  actualPacePerDay: number;
  /** 'ahead' | 'on_track' | 'behind' | 'at_risk' | 'unknown' */
  status: 'ahead' | 'on_track' | 'behind' | 'at_risk' | 'unknown';
  explanation: string;
}

export interface GoalConflict {
  goalId: string;
  otherGoalId: string;
  type: 'overloaded' | 'deadline_clash' | 'category_collision';
  severity: 'warning' | 'high';
  message: string;
}

export interface SupportingQuestSuggestion {
  goalId: string;
  milestoneId: string | null;
  title: string;
  description: string;
  category: string;
  difficulty: 'E' | 'D' | 'C' | 'B' | 'A';
  exp: number;
  attribute: string;
}

export const DEFAULT_MILESTONE_STEPS = 4;

function toDateStr(d: Date): string {
  return d.toISOString().split('T')[0];
}

function daysBetween(from: string, to: string): number {
  const a = new Date(from).getTime();
  const b = new Date(to).getTime();
  return Math.round((b - a) / (24 * 60 * 60 * 1000));
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

/**
 * Break a goal into an even number of ordered milestones.
 * Pure: returns new milestone objects, does not mutate the goal.
 */
export function generateMilestones(goal: Goal, steps = DEFAULT_MILESTONE_STEPS): GoalMilestone[] {
  const stepCount = Math.max(1, steps);
  const perStep = Math.max(1, Math.floor(goal.target / stepCount));
  const milestones: GoalMilestone[] = [];

  for (let i = 0; i < stepCount; i++) {
    // Give any remainder to the final milestone so the total always matches.
    const target = i === stepCount - 1 ? goal.target - perStep * (stepCount - 1) : perStep;
    milestones.push({
      id: `${goal.id}-ms-${i + 1}`,
      title: `${goal.title} — Stage ${i + 1}`,
      target: Math.max(1, target),
      current: 0,
      completed: false,
      xpReward: 50,
    });
  }

  return milestones;
}

/**
 * Calculate whether a goal is ahead, behind or at risk.
 * Returns 'unknown' when there is not enough information to judge.
 */
export function calculateGoalPacing(goal: Goal, todayStr = toDateStr(new Date())): GoalPacing {
  const endDate = goal.endDate || goal.deadline;
  const progressPercentage =
    goal.target > 0 ? Math.min(100, Math.max(0, Math.round((goal.current / goal.target) * 100))) : 0;

  // No deadline: we can report progress but not pace.
  if (!endDate) {
    return {
      goalId: goal.id,
      progressPercentage,
      daysRemaining: null,
      requiredPacePerDay: null,
      actualPacePerDay: 0,
      status: 'unknown',
      explanation: `${progressPercentage}% complete. No deadline set, so pacing cannot be measured.`,
    };
  }

  const startDate = goal.startDate || goal.deadline || endDate;
  const totalDays = Math.max(1, daysBetween(startDate, endDate));
  const daysRemaining = daysBetween(todayStr, endDate);
  const daysElapsed = Math.max(1, Math.min(totalDays, totalDays - daysRemaining));

  const requiredPacePerDay = round1((goal.target - goal.current) / Math.max(0, daysRemaining));
  const actualPacePerDay = round1(goal.current / daysElapsed);

  if (goal.completed) {
    return {
      goalId: goal.id,
      progressPercentage: 100,
      daysRemaining: daysRemaining,
      requiredPacePerDay: 0,
      actualPacePerDay,
      status: 'ahead',
      explanation: 'Goal completed.',
    };
  }

  if (daysRemaining < 0) {
    return {
      goalId: goal.id,
      progressPercentage,
      daysRemaining,
      requiredPacePerDay: requiredPacePerDay,
      actualPacePerDay,
      status: 'at_risk',
      explanation: `Deadline passed ${Math.abs(daysRemaining)} day(s) ago at ${progressPercentage}%. Adjust or close the goal.`,
    };
  }

  let status: GoalPacing['status'];
  let explanation: string;

  if (daysRemaining === 0) {
    status = progressPercentage >= 100 ? 'ahead' : 'at_risk';
    explanation =
      status === 'ahead'
        ? 'Deadline is today and the goal is complete.'
        : `Deadline is today and the goal is at ${progressPercentage}%.`;
  } else if (actualPacePerDay >= requiredPacePerDay * 1.15) {
    status = 'ahead';
    explanation = `Ahead of pace: ${actualPacePerDay}/day against ${requiredPacePerDay}/day needed.`;
  } else if (actualPacePerDay >= requiredPacePerDay * 0.85) {
    status = 'on_track';
    explanation = `On track at ${actualPacePerDay}/day, needing ${requiredPacePerDay}/day.`;
  } else if (daysRemaining <= 14) {
    status = 'at_risk';
    explanation = `Behind pace with ${daysRemaining} day(s) left. Needs ${requiredPacePerDay}/day but is running at ${actualPacePerDay}/day.`;
  } else {
    status = 'behind';
    explanation = `Behind pace, but ${daysRemaining} day(s) remain to recover. Needs ${requiredPacePerDay}/day.`;
  }

  return {
    goalId: goal.id,
    progressPercentage,
    daysRemaining,
    requiredPacePerDay,
    actualPacePerDay,
    status,
    explanation,
  };
}

/**
 * Detect goals that compete with each other: overlapping deadlines, duplicate
 * categories, or simply too many active goals to execute at once.
 */
export function detectGoalConflicts(goals: Goal[], todayStr = toDateStr(new Date())): GoalConflict[] {
  const conflicts: GoalConflict[] = [];
  const active = goals.filter(g => !g.completed && !g.archivedAt && !g.paused);

  // 1. Too many active goals.
  if (active.length > 3) {
    for (const g of active) {
      conflicts.push({
        goalId: g.id,
        otherGoalId: '',
        type: 'overloaded',
        severity: active.length > 5 ? 'high' : 'warning',
        message: `You have ${active.length} active goals. Two or three at a time finish far more often than five or six.`,
      });
    }
  }

  // 2. Deadlines colliding inside a 7-day window.
  for (let i = 0; i < active.length; i++) {
    for (let j = i + 1; j < active.length; j++) {
      const a = active[i];
      const b = active[j];
      const aEnd = a.endDate || a.deadline;
      const bEnd = b.endDate || b.deadline;
      if (!aEnd || !bEnd) continue;

      const gap = Math.abs(daysBetween(aEnd, bEnd));
      if (gap <= 7) {
        [a, b].forEach(g => {
          conflicts.push({
            goalId: g.id,
            otherGoalId: g.id === a.id ? b.id : a.id,
            type: 'deadline_clash',
            severity: gap <= 2 ? 'high' : 'warning',
            message: `Two goals are due within ${gap} day(s) of each other. Stagger the deadlines or reduce scope.`,
          });
        });
      }
    }
  }

  // 3. Many goals competing for the same category on the same day is fine,
  //    but several identical categories dilutes attention.
  const byCategory = new Map<string, Goal[]>();
  active.forEach(g => {
    const key = (g.category || 'General').trim() || 'General';
    byCategory.set(key, [...(byCategory.get(key) || []), g]);
  });
  byCategory.forEach((list, category) => {
    if (list.length < 3) return;
    list.forEach(g => {
      conflicts.push({
        goalId: g.id,
        otherGoalId: '',
        type: 'category_collision',
        severity: 'warning',
        message: `${list.length} active goals all target ${category}. Consider merging or sequencing them.`,
      });
    });
  });

  // Deduplicate: one entry per (goalId, type).
  const seen = new Set<string>();
  return conflicts.filter(c => {
    const key = `${c.goalId}:${c.type}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/**
 * Estimate the remaining workload for a goal from its milestone state.
 */
export function estimateRemainingWork(goal: Goal): {
  unitsRemaining: number;
  milestonesRemaining: number;
  nextMilestone: GoalMilestone | null;
} {
  const unitsRemaining = Math.max(0, goal.target - goal.current);
  const milestones = goal.milestones || [];
  const remainingMilestones = milestones.filter(m => !m.completed);
  return {
    unitsRemaining,
    milestonesRemaining: remainingMilestones.length,
    nextMilestone: remainingMilestones[0] || null,
  };
}

/**
 * Suggest concrete supporting quests for the next unfinished milestone.
 * These are recommendations for the hunter to accept, not auto-created tasks.
 */
export function suggestSupportingQuests(
  goal: Goal,
  pacing: GoalPacing,
  level: number
): SupportingQuestSuggestion[] {
  const work = estimateRemainingWork(goal);
  const milestone = work.nextMilestone;

  // Scale suggestion size with the hunter's current level.
  const sizeMultiplier = level < 5 ? 0.6 : level < 15 ? 1 : level < 30 ? 1.4 : 1.8;
  const milestoneGap = milestone ? Math.max(1, milestone.target - milestone.current) : work.unitsRemaining;
  const sessionTarget = Math.max(1, Math.round(milestoneGap * 0.4 * sizeMultiplier));

  const difficulty: SupportingQuestSuggestion['difficulty'] =
    level < 5 ? 'D' : level < 12 ? 'C' : level < 25 ? 'B' : 'A';

  const suggestions: SupportingQuestSuggestion[] = [
    {
      goalId: goal.id,
      milestoneId: milestone?.id || null,
      title: `Advance "${goal.title}" by ${sessionTarget}`,
      description: `One focused session moving the goal forward by ${sessionTarget} unit(s). ${
        pacing.status === 'at_risk'
          ? 'This goal is behind pace, so a shorter, more frequent session works better than one long push.'
          : 'Consistent small sessions beat occasional long ones.'
      }`,
      category: goal.category || 'Personal',
      difficulty,
      exp: 40 + sessionTarget * 2,
      attribute: goal.attribute || 'discipline',
    },
  ];

  if (pacing.daysRemaining !== null && pacing.daysRemaining > 0) {
    const perDay = Math.max(1, Math.round(milestoneGap / pacing.daysRemaining));
    if (perDay < milestoneGap) {
      suggestions.push({
        goalId: goal.id,
        milestoneId: milestone?.id || null,
        title: `Daily ${perDay} on "${goal.title}"`,
        description: `Spread across ${pacing.daysRemaining} remaining day(s), roughly ${perDay} unit(s) per day finishes this on time.`,
        category: goal.category || 'Personal',
        difficulty: difficulty === 'A' ? 'B' : difficulty,
        exp: 25 + perDay * 2,
        attribute: goal.attribute || 'discipline',
      });
    }
  }

  return suggestions;
}

/**
 * Apply a unit of progress to a goal, rolling it into milestones in order.
 * Pure: returns a new goal array. XP rewards are reported, not granted here.
 */
export function applyGoalProgress(
  goals: Goal[],
  goalId: string,
  units: number,
  todayStr = toDateStr(new Date())
): { goals: Goal[]; milestonesCompleted: GoalMilestone[]; goalCompleted: boolean } {
  const milestonesCompleted: GoalMilestone[] = [];
  let goalCompleted = false;

  const next = goals.map(g => {
    if (g.id !== goalId) return g;
    if (g.completed) return g;

    let current = g.current + units;
    const target = g.target;

    // Roll progress into milestones in order.
    let milestones = g.milestones ? g.milestones.map(m => ({ ...m })) : undefined;
    if (milestones) {
      for (const m of milestones) {
        if (m.completed) continue;
        if (current <= 0) break;
        const room = m.target - m.current;
        if (current >= room) {
          m.current = m.target;
          m.completed = true;
          m.completedAt = todayStr;
          milestonesCompleted.push(m);
          current -= room;
        } else {
          m.current += current;
          current = 0;
        }
      }
    }

    const bounded = Math.min(target, g.current + units);
    const nowComplete = bounded >= target && !g.completed;
    if (nowComplete) goalCompleted = true;

    return {
      ...g,
      current: bounded,
      completed: nowComplete || g.completed,
      milestones,
    };
  });

  return { goals: next, milestonesCompleted, goalCompleted };
}

/** Public goal dashboard summary used by the assistant and the goals screen. */
export function getGoalOverview(goals: Goal[], level = 1, todayStr = toDateStr(new Date())) {
  const active = goals.filter(g => !g.completed && !g.archivedAt && !g.paused);
  const pacing = goals.map(g => calculateGoalPacing(g, todayStr));
  const conflicts = detectGoalConflicts(goals, todayStr);

  const nextActions = active.slice(0, 3).map((g, i) => {
    const p = pacing.find(pp => pp.goalId === g.id);
    return suggestSupportingQuests(g, p || calculateGoalPacing(g, todayStr), level)[0]?.title || g.title;
  });

  return {
    activeCount: active.length,
    completedCount: goals.filter(g => g.completed).length,
    totalCount: goals.length,
    pacing,
    conflicts,
    nextActions,
  };
}