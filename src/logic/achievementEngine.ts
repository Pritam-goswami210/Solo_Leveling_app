// ---------------------------------------------------------------------------
// Achievement engine.
//
// The AI can suggest achievement *definitions*, but the unlock check here is
// deterministic maths over real saved state. Nothing unlocks on the model's
// say-so alone.
// ---------------------------------------------------------------------------

export type AchievementMetric =
  | 'totalExp'
  | 'level'
  | 'tasksCompleted'
  | 'streak'
  | 'longestStreak'
  | 'workouts'
  | 'studyMinutes'
  | 'journalEntries'
  | 'pagesRead'
  | 'hydrationDays'
  | 'goalsCompleted'
  | 'dungeonsCleared'
  | 'skillsUnlocked'
  | 'skillMasteryCount'
  | 'perfectWeek';

export type AchievementRarity = 'Common' | 'Rare' | 'Epic' | 'Legendary' | 'Hidden';

export interface AchievementDefinition {
  id: string;
  title: string;
  description: string;
  icon: string;
  metric: AchievementMetric;
  threshold: number;
  rarity: AchievementRarity;
  expReward: number;
  /** Hidden achievements are not shown until unlocked. */
  hidden?: boolean;
  /** Optional title granted on unlock. */
  grantsTitle?: string;
}

export interface AchievementContext {
  totalExp: number;
  level: number;
  tasksCompleted: number;
  streak: number;
  longestStreak: number;
  workouts: number;
  studyMinutes: number;
  journalEntries: number;
  pagesRead: number;
  hydrationDays: number;
  goalsCompleted: number;
  dungeonsCleared: number;
  skillsUnlocked: number;
  skillMasteryCount: number;
  /** True if every objective due in the last 7 days was completed. */
  perfectWeek: boolean;
}

export interface AchievementView extends AchievementDefinition {
  current: number;
  percentage: number;
  unlocked: boolean;
  unlockedAt?: string;
}

/** Definitions are data, not code, so they can be tuned without a rebuild. */
export const ACHIEVEMENT_DEFINITIONS: AchievementDefinition[] = [
  // Common
  { id: 'ach-first-step', title: 'First Step', description: 'Complete your first objective.', icon: 'footprints', metric: 'tasksCompleted', threshold: 1, rarity: 'Common', expReward: 50 },
  { id: 'ach-ten-objectives', title: 'Momentum', description: 'Complete 10 objectives.', icon: 'check-square', metric: 'tasksCompleted', threshold: 10, rarity: 'Common', expReward: 100 },
  { id: 'ach-fifty-objectives', title: 'Operator', description: 'Complete 50 objectives.', icon: 'target', metric: 'tasksCompleted', threshold: 50, rarity: 'Rare', expReward: 250 },
  { id: 'ach-hundred-objectives', title: 'Unstoppable', description: 'Complete 100 objectives.', icon: 'flame', metric: 'tasksCompleted', threshold: 100, rarity: 'Epic', expReward: 600 },

  // Streaks
  { id: 'ach-streak-3', title: 'Spark', description: 'Reach a 3-day streak.', icon: 'zap', metric: 'streak', threshold: 3, rarity: 'Common', expReward: 75 },
  { id: 'ach-streak-7', title: 'Week of Iron', description: 'Reach a 7-day streak.', icon: 'shield', metric: 'streak', threshold: 7, rarity: 'Rare', expReward: 200 },
  { id: 'ach-streak-30', title: 'Unbroken', description: 'Reach a 30-day streak.', icon: 'lock', metric: 'streak', threshold: 30, rarity: 'Epic', expReward: 750, grantsTitle: 'Unbroken' },
  { id: 'ach-streak-100', title: 'Century Chain', description: 'Reach a 100-day streak.', icon: 'crown', metric: 'streak', threshold: 100, rarity: 'Legendary', expReward: 2000, grantsTitle: 'Centurion' },

  // Study / mind
  { id: 'ach-study-10h', title: 'Scholar', description: 'Log 600 minutes of focused study.', icon: 'book-open', metric: 'studyMinutes', threshold: 600, rarity: 'Rare', expReward: 250 },
  { id: 'ach-pages-1000', title: 'Reader', description: 'Log 1,000 pages read.', icon: 'book', metric: 'pagesRead', threshold: 1000, rarity: 'Rare', expReward: 250 },
  { id: 'ach-journal-30', title: 'Reflector', description: 'Write 30 journal entries.', icon: 'pen-tool', metric: 'journalEntries', threshold: 30, rarity: 'Rare', expReward: 200 },

  // Physical
  { id: 'ach-workouts-10', title: 'Iron Body', description: 'Complete 10 logged workouts.', icon: 'dumbbell', metric: 'workouts', threshold: 10, rarity: 'Common', expReward: 150 },
  { id: 'ach-workouts-50', title: 'Forged', description: 'Complete 50 logged workouts.', icon: 'swords', metric: 'workouts', threshold: 50, rarity: 'Epic', expReward: 600 },
  { id: 'ach-hydration-5', title: 'Hydration Lord', description: 'Hit your hydration goal 5 days.', icon: 'droplet', metric: 'hydrationDays', threshold: 5, rarity: 'Common', expReward: 100 },

  // Progression
  { id: 'ach-level-5', title: 'Awakened', description: 'Reach Level 5.', icon: 'star', metric: 'level', threshold: 5, rarity: 'Common', expReward: 150 },
  { id: 'ach-level-10', title: 'Ascendant', description: 'Reach Level 10.', icon: 'star', metric: 'level', threshold: 10, rarity: 'Rare', expReward: 400 },
  { id: 'ach-level-25', title: 'Sovereign', description: 'Reach Level 25.', icon: 'crown', metric: 'level', threshold: 25, rarity: 'Epic', expReward: 1200, grantsTitle: 'Sovereign' },
  { id: 'ach-exp-10k', title: 'Ten Thousand', description: 'Earn 10,000 total XP.', icon: 'trending-up', metric: 'totalExp', threshold: 10000, rarity: 'Epic', expReward: 500 },
  { id: 'ach-exp-100k', title: 'Accumulator', description: 'Earn 100,000 total XP.', icon: 'trending-up', metric: 'totalExp', threshold: 100000, rarity: 'Legendary', expReward: 2500, grantsTitle: 'The Accumulator' },

  // Goals, dungeons, skills
  { id: 'ach-goal-1', title: 'Objective Set', description: 'Complete a long-term goal.', icon: 'target', metric: 'goalsCompleted', threshold: 1, rarity: 'Common', expReward: 150 },
  { id: 'ach-goal-5', title: 'Architect', description: 'Complete 5 long-term goals.', icon: 'layers', metric: 'goalsCompleted', threshold: 5, rarity: 'Epic', expReward: 500 },
  { id: 'ach-dungeon-1', title: 'Gate Breaker', description: 'Clear your first dungeon gate.', icon: 'skull', metric: 'dungeonsCleared', threshold: 1, rarity: 'Rare', expReward: 300 },
  { id: 'ach-dungeon-5', title: 'Gate Walker', description: 'Clear 5 dungeon gates.', icon: 'skull', metric: 'dungeonsCleared', threshold: 5, rarity: 'Legendary', expReward: 1500 },
  { id: 'ach-skill-3', title: 'Specialist', description: 'Unlock 3 skills.', icon: 'brain', metric: 'skillsUnlocked', threshold: 3, rarity: 'Common', expReward: 120 },
  { id: 'ach-skill-8', title: 'Polymath', description: 'Unlock 8 skills.', icon: 'brain', metric: 'skillsUnlocked', threshold: 8, rarity: 'Epic', expReward: 500 },
  { id: 'ach-skill-master', title: 'Mastery', description: 'Master 3 skills completely.', icon: 'award', metric: 'skillMasteryCount', threshold: 3, rarity: 'Legendary', expReward: 1500, grantsTitle: 'Master of Many' },

  // Hidden
  { id: 'ach-hidden-night-owl', title: 'Night Protocol', description: 'Complete objectives after 22:00.', icon: 'moon', metric: 'tasksCompleted', threshold: 1, rarity: 'Hidden', expReward: 200, hidden: true },
  { id: 'ach-hidden-perfect-week', title: 'Flawless Week', description: 'Complete every objective due across a full week.', icon: 'sparkles', metric: 'perfectWeek', threshold: 1, rarity: 'Hidden', expReward: 800, hidden: true, grantsTitle: 'Flawless' },
  { id: 'ach-hidden-comeback', title: 'Return of the Fallen', description: 'Break a 7+ day streak, then rebuild to 7 days again.', icon: 'rotate-ccw', metric: 'streak', threshold: 7, rarity: 'Hidden', expReward: 500, hidden: true },
];

export const RARITY_COLORS: Record<AchievementRarity, { text: string; bg: string; border: string }> = {
  Common: { text: 'text-slate-300', bg: 'bg-slate-900/60', border: 'border-slate-700' },
  Rare: { text: 'text-cyan-300', bg: 'bg-cyan-950/40', border: 'border-cyan-500/30' },
  Epic: { text: 'text-purple-300', bg: 'bg-purple-950/40', border: 'border-purple-500/30' },
  Legendary: { text: 'text-amber-300', bg: 'bg-amber-950/40', border: 'border-amber-500/40' },
  Hidden: { text: 'text-slate-500', bg: 'bg-slate-900/40', border: 'border-slate-800' },
};

function getMetricValue(metric: AchievementMetric, ctx: AchievementContext): number {
  switch (metric) {
    case 'totalExp': return ctx.totalExp || 0;
    case 'level': return ctx.level || 0;
    case 'tasksCompleted': return ctx.tasksCompleted || 0;
    case 'streak': return ctx.streak || 0;
    case 'longestStreak': return ctx.longestStreak || 0;
    case 'workouts': return ctx.workouts || 0;
    case 'studyMinutes': return ctx.studyMinutes || 0;
    case 'journalEntries': return ctx.journalEntries || 0;
    case 'pagesRead': return ctx.pagesRead || 0;
    case 'hydrationDays': return ctx.hydrationDays || 0;
    case 'goalsCompleted': return ctx.goalsCompleted || 0;
    case 'dungeonsCleared': return ctx.dungeonsCleared || 0;
    case 'skillsUnlocked': return ctx.skillsUnlocked || 0;
    case 'skillMasteryCount': return ctx.skillMasteryCount || 0;
    case 'perfectWeek': return ctx.perfectWeek ? 1 : 0;
    default: return 0;
  }
}

/**
 * Evaluate all achievement definitions against real state.
 * Returns progress for every achievement, including locked and hidden ones.
 */
export function evaluateAchievements(
  ctx: AchievementContext,
  unlockedIds: string[],
  unlockDates: Record<string, string>
): AchievementView[] {
  const unlockedSet = new Set(unlockedIds);

  return ACHIEVEMENT_DEFINITIONS.map(def => {
    const current = Math.max(0, getMetricValue(def.metric, ctx));
    const unlocked = unlockedSet.has(def.id) || current >= def.threshold;

    return {
      ...def,
      current: Math.min(current, def.threshold),
      percentage: Math.min(100, Math.round((current / Math.max(1, def.threshold)) * 100)),
      unlocked,
      unlockedAt: unlocked ? unlockDates[def.id] : undefined,
    };
  });
}

/** Achievements that just became satisfied and are not yet recorded as unlocked. */
export function findNewlyUnlocked(
  views: AchievementView[],
  alreadyUnlockedIds: string[]
): AchievementDefinition[] {
  const already = new Set(alreadyUnlockedIds);
  return views
    .filter(v => v.unlocked && !already.has(v.id))
    .map(v => ({
      id: v.id,
      title: v.title,
      description: v.description,
      icon: v.icon,
      metric: v.metric,
      threshold: v.threshold,
      rarity: v.rarity,
      expReward: v.expReward,
      hidden: v.hidden,
      grantsTitle: v.grantsTitle,
    }));
}

/** Filter helpers for the gallery view. */
export function filterAchievements(
  views: AchievementView[],
  filter: 'all' | 'unlocked' | 'locked' | AchievementRarity
): AchievementView[] {
  if (filter === 'all') return views;
  if (filter === 'unlocked') return views.filter(v => v.unlocked);
  if (filter === 'locked') return views.filter(v => !v.unlocked);
  return views.filter(v => v.rarity === filter);
}

/** Highest rarity tier achieved, for profile decoration. */
export function getHighestRarity(views: AchievementView[]): AchievementRarity | null {
  const order: AchievementRarity[] = ['Common', 'Rare', 'Epic', 'Legendary', 'Hidden'];
  const unlocked = views.filter(v => v.unlocked);
  for (let i = order.length - 1; i >= 0; i--) {
    if (unlocked.some(v => v.rarity === order[i])) return order[i];
  }
  return null;
}