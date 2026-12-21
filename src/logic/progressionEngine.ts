import progressionData from '../data/progression.json';

export interface HunterRankInfo {
  rankLetter: 'E' | 'D' | 'C' | 'B' | 'A' | 'S' | 'N' | 'National';
  rankTitle: string;
  badgeColor: string;
  auraColor: string;
  minLevel: number;
  maxLevel: number;
  description: string;
  defaultTitle?: string;
  unlockedCapabilities: string[];
}

export interface FeatureUnlockInfo {
  level: number;
  rank: string;
  featureId: string;
  title: string;
  description: string;
}

export interface TitleUnlockInfo {
  level: number;
  rank: string;
  id: string;
  title: string;
  bonus: string;
  description: string;
}

export interface ScaledDifficultyGoals {
  level: number;
  pushups: { target: number; label: string; desc: string };
  deepWork: { minutes: number; label: string; desc: string };
  hydration: { targetLiters: number; label: string };
  reading: { pages: number; label: string };
  streak: { days: number; label: string };
}

export interface ProgressionMetrics {
  currentLevel: number;
  currentExp: number;
  xpRequiredForNext: number;
  xpRemaining: number;
  progressPercentage: number;
  nextLevel: number;
  rank: HunterRankInfo;
  nextRank?: HunterRankInfo;
  levelsUntilNextRank: number;
  title: string;
  unlockedTitles: TitleUnlockInfo[];
  unlockedFeatures: FeatureUnlockInfo[];
  nextFeatureUnlock?: FeatureUnlockInfo;
}

// Calculate the XP required to advance from current Level to Level + 1
export function calculateXpRequired(level: number): number {
  const safeLevel = Math.max(1, Math.floor(level));
  const sampleTiers = (progressionData.xpCurve.sampleTiers as Record<string, number>) || {};

  if (sampleTiers[safeLevel.toString()] !== undefined) {
    return sampleTiers[safeLevel.toString()];
  }

  const { baseXP, exponent, linearFactor } = progressionData.xpCurve;
  const calculated = Math.floor(
    baseXP * Math.pow(safeLevel, exponent) + linearFactor * (safeLevel - 1)
  );

  return Math.max(100, calculated);
}

// Get all ranks defined in the system
export function getAllRanks(): HunterRankInfo[] {
  return progressionData.ranks as HunterRankInfo[];
}

// Get hunter rank metadata for a given level
export function getHunterRank(level: number): HunterRankInfo {
  const safeLevel = Math.max(1, Math.floor(level));
  const ranks = getAllRanks();

  const matched = ranks.find(r => safeLevel >= r.minLevel && safeLevel <= r.maxLevel);
  if (matched) return matched;

  if (safeLevel >= 90) return ranks[ranks.length - 1];
  return ranks[0];
}

// Get next higher rank if not at apex
export function getNextRank(level: number): HunterRankInfo | undefined {
  const safeLevel = Math.max(1, Math.floor(level));
  const ranks = getAllRanks();
  return ranks.find(r => r.minLevel > safeLevel);
}

// Get all titles unlocked at or below the given level
export function getUnlockedTitlesForLevel(level: number): TitleUnlockInfo[] {
  const safeLevel = Math.max(1, Math.floor(level));
  const titles = progressionData.titles as TitleUnlockInfo[];
  return titles.filter(t => t.level <= safeLevel);
}

// Get all titles in the system
export function getAllTitles(): TitleUnlockInfo[] {
  return progressionData.titles as TitleUnlockInfo[];
}

// Get all features unlocked at or below the given level
export function getUnlockedFeaturesForLevel(level: number): FeatureUnlockInfo[] {
  const safeLevel = Math.max(1, Math.floor(level));
  const features = progressionData.featureUnlocks as FeatureUnlockInfo[];
  return features.filter(f => f.level <= safeLevel);
}

// Get next upcoming feature unlock
export function getNextFeatureUnlock(level: number): FeatureUnlockInfo | undefined {
  const safeLevel = Math.max(1, Math.floor(level));
  const features = progressionData.featureUnlocks as FeatureUnlockInfo[];
  return features.find(f => f.level > safeLevel);
}

// Calculate comprehensive real-time progression metrics
export function calculateProgressionMetrics(
  level: number,
  currentExp: number,
  equippedTitle?: string
): ProgressionMetrics {
  const safeLevel = Math.max(1, Math.floor(level));
  const xpRequiredForNext = calculateXpRequired(safeLevel);
  const safeExp = Math.max(0, currentExp);
  const xpRemaining = Math.max(0, xpRequiredForNext - safeExp);
  const progressPercentage = Math.min(100, Math.max(0, Math.round((safeExp / xpRequiredForNext) * 100)));
  const rank = getHunterRank(safeLevel);
  const nextRank = getNextRank(safeLevel);
  const levelsUntilNextRank = nextRank ? Math.max(0, nextRank.minLevel - safeLevel) : 0;
  const unlockedTitles = getUnlockedTitlesForLevel(safeLevel);
  const unlockedFeatures = getUnlockedFeaturesForLevel(safeLevel);
  const nextFeatureUnlock = getNextFeatureUnlock(safeLevel);

  return {
    currentLevel: safeLevel,
    currentExp: safeExp,
    xpRequiredForNext,
    xpRemaining,
    progressPercentage,
    nextLevel: safeLevel + 1,
    rank,
    nextRank,
    levelsUntilNextRank,
    title: equippedTitle || unlockedTitles[0]?.title || 'Awakened',
    unlockedTitles,
    unlockedFeatures,
    nextFeatureUnlock,
  };
}

// Dynamically scale realistic real-world difficulty requirements based on hunter level
export function getScaledDifficultyGoals(level: number): ScaledDifficultyGoals {
  const safeLevel = Math.max(1, Math.floor(level));
  const scaling = progressionData.difficultyScaling;

  const findTier = <T extends { minLevel: number }>(arr: T[]): T => {
    let best = arr[0];
    for (const item of arr) {
      if (safeLevel >= item.minLevel) {
        best = item;
      }
    }
    return best;
  };

  const pushupTier = findTier(scaling.pushups);
  const deepWorkTier = findTier(scaling.deepWork);
  const hydrationTier = findTier(scaling.hydration);
  const readingTier = findTier(scaling.reading);
  const streakTier = findTier(scaling.streakRequirements);

  return {
    level: safeLevel,
    pushups: {
      target: pushupTier.target,
      label: pushupTier.label,
      desc: pushupTier.desc,
    },
    deepWork: {
      minutes: deepWorkTier.minutes,
      label: deepWorkTier.label,
      desc: deepWorkTier.desc,
    },
    hydration: {
      targetLiters: hydrationTier.targetLiters,
      label: hydrationTier.label,
    },
    reading: {
      pages: readingTier.pages,
      label: readingTier.label,
    },
    streak: {
      days: streakTier.days,
      label: streakTier.label,
    },
  };
}
